---
name: setup-dstack
description: Configure dstack model tiers, sticky poteto-mode, GitHub CLI readiness, and project verification skills in Antigravity. Use for /setup-dstack, /setup-pstack, "configure dstack models", "dstack budget", or changing dstack settings.
---

# Setup dstack (Antigravity)

Configure `~/.gemini/config/plugins/dstack/rules/dstack-models.md` (per-role model tiers), sticky `poteto-mode`, and optional project verification skills.

## Steps

### 1. Inspect current state

Run:

```powershell
node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs" status
```

Read `~/.gemini/config/plugins/dstack/rules/dstack-models.md` if it exists. Check `gh auth status` readiness from the status output and note whether the active workspace already has a project-local `verify-*` or formal verification skill under `.agents/skills/`.

### 2. Choose reasoning budget & sticky mode

Use `ask_question` with two concise questions:

1. **Reasoning budget for `dstack` delegates and workflow panels:**
   - `(Recommended) large — flagship inherit for code/judgment, pro for workers, 3-seat panels (inherit, pro, flash)`
   - `medium — inherit for core code, pro for judgment, flash for swarm workers, 2-seat panels (inherit, pro)`
   - `small — pro for code, flash for workers/judgment, 2-seat panels (pro, flash)`
2. **Sticky `poteto-mode` default (enforced by `dstack` lifecycle hooks):**
   - `(Recommended) Off by default (activate per-task with /poteto-mode, toggle anytime with dstack-ctl.mjs sticky on)`
   - `On for this workspace only (.dstack/state.json)`
   - `On globally across all Antigravity workspaces`

### 3. Map & write `dstack-models.md`

Antigravity's `invoke_subagent` and `run_workflow` accept `Model` tiers: `inherit` (session flagship model, e.g., Gemini 4 Neon XHigh), `pro`, `flash`, and `flash_lite`.

Overwrite `~/.gemini/config/plugins/dstack/rules/dstack-models.md` idempotently with the chosen preset (or any custom role overrides the user requests):

- **`large` preset:**
  - `feature, refactoring: inherit`
  - `bug-fix: inherit`
  - `perf-issue: inherit`
  - `hillclimb: inherit`
  - `judgment and prose: inherit`
  - `arena runners: inherit, pro, flash`
  - `arena cross-judge pool: pro, inherit`
  - `swarm workers: pro`
  - `interrogate reviewers: inherit, pro, flash`
  - `transcript mining: flash`
- **`medium` preset:**
  - `feature, refactoring: inherit`
  - `bug-fix: inherit`
  - `perf-issue: pro`
  - `hillclimb: pro`
  - `judgment and prose: pro`
  - `arena runners: inherit, pro`
  - `arena cross-judge pool: pro, inherit`
  - `swarm workers: flash`
  - `interrogate reviewers: inherit, pro`
  - `transcript mining: flash`
- **`small` preset:**
  - `feature, refactoring: pro`
  - `bug-fix: pro`
  - `perf-issue: pro`
  - `hillclimb: pro`
  - `judgment and prose: flash`
  - `arena runners: pro, flash`
  - `arena cross-judge pool: pro, flash`
  - `swarm workers: flash`
  - `interrogate reviewers: pro, flash`
  - `transcript mining: flash_lite`

### 4. Apply sticky mode choice

Run the matching `dstack-ctl.mjs` command:
- Global on: `node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs" sticky on`
- Workspace on: `node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs" sticky on --workspace "<cwd>"`
- Off: `node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs" sticky off`

### 5. Offer verification skills (optional)

1. If the workspace has no `verify-*` skill under `.agents/skills/`, offer once to generate one using `~/.gemini/config/plugins/dstack/skills/poteto-mode/library/create-verification-skill/SKILL.md`.
2. If the workspace has no formal verification skill under `.agents/skills/`, offer once to generate one using `~/.gemini/config/plugins/dstack/skills/poteto-mode/library/create-formal-verification-skill/SKILL.md`.

### 6. Confirm

Report the written model tier table, sticky mode status, `gh` auth status (if unauthenticated, give `gh auth login`), and that changes apply immediately on the next turn.
