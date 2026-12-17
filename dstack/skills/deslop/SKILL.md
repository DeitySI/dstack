---
name: deslop
description: Remove AI-generated code slop and clean up code style on the current branch diff before commit or review. Use for /deslop or before committing in poteto-mode.
---

# Remove AI Code Slop

Check the diff against the base branch (default `main`) and remove AI-generated slop introduced in the branch.

## Focus Areas

- Extra comments that are unnecessary or inconsistent with local style
- Defensive checks or `try`/`catch` blocks that are abnormal for trusted internal code paths (per **boundary-discipline**)
- Type casts like `as any` or suppressions used only to bypass type errors (per **type-system-discipline**)
- Deeply nested code that should be simplified with early returns (per **minimize-reader-load**)
- Dead helpers, one-caller wrappers, unused imports, or patterns inconsistent with the surrounding codebase (per **laziness-protocol**)

## Guardrails

- Keep behavior unchanged unless fixing a clear bug.
- Prefer minimal, focused edits over broad rewrites.
- Re-run tests/typecheck/lint after cleanup to verify nothing broke.
- Keep the final summary concise (1-3 sentences).
