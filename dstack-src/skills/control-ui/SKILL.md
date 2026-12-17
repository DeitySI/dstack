---
name: control-ui
description: Verify web, IDE, or Electron UI behavior live with real visual and DOM evidence in Antigravity. Uses Antigravity's native browser subagent and Chrome DevTools MCP first, falling back to repo-local Playwright/CDP harnesses.
---

# Control UI (Antigravity Native)

Prove UI behavior against the live rendered app with concrete visual and DOM evidence. Never claim a UI fix works from build output or unit tests alone.

## Priority Order in Antigravity

1. **Antigravity built-in `browser` subagent (Default for interactive web/localhost UI verification):**
   - If testing a local dev server that the user also needs to view, start it with `BypassSandbox: true`; if testing headlessly inside one command, probe in the same command (per Windows sandbox rules).
   - Delegate interactive flows, click/type/scroll checks, layout/visual-parity inspection, and screenshot evidence to `invoke_subagent(TypeName="browser", Model="flash", Role="UI Verifier", Prompt=...)` with an explicit completion condition.
   - Stage reference screenshots (e.g., expected UI mockups for `visual-parity`) under `<Artifact Directory Path>/browser_sandbox/references/<filename>` so the browser subagent can inspect them via `read_file`.
   - Always verify the browser subagent's claimed sites and screenshot paths against the host-verified `BROWSER_HOST_FACTS` system message.
2. **Chrome DevTools MCP skills (Default for performance, LCP, memory leaks, cookies/auth, and accessibility):**
   - Performance / traces / Core Web Vitals: read the installed `chrome-devtools` and `debug-optimize-lcp` skills.
   - Memory leaks / heap snapshots: read the installed `memory-leak-debugging` skill.
   - Accessibility / keyboard / contrast audits: read the installed `a11y-debugging` skill.
   - Auth/session/cookie bugs: read the installed `cookie-debugging` skill.
3. **Repo-local Playwright / Cypress / Electron CDP harness (Fallback for scripted CI-reproducible regressions):**
   - Prefer the repository's existing e2e test runner or Playwright setup.
   - Do not add Playwright as a project dependency just for a one-off probe.
   - Prefer accessibility roles, labels, and stable `data-*` selectors over brittle coordinates.

## Verification Loop

1. Capture the BEFORE state (screenshot, DOM snapshot, console errors, or metric baseline).
2. Perform the exact user action(s) reproducing the bug or exercising the feature.
3. Capture the AFTER state and inspect console/network errors.
4. For `visual-parity` or before/after UI proof, copy screenshots into `<Artifact Directory Path>` and present them side-by-side in a Markdown Artifact `carousel` so the user can visually verify immediately.
5. Clean up any background dev servers started solely for verification unless the user asked to keep them running.
