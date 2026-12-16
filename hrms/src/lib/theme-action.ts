"use server";

import { cookies } from "next/headers";
import { THEME_COOKIE, themeFromCookie } from "@/lib/theme-mode";

export async function setThemeMode(formData: FormData) {
  const mode = themeFromCookie(String(formData.get("mode") ?? ""));
  (await cookies()).set(THEME_COOKIE, mode, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}
