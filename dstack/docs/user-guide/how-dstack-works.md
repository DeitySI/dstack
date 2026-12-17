# How dstack works

`dstack` is an operating system for engineering tasks in Antigravity. Instead of letting the agent jump straight to editing files and stopping as soon as code compiles, `dstack` routes every task through a structured loop: restate the goal, pick a playbook, track every step in `update_steps`, apply explicit engineering principles, delegate bulk or parallel work cleanly, and prove the result against the real artifact.

## The routing loop behind poteto-mode

`/poteto-mode` is the front door for almost all engineering work. You describe what you want and how you will know it is done. You do not micromanage the sequence of tools or skills.

When you invoke `/poteto-mode`, five things happen in order:

1. A `PreInvocation` hook detects `/poteto-mode` (or active sticky mode) and anchors the agent to `skills/poteto-mode/SKILL.md`.
2. The agent restates your goal and the smallest change that satisfies it.
3. The agent reads the Principles index inside `poteto-mode/SKILL.md` and matches your request to one of 22 playbooks in `skills/poteto-mode/playbooks/`. If no narrow playbook fits, it routes to the `figure-it-out` skill to design a custom phased playbook.
4. The agent copies the playbook steps verbatim into Antigravity's `update_steps` checklist and runs other skills automatically as steps fire (for example `architect`, `arena`, `interrogate`, `deslop`, `no-comments`, `control-ui`, `technical-writing`, and `unslop`).
5. The agent verifies the result on the real app, CLI, test suite, or git diff, then reports what changed with direct evidence and names only the leaf principles whose files it actually read during the session.

## Why skills live in three directories

Antigravity injects skill names and descriptions into the agent context window, and that catalog has a size limit. Shipping 60 flat skills would crowd out other plugins you have installed.

`dstack` solves this by organizing its 63 skill files into three layers:

1. **18 top-level skills (`skills/<name>/SKILL.md`)** stay visible in your Antigravity slash menu at all times. These are the skills you invoke directly (`poteto-mode`, `setup-dstack`, `dstack-help`, `arena`, `swarm`, `interrogate`, `architect`, `deslop`, `no-comments`, `tdd`, `how`, `why`, `blast-radius`, `unslop`, `ketchup`, `recall`, `sharpen`, `reframe`).
2. **21 library skills (`skills/poteto-mode/library/<name>/SKILL.md`)** load on demand whenever a playbook routes to them or when you name them in chat (`automate-me`, `benchmark-checklist`, `bro`, `control-cli`, `control-ui`, `correct`, `create-formal-verification-skill`, `create-verification-skill`, `figure-it-out`, `in-your-own-words`, `ketchup-video`, `maintain-formal-verification-skill`, `maintain-verification-skill`, `make-bot-ui`, `no-prose`, `reflect`, `show-me-your-work`, `statechart`, `teach`, `technical-writing`, `typescript-best-practices`).
3. **24 leaf principles (`skills/poteto-mode/principles/principle-<name>/SKILL.md`)** stay indexed in one table inside `poteto-mode/SKILL.md`. The agent reads a leaf principle file in full before applying or citing it.

A small always-on rule file at `rules/AGENTS.md` (about 4 KB) maps every skill name and Antigravity tool translation so the agent finds any library skill or principle on the first try without filling your context window.

## How lifecycle hooks enforce rules mechanically

In prompt-only setups, agents forget rules during long sessions. `dstack` moves the most important guardrails out of prose and into `hooks.json` plus `hooks/dstack-hook.mjs`, which Antigravity runs automatically at four lifecycle events:

- **`SessionStart`** checks whether sticky `poteto-mode` is enabled for the active workspace (`.dstack/state.json`) or globally (`.state/config.json`). When enabled, it activates `poteto-mode` automatically at the start of every new chat.
- **`PreInvocation`** runs only at `invocationNum == 0` (the start of each user turn, never after individual tool calls) so it avoids bloating multi-step turns. When you type `/poteto-mode` or when sticky mode is on, it injects a short mode reminder and marks the session active in `<Artifact Directory Path>/scratch/.dstack_session.json`.
- **`PreToolUse` on `invoke_subagent`** intercepts delegate spawns whenever `TypeName` is `poteto-agent` or `poteto-mode` is active in the session. It automatically prepends `Read .../skills/poteto-mode/worker.md before anything else.` via Antigravity's `overwrite` field, while skipping specialist agents that keep their own prompt contracts (`browser`, `image-generator`, `comment-sicko`, `firestore-rules-author`, `flutter_a11y_agent`).
- **`PreToolUse` on `run_command`** inspects shell commands before execution and returns `decision: "force_ask"` (forcing an explicit user confirmation prompt) for irreversible operations: `git push --force` without `--force-with-lease`, `+refspec` force-pushes, force-pushes or remote branch deletions targeting `main`, `master`, `production`, `prod`, or `release`, `git reset --hard` to `origin/main` or `origin/master`, `git clean -fdx`, and destructive recursive deletes targeting root, home, or `.git`.
- **`Stop`** protects long autonomous runs. When you arm an exit predicate via `dstack-ctl.mjs autonomous start`, the `Stop` hook runs your check command whenever the agent attempts to end its turn early (`terminationReason == "NO_TOOL_CALL"`). If the check still fails, it returns `decision: "continue"` up to a configurable continuation cap (and respects `continuationActive` so it never loops endlessly).

## How subagents and run_workflow engines work together

`dstack` separates single delegated tasks from parallel fan-out work.

### Specialist subagents

- **`poteto-agent`** (`agents/poteto-agent.md`) is the default worker for code-writing, investigation, and verification tasks spawned during a `/poteto-mode` run. It reads `worker.md` and `poteto-mode/SKILL.md` before doing anything, makes reversible choices without blocking you, and returns real execution evidence. You do not spawn `poteto-agent` to run the top-level playbook itself; your main chat owns the playbook and `update_steps`.
- **`comment-sicko`** (`agents/comment-sicko.md`) is a comment reviewer spawned by `/no-comments`. It deletes narration comments, banners, commented-out code, and bad lint suppressions, leaves only strict keep-list exceptions (legal headers, public API docs, RFC links, proven external gotchas), and marks our-code workarounds `MUST KILL` for root-cause cleanup without editing application logic itself.

### Programmatic run_workflow engines

For parallel work, `dstack` ships three Python scripts under `workflows/` designed for Antigravity's `run_workflow` tool:

- **`workflows/arena.py`** fans out parallel candidates in isolated `workspace="branch"` clones on the same task, requires each candidate to return a schema-validated JSON payload containing its complete `git diff`, verification output, and rationale, then runs an independent-context read-only judge against your rubric.
- **`workflows/swarm.py`** fans out parallel slice or race workers with strict JSON schemas requiring `PASS`, `ISSUES`, or `BLOCKED`, exact verified commit SHAs, method, and command evidence. If any worker omits its required SHA or method receipt, the workflow automatically respawns that worker once and records an explicit gap if it misses a second time.
- **`workflows/interrogate.py`** spawns parallel adversarial reviewers in isolated branches focused on correctness, state and security, and integration. Every finding must include an exact repro command and actual failing output; unproven opinions and style notes are dropped.

Because Antigravity deletes ephemeral `branch` and `share` workspaces when a workflow agent exits, all three workflow scripts instruct workers to return complete unified diffs or commit and push their branches before calling `finish`.

## How Antigravity model tiers map to dstack roles

Antigravity's current models are Gemini 4 Neon (Low, Medium, High, and XHigh thinking levels), Gemini 4 Carbon, Gemini 4 Hydrogen, and Orchestrator.

Antigravity's `invoke_subagent` and `run_workflow` tool APIs do not take raw model names. They accept four abstract tier strings:

- **`inherit`** runs on your active session model (for example Gemini 4 Neon XHigh). `dstack` defaults all flagship engineering roles to `inherit`: feature coding, bug fixes, performance, hillclimbing, judgment and prose, swarm workers, Arena candidates, Arena judge, and Interrogate reviewers.
- **`pro`** maps to Antigravity's general large-model tier. Useful in `medium` and `small` budgets when you want to trim token spend while keeping strong reasoning.
- **`flash`** maps to Antigravity's fast, lighter tier. `dstack` reserves `flash` for bulk transcript mining (`recall`, `automate-me`) and `browser` subagent UI driving.
- **`flash_lite`** maps to the lightest tier for trivial high-volume classification.

Your active per-role overrides live in `rules/dstack-models.md` and are managed interactively through `/setup-dstack`.

One important distinction applies to multi-vendor review panels. Inside `invoke_subagent` and `run_workflow`, all tiers run on Antigravity's same-vendor model stack with independent fresh contexts. If you want true cross-vendor panels (mixing Gemini 4 Neon with third-party models enabled on your account), invoke Antigravity's built-in `/swarm`, where `swarm(action="models")` lists and pins individual model names.

## How Windows scripts and GitHub permissions work

Upstream `pstack` scripts assume macOS or Linux with `bun`, `bash`, `jq`, and `rg`. `dstack` replaces those with four zero-dependency Node v24 scripts under `scripts/`:

- `dstack-ctl.mjs` toggles sticky mode, arms or clears the autonomous `Stop` hook, and prints status.
- `watch-pr.mjs` imports upstream `watch-pr` TypeScript modules natively on Node v24 (no Bun and no `npm install`) and automatically adds `C:\Program Files\GitHub CLI` to `PATH` on Windows.
- `log.mjs` appends formula-safe TSV rows for `show-me-your-work`.
- `worktree-audit.mjs` audits git worktrees and scans Antigravity transcripts under `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl`.

On Windows, Antigravity's terminal sandbox blocks network access and blocks reading `AppData\Roaming\GitHub CLI\config.yml`. Run local builds, tests, and file edits inside the sandbox as usual, and expect Antigravity to request unsandboxed execution (`BypassSandbox: true`) for single network or GitHub commands such as `gh`, `watch-pr.mjs`, `git fetch`, and `git push`.
