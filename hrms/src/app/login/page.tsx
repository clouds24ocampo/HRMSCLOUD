import Link from "next/link";
import { LoginShell } from "./LoginShell";
import { SculptureHero } from "@/components/ui/liquid-sculpture-hero";
import { Logo } from "@/components/Logo";
import { redirectIfSignedIn } from "@/lib/auth";
import { registrationOpen } from "@/lib/registration";
import { cookies } from "next/headers";
import { THEME_COOKIE, themeFromCookie } from "@/lib/theme-mode";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ stamp?: string }> }) {
  await redirectIfSignedIn();
  const open = await registrationOpen();
  const mode = themeFromCookie((await cookies()).get(THEME_COOKIE)?.value);
  const { stamp } = await searchParams; // /login?stamp=1 opens on the time stamp tab: a handy phone shortcut
  return (
    <LoginShell
      startOnStamp={stamp === "1"}
      top={
        <>
          <Link href="/" className="mb-10 flex items-center gap-2 font-headline text-lg font-medium text-brand">
            <Logo className="h-6 w-6" /> Quantum Cloud H.R.M.S.
          </Link>
          <h1 className="text-3xl font-semibold">Welcome back</h1>
          <p className="mt-2 mb-6 text-muted">Sign in to your HR workspace, or just time stamp.</p>
        </>
      }
      bottom={
        <>
          <p className="mt-4 text-center text-xs text-muted">Employees: use the email and temporary password from your administrator.</p>
          <p className="mt-2 text-center text-xs text-muted">Looking for a job? <Link href="/careers" className="font-semibold text-brand underline">See open positions</Link></p>
          {open && (
            <p className="mt-6 text-center text-sm text-muted">
              New here?{" "}
              <Link href="/register" className="font-semibold text-brand hover:underline">
                Register your organization
              </Link>
            </p>
          )}
        </>
      }
      hero={
        <SculptureHero
          theme={mode === "day" ? "light" : "dark"}
          themeToggle={false}
          height="100%"
          darkBackground="#050816"
          src="/hero/sculpture-light.webp"
          darkSrc="/hero/sculpture-dark.webp"
          mobileSrc="/hero/sculpture-light-mobile.webp"
          mobileDarkSrc="/hero/sculpture-dark-mobile.webp"
          headingFont="var(--font-display), Georgia, serif"
          brand="Quantum Cloud H.R.M.S."
          brandHref="/"
          navLinks={[]}
          navCta={{ label: "Back to home", href: "/" }}
          eyebrow="Sign in or time stamp"
          headline={"People first.\nEverything else follows."}
                    body=""
          primaryCta={null}
          secondaryCta={null}
          hint="Move across the form"
          hintTouch="Touch the form"
        />
      }
    />
  );
}
