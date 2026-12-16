import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { mfaPending } from "@/lib/mfa";
import { prisma } from "@/lib/prisma";
import { unreadMessages } from "@/lib/chat";

// The two numbers on the header bell and chat icons. Two small queries, so every open tab can ask every 20 seconds
// without re-rendering a whole page (that is what used to make clicks wait behind a refresh).
export async function GET() {
  const me = await getUser();
  if (!me || mfaPending(me)) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const [unread, chat] = await Promise.all([
    prisma.notification.count({ where: { userId: me.id, organizationId: me.organizationId, readAt: null } }),
    unreadMessages(me.id),
  ]);
  return NextResponse.json({ unread, chat }, { headers: { "Cache-Control": "no-store" } });
}
