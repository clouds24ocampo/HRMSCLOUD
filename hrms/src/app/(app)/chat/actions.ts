"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { sniffChatFile } from "@/lib/chat-files";
import { MAX_BYTES, safeName, saveFile } from "@/lib/documents";
import { RING_MS, incomingCallFor, isMember, messagesSince, toChatMessage, type ChatMessage, type IncomingCall } from "@/lib/chat-data";
import { sdp } from "@/lib/sdp";

// Chat and calls stay inside one organization. Every action checks that the caller is a member of the conversation.
type Me = Awaited<ReturnType<typeof requireUser>>;

const member = isMember;

// Finds (or creates) the one-to-one conversation row between me and `userId`, without navigating anywhere.
export async function ensureDirectConversation(userId: string): Promise<{ id?: string; error?: string }> {
  const me = await requireUser("/chat");
  if (userId === me.id) return { error: "That is your own account." };
  const other = await prisma.user.findFirst({ where: { id: userId, organizationId: me.organizationId, active: true }, select: { id: true } });
  if (!other) return { error: "That person has no active sign-in account." };
  const directKey = [me.id, other.id].sort().join(":");
  const c = await prisma.conversation.upsert({
    where: { directKey },
    update: {},
    create: { organizationId: me.organizationId, directKey, members: { create: [{ userId: me.id }, { userId: other.id }] } },
  });
  return { id: c.id };
}

// Opens (or creates) the one-to-one chat with a colleague.
export async function openDirect(userId: string) {
  const r = await ensureDirectConversation(userId);
  if (!r.id) redirect("/chat");
  redirect(`/chat/${r.id}`);
}

export type { ChatMessage };

export async function sendMessage(conversationId: string, body: string): Promise<{ error?: string; message?: ChatMessage }> {
  const me = await requireUser("/chat");
  const text = z.string().trim().min(1).max(4000).safeParse(body);
  if (!text.success) return { error: "Write a message (up to 4,000 characters)." };
  if (!(await member(me, conversationId))) return { error: "You are not in this conversation." };
  const m = await prisma.$transaction(async (tx) => {
    const msg = await tx.message.create({ data: { conversationId, senderId: me.id, body: text.data } });
    await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: msg.createdAt } });
    await tx.conversationMember.updateMany({ where: { conversationId, userId: me.id }, data: { lastReadAt: msg.createdAt } });
    return msg;
  });
  return { message: toChatMessage(m, me, me.name) };
}

// A photo (from the gallery or the camera) or a file, with an optional caption.
export async function sendAttachment(conversationId: string, form: FormData): Promise<{ error?: string; message?: ChatMessage }> {
  const me = await requireUser("/chat");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to send." };
  if (file.size > MAX_BYTES) return { error: `That file is too large. The limit is ${Math.round(MAX_BYTES / 1024 / 1024)} MB.` };
  const caption = z.string().trim().max(4000).safeParse(form.get("caption") ?? "");
  if (!caption.success) return { error: "The caption is too long (up to 4,000 characters)." };
  if (!(await member(me, conversationId))) return { error: "You are not in this conversation." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffChatFile(bytes, file.name);
  if (!type) return { error: "That file type is not allowed. Send a photo, PDF, Word, Excel, PowerPoint, text or CSV file." };
  const key = await saveFile(me.organizationId, bytes);
  const m = await prisma.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: { conversationId, senderId: me.id, body: caption.data, attachmentKey: key, attachmentName: safeName(file.name), attachmentMime: type.mime, attachmentSize: file.size },
    });
    await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: msg.createdAt } });
    await tx.conversationMember.updateMany({ where: { conversationId, userId: me.id }, data: { lastReadAt: msg.createdAt } });
    return msg;
  });
  return { message: toChatMessage(m, me, me.name) };
}

// New messages since `after` (an ISO time), oldest first. Reading them marks the conversation read.
export async function fetchMessages(conversationId: string, after?: string): Promise<ChatMessage[] | null> {
  const me = await requireUser("/chat");
  return messagesSince(me, conversationId, after);
}

// ───────────── Calls (WebRTC signalling) ─────────────
// The browsers gather their network candidates before sending, so one offer and one answer are all the server relays.

export async function startCall(conversationId: string, kind: "VOICE" | "VIDEO", offer: string): Promise<{ id?: string; error?: string }> {
  const me = await requireUser("/chat");
  if (!sdp.safeParse(offer).success || (kind !== "VOICE" && kind !== "VIDEO")) return { error: "The call could not be set up." };
  if (!(await member(me, conversationId))) return { error: "You are not in this conversation." };
  const other = await prisma.conversationMember.findFirst({ where: { conversationId, userId: { not: me.id } }, select: { userId: true } });
  if (!other) return { error: "Nobody to call in this conversation." };
  // kind is restricted to real calls: a live camera/mic share (CAM_SHARE, location/actions.ts) can sit
  // ACTIVE for hours by design and must never make either side look "busy" for an actual call.
  const busy = await prisma.callSession.findFirst({ where: { OR: [{ callerId: other.userId }, { calleeId: other.userId }], kind: { in: ["VOICE", "VIDEO"] }, status: { in: ["RINGING", "ACTIVE"] }, createdAt: { gt: new Date(Date.now() - 4 * 3600_000) } } });
  if (busy) return { error: "They are on another call. Try again later." };
  const c = await prisma.callSession.create({ data: { organizationId: me.organizationId, conversationId, callerId: me.id, calleeId: other.userId, kind, offer } });
  await audit(me.id, kind === "VIDEO" ? "call.video_started" : "call.voice_started", "CallSession", c.id, { conversationId }, me.organizationId);
  return { id: c.id };
}

export type { IncomingCall };

// Is someone calling me? (The browser asks through /api/calls/incoming now; this stays for anything that calls it directly.)
export async function pollIncoming(): Promise<IncomingCall | null> {
  const me = await requireUser("/chat");
  return incomingCallFor(me);
}

async function myCall(me: Me, id: string) {
  return prisma.callSession.findFirst({ where: { id, organizationId: me.organizationId, OR: [{ callerId: me.id }, { calleeId: me.id }] } });
}

export async function callState(id: string): Promise<{ status: string; answer: string | null } | null> {
  const me = await requireUser("/chat");
  const c = await myCall(me, id);
  if (!c) return null;
  if (c.status === "RINGING" && c.createdAt.getTime() < Date.now() - RING_MS) {
    await prisma.callSession.update({ where: { id }, data: { status: "MISSED", endedAt: new Date() } });
    return { status: "MISSED", answer: null };
  }
  return { status: c.status, answer: c.callerId === me.id ? c.answer : null };
}

export async function answerCall(id: string, answer: string): Promise<{ error?: string }> {
  const me = await requireUser("/chat");
  if (!sdp.safeParse(answer).success) return { error: "The call could not be set up." };
  const n = await prisma.callSession.updateMany({ where: { id, calleeId: me.id, status: "RINGING" }, data: { status: "ACTIVE", answer, answeredAt: new Date() } });
  return n.count ? {} : { error: "The call has ended." };
}

export async function endCall(id: string, decline = false) {
  const me = await requireUser("/chat");
  const c = await myCall(me, id);
  if (!c || c.status === "ENDED" || c.status === "DECLINED" || c.status === "MISSED") return;
  await prisma.callSession.update({ where: { id }, data: { status: decline && c.status === "RINGING" ? "DECLINED" : "ENDED", endedAt: new Date() } });
}
