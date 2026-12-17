# Using dstack in a new project

Follow these steps when you start from an empty folder and want `dstack` to help you name the problem accurately, choose the right architecture before coding, build verification before features, and ship a clean first version.

## 1. Name the problem and sharpen your prompt before writing code

New projects often fail because the first prompt is vague or leaves out real constraints. Use three lightweight skills before creating files.

### Find the right engineering terms with /reframe

If you can describe the pain point in plain words but do not know the standard pattern name, run `/reframe`:

```text
/reframe I want a local-first note app where two browser tabs can edit the same note offline, merge changes without losing text, and sync when wifi returns.
```

`/reframe` ranks 8 to 12 real technical terms (such as CRDTs, operational transformation, Lamport clocks, and IndexedDB outbox), cites real projects, borrows analogies from neighboring fields, names where each analogy breaks, and rewrites your description with precise terminology.

### Deepen the prompt with /sharpen

Before sending a large build prompt, pass it through `/sharpen`:

```text
/sharpen build a CLI task tracker in Node and TypeScript with local SQLite storage, natural-language due dates, and JSON output for scripts.
```

`/sharpen` does not start building. It tells you what an experienced engineer would add (edge cases, raw test inputs, outside verification checks), turns empirical forks into prototype questions, leaves product choices to you, and hands back a sharper prompt you can paste straight into `/poteto-mode`.

### Confirm alignment with /in-your-own-words

For a multi-paragraph product spec or brain dump, verify that the agent understood the real goal before any code exists:

```text
/poteto-mode read specs/v1.md and run in-your-own-words. do not write any code yet.
```

## 2. Initialize the repository and configure dstack

1. Open your empty project folder in Antigravity and initialize git:
   ```powershell
   git init
   ```
2. Run `/setup-dstack` to confirm your model tier budget (`large` defaults to `inherit` on your flagship model for code, architecture, Arena, and Interrogate).
3. Optionally enable sticky `poteto-mode` for this new project folder so every prompt stays rigorous from day one:
   ```powershell
   node "$env:USERPROFILE\.gemini\config\plugins\dstack\scripts\dstack-ctl.mjs" sticky on --workspace .
   ```

## 3. Settle the data model and architecture before writing logic

Apply `principle-foundational-thinking` early: getting core types, data shapes, and module boundaries right makes every later feature smaller.

### Option A: Sketch types and boundaries with /architect

Use `/architect` when you know the general direction and want clean module boundaries before implementation:

```text
/architect design the core domain types, SQLite repository boundary, and CLI command registry for our task tracker. make invalid task state transitions unrepresentable in TypeScript. stop at the sketch.
```

### Option B: Settle an empirical fork with the prototype playbook

When two implementation approaches have unclear tradeoffs (for example, two parsing libraries or two UI layouts), ask `/poteto-mode` to prototype and compare them cheaply instead of guessing:

```text
/poteto-mode prototype two approaches for the live search index: SQLite FTS5 vs in-memory trigram index. benchmark both on 20k generated notes and recommend one from measured latency and bundle size.
```

### Option C: Run a multi-candidate bakeoff with /arena

When a foundational decision is hard to reverse (schema layout, state machine design, public API shape), run `/arena`. `dstack` executes `workflows/arena.py` via `run_workflow`, launching parallel candidates in isolated git branches and running an independent-context judge against a concrete rubric:

```text
/arena design and implement the core event store and replay API for our task tracker. compare minimal, first-principles, and edge-case-focused architectures, pick the cleanest maintainable base, and graft the strongest ideas from the other candidates.
```

## 4. Build the verification check before adding features

Do not wait until v1 is "almost done" to figure out how to test it. Build your minimal project skeleton (package manifest, build, typecheck, and one smoke test), then immediately generate a project-local verification skill:

```text
/poteto-mode scaffold the minimal TypeScript CLI skeleton with strict typecheck and test runner, then run create-verification-skill to generate .agents/skills/verify-taskcli/ so every later feature can prove itself end to end.
```

What this buys you for the rest of the project:

- For a **web app**, `.agents/skills/verify-<app>/` drives your live dev server through Antigravity's `browser` subagent (`control-ui`) and Chrome DevTools MCP, capturing real screenshots, console errors, and layout metrics.
- For a **CLI or TUI**, it drives your compiled binary deterministically with `control-cli`, checking exact stdout, stderr, and exit codes.
- If your new project includes a tricky protocol, lock manager, or state machine, also run `/create-formal-verification-skill` (and `/statechart` to visualize TLA+ or Lean 4 models as Mermaid diagrams) before building features on top of it.

## 5. Build features in small verifiable units

Build one vertical slice at a time instead of asking for the whole application in one giant turn.

### Plan milestones cleanly when the project spans multiple PRs

```text
/poteto-mode create a multi-phase plan for v1 broken into 4 independent PRs: (1) storage and schema, (2) add, list, and done commands, (3) natural-language due dates, (4) JSON output and export. do not implement yet.
```

### Implement each slice with /poteto-mode

```text
/poteto-mode implement phase 1 (storage and schema) from the plan. apply type-system-discipline and boundary-discipline. done means migrations are idempotent across repeated startups and all storage tests pass.
```

Tips that keep new projects fast and clean:

- Say `new task.` at the start of a prompt whenever you switch from one phase or subject to a new one inside the same chat, so `/poteto-mode` matches a fresh playbook instead of continuing the old one.
- For pure logic or parsers with fast local tests, invoke `/tdd` directly.
- For TypeScript codebases, `/poteto-mode` can draw on `typescript-best-practices` to avoid `any` casts and unparsed boundary inputs.
- To check multiple independent modules or run a test matrix in parallel, run `/swarm`:
  ```text
  /swarm verify all 4 CLI subcommands (add, list, done, export) against the empty DB, corrupt DB, and 10k-row fixtures. one worker per command. return one report.
  ```

## 6. Clean, stress-test, document, and publish v1

Before your first public push or v1 release, run `dstack`'s final quality gate:

1. **Remove AI slop and tighten style:**
   ```text
   /deslop
   ```
2. **Audit comments and remove workarounds:**
   ```text
   /no-comments
   ```
3. **Adversarial review (`workflows/interrogate.py`):**
   ```text
   /interrogate stress-test the entire v1 implementation against specs/v1.md. keep only bugs proven by a failing command.
   ```
4. **Write clean user documentation and README:**
   ```text
   /poteto-mode write README.md using technical-writing and unslop. verify every command in the README by running it directly.
   ```
5. **Create the GitHub repository and open or land PRs:**
   Use `gh repo create` (run with `BypassSandbox: true` on Windows) to publish your repo, then use `opening-a-pr`, `babysit`, and `shipping` playbooks for ongoing feature branches.

## 7. Capture your working style as the project matures

Once you have a couple weeks of chats in the new project:

1. Run `/automate-me` to mine your workspace transcripts and generate a personal `<your-name>-mode` skill under `.agents/skills/` that wraps `dstack` with your exact preferences.
2. Run `/correct` whenever an agent repeats a repo-specific mistake, encoding the fix as a type, lint rule, or test instead of adding another paragraph to `AGENTS.md`.
3. Run `/reflect` after hard milestones to improve your project-local skills based on what actually happened.
