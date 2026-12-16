---
name: hrms-completeness
description: Maps this HRMS against a complete enterprise HR suite and lists only the real gaps. Use when the user asks what to build next, whether the HRMS is complete, or which module is missing.
---

# HRMS completeness

This app already has: org and positions, employees and employment history, separation status, DTR and schedules, leave, overtime, Philippine statutory payroll, payslips, BIR 2316, holidays, cash advances, incentives, recruitment, exams, PDS, contracts, documents, policies, handbook, performance, learning, HR requests (including offboarding), announcements, analytics, chat, live location, ID cards, disciplinary actions, roles, audit log, WorkSync boards.

Do not rebuild those.

Build next, in this order, only when the user asks for a module:

1. **MFA for admin and payroll roles.** Highest security gap.
2. **Session revoke on login** for other devices, matching `deleteOtherSessions`.
3. **Tenant isolation review.** One query helper that always takes `organizationId`. Then RLS if Postgres can enforce it.
4. **Bank disbursement file** from finalized payslips only. Never from draft math.
5. **Benefits enrollment** (HMO, dependents). Incentives are not benefits.
6. **Biometric punch import** as an integration with validation, idempotency, and an audit row. Devices are untrusted.
7. **Retention and access request** for the Data Privacy Act. Configurable periods, not hardcoded statutes.
8. **Succession and workforce plan.** Only after headcount history is trustworthy.

A completeness answer is two lists: already shipped (with a model or route), and the next gap from the list above. Do not invent a module that has no file.
