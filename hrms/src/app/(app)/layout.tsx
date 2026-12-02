import { can, canAccessPath } from "@/lib/permissions";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { MENU, MOBILE_PRIMARY } from "@/lib/menu";
import { Nav } from "@/components/Nav";
import { AutoRefresh } from "@/components/AutoRefresh";
import { CallManager } from "@/components/CallManager";
import { unreadMessages } from "@/lib/chat";
import { logout } from "@/app/login/actions";
import { prisma } from "@/lib/prisma";
import { load201 } from "@/lib/documents";
import { missing201 } from "@/lib/file201";
import { ensurePolicies, unsignedPolicies } from "@/lib/policies";
import { GlassIcon3D } from "@/components/GlassIcon3D";
import { getOrgSettings } from "@/lib/settings";
import { dayKey, keyOfDbDate } from "@/lib/time";
import { birthdayInfo } from "@/lib/birthday";
import { BirthdayGreeting } from "@/components/BirthdayGreeting";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const [unread, orgSettings, me] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, organizationId: user.organizationId, readAt: null } }),
    getOrgSettings(user.organizationId),
    prisma.employee.findUnique({ where: { userId: user.id }, select: { id: true, firstName: true, birthDate: true } }),
  ]);
  // The 201 file is mandatory for employees: until every required document is in, a reminder sits on every page.
  const emp = can(user, "documents.manage") ? null : me;
  const missing = emp && canAccessPath(user.role.key, user.perms, "/documents") ? missing201((await load201(user.organizationId, [emp.id])).get(emp.id)?.keys() ?? []).length : 0;
  // Policies to sign: the same reminder, for everyone with an employee profile (HR signs too).
  await ensurePolicies(user.organizationId, user.organization.name);
  const toSign = me ? (await unsignedPolicies(user.organizationId, me.id)).length : 0;
  const pendingMemos = me
    ? await prisma.disciplinaryAction.count({
        where: {
          organizationId: user.organizationId,
          employeeId: me.id,
          status: { in: ["SERVED", "APPROVED_BY_UPLINE"] },
        },
      })
    : 0;
  const unreadChat = await unreadMessages(user.id);
  const today = dayKey(new Date(), orgSettings.timezone);
  const myBirthday = me?.birthDate ? birthdayInfo(keyOfDbDate(me.birthDate), today) : null;
  const groups = MENU.map((g) => ({ ...g, items: g.items.filter((i) => canAccessPath(user.role.key, user.perms, i.href)) })).filter((g) => g.items.length);
  const mobilePrimary = canAccessPath(user.role.key, user.perms, "/leave") ? MOBILE_PRIMARY : ["/dashboard", "/dtr", "/schedule", "/payslips"];

  return (
    <div className="flex min-h-dvh">
      <Nav groups={groups} primary={mobilePrimary} companyName={user.organization.name} />
      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line/60 bg-surface/80 px-4 py-2.5 backdrop-blur-xl shadow-[0_2px_12px_-2px_rgba(15,23,42,0.03)] sm:px-8">
          <div className="min-w-0">
            <Link href="/profile" className="block truncate font-semibold hover:text-brand hover:underline transition-colors" title="My profile">{user.name}</Link>
            <p className="truncate text-xs text-muted">{user.organization.name} · {user.role.name}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/chat" aria-label={unreadChat ? `Chat, ${unreadChat} unread` : "Chat"} className="relative flex items-center justify-center p-1 rounded-xl transition-transform hover:scale-105 active:scale-95">
              <GlassIcon3D name="chat" size="sm" active={unreadChat > 0} />
              {unreadChat > 0 && <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white shadow-xs">{unreadChat > 9 ? "9+" : unreadChat}</span>}
            </Link>
            <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative flex items-center justify-center p-1 rounded-xl transition-transform hover:scale-105 active:scale-95">
              <GlassIcon3D name="notification" size="sm" active={unread > 0} />
              {unread > 0 && <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white shadow-xs">{unread > 9 ? "9+" : unread}</span>}
            </Link>
            <Link href="/change-password" className="hidden rounded-xl border border-line/60 bg-surface/60 px-3 py-1.5 text-xs font-semibold text-muted backdrop-blur-md transition-all hover:bg-surface hover:text-ink hover:border-line sm:block shadow-2xs">
              Change password
            </Link>
            <form action={logout}>
              <button className="whitespace-nowrap rounded-xl border border-line/60 bg-surface/60 px-3 py-1.5 text-xs font-semibold text-ink backdrop-blur-md transition-all hover:bg-surface active:scale-95 shadow-2xs">
                Sign out
              </button>
            </form>
          </div>
        </header>
        {myBirthday?.isBirthdayToday && me && (
          <BirthdayGreeting
            firstName={me.firstName}
            organizationName={user.organization.name}
            info={myBirthday}
            variant="banner"
            isSelf={true}
          />
        )}
        {missing > 0 && (
          <aside aria-label="201 file reminder" className="print:hidden flex flex-wrap items-center justify-between gap-2 border-b border-danger/30 bg-danger/10 px-4 py-2.5 text-sm sm:px-8">
            <span><span className="font-semibold text-danger">Your 201 file is incomplete.</span> {missing} required document{missing === 1 ? " is" : "s are"} still missing.</span>
            <Link href="/documents#file201" className="rounded-lg bg-danger px-3 py-1.5 font-semibold text-white transition active:scale-95">Upload now</Link>
          </aside>
        )}
        {toSign > 0 && (
          <aside aria-label="Policies reminder" className="print:hidden flex flex-wrap items-center justify-between gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2.5 text-sm sm:px-8">
            <span><span className="font-semibold text-warning">{toSign} {toSign === 1 ? "policy" : "policies"} to read and sign.</span> User agreement, terms and privacy policies.</span>
            <Link href="/policies" className="rounded-lg border border-warning/50 px-3 py-1.5 font-semibold text-warning transition hover:bg-warning/10">Open policies</Link>
          </aside>
        )}
        {pendingMemos > 0 && (
          <aside aria-label="Memos and disciplinary reminder" className="print:hidden flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-sm sm:px-8">
            <span>
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                {pendingMemos} HR {pendingMemos === 1 ? "memo / notice" : "memos / notices"} awaiting your signature or written explanation.
              </span>{" "}
              Review and sign with R.A. 8792 legal consent.
            </span>
            <Link href="/profile?tab=memos" className="rounded-lg border border-amber-500/50 px-3 py-1.5 font-semibold text-amber-800 dark:text-amber-200 transition hover:bg-amber-500/15">
              Open Memos &amp; Discipline
            </Link>
          </aside>
        )}
        <main className="flex-1 px-4 py-6 sm:px-8">{children}</main>
        <AutoRefresh />
        <CallManager />
      </div>
    </div>
  );
}
