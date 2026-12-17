# Using dstack in an existing project

Follow these procedures when you open an existing repository in Antigravity and want `dstack` to understand the codebase, fix bugs safely, ship features, review pull requests, or run unattended tasks.

## 1. Set up dstack for the repository

Run `/setup-dstack` once in the workspace to confirm your model tier budget, GitHub CLI authentication, and sticky mode preference.

```text
/setup-dstack
```

During setup, `/setup-dstack` checks whether `.agents/skills/` already contains a project verification skill or a formal verification skill.

1. Accept the offer to run `/create-verification-skill` if the project has a web app, API, or CLI and no scripted verification skill yet. The agent inspects the repository, writes `.agents/skills/verify-<app>/SKILL.md` plus a feature map under `features/`, and proves the skill works against the real running app.
2. Accept `/create-formal-verification-skill` if the project contains high-stakes concurrency, retry queues, distributed locks, parsers, or state machines where unit tests miss rare interleavings.

If you want `poteto-mode` active on every turn inside this repository without typing `/poteto-mode` each time, enable workspace-scoped sticky mode:

```powershell
node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\dstack-ctl.mjs" sticky on --workspace .
```

Turn it back off anytime:

```powershell
node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\dstack-ctl.mjs" sticky off --workspace .
```

## 2. Understand an unfamiliar subsystem before changing code

Never edit unfamiliar code based on guesses. Use three read-only skills first.

### Learn how code runs today with /how

```text
/how how does webhook signature verification work, and where should a new replay-window check live?
```

`/how` traces runtime flow, ownership boundaries, and layering without modifying files.

### Learn why code was built that way with /why

```text
/why why does the retry worker cap exponential backoff at 45 seconds instead of 5 minutes?
```

`/why` inspects git commits, pull request history, and linked issues. It separates documented reasons from inferences and states what the record does not answer.

### Get a plain-English explanation with /teach

```text
/poteto-mode teach me how the billing reconciliation job works so I can safely change its idempotency key. don't change any code yet.
```

`teach` runs both `how` and `why`, then builds up one plain explanation diagram by diagram.

### Rebuild context across past Antigravity chats with /recall

```text
/recall my work on the checkout timeout fix from the last 10 days
```

`/recall` scans Antigravity transcripts scoped to the active workspace, checks live git and GitHub PR state, and hands back a capsule with status tags (`[merged #N]`, `[open PR #N]`, `[in flight <branch>]`, `[verified, uncommitted]`).

## 3. Fix a bug with runtime proof

Start with `/poteto-mode`, describe the symptom, state what "done" looks like, and tell the agent to reproduce first. Leave your guessed root cause out of the first message so you do not bias the investigation.

```text
/poteto-mode users receive duplicate invoice emails when the Stripe webhook retries within 2 seconds. repro first, then fix and verify. done means a replay of the same event ID sends exactly one email and all existing webhook tests pass.
```

What happens:

1. `/poteto-mode` matches the `bug-fix` playbook and copies its steps into `update_steps`.
2. A delegate reproduces the failure first with a real command, test, or live browser flow. If a cheap local test target exists, `/poteto-mode` routes to `/tdd` to write a failing regression test first.
3. The fix addresses the root cause (`principle-fix-root-causes`) rather than bolting on a symptom check.
4. Before committing, it cleans AI code slop with `/deslop` and strips bad comments with `/no-comments`.
5. It proves the fix by rerunning the exact repro and full test suite, then prepares a clean pull request via the `opening-a-pr` playbook.

If you want a purely test-first fix on a known local test file without full playbook overhead, call `/tdd` directly:

```text
/tdd parseDuration returns NaN for "1.5h" in src/time.test.ts
```

## 4. Ship a feature into an existing codebase

For behavior changes that touch multiple files or introduce new interfaces, let `/poteto-mode` match the `feature` playbook.

```text
/poteto-mode add an --export-csv flag to the report CLI. keep JSON and table outputs byte-identical. verify all three formats on the 500-row fixture and open a PR.
```

If you want to settle types, caller ergonomics, and module boundaries before anyone writes implementation code, run `/architect` first:

```text
/architect design the plugin rate-limiter middleware so callers cannot forget to release a token on error. stop after the type and module sketch.
```

If you need a phased plan across several PRs before coding starts, ask for a plan explicitly so `/poteto-mode` picks `multi-phase-plan` (which stops after producing the checklist):

```text
/poteto-mode write a multi-phase plan to migrate our REST polling endpoints to Server-Sent Events across 3 stacked PRs. do not implement yet.
```

## 5. Refactor without changing behavior

State the invariant clearly ("zero behavior change") so `/poteto-mode` matches `refactoring` instead of `feature`.

```text
/poteto-mode refactor src/orders/pricing.ts to replace the nested discount booleans with a typed discount state table. zero behavior change. prove parity with existing tests plus edge-case snapshots.
```

After a small or risky diff, check what else outside the edited files might break using `/blast-radius`:

```text
/blast-radius check my current diff against main. prove the one assumption that makes removing legacyToken safe.
```

## 6. Debug slowness, leaks, or visual regressions

Choose the prompt that matches your evidence:

- **Measured slowness (`perf-issue` playbook):**
  ```text
  /poteto-mode the /search endpoint takes 1.4s p95 on the 50k fixture. profile it first, fix the bottleneck, and vet the before and after numbers with benchmark-checklist.
  ```
- **Iterative metric optimization (`hillclimb` playbook):**
  ```text
  /poteto-mode hillclimb cold-start latency of cli.mjs from 420ms down below 150ms. measure on 10 warm runs per hypothesis and keep only verified wins.
  ```
- **Live leak or idle CPU spin (`runtime-forensics` playbook):**
  ```text
  /poteto-mode the dev server RSS grows by 40MB per minute while idle. instrument the live process and diagnose the leak. do not change code yet.
  ```
- **Captured trace or heap snapshot (`trace-forensics` playbook):**
  ```text
  /poteto-mode analyze ./profiles/checkout.cpuprofile and tell me what accounts for the 900ms main-thread stall.
  ```
- **Pixel-exact UI match (`visual-parity` playbook + `control-ui`):**
  ```text
  /poteto-mode the settings modal padding broke after the sidebar update. match ./mockups/settings-expected.png using the browser subagent and show before and after screenshots.
  ```

## 7. Review, clean, and land pull requests

Before opening a PR or asking teammates to review your branch, run three targeted passes:

1. **Strip AI code slop:**
   ```text
   /deslop
   ```
2. **Audit comments and flag workarounds:**
   ```text
   /no-comments
   ```
3. **Run adversarial stress-testing (`run_workflow` `workflows/interrogate.py`):**
   ```text
   /interrogate review my branch diff against main
   ```
   Every finding returned by `/interrogate` includes an exact failing command and output; hypothetical risks and style preferences are discarded.

### Drive an open PR to merge-ready (`babysit` playbook)

```text
/poteto-mode babysit PR 42 in drive mode. check conflicts, triage review threads, and watch CI until merge-ready. do not merge.
```

For a single non-blocking status table using `watch-pr.mjs` (on Windows, Antigravity runs this with `BypassSandbox: true`):

```powershell
node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\watch-pr.mjs" --pr 42 --status-only --pretty
```

### Verify and land a green stack bottom-up (`shipping` playbook)

```text
/poteto-mode land the verified stack starting at PR 42 through PR 44. verify each PR independently first, then merge bottom-up.
```

## 8. Run unattended work, pause cleanly, and pick up later

### Overnight or long-running tasks (`autonomous-run` playbook)

State a concrete pass/fail exit predicate and tell `/poteto-mode` not to stop until it passes:

```text
/poteto-mode I am stepping away. keep going until `npm test` and `npm run typecheck` both exit 0 with zero skipped tests. log your decisions in decisions.tsv.
```

Under the hood, `/poteto-mode` arms the `Stop` hook via `dstack-ctl.mjs autonomous start`, uses Antigravity's `schedule` tool for event or interval wakeups, and appends each decision to `decisions.tsv` via `scripts/log.mjs`. For extra thorough overnight persistence, you can also combine this with Antigravity's `/goal` slash command.

### Pause safely or pick up an existing branch

- Pause cleanly before switching tasks:
  ```text
  /poteto-mode pause safely and leave a resume checkpoint for the auth migration branch.
  ```
- Resume prior work without redoing finished steps:
  ```text
  /poteto-mode take over branch feat/auth-migration from where the previous session stopped.
  ```
- Catch up on what changed in the current chat:
  ```text
  /ketchup
  ```

### Reclaim disk from merged worktrees (`worktree-cleanup` playbook)

```text
/poteto-mode audit my git worktrees and prune only the ones that are merged, clean, and not in use by an active chat.
```

## 9. Keep the repository improving over time

Use four maintenance skills periodically in an existing project:

- **`/correct`** after you catch yourself repeating the same correction to agents twice:
  ```text
  /poteto-mode run correct on the last two weeks of chats. turn recurring date-timezone mistakes into a TypeScript type or lint check.
  ```
- **`/no-prose`** when `AGENTS.md` or local docs grow bloated with rules that tests or linters should enforce instead:
  ```text
  /poteto-mode run no-prose on AGENTS.md and .agents/skills/
  ```
- **`/reflect`** after a tough session finishes, to fold lessons into an existing skill.
- **`/maintain-verification-skill`** and **`/maintain-formal-verification-skill`** after major refactors so your `.agents/skills/verify-*` feature map and formal models stay true to the live code.
