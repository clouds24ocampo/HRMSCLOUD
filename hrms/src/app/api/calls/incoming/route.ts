import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { mfaPending } from "@/lib/mfa";
import { incomingCallFor } from "@/lib/chat-data";

// "Is someone calling me?", asked by every open page every few seconds. A plain GET: unlike a server action it is not queued
// in front of the person's next click.
export async function GET() {
  const me = await getUser();
  if (!me || mfaPending(me)) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  return NextResponse.json({ call: await incomingCallFor(me) }, { headers: { "Cache-Control": "no-store" } });
}
