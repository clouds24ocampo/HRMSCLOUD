---
name: hrms-security-gate
description: Security gate for this HRMS before auth, payroll, employee PII, documents, chat, or location changes. Use when the user asks for a security check or a feature touches those areas.
---

# HRMS security gate

Controls already in this repo. Do not rebuild them.

- Session: random token, only `sha256` stored (`hrms/src/lib/session.ts`). Cookie `PHPSESSID` is httpOnly, SameSite=lax, secure when production (`hrms/src/lib/auth.ts`).
- Passwords: bcrypt cost 12, dummy hash on miss, account lock, `mustChangePassword`.
- Access: `requireUser` then `requirePerm`. Org id comes from the session user, never from the client body.
- Payroll: period moves draft → approved → finalized. Fixes to a finalized period go to the next period (`PayrollAdjustment`).
- CI: `hrms` lint, vitest, `npm audit --audit-level=high`.

Before editing, confirm all of these:

1. The action calls `requirePerm` with the specific permission. Hiding a link is not enough.
2. Every query is scoped to `organizationId` from the signed-in user.
3. Writes of salary, status, role, or document access append an audit event (who, what, when, before, after).
4. Zod (or the existing parser) validates input. No raw SQL from strings.
5. A denied user and a user in another company both fail. Add or update that test when the action is new.
6. Location and time are recorded only from an explicit employee action.

Known gaps. Do not pretend they are solved:

- No MFA / WebAuthn.
- No Postgres row-level security. Tenant isolation is application code.
- Login creates a session and does not revoke older sessions. Password change does (`deleteOtherSessions`).
- No SSO.

Restricted data (payroll lines, TIN, government IDs, medical, disciplinary, password hashes) stays on this machine. Do not send it to a public model.

A gate report is a table: check | Done / Gap / Unverified | file you opened. Done without an opened file is not allowed.
