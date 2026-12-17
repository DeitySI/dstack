#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function readJson(path) {
  try {
    if (!existsSync(path)) return null;
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function parseFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function cmdSticky(positional, flags) {
  const mode = positional[0];
  if (mode !== "on" && mode !== "off") {
    console.error("usage: dstack-ctl.mjs sticky <on|off> [--workspace <dir>]");
    process.exit(2);
  }
  const enabled = mode === "on";
  const targetPath = flags.workspace
    ? join(resolve(String(flags.workspace)), ".dstack", "state.json")
    : join(PLUGIN_ROOT, ".state", "config.json");
  const existing = readJson(targetPath) || {};
  writeJson(targetPath, {
    ...existing,
    stickyPotetoMode: enabled,
    updatedAt: new Date().toISOString(),
  });
  const scope = flags.workspace ? `workspace (${resolve(String(flags.workspace))})` : "global";
  console.log(`dstack sticky poteto-mode: ${enabled ? "ON" : "OFF"} [${scope}] -> ${targetPath}`);
}

function cmdAutonomous(positional, flags) {
  const sub = positional[0];
  const artifactDir = flags["artifact-dir"] ? resolve(String(flags["artifact-dir"])) : null;
  if (!artifactDir) {
    console.error("error: --artifact-dir <path> is required");
    process.exit(2);
  }
  const statePath = join(artifactDir, "scratch", ".dstack_autonomous.json");

  if (sub === "start") {
    const predicate = flags.predicate ? String(flags.predicate) : "";
    if (!predicate) {
      console.error("error: --predicate <text> is required");
      process.exit(2);
    }
    const maxContinuations = flags.max ? Number(flags.max) : 5;
    writeJson(statePath, {
      status: "active",
      predicate,
      checkCommand: flags.check ? String(flags.check) : "",
      cwd: flags.cwd ? resolve(String(flags.cwd)) : process.cwd(),
      maxContinuations: Number.isFinite(maxContinuations) && maxContinuations > 0 ? maxContinuations : 5,
      continuations: 0,
      startedAt: new Date().toISOString(),
    });
    console.log(`dstack autonomous guard ARMED -> ${statePath}`);
    return;
  }

  if (sub === "clear") {
    if (existsSync(statePath)) rmSync(statePath, { force: true });
    console.log(`dstack autonomous guard CLEARED -> ${statePath}`);
    return;
  }

  if (sub === "status") {
    const state = readJson(statePath);
    console.log(JSON.stringify(state || { status: "inactive" }, null, 2));
    return;
  }

  console.error("usage: dstack-ctl.mjs autonomous <start|clear|status> --artifact-dir <dir> [--predicate ...] [--check ...] [--max N]");
  process.exit(2);
}

function resolveGhBinary() {
  if (spawnSync("gh", ["--version"], { encoding: "utf8" }).status === 0) return "gh";
  const winDefault = "C:\\Program Files\\GitHub CLI\\gh.exe";
  if (process.platform === "win32" && existsSync(winDefault)) return winDefault;
  return "gh";
}

function cmdStatus(flags) {
  const globalState = readJson(join(PLUGIN_ROOT, ".state", "config.json")) || {};
  const wsDir = flags.workspace ? resolve(String(flags.workspace)) : process.cwd();
  const wsState = readJson(join(wsDir, ".dstack", "state.json")) || {};
  const modelsPath = join(PLUGIN_ROOT, "rules", "dstack-models.md");
  const ghBin = resolveGhBinary();
  const ghCheck = spawnSync(ghBin, ["auth", "status"], { encoding: "utf8" });

  const out = {
    pluginRoot: PLUGIN_ROOT,
    stickyGlobal: Boolean(globalState.stickyPotetoMode),
    stickyWorkspace: typeof wsState.stickyPotetoMode === "boolean" ? wsState.stickyPotetoMode : null,
    modelsFile: existsSync(modelsPath) ? modelsPath : null,
    ghInstalled: ghCheck.error == null,
    ghAuthenticated: ghCheck.status === 0,
  };
  if (flags["artifact-dir"]) {
    const autoPath = join(resolve(String(flags["artifact-dir"])), "scratch", ".dstack_autonomous.json");
    out.autonomous = readJson(autoPath) || { status: "inactive" };
  }
  console.log(JSON.stringify(out, null, 2));
}

const { positional, flags } = parseFlags(process.argv.slice(2));
const cmd = positional[0];
const rest = positional.slice(1);

switch (cmd) {
  case "sticky":
    cmdSticky(rest, flags);
    break;
  case "autonomous":
    cmdAutonomous(rest, flags);
    break;
  case "status":
    cmdStatus(flags);
    break;
  default:
    console.log(
      [
        "dstack-ctl.mjs — Antigravity dstack runtime controller",
        "",
        "Commands:",
        "  status [--workspace <dir>] [--artifact-dir <dir>]",
        "  sticky <on|off> [--workspace <dir>]",
        "  autonomous start --artifact-dir <dir> --predicate <text> [--check <cmd>] [--cwd <dir>] [--max <n>]",
        "  autonomous clear --artifact-dir <dir>",
        "  autonomous status --artifact-dir <dir>",
      ].join("\n")
    );
    process.exit(cmd ? 2 : 0);
}
