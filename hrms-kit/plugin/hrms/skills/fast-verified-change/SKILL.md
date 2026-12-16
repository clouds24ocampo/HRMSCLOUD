---
name: fast-verified-change
description: Ships the smallest correct HRMS change and verifies it before stopping. Use when implementing or fixing anything in hrms/.
---

# Fast verified change

1. Name the business rule in one sentence (who can do it, what must stay historical).
2. Find the existing function that already does the closest thing. Extend it. Do not add a second payroll or permission path.
3. Edit only the lines the rule needs. Match the surrounding style.
4. Verify:
   - Logic or API: `npm run typecheck` is too broad if a single test exists. Run that test from `hrms/`.
   - UI: exercise the changed click path in the browser, including the empty or denied state if you touched it.
5. Report: files changed, check command and result, security effect (none, or what access changed).

Do not say fixed until that check actually passed.
