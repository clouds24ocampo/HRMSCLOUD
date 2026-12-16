import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { mfaPending } from "@/lib/mfa";
import { messagesSince } from "@/lib/chat-data";

// New messages of an open conversation since a given time. Only members of the conversation get anything.
export async function GET(request: Request) {
  const me = await getUser();
  if (!me || mfaPending(me)) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const url = new URL(request.url);
  const conversationId = (url.searchParams.get("c") ?? "").slice(0, 64);
  if (!conversationId) return NextResponse.json({ error: "Missing conversation." }, { status: 400 });
  const messages = await messagesSince(me, conversationId, url.searchParams.get("after") ?? undefined);
  if (messages === null) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ messages }, { headers: { "Cache-Control": "no-store" } });
}
