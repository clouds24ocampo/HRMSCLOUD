import { Icon, ICON_INLINE } from "@/components/Icon";
import Link from "next/link";
import Image from "next/image";
import { SculptureHero } from "@/components/ui/liquid-sculpture-hero";
import { Spotlight } from "@/components/Spotlight";
import { Logo } from "@/components/Logo";
import { GetTheApp } from "@/components/GetTheApp";
import { CATEGORIES } from "@/lib/industries";
import { redirectIfSignedIn } from "@/lib/auth";
import { registrationOpen } from "@/lib/registration";
import { cookies } from "next/headers";
import { THEME_COOKIE, themeFromCookie } from "@/lib/theme-mode";

const STEPS = [
  { t: "Choose your industry", d: "Ten categories, from local governments to call centers." },
  { t: "Set your size", d: "From under 20 people to over 1,000." },
  { t: "Create your account", d: "You become the Super Admin of your organization." },
];

export default async function Landing() {
  await redirectIfSignedIn();
  const open = await registrationOpen();
  const mode = themeFromCookie((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <div className="min-h-dvh bg-bg text-ink">
      <SculptureHero
        theme={mode === "day" ? "light" : "dark"}
        darkBackground="#111110"
        src="/hero/sculpture-light.webp"
        darkSrc="/hero/sculpture-dark.webp"
        mobileSrc="/hero/sculpture-light-mobile.webp"
        mobileDarkSrc="/hero/sculpture-dark-mobile.webp"
        imageAlt="Abstract sculpture of interwoven metallic filaments and particles"
        brand={<span className="inline-flex items-center gap-2"><Logo className="h-6 w-6" /> Quantum Cloud H.R.M.S.</span>}
        navLinks={[
          { label: "Time stamp", href: "/login?stamp=1" },
          { label: "How it works", href: "/how-it-works" },
          { label: "Download", href: "#download" },
          { label: "Industries", href: "#industries" },
          { label: "Careers", href: "/careers" },
          { label: "Presentation", href: "/presentation" },
        ]}
        navCta={{ label: "Sign in", href: "/login" }}
        eyebrow="Attendance · Payroll · Projects"
        headline={"Your whole team,\nin one clear place."}
        headlineAccent="in one clear place."
        body="Time stamps, schedules, payroll and project boards for your whole organization. Accurate to the minute, and ready on any phone."
        primaryCta={open ? { label: "Register your organization", href: "/register" } : { label: "Sign in to workspace", href: "/login" }}
        secondaryCta={open ? { label: "I already have an account", href: "/login" } : { label: "Time stamp", href: "/login?stamp=1" }}
        hint="Move across the form"
        hintTouch="Touch the form"
      />

      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
        <Link href="/how-it-works" className="group flex flex-col items-start gap-6 overflow-hidden rounded-2xl border border-line bg-surface p-6 transition hover:border-brand sm:p-8 md:flex-row md:items-center">
          <span className="md:w-2/5">
            <span className="block font-headline text-2xl font-medium">See the whole system before you sign up</span>
            <span className="mt-3 block text-muted">A playing tour of every screen, on a computer or a phone.</span>
            <span className="mt-5 inline-flex min-h-11 items-center rounded-full bg-brand px-6 font-semibold text-brand-ink">Play the tour</span>
          </span>
          <Image src="/tour/payroll-desktop.jpg" alt="The payroll screen" width={1600} height={1000} unoptimized className="w-full rounded-xl border border-line transition duration-500 group-hover:scale-[1.02] md:w-3/5" />
        </Link>
      </section>

      <GetTheApp />

      {open && (
      <section id="how" className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="font-headline text-2xl font-medium tracking-tight sm:text-3xl">How registration works</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.t}>
              <Spotlight className="h-full p-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-brand/40 text-sm font-semibold text-brand">
                  {i + 1}
                </span>
                <p className="mt-5 text-lg font-semibold">{s.t}</p>
                <p className="mt-1 text-muted">{s.d}</p>
              </Spotlight>
            </li>
          ))}
        </ol>
      </section>
      )}

      <section id="industries" className="mx-auto max-w-6xl px-6 pb-20 pt-20">
        <h2 className="font-headline text-2xl font-medium tracking-tight sm:text-3xl">Made for organizations like yours</h2>
        <ul className="mt-8 flex flex-wrap gap-2.5">
          {CATEGORIES.map((c) => (
            <li
              key={c.key}
              className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm text-ink"
            >
              <Icon name={c.icon} className={ICON_INLINE} /> {c.name}
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center">
          <p className="text-sm text-muted">&copy; {new Date().getFullYear()} Quantum Cloud H.R.M.S.</p>
          <Link href="/presentation" className="text-sm font-medium text-brand hover:underline">View the presentation</Link>
          <Link href={open ? "/register" : "/login"} className="text-sm font-medium text-brand hover:underline">
            {open ? "Register your organization" : "Sign in"}
          </Link>
        </div>
      </footer>
    </div>
  );
}
