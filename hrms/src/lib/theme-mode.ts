export type ThemeMode = "day" | "night";

export const THEME_COOKIE = "hrms-theme";

export function themeFromCookie(value: string | undefined): ThemeMode {
  return value === "day" ? "day" : "night";
}
