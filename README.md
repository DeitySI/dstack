# dstack

An Antigravity-native engineering workflow plugin built by **[@DeitySI](https://github.com/DeitySI)**, adapted and upgraded from **[`pstack`](https://github.com/cursor/plugins/tree/main/pstack)** by **Lauren Tan ([@poteto](https://x.com/poteto))**.

> **Credits & Attribution**
>
> `dstack` stands on the shoulders of **`pstack`** and **`poteto-mode`**, created by **Lauren Tan ([@poteto](https://x.com/poteto))** in [`cursor/plugins/pstack`](https://github.com/cursor/plugins/tree/main/pstack) (MIT License), along with companion ideas (`deslop`, `control-ui`, `control-cli`) from [`cursor/plugins/cursor-team-kit`](https://github.com/cursor/plugins/tree/main/cursor-team-kit). All 22 playbooks, 24 engineering principles, `poteto-mode`, `poteto-agent`, `comment-sicko`, and the core workflow philosophy come from poteto's `pstack`.

## What `dstack` Adds for Google Antigravity

- **Mechanical lifecycle hooks (`hooks.json` + `dstack-hook.mjs`):**
  - `PreToolUse` (`invoke_subagent`) auto-prepends `Read .../worker.md before anything else.` via Antigravity's `overwrite` contract.
  - `PreToolUse` (`run_command`) gates irreversible force-pushes and destructive deletes with `decision: "force_ask"`.
  - `SessionStart` + debounced `PreInvocation` power toggleable sticky `poteto-mode` (`dstack-ctl.mjs sticky on|off`).
  - `Stop` guards armed `autonomous-run` exit predicates (with `continuationActive` and max-continuation safety).
- **Programmatic `run_workflow` parallel engines (`workflows/`):** `arena.py`, `swarm.py`, and `interrogate.py` run isolated `workspace="branch"` fan-outs with strict JSON-schema receipts and automatic single retries on missing SHAs.
- **Native verification companions:** bundled `deslop`, Antigravity `control-ui` (`browser` subagent + Chrome DevTools MCP), and cross-platform `control-cli`.
- **Zero-dependency Node v24 scripts (`scripts/`):** `watch-pr.mjs`, `log.mjs`, `worktree-audit.mjs` (scans Antigravity `transcript.jsonl` logs), and `dstack-ctl.mjs` — no Bun, Bash, or `jq` required on Windows.
- **Compact skill catalog layout:** 18 direct-entry top-level skills in `skills/`, with all 24 leaf principles under `skills/poteto-mode/principles/` and 21 secondary skills under `skills/poteto-mode/library/` so Antigravity's skill budget stays clean.

## User Guide

Start with [`docs/README.md`](./docs/README.md) for the complete Antigravity-native guide:

- [How `dstack` works](./docs/how-dstack-works.md) — `poteto-mode`, hooks, `run_workflow` engines, subagents, and Antigravity model tiers.
- [Using `dstack` in an existing project](./docs/existing-project.md) — onboarding, bug fixes, features, refactoring, PR babysitting, and overnight runs with copyable prompts.
- [Using `dstack` in a new project](./docs/new-project.md) — going from a rough idea to a designed, verified, and shipped v1.
- [Complete `dstack` reference](./docs/reference.md) — all 18 top-level skills, 21 library skills, 22 playbooks, 24 principles, subagents, hooks, workflows, and scripts with examples.

## Repository Layout

- [`docs/`](./docs/) — Antigravity-native `dstack` user guide and complete reference (verified by `scripts/verify-guide.mjs`).
- [`dstack-src/`](./dstack-src/) — Antigravity-native harness adapter, lifecycle hooks, `run_workflow` Python engines, Node v24 scripts, rules, subagents, and companion skills.
- [`scripts/generate-dstack.mjs`](./scripts/generate-dstack.mjs) — Deterministic generator compiling upstream `cursor-plugins/pstack` + `dstack-src/` + `docs/` into `./dstack/` and `~/.gemini/config/plugins/dstack/`.
- [`dstack/`](./dstack/) — Generated ready-to-install Antigravity plugin bundle.

## Install in Antigravity

Copy [`dstack/`](./dstack/) to `~/.gemini/config/plugins/dstack/` (or clone this repo alongside `cursor/plugins` and run the generator):

```powershell
git clone --depth 1 https://github.com/cursor/plugins.git cursor-plugins
node scripts/generate-dstack.mjs
```

## Updating from Upstream `pstack`

```powershell
git -C cursor-plugins pull --ff-only
node scripts/generate-dstack.mjs
```

Regenerating preserves your `~/.gemini/config/plugins/dstack/rules/dstack-models.md` and sticky-mode state (`.state/`).

## Useful Commands

```powershell
# Check dstack status (sticky mode, model config, gh auth)
node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\dstack-ctl.mjs" status

# Keep poteto-mode sticky across turns (global or per-workspace)
node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\dstack-ctl.mjs" sticky on
node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\dstack-ctl.mjs" sticky on --workspace .
node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\dstack-ctl.mjs" sticky off
```

## License

MIT License — see [`dstack/LICENSE`](./dstack/LICENSE). Derived from [`cursor/plugins/pstack`](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan ([@poteto](https://x.com/poteto)).
