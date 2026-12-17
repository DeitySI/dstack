# dstack

`dstack` is an Antigravity-native engineering workflow plugin by [@DeitySI](https://github.com/DeitySI), adapted from [`pstack`](https://github.com/cursor/plugins/tree/main/pstack) (v0.15.51) by **Lauren Tan ([@poteto](https://x.com/poteto))** and upgraded for Antigravity's native lifecycle hooks, `run_workflow` parallel engines, browser/CDP verification, scheduling, and cross-platform Node v24 scripts.

## Credits

All credit for `pstack`, `poteto-mode`, the 22 playbooks, 24 principles, `poteto-agent`, and `comment-sicko` goes to **Lauren Tan ([@poteto](https://x.com/poteto))** and [`cursor/plugins/pstack`](https://github.com/cursor/plugins/tree/main/pstack) (MIT License).

## Quick Start

1. Run `/setup-dstack` to pick your model tier budget, toggle sticky `poteto-mode`, and optionally generate a project verification skill.
2. Invoke `/poteto-mode <goal + done check>` on any non-trivial engineering task.
3. Use `/dstack-help` anytime to pick the right skill, playbook, or principle.

## Native Antigravity Upgrades

- **Lifecycle hooks (`hooks.json`):** auto-injects `worker.md` on `invoke_subagent` via `overwrite`, gates irreversible force-pushes/deletes with `force_ask`, supports sticky `poteto-mode` across turns (`dstack-ctl.mjs sticky on|off`), and guards autonomous exit predicates via `Stop`.
- **Parallel workflow engines (`workflows/`):** `arena.py`, `swarm.py`, and `interrogate.py` run isolated `workspace="branch"` fan-out via `run_workflow` with JSON-schema-validated outputs and automatic SHA-receipt retries.
- **Bundled verification & cleanup companions:** `deslop`, `control-ui` (`browser` subagent + Chrome DevTools MCP), and cross-platform `control-cli`.
- **Pure Node v24 Windows-safe scripts (`scripts/`):** `watch-pr.mjs`, `log.mjs`, `worktree-audit.mjs` (reads Antigravity transcripts), and `dstack-ctl.mjs`.
- **Compact skill catalog:** 18 direct-entry skills in `skills/`, with 24 leaf principles under `skills/poteto-mode/principles/` and 21 secondary skills under `skills/poteto-mode/library/`.

See [docs/user-guide/README.md](docs/user-guide/README.md) for the complete user guide and [docs/antigravity-harness.md](docs/antigravity-harness.md) for the harness reference.
