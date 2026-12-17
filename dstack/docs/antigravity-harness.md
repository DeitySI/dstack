# dstack in Antigravity

`dstack` is an Antigravity-native engineering workflow plugin derived from `pstack` (`cursor/plugins/pstack`) and upgraded with Antigravity's native hooks, `run_workflow` parallel engines, browser/CDP verification, scheduling, and cross-platform Node v24 tooling.

`<DSTACK_ROOT>` is the installed plugin root (`~/.gemini/config/plugins/dstack`). Read files from `<DSTACK_ROOT>` directly; never fetch them from GitHub.

## Tool Mapping

| Upstream Cursor Term | Antigravity Native Equivalent |
| --- | --- |
| `Task` (single delegate) | `invoke_subagent` (`TypeName="poteto-agent"`, `"comment-sicko"`, `"self"`, `"research"`, or `"browser"`). |
| `Task` (parallel fan-out / bakeoff / adversarial review) | `run_workflow` using `<DSTACK_ROOT>/workflows/{arena,swarm,interrogate}.py` for isolated `workspace="branch"` execution with JSON-schema receipts. |
| `AskQuestion` | `ask_question` (put `(Recommended)` first; omit `'Other'`, the UI adds it). |
| Open todolist / copy playbook steps | `update_steps` (copy playbook steps verbatim as checklist items) + `update_focus` for live sub-phase status. |
| `Read` / `Write` / `Edit` | `read_file` / `write_file` / `edit_file`. |
| `Bash` / `Grep` / `Glob` | `run_command` (on Windows PowerShell 5.1, use `;` not `&&`, and PowerShell cmdlets like `Select-String` / `Get-ChildItem`). |
| Run another skill (`/name` or "the **name** skill") | `read_file` the skill's `SKILL.md` inside `<DSTACK_ROOT>/skills/<name>/SKILL.md` (core skills), `<DSTACK_ROOT>/skills/poteto-mode/library/<name>/SKILL.md` (secondary skills), or `<DSTACK_ROOT>/skills/poteto-mode/principles/principle-<name>/SKILL.md` (leaf principles). |
| `/loop` | `schedule` (`DurationSeconds` + `TimerCondition` for event wakeup, or `CronExpression` for heartbeat). Recommend `/goal` or `/schedule` when user wants hands-off long runs. |
| Cursor `control-ui` | `<DSTACK_ROOT>/skills/poteto-mode/library/control-ui/SKILL.md` -> Antigravity's built-in `browser` subagent + Chrome DevTools MCP (`chrome-devtools`, `a11y-debugging`, `debug-optimize-lcp`, `memory-leak-debugging`). |
| Cursor `control-cli` | `<DSTACK_ROOT>/skills/poteto-mode/library/control-cli/SKILL.md` (cross-platform PowerShell/Node/Python PTY + Unix tmux). |
| Cursor `/deslop` | `<DSTACK_ROOT>/skills/deslop/SKILL.md`. |
| Visual comparisons / diffs / catchups | Markdown Artifacts (Mermaid diagrams, `carousel` slides) and `generative_ui`. |

## Subagent Field Mapping

| Upstream Cursor Field | Antigravity Equivalent |
| --- | --- |
| `subagent_type: "poteto-agent"` | `TypeName="poteto-agent"` (installed at `<DSTACK_ROOT>/agents/poteto-agent.md`). |
| `subagent_type: "comment-sicko"` | `TypeName="comment-sicko"` (installed at `<DSTACK_ROOT>/agents/comment-sicko.md`). |
| `subagent_type: generalPurpose` | `TypeName="self"`. |
| `readonly: true` | `TypeName="research"` (enforced read-only sandbox). |
| `readonly: false` | `TypeName="self"` or `"poteto-agent"`. |
| `environment: "cloud"` | `Workspace="branch"` (isolated git clone) or `Workspace="share"`. In `run_workflow`, ephemeral branch workspaces are deleted on agent exit, so workers commit/push or return diffs/patches in their `finish` JSON payload. |
| `environment: "local"` | `Workspace="inherit"` (default). |
| `cloud_base_branch: <b>` | Instruct worker to `git checkout <b>` (or branch off `<b>`) first. |
| `run_in_background: true` | Default for `invoke_subagent` and `run_workflow`. Never poll in a loop; stop calling tools to wake reactively on completion. |
| `resume` | Prefer fresh `invoke_subagent` per `poteto-mode` rules; when resuming stateful work, use `send_message(Recipient=<conversationId>, Message=...)`. |
| `file_attachments` | Pass absolute paths in `Prompt` (for `browser` subagent, stage files under `<Artifact Directory Path>/browser_sandbox/{uploads,references}/`). |

## Model Tier Mapping

Antigravity's current models are **Gemini 4 Neon** (Low/Medium/High/XHigh), **Gemini 4 Carbon**, **Gemini 4 Hydrogen**, and **Orchestrator**. However, Antigravity's `invoke_subagent` and `run_workflow` tool schemas strictly accept four abstract tier enums: `"inherit"` (your active session flagship model), `"pro"`, `"flash"`, and `"flash_lite"`. Read `<DSTACK_ROOT>/rules/dstack-models.md` for active overrides.

| Upstream Cursor Slug / Role | Antigravity Tier (`invoke_subagent` / `run_workflow`) |
| --- | --- |
| Flagship code, prose, judgment, Arena candidates, Interrogate adversaries (`claude-opus-5-5-xhigh-fast`, `claude-fable-5-2-high`, `gemini-4-neon-xhigh`, `inherit-parent`, `auto`) | `"inherit"` (runs on your active flagship session model, e.g., Gemini 4 Neon XHigh). |
| Reduced-budget code/worker tier (`medium`/`small` presets) | `"pro"`. |
| Bulk transcript mining (`recall`, `automate-me`) & `browser` subagent UI driving | `"flash"`. |
| Trivial high-fan-out classification | `"flash_lite"`. |

**Cross-vendor note:** `invoke_subagent` and `run_workflow` run same-vendor Antigravity tiers (independent context, not separate vendors). When you want true multi-vendor panels (e.g., mixing Gemini 4 Neon with third-party models enabled on your plan), invoke Antigravity's `/swarm`, where `swarm(action="models")` accepts specific model names. Never call the built-in `swarm` tool unless the user explicitly invoked `/swarm`.

## Paths & Transcripts

| Upstream Path | Antigravity Equivalent |
| --- | --- |
| `~/.cursor/rules/pstack-models.mdc` | `<DSTACK_ROOT>/rules/dstack-models.md` |
| `~/.cursor/plugins/` | `~/.gemini/config/plugins/dstack/` (`<DSTACK_ROOT>`) |
| `.cursor/skills/` / `~/.cursor/skills/` | `.agents/skills/` (project) / `~/.gemini/config/skills/` (user) |
| `.cursor/rules/*.mdc` | `AGENTS.md` / `GEMINI.md` / `.agents/rules/*.md` |
| `~/.cursor/projects/<slug>/agent-transcripts/` | `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (and `transcript_full.jsonl`), plus `await trajectory()` inside `run_workflow`. |

## Native Lifecycle Hooks (`hooks.json`)

Unlike Cursor and Claude Code, `dstack` enforces core invariants mechanically via `<DSTACK_ROOT>/hooks.json`:

1. **`PreToolUse` (`invoke_subagent`)**: Automatically prepends `Read <DSTACK_ROOT>/skills/poteto-mode/worker.md before anything else.` via `overwrite` on `poteto-agent` (and delegates spawned while `poteto-mode` is active), skipping `browser`, `image-generator`, and `comment-sicko`.
2. **`PreToolUse` (`run_command`)**: Gates irreversible writes (non-lease `git push --force`, force-push to `main`/`master`, `git clean -fdx`, destructive root/home deletes) with `decision: "force_ask"`.
3. **`SessionStart` & `PreInvocation` (`invocationNum == 0`)**: Implements toggleable **sticky `poteto-mode`** (`node <DSTACK_ROOT>/scripts/dstack-ctl.mjs sticky on|off [--workspace <dir>]`) without per-tool-call bloat.
4. **`Stop`**: When an autonomous run predicate is armed (`node <DSTACK_ROOT>/scripts/dstack-ctl.mjs autonomous start ...`), checks the predicate before allowing the agent to stop early (`decision: "continue"`, guarded by `continuationActive` and a max-continuation cap).

## Cross-Platform Node v24 Scripts

Run all bundled helpers with `node` (zero `bun`, `bash`, or `jq` dependencies):

- **PR watcher**: `node <DSTACK_ROOT>/scripts/watch-pr.mjs --status-only` (supports all upstream `watch-pr` flags).
- **Decision trail logger**: `node <DSTACK_ROOT>/scripts/log.mjs <logfile> <phase> <decision> <why> <evidence> <result>`.
- **Worktree audit**: `node <DSTACK_ROOT>/scripts/worktree-audit.mjs [-b <ref>] [repo-path]`.
- **Mode & hook control**: `node <DSTACK_ROOT>/scripts/dstack-ctl.mjs status | sticky on|off | autonomous start|clear|status`.

> **Windows Sandbox Note:** On Windows, Antigravity's terminal sandbox blocks network access and reading `AppData\Roaming\GitHub CLI\config.yml`. Run `gh`, `watch-pr.mjs`, `git fetch`, and `git push` as single commands with `BypassSandbox: true` (after verifying local build/test steps inside the sandbox).

## Cursor-Only Features

Antigravity has no Cursor Automations (`api2.cursor.sh/automations`), Cursor Bugbot service, or Cursor Cloud VM dashboard.
- **Bugbot PR comments**: Triage as standard GitHub review threads via `gh api`. Skip steps that start/wait for Bugbot when absent.
- **Cursor Automations (`benny`)**: Use Antigravity's `schedule` tool / `/schedule` for recurring local checks; skip Cursor-specific webhook calls with `Skipped in Antigravity: <step>. <reason>.`.
- **Built-in PR tool**: Use `gh pr create` / `gh pr view` / `gh pr merge` directly (not a skip).
