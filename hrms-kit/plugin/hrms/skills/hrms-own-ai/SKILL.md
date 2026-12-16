---
name: hrms-own-ai
description: Runs the user's own HRMS AI through the local JAMAI governed model and the hrms-lead agent. Use when the user says "my AI", "our AI", "ask our model", or wants a private answer about employee or payroll data.
---

# Your HRMS AI

This is a governed assistant, not a model trained in this repo. Two parts:

- **hrms-lead** does the code work in this project.
- **JAMAI** (`jamai_ask`) is the private model route. `CONFIDENTIAL`, `INTERNAL`, and `RESTRICTED` stay on local Ollama. Only `PUBLIC` may leave the machine.

## Classification

| Data | Classification |
| --- | --- |
| How a module works, with no employee rows | INTERNAL |
| Org structure, role names, non-salary config | CONFIDENTIAL |
| Pay, TIN, government IDs, medical, disciplinary, passwords, session tokens | RESTRICTED |
| Public labor-law explainers with no company data | PUBLIC |

Default is `CONFIDENTIAL`. If the prompt contains a real employee, payslip, or ID, use `RESTRICTED`.

## Call

`jamai_ask` with `prompt`, `classification`, and `agent_id` when a specialist helps (`qcc-code-auditor` for a security read, `qcc-ai-engineer` for a model question). Do not override `model` unless the user names one.

Never put a password, token, or connection string in the prompt.

## What this AI will not do

It will not call the system perfectly secure. It will not train a new foundation model in a chat turn. It will not send restricted HR data to a public API. Training your own base model is a separate project (data rights, GPUs, evals). Ask before starting that.
