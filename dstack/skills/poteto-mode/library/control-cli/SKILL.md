---
name: control-cli
description: Drive, inspect, and profile an interactive CLI or TUI deterministically on Windows (PowerShell/Node/Python) or Unix (tmux/PTY). Use for CLI UX checks, startup regressions, hangs, prompt flows, and before/after terminal transcripts.
---

# Control CLI (Cross-Platform)

Exercise a CLI or TUI deterministically with scripted input and captured stdout/stderr/exit-code transcripts instead of ad-hoc guesswork.

## Setup Priority

1. **Repo-native harness first:** Reuse checked-in e2e scripts, snapshot tests, or test fixtures.
2. **Windows (PowerShell / Node v24 / Python):**
   - For non-interactive CLIs, run deterministic commands via `run_command` capturing stdout, stderr, exit code, and timing (`Measure-Command` or Node `performance.now()`).
   - For interactive stdin prompts, drive via a small Node `node:child_process` `spawn` harness in `<Artifact Directory Path>/scratch/` sending deterministic input lines on expected prompt markers (never blind sleeps unless explained) with an explicit timeout.
   - For Node CLIs needing CPU profiles or heap snapshots, pass `--cpu-prof --cpu-prof-dir=<scratch>` or `--heap-prof` directly to `node`.
3. **Unix / WSL (`tmux` or Python `pty`):**
   - Use `tmux new-session -d` + `capture-pane` + `send-keys` + `kill-session`, or Python `pty.openpty()`.

## Harness Loop

1. Identify the exact command and minimal reproducible workspace/fixture.
2. Capture baseline BEFORE output (or failing repro output) and exit code.
3. Send one deterministic action at a time, waiting on explicit prompt/output markers.
4. Capture AFTER output, exit code, and any timing/profile artifact.
5. Kill spawned processes and clean temp dirs when done.

## Guardrails

- Never send secrets or destructive commands into a controlled test session.
- Keep temporary harnesses under `<Artifact Directory Path>/scratch/`, never cluttering the repo.
- Always report the exact command run, exit code, and verbatim key output lines.
