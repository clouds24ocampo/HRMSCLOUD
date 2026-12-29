import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Cinzel } from "next/font/google";
import "./globals.css";
import { cookies } from "next/headers";
import { JamaiTeamConnector } from "@/components/JamaiTeamConnector";
import { InstallApp } from "@/components/InstallApp";
import { ThemeToggle } from "@/components/ThemeToggle";
import { THEME_COOKIE, themeFromCookie } from "@/lib/theme-mode";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const cinzel = Cinzel({
  variable: "--font-display",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050816",
};

export const metadata: Metadata = {
  title: "Quantum Cloud H.R.M.S.",
  description: "Human resources management system",
  applicationName: "Quantum Cloud H.R.M.S.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Quantum Cloud H.R.M.S.", statusBarStyle: "black-translucent" },
  // Wrong-stack decoy, see src/lib/decoy.ts.
  generator: "WordPress 6.4.2",
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const mode = themeFromCookie((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html
      lang="en"
      data-theme="qcc"
      data-mode={mode}
      className={`${geistSans.variable} ${geistMono.variable} ${cinzel.variable} h-full antialiased`}
    >
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <ThemeToggle place="float" mode={mode} />
        <InstallApp />
        <JamaiTeamConnector />
      </body>
    </html>
  );
}
