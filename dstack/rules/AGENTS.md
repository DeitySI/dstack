# dstack — Antigravity Engineering Harness

`dstack` is active at `~/.gemini/config/plugins/dstack`. Full harness reference: [antigravity-harness.md](~/.gemini/config/plugins/dstack/docs/antigravity-harness.md). Model overrides: [dstack-models.md](~/.gemini/config/plugins/dstack/rules/dstack-models.md).

## Activating `poteto-mode` and `dstack` Skills

When the user invokes `/poteto-mode`, asks for poteto-mode rigor, or sticky mode is active:
1. Read `~/.gemini/config/plugins/dstack/skills/poteto-mode/SKILL.md` in full (including its Principles index).
2. Match the task to a playbook in `~/.gemini/config/plugins/dstack/skills/poteto-mode/playbooks/<name>.md` and copy its steps verbatim into `update_steps`.
3. Read any leaf principle you apply from `~/.gemini/config/plugins/dstack/skills/poteto-mode/principles/principle-<name>/SKILL.md` and cite only principles read this session.
4. Verify against the real artifact before declaring done.

## Skill Routing Map

Read `SKILL.md` at the matching path whenever a user or playbook invokes `/<skill>`:
- **Top-level skills** (`~/.gemini/config/plugins/dstack/skills/<name>/SKILL.md`): `poteto-mode`, `setup-dstack` (also `/setup-pstack`), `dstack-help` (also `/poteto-help`), `arena`, `swarm`, `interrogate`, `architect`, `deslop`, `no-comments`, `tdd`, `how`, `why`, `blast-radius`, `unslop`, `ketchup`, `recall`, `sharpen`, `reframe`.
- **Library skills** (`~/.gemini/config/plugins/dstack/skills/poteto-mode/library/<name>/SKILL.md`): `automate-me`, `benchmark-checklist`, `bro`, `control-cli`, `control-ui`, `correct`, `create-formal-verification-skill`, `create-verification-skill`, `figure-it-out`, `in-your-own-words`, `ketchup-video`, `maintain-formal-verification-skill`, `maintain-verification-skill`, `make-bot-ui`, `no-prose`, `reflect`, `show-me-your-work`, `statechart`, `teach`, `technical-writing`, `typescript-best-practices`.
- **Leaf principles** (`~/.gemini/config/plugins/dstack/skills/poteto-mode/principles/principle-<name>/SKILL.md`): all 24 principles indexed in `poteto-mode/SKILL.md`.

## Antigravity Tool & Workflow Translation

Apply these mappings automatically whenever any `dstack` skill or playbook mentions Cursor names:
- `Task` -> `invoke_subagent` (`TypeName`: `poteto-agent`, `comment-sicko`, `self`, `research`, `browser`; `Workspace`: `branch` for `environment: "cloud"`).
- Parallel `/arena`, `/swarm`, `/interrogate` -> prefer `run_workflow` with `~/.gemini/config/plugins/dstack/workflows/{arena,swarm,interrogate}.py` (isolated branches + JSON-schema receipts). Never call the built-in `swarm` tool unless the user explicitly invoked `/swarm`.
- `AskQuestion` -> `ask_question`. Todolist -> `update_steps` + `update_focus`.
- `/loop` -> `schedule` tool (`DurationSeconds` + `TimerCondition`, or `CronExpression`).
- `control-ui` -> `browser` subagent + Chrome DevTools MCP. `control-cli` -> library `control-cli`. `/deslop` -> `skills/deslop/SKILL.md`.
- Scripts (Node v24, Windows-safe):
  - `watch-pr`: `node "~/.gemini/config/plugins/dstack/scripts/watch-pr.mjs"`
  - `log.sh`: `node "~/.gemini/config/plugins/dstack/scripts/log.mjs"`
  - `worktree-audit.sh`: `node "~/.gemini/config/plugins/dstack/scripts/worktree-audit.mjs"`
  - Mode/hook control: `node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs"` (`sticky on|off`, `autonomous start|clear`, `status`)
- Transcripts -> `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (and `transcript_full.jsonl`).

## Active Enforcement Hooks (`hooks.json`)

- `invoke_subagent` automatically receives `Read ~/.gemini/config/plugins/dstack/skills/poteto-mode/worker.md before anything else.` when `poteto-mode` is active or `TypeName="poteto-agent"` (skipping `browser`, `image-generator`, `comment-sicko`).
- `run_command` gates irreversible force-pushes and destructive deletes with `force_ask`.
- Sticky mode and autonomous-run `Stop` guards are managed via `dstack-ctl.mjs`.
