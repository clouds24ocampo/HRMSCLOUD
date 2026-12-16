---
name: token-budget
description: Cuts wasted tokens and time on coding tasks. Use on every implementation, debug, review, or exploration. Stops broad dumps, repeated failed fixes, and extra work after the check passes.
---

# Token budget

Default path: **1 locate, 1 read, 1 edit, 1 verify.** Add a step only when you can name what it answers.

1. If `graphify-out/graph.json` exists, run `graphify query "<question>"` before grep. Otherwise grep one symbol, then read that line range.
2. Do not open a file over 200 lines whole. Read the function.
3. Do not spawn a subagent for a lookup grep can answer.
4. Do not restate the plan, scan unrelated modules, or add docs, refactors, or dependencies the user did not ask for.
5. If the same error happens twice, change approach. Do not loop.
6. Reply with the result first. Short prose.
7. Never put secrets, payroll amounts, government IDs, or passwords into a prompt that leaves the machine.

Done means the one relevant check passed (typecheck, the touched test, or the clicked UI flow). Then stop.
