import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { mfaPending } from "@/lib/mfa";
import { getMyEmployee } from "@/lib/employees";
import { getOrgSettings } from "@/lib/settings";
import { dayKey } from "@/lib/time";
import { LIVE_GPS_TOKEN_PREFIX } from "@/lib/location-tracker-types";
import { tooManyAttempts } from "@/lib/rate-limit";
import { extractClientIp } from "@/lib/security-guard";

const pingSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(50_000).optional().nullable(),
  workContext: z.enum(["OFFICE", "FIELD", "CLIENT_SITE", "REMOTE"]).optional().default("FIELD"),
  tripStatus: z.enum(["NONE", "ON_TRIP"]).optional().default("NONE"),
  tripFrom: z.string().trim().max(120).optional().nullable(),
  tripTo: z.string().trim().max(120).optional().nullable(),
  note: z.string().trim().max(240).optional().nullable(),
});

/**
 * Authenticated endpoint for employees (especially field staff & staff on official trips)
 * to report their live GPS coordinates.
 */
export async function POST(request: Request) {
  const me = await getUser();
  if (!me || mfaPending(me)) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const clientIp = extractClientIp((name) => request.headers.get(name));
  if (
    tooManyAttempts(`loc-ping:user:${me.id}`, 60, 60_000) ||
    (clientIp !== "unknown-ip" && tooManyAttempts(`loc-ping:ip:${clientIp}`, 120, 60_000))
  ) {
    return NextResponse.json(
      { error: "Too many location updates. Please wait a moment." },
      { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid GPS payload." }, { status: 400 });
  }

  const parsed = pingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid GPS coordinates." }, { status: 400 });
  }

  const d = parsed.data;
  const settings = await getOrgSettings(me.organizationId);
  const mine = await getMyEmployee(me, settings.timezone);
  const now = new Date();
  const today = dayKey(now, settings.timezone);
  const tokenHash = `${LIVE_GPS_TOKEN_PREFIX}${me.id}`;

  // 1. Upsert latest live GPS heartbeat in LocationLink (isolated from desktop punch tokens)
  await prisma.locationLink.upsert({
    where: { tokenHash },
    update: {
      lat: d.lat,
      lng: d.lng,
      accuracy: d.accuracy ?? null,
      fixedAt: now,
      usedAt: null,
      expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    },
    create: {
      tokenHash,
      userId: me.id,
      lat: d.lat,
      lng: d.lng,
      accuracy: d.accuracy ?? null,
      fixedAt: now,
      expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    },
  });

  // 2. Append breadcrumb point to AuditLog (throttled to 1 trail row per 20s to avoid spam)
  const recentPing = await prisma.auditLog.findFirst({
    where: {
      organizationId: me.organizationId,
      action: "location.ping",
      entity: "Employee",
      entityId: mine.id,
      createdAt: { gte: new Date(now.getTime() - 20_000) },
    },
    select: { id: true },
  });

  if (!recentPing) {
    await prisma.auditLog.create({
      data: {
        organizationId: me.organizationId,
        actorId: me.id,
        action: "location.ping",
        entity: "Employee",
        entityId: mine.id,
        detail: {
          lat: d.lat,
          lng: d.lng,
          accuracy: d.accuracy ?? null,
          workContext: d.workContext,
          tripStatus: d.tripStatus,
          tripFrom: d.tripFrom || null,
          tripTo: d.tripTo || null,
          note: d.note || null,
          day: today,
        },
      },
    });
  }

  return NextResponse.json(
    {
      ok: true,
      recordedAt: now.toISOString(),
      lat: d.lat,
      lng: d.lng,
      accuracy: d.accuracy ?? null,
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
