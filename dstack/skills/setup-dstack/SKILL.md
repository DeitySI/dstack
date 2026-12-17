---
name: setup-dstack
description: Configure dstack model tiers, sticky poteto-mode, GitHub CLI readiness, and project verification skills in Antigravity. Use for /setup-dstack, /setup-pstack, "configure dstack models", "dstack budget", or changing dstack settings.
---

# Setup dstack (Antigravity)

Configure `~/.gemini/config/plugins/dstack/rules/dstack-models.md` (per-role Antigravity model tiers), sticky `poteto-mode`, and optional project verification skills.

## Understanding Antigravity Model Tiers

Antigravity's current models are **Gemini 4 Neon** (Low/Medium/High/XHigh), **Gemini 4 Carbon**, **Gemini 4 Hydrogen**, and **Orchestrator** (plus third-party models if enabled on your plan).

However, Antigravity's `invoke_subagent` (`Model`) and `run_workflow` (`agent(model=...)`) APIs strictly accept four abstract tier enums (not raw model slugs):

- `inherit` — runs on your active session model (e.g., Gemini 4 Neon XHigh). Use this for flagship reasoning, code, judgment, Arena candidates, and Interrogate adversaries.
- `pro` — Antigravity's general large-model tier.
- `flash` — Antigravity's fast, lightweight tier. Reserve for bulk transcript mining (`recall`, `automate-me`), simple exploration, and `browser` subagent UI driving.
- `flash_lite` — lightest tier for trivial high-fan-out classification.

For true multi-vendor panels (mixing Gemini with third-party models), use Antigravity's `/swarm` where `swarm(action="models")` accepts specific model names.

## Steps

### 1. Inspect current state

Run (with `BypassSandbox: true` on Windows so `gh` config is readable):

```powershell
node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs" status
```

Read `~/.gemini/config/plugins/dstack/rules/dstack-models.md` if it exists so existing custom per-role overrides are preserved unless the user asks to change them. Check whether the active workspace already has a project-local `verify-*` or formal verification skill under `.agents/skills/`.

### 2. Choose reasoning budget & sticky mode

Use `ask_question` with two questions:

1. **Starting tier budget for `dstack` delegates and workflow panels:**
   - `(Recommended) large — flagship inherit across code, judgment, swarm workers, and 3-seat Arena/Interrogate panels (flash only for mining & browser)`
   - `medium — inherit for core code & judgment, pro for swarm workers and 2nd panel seat (2-seat panels: inherit, pro), flash for mining & browser`
   - `small — pro for code & 2-seat panels (pro, pro), flash for judgment/workers/mining/browser, flash_lite for trivial scans`
2. **Sticky `poteto-mode` default (enforced by `dstack` lifecycle hooks):**
   - `(Recommended) Off by default (activate per-task with /poteto-mode, toggle anytime with dstack-ctl.mjs sticky on)`
   - `On for this workspace only (.dstack/state.json)`
   - `On globally across all Antigravity workspaces`

### 3. Show resulting per-role table & allow per-role overrides

Build the working table from the chosen preset below (retaining any custom role overrides from an existing `# defaults: 4` file unless the user explicitly changed budget):

| Role | `large` (default) | `medium` | `small` |
| --- | --- | --- | --- |
| `feature, refactoring` | `inherit` | `inherit` | `pro` |
| `bug-fix` | `inherit` | `inherit` | `pro` |
| `perf-issue` | `inherit` | `pro` | `pro` |
| `hillclimb` | `inherit` | `pro` | `pro` |
| `judgment and prose` | `inherit` | `inherit` | `flash` |
| `arena runners` | `inherit, inherit, inherit` | `inherit, pro` | `pro, pro` |
| `arena cross-judge pool` | `inherit, pro` | `inherit, pro` | `pro, flash` |
| `swarm workers` | `inherit` | `pro` | `flash` |
| `interrogate reviewers` | `inherit, inherit, inherit` | `inherit, pro` | `pro, pro` |
| `transcript mining` | `flash` | `flash` | `flash_lite` |
| `browser verification` | `flash` | `flash` | `flash` |

Display this table and ask once via `ask_question` whether to **Accept as-is** or **Customize specific roles** (accepting only valid enums: `inherit`, `pro`, `flash`, `flash_lite`). For panel roles (`arena runners`, `interrogate reviewers`), list length sets the fan-out count.

### 4. Write `dstack-models.md`

Overwrite `~/.gemini/config/plugins/dstack/rules/dstack-models.md` idempotently with `# defaults: 4`, `# budget: <choice>`, and one line per role. Never write unvalidated slugs outside `{inherit, pro, flash, flash_lite}`.

### 5. Apply sticky mode choice

Run the matching `dstack-ctl.mjs` command:
- Global on: `node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs" sticky on`
- Workspace on: `node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs" sticky on --workspace "<cwd>"`
- Off: `node "~/.gemini/config/plugins/dstack/scripts/dstack-ctl.mjs" sticky off`

### 6. Offer verification skills (optional)

1. If the workspace has no `verify-*` skill under `.agents/skills/`, offer once to generate one using `~/.gemini/config/plugins/dstack/skills/poteto-mode/library/create-verification-skill/SKILL.md`.
2. If the workspace has no formal verification skill under `.agents/skills/`, offer once to generate one using `~/.gemini/config/plugins/dstack/skills/poteto-mode/library/create-formal-verification-skill/SKILL.md`.

### 7. Confirm

Report the written role-to-tier table, sticky mode status, `gh` auth status (if unauthenticated, give `gh auth login --web --git-protocol https`), and confirm that changes take effect on the next turn.
