# Complete dstack reference

This reference catalogs every component shipped inside `dstack`: 18 top-level skills, 21 library skills, 22 playbooks, 24 engineering principles, 2 subagents, 4 lifecycle hook events, 3 `run_workflow` engines, and 4 Node v24 scripts.

## Top-level skills (18)

Top-level skills live in `skills/<name>/SKILL.md` and appear directly in Antigravity's `/` slash menu.

| Skill | What it does | When to use it | Example prompt |
| --- | --- | --- | --- |
| `/poteto-mode` | Main router for rigorous work. Restates the goal, reads the Principles index, matches one of 22 playbooks, copies steps into `update_steps`, calls supporting skills, and requires real verification output. | Default entry point for any non-trivial bug fix, feature, refactor, investigation, PR flow, or overnight task. | `/poteto-mode the job queue retries timed-out tasks twice. repro first, then fix and verify.` |
| `/setup-dstack` | Inspects current configuration, lets you pick a model tier budget (`large`, `medium`, `small`) and per-role overrides in `rules/dstack-models.md`, configures sticky mode, checks `gh` auth, and offers verification skills. | First time installing `dstack`, changing model tiers, or onboarding a new project. | `/setup-dstack` |
| `/dstack-help` | Answers questions about `dstack` skills, playbooks, principles, hooks, and workflow engines, then gives you a copyable prompt without starting the work. | Whenever you are unsure which skill or playbook fits your task. | `/dstack-help which skill should I run before merging a risky refactor?` |
| `/architect` | Sketches domain types, function signatures, and module boundaries before implementation code is written, then stays in the loop while code fills in. | Before writing code that crosses module boundaries or introduces a new stateful subsystem. | `/architect design the rate-limiter middleware and its error contract. stop at the sketch.` |
| `/arena` | Runs `workflows/arena.py` via `run_workflow` to spawn parallel candidates in isolated git branches on the same brief, scores them with an independent-context judge against a rubric, picks a base, and grafts the best ideas from losing candidates. | Novel architecture decisions or hard implementations where one first attempt might lock in the wrong shape. | `/arena build the markdown table parser and compare minimal vs streaming implementations.` |
| `/swarm` | Runs `workflows/swarm.py` via `run_workflow` to fan out parallel slice or race workers with strict JSON-schema receipts (`PASS`, `ISSUES`, `BLOCKED`, commit SHA, method) and automatic single retries on missing receipts. | Checking many packages, running test matrices across slices, or racing workers on one brief. | `/swarm run typecheck and unit tests across all 6 packages under packages/. one worker per package.` |
| `/interrogate` | Runs `workflows/interrogate.py` via `run_workflow` to spawn parallel adversarial reviewers in isolated branches that try to break your change. Only findings proven by an executed command survive; style opinions are dropped. | Before merging a complex PR, security-sensitive diff, or contested design. | `/interrogate stress-test my current branch diff against main` |
| `/blast-radius` | Searches beyond the edited files to find callers, consumers, or runtime paths a small change could break, then proves the load-bearing safety assumption by running code rather than guessing. | Reviewing a small-looking diff that touches shared helpers, schemas, or config defaults. | `/blast-radius what else in this repo could break if we remove fallbackSessionId?` |
| `/how` | Read-only walkthrough explaining subsystem architecture, runtime execution flow, ownership, and where new code belongs. | Before editing unfamiliar code or answering placement questions. | `/how how does auth token refresh work, and which module owns retry backoff?` |
| `/why` | Read-only archaeology answering why code was shaped a certain way from git commits, PR discussions, issues, and history. Cites authors, marks inferences, and states what history does not answer. | Before deleting or changing strange code, constants, or feature flags. | `/why why does the cache TTL default to 37 seconds instead of 60?` |
| `/deslop` | Audits the branch diff against the base branch and removes AI-generated code slop: unnecessary comments, defensive checks on trusted internal paths, `as any` casts, deep nesting, and dead one-caller helpers. | Right before committing or opening a pull request. | `/deslop` |
| `/no-comments` | Spawns the `comment-sicko` subagent to delete redundant comments and flag workaround code as `MUST KILL`, audits its report, fixes root causes in scope, and offers code-level encodings for constraint comments. | Before code review, right after `/deslop`. | `/no-comments` |
| `/tdd` | Writes a failing test first, verifies it fails for the right reason, writes the minimal fix, and confirms the test passes. | Fixing bugs or adding pure logic when a fast local unit test path exists. | `/tdd fix parseCron rejecting step values on Sunday in src/cron.test.ts` |
| `/ketchup` | Summarizes everything that changed in the current chat since your last message in plain words and compact visuals, listing every open call waiting on you so you can decide from the reply alone. | Returning to a long chat after stepping away or reviewing a long multi-step run. | `/ketchup` |
| `/recall` | Rebuilds working context on a topic by scanning Antigravity transcripts scoped to the active workspace, checking shared records, and verifying live git and GitHub PR state. | Resuming a multi-day feature or catching up on past attempts before starting work. | `/recall my work on webhook retries over the last 7 days` |
| `/sharpen` | Rewrites a prompt to be deeper, not bigger: adds what a domain expert would check, raw test material, and outside verification criteria, turning empirical forks into prototypes. Does not execute the task. | Before sending an expensive `/poteto-mode` or `/arena` prompt. | `/sharpen add offline queue persistence to the mobile sync client` |
| `/reframe` | Identifies 8 to 12 ranked expert terms for a problem you described in plain language, links real projects, borrows analogies from neighboring fields with break points, and rewrites your description. | Early in a new project or unfamiliar domain when you do not know the standard pattern names. | `/reframe our background jobs sometimes run twice when a worker crashes right before saving status` |
| `/unslop` | Rewrites prose to eliminate AI writing patterns: banned vocabulary, em dashes, mid-sentence connector colons, abstract metaphor nouns, filler openers, and hedging. | Polishing READMEs, RFCs, PR descriptions, docs, or user-facing replies. | `/unslop tighten docs/migration-guide.md` |

## Library skills (21)

Library skills live in `skills/poteto-mode/library/<name>/SKILL.md`. Playbooks load them automatically, and you can invoke any of them by name inside `/poteto-mode` or directly in chat.

| Skill | What it does | When to use it | Example prompt |
| --- | --- | --- | --- |
| `automate-me` | Mines workspace Antigravity transcripts for recurring preferences across slices, asks focused multiple-choice follow-ups, and drafts a personal `<name>-mode` skill that wraps `dstack`. | After several weeks of chats when you want your own working conventions encoded as a mode skill. | `/poteto-mode run automate-me to draft my personal mode skill from this workspace` |
| `benchmark-checklist` | Vets a measured speedup, latency, throughput, or eval number across limiter, tuning, errors, repeat runs, warm-up, and end-to-end relevance before you report or act on it. | After running any benchmark or performance comparison. | `/poteto-mode vet these parser benchmark numbers with benchmark-checklist before I put them in the PR` |
| `bro` | Restates the previous reply in plain human language with zero jargon. | When a technical summary is dense and you want the straight takeaway. | `run bro on your last message` |
| `control-cli` | Drives, inspects, and profiles an interactive CLI or TUI deterministically on Windows (PowerShell, Node child processes, `--cpu-prof`) or Unix (`tmux`, Python `pty`). | Reproducing CLI bugs, verifying interactive prompts, or profiling startup latency. | `/poteto-mode use control-cli to verify the interactive init wizard exits 0 and writes valid config` |
| `control-ui` | Verifies web, IDE, or Electron UI behavior live using Antigravity's built-in `browser` subagent first, Chrome DevTools MCP (`chrome-devtools`, `a11y-debugging`, `debug-optimize-lcp`, `memory-leak-debugging`) second, and repo Playwright or CDP as fallback. | Proving any UI change with real screenshots, DOM checks, console logs, or performance traces. | `/poteto-mode use control-ui to verify the checkout form shows inline validation errors and capture screenshots` |
| `correct` | Mines recent chat history for recurring agent mistakes and eliminates each class at the highest structural layer that works: architecture, types, lint rules, tests, and docs last. | Whenever you catch yourself giving agents the same correction more than once. | `/poteto-mode run correct to turn our recurring UTC date-parsing mistakes into a compile-time check` |
| `create-formal-verification-skill` | Builds a project-local skill under `.agents/skills/` using a model checker or prover (such as TLA+, Lean 4, Kani, or property-based checks) for one critical property that unit tests rarely reach. | Concurrency, retry state machines, distributed locks, parsers, or unsafe code where edge-case bugs are costly. | `/poteto-mode run create-formal-verification-skill for our lease-renewal state machine` |
| `create-verification-skill` | Generates a project-local `.agents/skills/verify-<app>/` skill with a feature map under `features/` so agents can launch and drive your real app like a user, and proves the skill once before finishing. | Onboarding any existing or new repository that lacks scripted end-to-end agent verification. | `/poteto-mode run create-verification-skill for this Next.js dashboard` |
| `figure-it-out` | Designs a custom auditable playbook when none of the 22 narrow playbooks fits: states a falsifiable done predicate, builds a check script first, runs unit-by-unit experiments, and logs decisions. | Large migrations, cross-cutting documentation builds, or unattended work that does not match a single standard playbook. | `/poteto-mode figure-it-out: migrate all 40 API handlers from Express to Hono with zero contract changes` |
| `in-your-own-words` | Plays back what the agent thinks your goal and underlying problem are before taking any action. | Noisy bug threads, long specs, or high-stakes requests where a misunderstanding wastes a full run. | `/poteto-mode read this issue thread and run in-your-own-words. do not edit any files yet.` |
| `ketchup-video` | Produces the `/ketchup` catch-up as a short subtitled slide video, with every waiting human decision listed as text underneath. | Reviewing a large batch of visual or multi-step progress in under a minute. | `/poteto-mode run ketchup-video on everything that changed in this chat` |
| `maintain-formal-verification-skill` | Checks commits that touched formally verified code, updates the model or properties to match the current code, reruns the verifier, and reports whether failures are model drift or real code bugs. | After refactoring code covered by a formal verification skill. | `/poteto-mode run maintain-formal-verification-skill after the scheduler refactor` |
| `maintain-verification-skill` | Audits a project's `verify-*` skill and feature map against source code and one live run, producing at most one PR of proven corrections. | Periodically or after major UI and route changes when `verify-<app>` has drifted from the app. | `/poteto-mode run maintain-verification-skill to bring verify-dashboard back in sync` |
| `make-bot-ui` | Builds a web page or dashboard whose buttons trigger a Grok Bot over a webhook, including sender-key handling and Tailscale exposure. | Building a custom webhook control page for a Grok Bot. | `/poteto-mode use make-bot-ui to build a local status dashboard that triggers our deploy bot` |
| `no-prose` | Inventories `AGENTS.md`, rules, and skills, replaces enforceable text rules with types, lints, or tests, deletes dead prose, and drops remaining instructions that fail blinded ablation. | When project rules and docs have grown long and agents ignore half of them. | `/poteto-mode run no-prose on AGENTS.md and .agents/skills/` |
| `reflect` | Mines the active conversation transcript for durable lessons and proposes targeted edits to existing skills. | Right after a difficult task lands so the next run avoids the same dead ends. | `/poteto-mode run reflect on this session and propose skill updates` |
| `show-me-your-work` | Maintains an append-only TSV decision log (`ts`, `phase`, `decision`, `why`, `evidence`, `result`) using `scripts/log.mjs`, audits rows against the Antigravity transcript, and runs an independent review pass. | Long-running, multi-phase, or unattended work that you will audit after stepping away. | `/poteto-mode keep a show-me-your-work log at decisions.tsv throughout this migration` |
| `statechart` | Runs TLC on a TLA+ model or elaborates a Lean 4 proof via `scripts/statechart.ts` (Node v24 native), draws Mermaid state or proof charts, highlights broken invariants or `sorry` gaps, and outputs shortest counterexample paths. | Explaining a TLA+ specification or Lean 4 proof visually to engineers or reviewers. | `/poteto-mode run statechart on specs/LeaseLock.tla and show the shortest path to any invariant break` |
| `teach` | Runs `how` and `why` together, then weaves one plain explanation built diagram by diagram so you actually understand a subsystem. | Deeply learning a complex change or unfamiliar system rather than skimming a summary. | `/poteto-mode teach me how the incremental compiler cache invalidation works` |
| `technical-writing` | Enforces layered documentation quality: Diataxis mode separation (tutorial, how-to, reference, explanation), Google developer style, STE single-thought sentences, Global English syntax, plus `unslop`. | Writing READMEs, user guides, RFCs, architecture docs, PR descriptions, or commit messages. | `/poteto-mode write docs/auth-setup.md following technical-writing` |
| `typescript-best-practices` | Grounds `principle-type-system-discipline` in concrete TypeScript patterns: discriminated unions, branded primitives, boundary parsing, `satisfies`, and eliminating unsafe casts. | Writing or reviewing any `.ts` or `.tsx` code. | `/poteto-mode apply typescript-best-practices to refactor src/api/client.ts` |

## Playbooks inside poteto-mode (22)

Playbooks live in `skills/poteto-mode/playbooks/<name>.md`. You do not type playbook names as slash commands. `/poteto-mode` matches your task to a playbook and copies its steps verbatim into `update_steps`.

| Playbook | What it owns | Phrases that trigger it inside `/poteto-mode` | Example prompt |
| --- | --- | --- | --- |
| `investigation` | Read-only research answer citing real code and history, with zero edits. | "how does X work", "why is Y happening", "don't change any code yet". | `/poteto-mode investigate why stale cache entries survive logout. don't change any code yet.` |
| `bug-fix` | Reproducing a defect first, finding the root cause, fixing it cleanly, and proving the fix with runtime evidence. | "repro first", "fix this bug", describing broken behavior. | `/poteto-mode password reset links expire immediately in UTC+2. repro first, then fix and verify.` |
| `perf-issue` | Profiling a measured slowness against a baseline, fixing the proven bottleneck, and vetting before and after metrics. | "takes 2 seconds", "profile it", "speed up X". | `/poteto-mode opening a 10k-item project takes 2.5s. trace it first, fix the bottleneck, and verify.` |
| `hillclimb` | Sustained scientific loop optimizing one metric toward a numeric target, keeping one commit per verified win and reverting regressions. | "hillclimb", "optimize metric X down to target Y". | `/poteto-mode hillclimb bundle size from 820KB down below 450KB, keeping only measured wins.` |
| `runtime-forensics` | Instrumenting a live running process to diagnose a memory leak, idle CPU spin, or UI glitch without theorizing from static code. | "memory leak", "CPU spin while idle", "instrument the live process". | `/poteto-mode worker memory climbs 50MB/min while idle. diagnose from live instrumentation only.` |
| `trace-forensics` | Diagnosing a captured profiling artifact (`.cpuprofile`, Chrome trace, heap snapshot, spindump). | Mentioning a saved profile or trace file. | `/poteto-mode diagnose the 1.2s main-thread freeze in traces/load.cpuprofile.` |
| `feature` | Designing from a named data shape, checking throughput decomposition, implementing via delegates, verifying on the live app, and opening a PR. | "add", "build", "implement" new or changed behavior. | `/poteto-mode add webhook retry dead-letter inspection to the CLI and verify with real failing events.` |
| `refactoring` | Changing internal code structure while proving external behavior stays identical. | "refactor", "clean up structure", "zero behavior change". | `/poteto-mode refactor src/parser/ into typed stages with zero behavior change.` |
| `prototype` | Building a cheap throwaway sketch or experiment to settle a design or empirical fork before committing to production code. | "prototype", "compare two approaches", "build a throwaway sketch". | `/poteto-mode prototype two virtual-scroll layouts and compare frame drops on 20k rows.` |
| `visual-parity` | Reaching pixel-exact UI equivalence against a baseline screenshot or mockup using image diff, not eyeballing. | "visual parity", "pixel-exact", providing an expected mockup image. | `/poteto-mode fix the pricing card spacing until it matches mockups/pricing-expected.png.` |
| `authoring-a-skill` | Writing or modifying a `SKILL.md` file with sharp triggers, concrete procedures, and clean voice. | "write a skill", "edit SKILL.md". | `/poteto-mode write a project skill under .agents/skills/db-migrate/ for safe Prisma migrations.` |
| `eval` | Blinded A/B testing of a prompt or skill change with sanitized prompts, deterministic checks, and transcript contamination audits. | "run the eval playbook", "eval this skill change". | `/poteto-mode run the eval playbook comparing the updated review skill against main.` |
| `babysit` | Driving an open PR or stack to merge-ready (conflicts, review threads, CI) in `drive`, `threads-only`, or `check` mode without merging. | "babysit PR N", "check on PR N". | `/poteto-mode babysit PR 57 in drive mode until CI and review threads are green.` |
| `shipping` | Independently verifying each PR on the real app, confirming patch-id integrity across rebases, and landing the contiguous verified run bottom-up. | "land the stack", "ship PRs 57 through 59". | `/poteto-mode land the verified stack PR 57 through PR 59 bottom-up.` |
| `autonomous-run` | Defining a checkable exit predicate, arming the `Stop` hook guard and `schedule` wakeups, iterating until green, and logging every step. | "I'm going to bed", "keep going until done", "don't stop". | `/poteto-mode I'm stepping away. keep going until all integration tests pass with zero flakes.` |
| `autopilot-full` | Running a queue of independent PRs from build to merge with one owner per PR and independent swarm verification before any merge. | "full autopilot on this queue". | `/poteto-mode run autopilot-full on issues 101, 102, and 103.` |
| `autopilot-stack` | Same parallel build and independent swarm verification as `autopilot-full`, but stops at verified merge-ready PRs for human merge. | "autopilot, don't merge", "build and verify the stack". | `/poteto-mode run autopilot-stack on the 3 auth cleanup issues and leave them merge-ready.` |
| `session-pickup` | Reading the prior transcript, branch, and trail so you resume from the exact stopping point without redoing completed work. | "take over this branch", "pick up where the last session stopped". | `/poteto-mode take over branch feat/sse-stream from the prior session.` |
| `pause-safely` | Explicitly suspending in-flight work and writing a clean cold-start checkpoint so a future session can resume cleanly. | "pause safely", "stop cleanly and save state". | `/poteto-mode pause safely and leave a resume checkpoint for the migration.` |
| `multi-phase-plan` | Writing an auditable multi-phase or stacked-PR checklist without writing implementation code. | "write a multi-phase plan", "plan the stacked PRs, don't implement". | `/poteto-mode write a multi-phase plan to split the monolith billing module into 4 PRs.` |
| `worktree-cleanup` | Auditing git worktrees with `scripts/worktree-audit.mjs`, cross-checking active chats, pausing on uncommitted work, and pruning safe trees. | "prune worktrees", "clean up git worktrees". | `/poteto-mode audit my git worktrees and prune the merged, clean ones.` |
| `opening-a-pr` | Rebasing into small commits, running `/deslop`, and opening a ready (non-draft) PR with a conventional title and under-40-line briefing body. | Invoked automatically at the end of implementation playbooks, or requested directly. | `/poteto-mode clean commits and open a ready PR for this branch.` |

## Engineering principles (24)

Principles live in `skills/poteto-mode/principles/principle-<name>/SKILL.md`. `/poteto-mode` reads a leaf file before applying or citing it. You can steer any agent mid-task by naming a principle directly.

### Core (10)

| Principle | Rule | Example one-line steer |
| --- | --- | --- |
| `principle-laziness-protocol` | Bias toward deletion and the smallest change that solves the problem. Consolidate decisions into one source of truth. | `apply laziness-protocol and cut the wrapper class.` |
| `principle-foundational-thinking` | Choose core data structures, scaffold-vs-feature sequence, and shared-state boundaries before writing business logic. | `apply foundational-thinking and nail the data shape before coding.` |
| `principle-redesign-from-first-principles` | Integrate a new requirement as if it had been a core assumption from day one instead of bolting on special cases. | `apply redesign-from-first-principles instead of adding another boolean flag.` |
| `principle-attack-the-premise` | After two failed fixes sharing one assumption, write that premise down and test it directly before trying a third fix. | `two fixes failed. apply attack-the-premise and test whether the cache key is even read.` |
| `principle-subtract-before-you-add` | Delete dead code, redundant checks, and unused stubs first, then build on the simpler base. | `apply subtract-before-you-add and delete the unused v1 parser before writing v2.` |
| `principle-minimize-reader-load` | Reduce the layers between question and answer and shrink mutable state scope so a new reader traces behavior in under 30 seconds. | `apply minimize-reader-load and collapse these three pass-through adapters.` |
| `principle-outcome-oriented-execution` | During planned rewrites with clear phase boundaries, converge on the target architecture rather than writing throwaway compatibility shims. | `apply outcome-oriented-execution and drop the temporary dual-write layer.` |
| `principle-experience-first` | Choose user and maintainer delight over implementation convenience; ship fewer polished capabilities over more rough ones. | `apply experience-first and make the CLI error message tell the user the exact flag to fix.` |
| `principle-exhaust-the-design-space` | For novel interactions or architectural choices with no codebase precedent, build 2 to 3 competing prototypes and compare side by side. | `apply exhaust-the-design-space and prototype 3 keyboard navigation models first.` |
| `principle-build-the-lever` | For any non-trivial edit, migration, or check, build a rerunnable script, codemod, or verifier instead of working manually. | `apply build-the-lever and write a rerunnable verifier script instead of checking 30 files by hand.` |

### Architecture (6)

| Principle | Rule | Example one-line steer |
| --- | --- | --- |
| `principle-model-the-domain` | Encode stateful rules in a state machine, discriminated union, table, or registry instead of scattered `if` branches and booleans. | `apply model-the-domain and replace isLoading/isError/isDone flags with one status union.` |
| `principle-boundary-discipline` | Validate and parse untrusted input at system boundaries (CLI, HTTP, config, external APIs); trust internal types and keep core logic pure. | `apply boundary-discipline and move all schema parsing to the request boundary.` |
| `principle-type-system-discipline` | Make illegal states unrepresentable, brand semantic primitives, exhaust every variant, and derive types from authoritative schemas. | `apply type-system-discipline and brand UserId and OrgId so callers cannot swap them.` |
| `principle-make-operations-idempotent` | Design commands, migrations, and loops so rerunning after a partial failure or crash converges cleanly to the same end state. | `apply make-operations-idempotent so rerunning setup never duplicates rows.` |
| `principle-migrate-callers-then-delete-legacy-apis` | When replacing an internal API, migrate every caller and delete the old API in the same wave instead of leaving legacy shims behind. | `apply migrate-callers-then-delete-legacy-apis and remove fetchUserLegacy in this PR.` |
| `principle-separate-before-serializing-shared-state` | When parallel actors might write the same file, branch, or key, eliminate sharing first (isolated branches or paths) and serialize only true invariants. | `apply separate-before-serializing-shared-state and give each worker its own branch.` |

### Verification (5)

| Principle | Rule | Example one-line steer |
| --- | --- | --- |
| `principle-prove-it-works` | Verify against the real artifact (run the app, check the actual output, inspect the diff) before declaring done; never trust "it compiles". | `apply prove-it-works and show the actual command output, not just build success.` |
| `principle-fix-root-causes` | Trace every symptom back to the first place the system went wrong and fix it there; a guard is valid only when the guarded state is legitimate. | `apply fix-root-causes instead of adding a null check three layers downstream.` |
| `principle-sequence-verifiable-units` | Break multi-step work into small verifiable units and check each unit before starting the next, ordering commits so the sequence proves itself. | `apply sequence-verifiable-units and verify commit 1 before starting the next sweep.` |
| `principle-test-behavior-not-implementation` | Assert observable behavior that users or callers care about so tests catch real breaks and survive internal refactors. | `apply test-behavior-not-implementation and assert HTTP output instead of mock call counts.` |
| `principle-explain-the-number` | Before trusting or reporting a benchmark or eval number, identify what limited it and verify it measured the work you think it measured. | `apply explain-the-number and prove the 3x speedup was not an empty cache shortcut.` |

### Delegation (2)

| Principle | Rule | Example one-line steer |
| --- | --- | --- |
| `principle-guard-the-context-window` | Route bulky logs, long transcripts, and fan-out scans to subagents and keep only concise summaries in the main conversation. | `apply guard-the-context-window and parse that 50k-line log in a subagent.` |
| `principle-never-block-on-the-human` | On reversible choices, pick the sensible option, proceed, and report what you chose; pause only for irreversible actions or real product calls. | `apply never-block-on-the-human and finish the reversible cleanup without asking.` |

### Meta (1)

| Principle | Rule | Example one-line steer |
| --- | --- | --- |
| `principle-encode-lessons-in-structure` | When you catch yourself repeating an instruction a second time, encode it as a hook, lint rule, type, or script instead of adding more prose. | `apply encode-lessons-in-structure and add a check to generate-dstack.mjs so this cannot regress.` |

## Subagents (2)

Subagent definitions live in `agents/`.

| Subagent | Role | Tools granted | When it runs |
| --- | --- | --- | --- |
| `poteto-agent` | Default code-writing, investigation, and verification delegate during `/poteto-mode` and `run_workflow` runs. Reads `worker.md` and `poteto-mode/SKILL.md` first. | `read_file`, `edit_file`, `write_file`, `run_command`, `manage_task`, `search_web` (`subagent: true`, `mainAgent: true`). | Spawned automatically inside playbooks and workflow engines; never used as the top-level playbook owner. |
| `comment-sicko` | Comment auditor that strips unnecessary narration, banners, dead code comments, and bad lint suppressions while marking our-code workarounds `MUST KILL`. | `read_file`, `edit_file`, `run_command` (`subagent: true`, `mainAgent: false`). | Spawned by `/no-comments` before code review. |

## Lifecycle hooks (4 events)

Configured in `hooks.json` and executed by `hooks/dstack-hook.mjs` on Node v24.

| Event | Matcher | Behavior |
| --- | --- | --- |
| `SessionStart` | All sessions | Checks workspace `.dstack/state.json` and global `.state/config.json`; if sticky `poteto-mode` is enabled, injects a startup system message activating `poteto-mode`. |
| `PreInvocation` | All turns (`invocationNum == 0` only) | Detects `/poteto-mode` in user input or active sticky mode, marks session state in `scratch/.dstack_session.json`, and injects a single turn-start mode anchor without firing on inner tool loops. |
| `PreToolUse` | `invoke_subagent` | Automatically prepends `Read .../worker.md before anything else.` via `overwrite` when `TypeName` is `poteto-agent` or `poteto-mode` is active (skips `browser`, `image-generator`, `comment-sicko`, `firestore-rules-author`, `flutter_a11y_agent`). |
| `PreToolUse` | `run_command` | Returns `decision: "force_ask"` for non-lease `git push --force`, `+refspec` force-pushes, force-pushes or deletions targeting `main`, `master`, `production`, `prod`, or `release`, `git reset --hard origin/main`, `git clean -fdx`, and destructive recursive deletes targeting root, profile, or `.git`. |
| `Stop` | Turn termination (`NO_TOOL_CALL`) | When `dstack-ctl.mjs autonomous start` is armed, runs the optional `--check` command and returns `decision: "continue"` if the exit predicate still fails (respects `continuationActive` and `--max` continuation cap). |

## Parallel run_workflow engines (3)

Workflow scripts live in `workflows/` and run via Antigravity's `run_workflow` tool.

| Script | Purpose | Required `Args` keys | Output behavior |
| --- | --- | --- | --- |
| `arena.py` (`workflows/arena.py`) | Parallel multi-candidate bakeoff in isolated `workspace="branch"` clones plus independent-context read-only judge. | `goal`, `task` (optional: `artifact`, `rubric`, `grounding_paths`, `runners`, `cross_judge_model`, `workspace_mode`, `worker_md_path`). | Returns JSON containing every candidate's full `git diff`, verification output, rationale, rejected alternatives, and rubric-scored judge verdict. |
| `swarm.py` (`workflows/swarm.py`) | Parallel slice or race workers with strict receipt validation (`PASS`, `ISSUES`, `BLOCKED`, commit SHA, method). | `goal`, `done_predicate`, `items` (optional: `mode`, `race_rule`, `default_model`, `worker_md_path`). | Automatically respawns any worker once if it drops an expected SHA or method, and records explicit `gaps` after a second miss. Note that `parallel()` awaits all arms on `first-pass` races. |
| `interrogate.py` (`workflows/interrogate.py`) | Parallel adversarial reviewers (correctness, state and security, integration) in isolated branches. | `intent`, `scope` (optional: `diff_patch`, `reviewers`, `workspace_mode`, `worker_md_path`). | Returns only run-proven findings with exact `repro_command`, `actual_output`, and `expected_output`, plus dropped counts. |

## Cross-platform Node v24 CLI scripts (4)

Scripts live in `scripts/` inside `~/.gemini/config/plugins/dstack/` and require only Node v24.

| Script | Purpose | Example command |
| --- | --- | --- |
| `dstack-ctl.mjs` | Checks plugin status, toggles sticky `poteto-mode` (global or workspace), and arms or clears the autonomous `Stop` guard. | `node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\dstack-ctl.mjs" status` |
| `watch-pr.mjs` | Zero-dependency Node v24 PR and stack watcher wrapping upstream `watch-pr` TypeScript modules with automatic Windows `gh` path discovery. | `node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\watch-pr.mjs" --pr 42 --status-only --pretty` |
| `log.mjs` | Appends formula-safe TSV rows for `show-me-your-work` decision trails. | `node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\log.mjs" decisions.tsv verify "Ship fix" "Tests pass" "sha abc123" "PASS"` |
| `worktree-audit.mjs` | Audits git worktrees by disk size, merge state, uncommitted work, PR state, and newest Antigravity transcript touch. | `node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\worktree-audit.mjs"` |

## Generator and verifier scripts in the repository

In the `DeitySI/dstack` source repository, two maintainer scripts keep the plugin and this guide verified:

- `node scripts/generate-dstack.mjs` compiles upstream `cursor-plugins/pstack` plus `dstack-src/` and `docs/` into both `./dstack/` and `~/.gemini/config/plugins/dstack/` while enforcing link, frontmatter, and regression checks.
- `node scripts/verify-guide.mjs` verifies that every skill, playbook, principle, subagent, hook event, workflow engine, and script on disk is documented in `docs/reference.md`, with zero prose or link violations.
