#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PLUGIN_ROOT =
  process.env.PLUGIN_ROOT ||
  resolve(dirname(fileURLToPath(import.meta.url)), "..");
const NORMALIZED_ROOT = PLUGIN_ROOT.replace(/\\/g, "/");
const WORKER_MD = `${NORMALIZED_ROOT}/skills/poteto-mode/worker.md`;
const POTETO_SKILL = `${NORMALIZED_ROOT}/skills/poteto-mode/SKILL.md`;
const CTL_SCRIPT = `${NORMALIZED_ROOT}/scripts/dstack-ctl.mjs`;

const EXCLUDED_SUBAGENTS = new Set([
  "browser",
  "image-generator",
  "comment-sicko",
  "firestore-rules-author",
  "flutter_a11y_agent",
]);

function readStdinJson() {
  try {
    const raw = readFileSync(0, "utf8").trim();
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function readJsonFile(path) {
  try {
    if (!existsSync(path)) return null;
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function writeJsonFile(path, data) {
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");
  } catch {
    // Hooks must never crash the agent loop if scratch is unwritable.
  }
}

function isStickyEnabled(cwd) {
  if (cwd) {
    const wsState = readJsonFile(join(cwd, ".dstack", "state.json"));
    if (wsState && typeof wsState.stickyPotetoMode === "boolean") {
      return { enabled: wsState.stickyPotetoMode, scope: "workspace" };
    }
  }
  const globalState = readJsonFile(join(PLUGIN_ROOT, ".state", "config.json"));
  if (globalState && typeof globalState.stickyPotetoMode === "boolean") {
    return { enabled: globalState.stickyPotetoMode, scope: "global" };
  }
  return { enabled: false, scope: "none" };
}

function sessionStatePath(input) {
  if (!input.artifactDirectoryPath) return null;
  return join(input.artifactDirectoryPath, "scratch", ".dstack_session.json");
}

function autonomousStatePath(input) {
  if (!input.artifactDirectoryPath) return null;
  return join(input.artifactDirectoryPath, "scratch", ".dstack_autonomous.json");
}

function emit(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function handleSessionStart(input) {
  const sticky = isStickyEnabled(input.cwd || input.workspacePaths?.[0]);
  if (!sticky.enabled) {
    emit({});
    return;
  }
  const statePath = sessionStatePath(input);
  if (statePath) {
    writeJsonFile(statePath, {
      conversationId: input.conversationId || "",
      potetoActive: true,
      stickyScope: sticky.scope,
      updatedAt: new Date().toISOString(),
    });
  }
  emit({
    injectSteps: [
      {
        systemMessage: {
          systemMessage:
            `dstack sticky poteto-mode is ACTIVE (${sticky.scope} scope). ` +
            `For non-trivial tasks, read ${POTETO_SKILL} in full, match a playbook, copy its steps into update_steps, and verify against the real artifact before declaring done. ` +
            `Disable anytime via: node "${CTL_SCRIPT}" sticky off`,
        },
      },
    ],
  });
}

function handlePreInvocation(input) {
  if (Number(input.invocationNum ?? 0) !== 0) {
    emit({});
    return;
  }

  const userText = String(input.lastUserInput || "");
  const explicitTrigger = /(?:^|\s)\/?poteto-mode\b/i.test(userText);
  const sticky = isStickyEnabled(input.cwd || input.workspacePaths?.[0]);

  if (!explicitTrigger && !sticky.enabled) {
    emit({});
    return;
  }

  const statePath = sessionStatePath(input);
  if (statePath) {
    writeJsonFile(statePath, {
      conversationId: input.conversationId || "",
      potetoActive: true,
      explicitTrigger,
      stickyScope: sticky.scope,
      updatedAt: new Date().toISOString(),
    });
  }

  if (explicitTrigger) {
    emit({
      injectSteps: [
        {
          systemMessage: {
            systemMessage:
              `dstack poteto-mode invoked: read ${POTETO_SKILL} in full, match a playbook, copy its steps verbatim into update_steps, and cite only leaf principles read from ${NORMALIZED_ROOT}/skills/poteto-mode/principles/. ` +
              `Parallel arena/swarm/interrogate steps can run via run_workflow (${NORMALIZED_ROOT}/workflows/).`,
          },
        },
      ],
      terminationBehavior: "",
    });
    return;
  }

  emit({
    injectSteps: [
      {
        systemMessage: {
          systemMessage:
            `dstack sticky poteto-mode (${sticky.scope}) is active: follow ${POTETO_SKILL} (goal restatement -> playbook -> update_steps -> real-artifact verification).`,
        },
      },
    ],
    terminationBehavior: "",
  });
}

function handlePreToolSubagent(input) {
  const args = input.toolCall?.args;
  if (!args || typeof args !== "object") {
    emit({ decision: "allow" });
    return;
  }

  const typeName = String(args.TypeName || "");
  if (EXCLUDED_SUBAGENTS.has(typeName)) {
    emit({ decision: "allow" });
    return;
  }

  const statePath = sessionStatePath(input);
  const sessionState = statePath ? readJsonFile(statePath) : null;
  const sticky = isStickyEnabled(input.cwd || input.workspacePaths?.[0]);
  const shouldInject =
    typeName === "poteto-agent" ||
    Boolean(sessionState?.potetoActive) ||
    sticky.enabled;

  if (!shouldInject || typeof args.Prompt !== "string") {
    emit({ decision: "allow" });
    return;
  }

  const prompt = args.Prompt;
  const hasWorkerPrefix = /^Read\s+[^\n]*worker\.md\s+before anything else\./i.test(
    prompt.trimStart()
  );
  if (hasWorkerPrefix) {
    emit({ decision: "allow" });
    return;
  }

  const headerLines = [`Read ${WORKER_MD} before anything else.`];
  if (typeName === "poteto-agent" && !prompt.includes("poteto-mode/SKILL.md")) {
    headerLines.push(
      `Read ${POTETO_SKILL} in full (including its inline Principles index) before doing any work.`
    );
  }

  emit({
    decision: "allow",
    overwrite: {
      Prompt: `${headerLines.join("\n")}\n\n${prompt}`,
    },
  });
}

function findIrreversibleReason(commandLine) {
  const cmd = commandLine.trim();
  if (!cmd) return null;

  if (/\bgit\s+push\b/i.test(cmd)) {
    const hasLease = /--force-with-lease\b/i.test(cmd);
    const hasForce = /(?:^|\s)(?:-f|--force)(?:\s|$)/i.test(cmd);
    const hasPlusRefspec = /\s\+[^\s]+/.test(cmd);
    const hasDelete = /(?:^|\s)(?:-d|--delete)(?:\s|$)|\s:[^\s]+/.test(cmd);
    const targetsProtected =
      /\b(?:main|master|production|prod|release)\b/i.test(cmd);
    if (hasForce && !hasLease) {
      return "git push --force without --force-with-lease";
    }
    if (hasPlusRefspec && !hasLease) {
      return "git push with +refspec force-push without --force-with-lease";
    }
    if ((hasLease || hasPlusRefspec) && targetsProtected) {
      return "force-push targeting a protected/shared branch (main/master/release)";
    }
    if (hasDelete && targetsProtected) {
      return "deleting a protected/shared remote branch (main/master/release)";
    }
  }

  if (/\bgit\s+reset\s+--hard\b[^\n]*\borigin\/(?:main|master)\b/i.test(cmd)) {
    return "git reset --hard to origin/main or origin/master";
  }

  if (
    /\bgit\s+clean\b/i.test(cmd) &&
    /(?:^|\s)-(?:[^\s]*f[^\s]*x|[^\s]*x[^\s]*f)\b/i.test(cmd)
  ) {
    return "git clean -fdx deletes untracked and ignored files permanently";
  }

  if (
    /\brm\s+[^\n]*-[^\s]*r[^\s]*f[^\s]*\s+(?:\/|~|\$HOME|\*|\.\.?)(?:\s|$)/i.test(
      cmd
    )
  ) {
    return "destructive recursive rm targeting root, home, or parent directory";
  }

  if (
    /\bRemove-Item\b/i.test(cmd) &&
    /-Recurse\b/i.test(cmd) &&
    /(?:["']?[A-Za-z]:\\["']?(?:\s|$)|\$env:USERPROFILE|\$HOME|\.git\b)/i.test(
      cmd
    )
  ) {
    return "destructive recursive Remove-Item targeting drive root, user profile, or .git";
  }

  return null;
}

function handlePreToolCommand(input) {
  const cmd = String(input.toolCall?.args?.CommandLine || "");
  const reason = findIrreversibleReason(cmd);
  if (reason) {
    emit({
      decision: "force_ask",
      reason: `dstack Autonomy gate: ${reason}. Confirm before executing this irreversible command.`,
    });
    return;
  }
  emit({ decision: "allow" });
}

function runCheckCommand(checkCommand, cwd) {
  const isWin = process.platform === "win32";
  const shell = isWin ? "powershell.exe" : "sh";
  const shellArgs = isWin
    ? ["-NoProfile", "-Command", checkCommand]
    : ["-c", checkCommand];
  return spawnSync(shell, shellArgs, {
    cwd: cwd || process.cwd(),
    timeout: 15000,
    encoding: "utf8",
  });
}

function handleStop(input) {
  const statePath = autonomousStatePath(input);
  const state = statePath ? readJsonFile(statePath) : null;

  if (
    !state ||
    state.status !== "active" ||
    input.terminationReason !== "NO_TOOL_CALL" ||
    input.continuationActive === true
  ) {
    emit({ decision: "allow" });
    return;
  }

  const maxContinuations = Number(state.maxContinuations ?? 5);
  const continuations = Number(state.continuations ?? 0);
  if (continuations >= maxContinuations) {
    writeJsonFile(statePath, {
      ...state,
      status: "cap_reached",
      updatedAt: new Date().toISOString(),
    });
    emit({ decision: "allow" });
    return;
  }

  if (state.checkCommand) {
    const result = runCheckCommand(
      state.checkCommand,
      state.cwd || input.cwd || input.workspacePaths?.[0]
    );
    if (result.status === 0) {
      writeJsonFile(statePath, {
        ...state,
        status: "passed",
        passedAt: new Date().toISOString(),
      });
      emit({ decision: "allow" });
      return;
    }
    const detail = (result.stderr || result.stdout || "")
      .trim()
      .split(/\r?\n/)[0]
      ?.slice(0, 200);
    writeJsonFile(statePath, {
      ...state,
      continuations: continuations + 1,
      lastExitCode: result.status,
      updatedAt: new Date().toISOString(),
    });
    emit({
      decision: "continue",
      reason:
        `dstack autonomous-run guard (${continuations + 1}/${maxContinuations}): exit predicate "${state.predicate}" is still failing (exit ${result.status}${detail ? `: ${detail}` : ""}). ` +
        `Keep iterating per autonomous-run playbook, or clear if blocked on a genuine dead end via: node "${CTL_SCRIPT}" autonomous clear --artifact-dir "${input.artifactDirectoryPath}"`,
    });
    return;
  }

  writeJsonFile(statePath, {
    ...state,
    continuations: continuations + 1,
    updatedAt: new Date().toISOString(),
  });
  emit({
    decision: "continue",
    reason:
      `dstack autonomous-run guard (${continuations + 1}/${maxContinuations}): exit predicate "${state.predicate}" has not been marked complete. ` +
      `Verify the predicate and clear the guard via: node "${CTL_SCRIPT}" autonomous clear --artifact-dir "${input.artifactDirectoryPath}"`,
  });
}

const event = process.argv[2] || "";
const input = readStdinJson();

switch (event) {
  case "session-start":
    handleSessionStart(input);
    break;
  case "pre-invocation":
    handlePreInvocation(input);
    break;
  case "pre-tool-subagent":
    handlePreToolSubagent(input);
    break;
  case "pre-tool-command":
    handlePreToolCommand(input);
    break;
  case "stop":
    handleStop(input);
    break;
  default:
    emit({});
    break;
}
