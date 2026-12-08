"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { ensureDirectConversation } from "@/app/(app)/chat/actions";
import { getMyEmployee } from "@/lib/employees";
import { canViewEmployee } from "@/lib/scope";
import { sdp } from "@/lib/sdp";
import { tooManyAttempts } from "@/lib/rate-limit";

// 4 hours: long enough for a shift, short enough that an abandoned session does not linger for days.
const CAMERA_SHARE_MAX_AGE_MS = 4 * 3600_000;

/**
 * Sends an instant live GPS check-in request notification to an employee (e.g., field staff or staff on trip).
 * Strictly limited to Super Admin and users explicitly granted `location.track`.
 */
export async function requestEmployeeLocationPingAction(
  employeeId: string,
  reason?: string
): Promise<{ ok?: string; error?: string }> {
  const me = await requireUser("/location");
  if (!can(me, "location.track")) {
    return { error: "Access Denied: Only Super Admin or users granted GPS location tracking access can request a check-in." };
  }
  if (tooManyAttempts(`loc-ping-req:user:${me.id}`, 20, 60_000)) return { error: "Too many requests. Please wait a moment." };

  const target = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId: me.organizationId, status: { not: "SEPARATED" } },
    select: { id: true, userId: true, firstName: true, lastName: true },
  });
  if (!target) return { error: "Employee not found." };
  if (!target.userId) return { error: `${target.firstName} ${target.lastName} does not have an active sign-in account.` };

  const note = (reason ?? "").trim().slice(0, 140);
  await prisma.notification.create({
    data: {
      organizationId: me.organizationId,
      userId: target.userId,
      title: note
        ? `📍 Live GPS Check-In Requested: ${note} — Tap to share your current location`
        : "📍 Live GPS Check-In Requested — Tap here to share your current field / trip location",
      href: "/dtr?checkin=1",
    },
  });

  await audit(
    me.id,
    "location.ping_requested",
    "Employee",
    target.id,
    { reason: note || "Routine field/trip location check-in" },
    me.organizationId
  );

  revalidatePath("/location");
  return { ok: `Live GPS check-in request sent to ${target.firstName} ${target.lastName}.` };
}

/**
 * Live camera & mic sharing — team-isolated (same chain of command only).
 *
 * The employee decides if their camera/mic is on at all, and stops it whenever they like. Who is
 * ALLOWED to watch while it is on is a separate question, answered the exact same way the rest of
 * this app already answers "who can see this employee" — canViewEmployee() from lib/scope.ts: their
 * own team leaders and managers up their reporting chain, plus whoever holds `employees.view_all`
 * (e.g. the president / Super Admin, who can see every team's room). A manager in a different team,
 * who is not in this employee's upline, is not in that set and gets nothing — same rule the rest of
 * the HRMS already uses for DTR, leave, performance, etc., so "Team 2 can't see Team 1" falls out of
 * the existing org chart for free, with no separate team concept to keep in sync.
 *
 * Signalling model: each (employee, viewer) pair gets its own CallSession row, kind CAM_SHARE and
 * created ACTIVE (never RINGING, so it never surfaces as an incoming-call popup — this is not a
 * call). CAM_SHARE is also excluded from startCall's "busy" check (chat/actions.ts), so sharing your
 * camera for an entire shift never blocks you, or anyone watching, from a real voice/video call. The
 * employee's browser polls for rows waiting on an offer and answers each with its own
 * RTCPeerConnection, so one broadcast can have many simultaneous viewers (every team leader up the
 * chain, at once), each with their own peer connection carrying the same camera/mic tracks.
 *
 * ponytail: a crashed tab (no clean unmount) leaves its row ACTIVE and unanswered until
 * CAMERA_SHARE_MAX_AGE_MS (4h) ages it out of the queries below. Add a cron sweep if that volume
 * of abandoned rows ever matters.
 */

// Viewer: ask to watch a specific employee's camera. Permission-checked against the org chart, not
// just a fixed pair — any of their team leaders/managers up the chain, or anyone with view-all, may
// call this for them. Idempotent: reuses an already-active watch row instead of piling up new ones.
export async function requestToWatchCamera(employeeId: string): Promise<{ id?: string; offer?: string; error?: string }> {
  const me = await requireUser("/location");
  if (!can(me, "location.track")) return { error: "Access denied." };
  if (tooManyAttempts(`cam-watch-req:user:${me.id}`, 40, 60_000)) return { error: "Too many requests. Please wait a moment." };

  const mine = await getMyEmployee(me);
  if (employeeId === mine.id) return { error: "That is your own camera." };
  if (!(await canViewEmployee(me, mine.id, employeeId))) {
    return { error: "This person is not on your team — you can only watch your own team's camera shares." };
  }

  const target = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId: me.organizationId },
    select: { userId: true, firstName: true, lastName: true },
  });
  if (!target?.userId) return { error: "This person has no active sign-in account." };

  const existing = await prisma.callSession.findFirst({
    where: { callerId: target.userId, calleeId: me.id, kind: "CAM_SHARE", status: "ACTIVE", createdAt: { gt: new Date(Date.now() - CAMERA_SHARE_MAX_AGE_MS) } },
    orderBy: { createdAt: "desc" },
    select: { id: true, offer: true },
  });
  if (existing) return { id: existing.id, offer: existing.offer ?? undefined };

  const convo = await ensureDirectConversation(target.userId);
  if (!convo.id) return { error: convo.error ?? "Could not reach their account." };

  const row = await prisma.callSession.create({
    data: { organizationId: me.organizationId, conversationId: convo.id, callerId: target.userId, calleeId: me.id, kind: "CAM_SHARE", status: "ACTIVE", offer: null },
    select: { id: true },
  });
  await audit(me.id, "location.camera_watch_started", "Employee", employeeId, {}, me.organizationId);
  return { id: row.id };
}

// Re-checks that I may still watch this employee right now — not just at the moment I first asked.
// A manager reassignment or a revoked `location.track` grant mid-watch must cut the feed, not wait
// for it to end on its own. Also ends the row itself, so the broadcaster's side drops it too.
// Limitation: this ends the signalling row, which both legitimate clients tear their peer connection
// down within one poll of seeing — but it cannot reach into an already-connected P2P stream and force
// it closed, the same limitation the existing 1:1 voice/video calls in chat/actions.ts already have.
async function revokeIfNoLongerAllowed(me: Awaited<ReturnType<typeof requireUser>>, id: string, callerId: string): Promise<boolean> {
  if (can(me, "location.track")) {
    const mine = await getMyEmployee(me);
    const target = await prisma.employee.findFirst({ where: { userId: callerId, organizationId: me.organizationId }, select: { id: true } });
    if (target && target.id !== mine.id && (await canViewEmployee(me, mine.id, target.id))) return false;
  }
  await prisma.callSession.updateMany({ where: { id, calleeId: me.id, status: "ACTIVE" }, data: { status: "ENDED", endedAt: new Date() } });
  return true;
}

// Viewer polls this row for the offer (it may not have been posted yet) and for its status.
export async function watchRowState(id: string): Promise<{ status: string; offer: string | null } | null> {
  const me = await requireUser("/location");
  if (tooManyAttempts(`cam-watch-poll:user:${me.id}`, 60, 60_000)) return null;
  const c = await prisma.callSession.findFirst({ where: { id, calleeId: me.id }, select: { status: true, offer: true, callerId: true } });
  if (!c) return null;
  if (c.status === "ACTIVE" && (await revokeIfNoLongerAllowed(me, id, c.callerId))) return { status: "ENDED", offer: null };
  return { status: c.status, offer: c.offer };
}

// Viewer posts their answer SDP once they have one, completing that specific peer connection.
export async function answerCameraWatch(id: string, answer: string): Promise<{ error?: string }> {
  const me = await requireUser("/location");
  if (!can(me, "location.track")) return { error: "Access denied." };
  if (tooManyAttempts(`cam-answer:user:${me.id}`, 40, 60_000)) return { error: "Too many requests. Please wait a moment." };
  if (!sdp.safeParse(answer).success) return { error: "That connection could not be set up." };
  const row = await prisma.callSession.findFirst({ where: { id, calleeId: me.id, status: "ACTIVE" }, select: { callerId: true } });
  if (!row) return { error: "This camera share has ended." };
  if (await revokeIfNoLongerAllowed(me, id, row.callerId)) {
    return { error: "You can no longer watch this person." };
  }
  const n = await prisma.callSession.updateMany({ where: { id, calleeId: me.id, status: "ACTIVE" }, data: { answer, answeredAt: new Date() } });
  return n.count ? {} : { error: "This camera share has ended." };
}

// Viewer closes just their own tile — does not stop the employee's broadcast for anyone else watching.
export async function endMyCameraWatch(id: string): Promise<void> {
  const me = await requireUser("/location");
  if (tooManyAttempts(`cam-watch-end:user:${me.id}`, 40, 60_000)) return;
  await prisma.callSession.updateMany({ where: { id, calleeId: me.id, status: "ACTIVE" }, data: { status: "ENDED", endedAt: new Date() } });
}

// Employee side: which of my watch rows are waiting on an offer from me right now?
export async function pendingCameraViewers(): Promise<{ id: string }[]> {
  const me = await requireUser("/profile");
  if (tooManyAttempts(`cam-pending:user:${me.id}`, 60, 60_000)) return [];
  return prisma.callSession.findMany({
    where: { callerId: me.id, kind: "CAM_SHARE", status: "ACTIVE", offer: null, createdAt: { gt: new Date(Date.now() - CAMERA_SHARE_MAX_AGE_MS) } },
    select: { id: true },
  });
}

// Employee side: post the offer for one specific viewer's row.
export async function postCameraOffer(id: string, offer: string): Promise<{ error?: string }> {
  const me = await requireUser("/profile");
  if (tooManyAttempts(`cam-offer:user:${me.id}`, 40, 60_000)) return { error: "Too many requests. Please wait a moment." };
  if (!sdp.safeParse(offer).success) return { error: "That connection could not be set up." };
  const n = await prisma.callSession.updateMany({ where: { id, callerId: me.id, status: "ACTIVE", offer: null }, data: { offer } });
  return n.count ? {} : { error: "That viewer is gone." };
}

// Employee side: has this particular viewer answered yet, or has the row ended from under me?
export async function cameraShareState(id: string): Promise<{ status: string; answer: string | null } | null> {
  const me = await requireUser("/profile");
  if (tooManyAttempts(`cam-state:user:${me.id}`, 60, 60_000)) return null;
  const c = await prisma.callSession.findFirst({ where: { id, callerId: me.id }, select: { status: true, answer: true } });
  return c ?? null;
}

// Employee side: Stop — ends every viewer's row at once, however many were watching.
export async function endAllMyCameraBroadcasts(): Promise<void> {
  const me = await requireUser("/profile");
  if (tooManyAttempts(`cam-stop:user:${me.id}`, 20, 60_000)) return;
  await prisma.callSession.updateMany({ where: { callerId: me.id, kind: "CAM_SHARE", status: "ACTIVE" }, data: { status: "ENDED", endedAt: new Date() } });
}
