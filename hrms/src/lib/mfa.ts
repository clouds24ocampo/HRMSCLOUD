// Admin and payroll accounts must pass an authenticator code. A demoted account that already enrolled stays on it.
export function needsMfa(perms: ReadonlySet<string>, totpEnabled = false): boolean {
  return totpEnabled || perms.has("payroll.manage") || perms.has("access.manage");
}

export function mfaPending(user: { perms: ReadonlySet<string>; totpEnabled: boolean; mfaVerified: boolean }): boolean {
  return needsMfa(user.perms, user.totpEnabled) && !user.mfaVerified;
}
