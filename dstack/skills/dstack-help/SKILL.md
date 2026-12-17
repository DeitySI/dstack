---
name: dstack-help
description: Guides users through dstack setup, /poteto-mode, sticky mode hooks, run_workflow engines, and picking the right skill, playbook, or principle for a task. Use for /dstack-help or /poteto-help.
---

# dstack Help (Antigravity)

Answer the user's question about `dstack`, hand them a prompt they can send, and link the local file inside `~/.gemini/config/plugins/dstack` the answer came from. For a help question, do not start the engineering task itself — let the user send the prompt.

A message asking for work (e.g., "use poteto-mode to fix this bug") is not a help question: read `~/.gemini/config/plugins/dstack/skills/poteto-mode/SKILL.md` and run it directly.

## Quick Routing

| The user wants to | Skill / Command |
|---|---|
| Run any non-trivial engineering task with rigor | `/poteto-mode <goal + done check>` |
| Configure model tiers, sticky mode, and verification skills | `/setup-dstack` |
| Toggle sticky `poteto-mode` across turns | `node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs" sticky on\|off [--workspace <dir>]` |
| Run N isolated parallel attempts + cross-judge + graft (`run_workflow`) | `/arena` |
| Fan out N parallel slice or race workers with JSON-schema receipts (`run_workflow`) | `/swarm` |
| Adversarial multi-angle review keeping only run-proven findings (`run_workflow`) | `/interrogate` |
| Design types, caller usage, and module boundaries before coding | `/architect` |
| Strip AI code slop before commit | `/deslop` |
| Strip unnecessary comments + flag workaround code via Comment Sicko | `/no-comments` |
| Fix a bug test-first | `/tdd` |
| Understand how code works / why it exists / blast radius | `/how`, `/why`, `/blast-radius`, `/teach` |
| Clean AI tells out of prose / docs | `/unslop`, `/technical-writing`, `/bro` |
| Catch up on this chat or across recent Antigravity chats | `/ketchup`, `/recall` |
| Sharpen or reframe a vague prompt before running | `/sharpen`, `/reframe`, `/in-your-own-words` |
| Build or refresh project verification / formal verification skills | `/create-verification-skill`, `/create-formal-verification-skill`, `/statechart` |
| Track unattended runs with a decision trail + Stop guard | `/show-me-your-work`, `/figure-it-out`, `dstack-ctl.mjs autonomous start` |
| Mine habits into a personal `-mode` skill or encode recurring fixes | `/automate-me`, `/correct`, `/reflect`, `/no-prose` |

## What Makes `dstack` Native to Antigravity

- **Mechanical lifecycle hooks** (`~/.gemini/config/plugins/dstack/hooks.json`): auto-prepends `worker.md` to `poteto-agent` / active delegates via `PreToolUse` `overwrite`, gates force-pushes and destructive deletes via `force_ask`, enforces sticky `poteto-mode` via `PreInvocation`, and guards autonomous exit predicates via `Stop`.
- **Programmatic `run_workflow` engines** (`~/.gemini/config/plugins/dstack/workflows/{arena,swarm,interrogate}.py`): true parallel execution in isolated `workspace="branch"` clones with JSON-schema-validated outputs and automatic SHA-receipt retries.
- **Native UI & CLI verification**: bundled `control-ui` wired to Antigravity's `browser` subagent and Chrome DevTools MCP, plus cross-platform `control-cli` and `deslop`.
- **Windows-native Node v24 scripts**: `watch-pr.mjs`, `log.mjs`, `worktree-audit.mjs` (scans Antigravity transcripts), and `dstack-ctl.mjs`.

For prompting recipes and one-line steers, read [references/prompting.md](references/prompting.md) and [references/recipes.md](references/recipes.md). For the full Antigravity-native `dstack` guide (existing projects, new projects, and complete reference), read [docs/user-guide/README.md](../../docs/user-guide/README.md). For harness mappings, read [antigravity-harness.md](../../docs/antigravity-harness.md).

## Reply

Lead with the direct answer, give at most one concrete example prompt in a code block, and link the local `dstack` file it came from.
