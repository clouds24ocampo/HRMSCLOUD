---
description: Evidence-only HRMS security and completeness gate. Does not edit files.
argument-hint: security | gaps | both
---

Run the HRMS gate for **$ARGUMENTS**. If empty, run both.

Read `hrms-security-gate` and `hrms-completeness`. Do not edit files. Do not install packages.

For each check, status is **Done**, **Gap**, or **Unverified**. Done requires a path you opened this turn. Finish with blockers first.
