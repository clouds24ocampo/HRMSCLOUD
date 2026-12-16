import { can, canAccessPath } from "@/lib/permissions";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { mfaPending } from "@/lib/mfa";
import { MENU, MOBILE_PRIMARY } from "@/lib/menu";
import { Nav } from "@/components/Nav";
import { AutoRefresh } from "@/components/AutoRefresh";
import { HeaderBadges } from "@/components/HeaderBadges";
import { NavigationProgress } from "@/components/NavigationProgress";
import { CallManager } from "@/components/CallManager";
import { unreadMessages } from "@/lib/chat";
import { logout } from "@/app/login/actions";
import { prisma } from "@/lib/prisma";
import { load201 } from "@/lib/documents";
import { missing201 } from "@/lib/file201";
import { ensurePolicies, unsignedPolicies } from "@/lib/policies";
import { getOrgSettings } from "@/lib/settings";
import { dayKey, keyOfDbDate } from "@/lib/time";
import { birthdayInfo } from "@/lib/birthday";
import { BirthdayGreeting } from "@/components/BirthdayGreeting";
import { LanguageProvider, LanguageToggleButton } from "@/components/LanguageProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cookies } from "next/headers";
import { THEME_COOKIE, themeFromCookie } from "@/lib/theme-mode";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password");
  if (mfaPending(user)) redirect("/mfa");
  // Everything the page frame needs is asked for together. The old version asked one thing after another (about a dozen
  // round trips in a row) before the page itself could even start, on every visit.
  const [unread, orgSettings, me, unreadChat] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, organizationId: user.organizationId, readAt: null } }),
    getOrgSettings(user.organizationId),
    prisma.employee.findUnique({ where: { userId: user.id }, select: { id: true, firstName: true, birthDate: true } }),
    unreadMessages(user.id),
    ensurePolicies(user.organization.id, user.organization.name),
  ]);
  // The 201 file is mandatory for employees: until every required document is in, a reminder sits on every page.
  const emp = can(user, "documents.manage") ? null : me;
  const [missing, toSign, pendingMemos] = await Promise.all([
    emp && canAccessPath(user.role.key, user.perms, "/documents")
      ? load201(user.organizationId, [emp.id]).then((m) => missing201(m.get(emp.id)?.keys() ?? []).length)
      : 0,
    // Policies to sign: the same reminder, for everyone with an employee profile (HR signs too).
    me ? unsignedPolicies(user.organizationId, me.id).then((r) => r.length) : 0,
    me
      ? prisma.disciplinaryAction.count({ where: { organizationId: user.organizationId, employeeId: me.id, status: { in: ["SERVED", "APPROVED_BY_UPLINE"] } } })
      : 0,
  ]);
  const mode = themeFromCookie((await cookies()).get(THEME_COOKIE)?.value);
  const today = dayKey(new Date(), orgSettings.timezone);
  const myBirthday = me?.birthDate ? birthdayInfo(keyOfDbDate(me.birthDate), today) : null;
  const groups = MENU.map((g) => ({ ...g, items: g.items.filter((i) => canAccessPath(user.role.key, user.perms, i.href)) })).filter((g) => g.items.length);
  const mobilePrimary = canAccessPath(user.role.key, user.perms, "/leave") ? MOBILE_PRIMARY : ["/dashboard", "/dtr", "/schedule", "/payslips"];

  return (
    <LanguageProvider>
    <div data-app-chrome className="flex min-h-dvh">
      <Nav groups={groups} primary={mobilePrimary} companyName={user.organization.name} />
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0">
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-8">
          <div className="min-w-0">
            <Link href="/profile" className="block truncate font-semibold hover:text-brand hover:underline transition-colors" title="My profile">{user.name}</Link>
            <p className="truncate text-xs text-muted">{user.organization.name} · {user.role.name}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle place="header" mode={mode} />
            <LanguageToggleButton />
            <HeaderBadges key={`${unread}-${unreadChat}`} unread={unread} chat={unreadChat} />
            <Link href="/change-password" className="hidden min-h-11 items-center rounded-lg border border-line px-3 text-xs font-semibold text-muted transition-colors hover:border-line-strong hover:text-ink sm:inline-flex">
              Change password
            </Link>
            <form action={logout}>
              <button className="min-h-11 whitespace-nowrap rounded-lg border border-line px-3 text-xs font-semibold text-ink transition-colors hover:border-line-strong">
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
            <Link href="/documents#file201" className="inline-flex min-h-11 items-center rounded-lg bg-danger px-3 font-semibold text-bg">Upload now</Link>
          </aside>
        )}
        {toSign > 0 && (
          <aside aria-label="Policies reminder" className="print:hidden flex flex-wrap items-center justify-between gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2.5 text-sm sm:px-8">
            <span><span className="font-semibold text-warning">{toSign} {toSign === 1 ? "policy" : "policies"} to read and sign.</span> User agreement, terms and privacy policies.</span>
            <Link href="/policies" className="inline-flex min-h-11 items-center rounded-lg border border-warning/50 px-3 font-semibold text-warning transition hover:bg-warning/10">Open policies</Link>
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
            <Link href="/profile?tab=memos" className="inline-flex min-h-11 items-center rounded-lg border border-amber-500/50 px-3 font-semibold text-amber-800 dark:text-amber-200 transition hover:bg-amber-500/15">
              Open Memos &amp; Discipline
            </Link>
          </aside>
        )}
        <main className="flex-1 px-4 py-6 transition-opacity duration-150 sm:px-8">{children}</main>
        <AutoRefresh />
        <NavigationProgress />
        <CallManager />
      </div>
    </div>
    </LanguageProvider>
  );
}
