import { prisma } from "@/lib/prisma";

// What the chat and the call pop-up ask the server for again and again. These are plain functions so that two kinds of caller
// share one set of rules: the small GET endpoints the browser polls (they do not hold up clicks), and the server actions.

type Me = { id: string; organizationId: string };

export type ChatMessage = { id: string; body: string; at: string; mine: boolean; sender: string; file?: { name: string; size: number; image: boolean } };
export type IncomingCall = { id: string; kind: "VOICE" | "VIDEO"; caller: string; offer: string; conversationId: string };

export const RING_MS = 20_000; // an unanswered call stops ringing (and its pop-up goes away) after this long

type MessageRow = { id: string; body: string; createdAt: Date; senderId: string; attachmentName: string | null; attachmentMime: string | null; attachmentSize: number | null };
export const toChatMessage = (m: MessageRow, me: Me, sender: string): ChatMessage => ({
  id: m.id, body: m.body, at: m.createdAt.toISOString(), mine: m.senderId === me.id, sender,
  ...(m.attachmentName ? { file: { name: m.attachmentName, size: m.attachmentSize ?? 0, image: !!m.attachmentMime?.startsWith("image/") } } : {}),
});

// Chat and calls stay inside one organization: whoever asks must be a member of the conversation.
export const isMember = (me: Me, conversationId: string) =>
  prisma.conversationMember.findFirst({ where: { conversationId, userId: me.id, conversation: { organizationId: me.organizationId } } });

// New messages since `after` (an ISO time), oldest first. Reading them marks the conversation read.
export async function messagesSince(me: Me, conversationId: string, after?: string): Promise<ChatMessage[] | null> {
  if (!(await isMember(me, conversationId))) return null;
  const since = after && !Number.isNaN(Date.parse(after)) ? new Date(after) : undefined;
  const rows = await prisma.message.findMany({
    where: { conversationId, ...(since ? { createdAt: { gt: since } } : {}) },
    include: { sender: { select: { name: true } } },
    orderBy: { createdAt: since ? "asc" : "desc" },
    take: 200,
  });
  const list = since ? rows : rows.reverse();
  if (list.length) await prisma.conversationMember.updateMany({ where: { conversationId, userId: me.id }, data: { lastReadAt: new Date() } });
  return list.map((m) => toChatMessage(m, me, m.sender.name));
}

// A call ringing for this person right now, if any. Calls nobody answered in time are closed first.
export async function incomingCallFor(me: Me): Promise<IncomingCall | null> {
  // kind filtered to real calls: a CAM_SHARE row (location/actions.ts) is never RINGING by design,
  // but the filter stays explicit here too, not just relied on elsewhere, so this can never pop the
  // incoming-call UI for a camera share even if that invariant ever slips.
  await prisma.callSession.updateMany({ where: { calleeId: me.id, status: "RINGING", createdAt: { lt: new Date(Date.now() - RING_MS) } }, data: { status: "MISSED", endedAt: new Date() } });
  const c = await prisma.callSession.findFirst({ where: { calleeId: me.id, kind: { in: ["VOICE", "VIDEO"] }, status: "RINGING", organizationId: me.organizationId }, orderBy: { createdAt: "desc" } });
  if (!c?.offer) return null;
  const caller = await prisma.user.findUnique({ where: { id: c.callerId }, select: { name: true } });
  return { id: c.id, kind: c.kind as "VOICE" | "VIDEO", caller: caller?.name ?? "Someone", offer: c.offer, conversationId: c.conversationId };
}
