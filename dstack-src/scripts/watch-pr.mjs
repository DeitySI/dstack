#!/usr/bin/env node
// Zero-dependency Node v24 native TypeScript launcher for dstack's watch-pr.
// Uses Node's built-in `node:util` parseArgs + imports upstream github.ts, policy.ts,
// render.ts, and types.ts directly (no Bun and no npm/commander install required).
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs as nodeParseArgs } from "node:util";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Ensure Windows GitHub CLI install folder is visible to upstream github.ts `spawn("gh", ...)`
// even when Antigravity has not restarted since `winget install GitHub.cli`.
if (process.platform === "win32") {
  const ghWinDir = "C:\\Program Files\\GitHub CLI";
  const currentPath = process.env.PATH || "";
  if (existsSync(join(ghWinDir, "gh.exe")) && !currentPath.toLowerCase().includes(ghWinDir.toLowerCase())) {
    process.env.PATH = `${currentPath}${delimiter}${ghWinDir}`;
  }
}

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const WATCH_PR_DIR = join(PLUGIN_ROOT, "skills", "poteto-mode", "scripts", "watch-pr");

const [githubMod, policyMod, renderMod, typesMod] = await Promise.all([
  import(pathToFileURL(join(WATCH_PR_DIR, "github.ts")).href),
  import(pathToFileURL(join(WATCH_PR_DIR, "policy.ts")).href),
  import(pathToFileURL(join(WATCH_PR_DIR, "render.ts")).href),
  import(pathToFileURL(join(WATCH_PR_DIR, "types.ts")).href),
]);

const { GhGitHubReader, WatcherQueryError, discoverStack, resolveContext } = githubMod;
const { runQueued, runSimple, statusQueryVerdict, verdictFactory } = policyMod;
const { renderJson, renderPretty } = renderMod;
const { nonEmpty, parsePrNumber } = typesMod;

const HELP_TEXT = [
  "Usage: watch-pr [options]",
  "",
  "Watch one pull request, a connected stack, or an immutable queued stack.",
  "JSON (NDJSON while polling) is the default; --pretty renders human text.",
  "",
  "Options:",
  "  --owner <owner>             GitHub repository owner",
  "  --repo <repo>               GitHub repository name",
  "  --pr <number>               pull request number",
  "  --stack                     watch the connected open stack (default: false)",
  "  --queued-stack              watch the captured stack until all PRs merge (default: false)",
  "  --stack-prs <n,...>         frozen bottom-to-top queue (queued mode only)",
  "  --interval <seconds>        poll interval (default: 60)",
  "  --sweep-interval <seconds>  whole-stack sweep interval (default: 300)",
  "  --timeout <seconds>         deadline; 0 disables it (default: 0)",
  "  --max-query-errors <count>  consecutive query-error budget (default: 5)",
  "  --status-only               print one status table and exit 0 (default: false)",
  "  --allow-draft               do not treat a draft as a merge gate (default: false)",
  "  --pretty                    render human text instead of JSON (default: false)",
  "  -h, --help                  display help for command",
  "",
].join("\n");

class ArgError extends Error {}

function positiveNumber(value, flag) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new ArgError(`error: option '${flag}' argument '${value}' is invalid. must be greater than zero`);
  }
  return parsed;
}

function nonNegativeNumber(value, flag) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new ArgError(`error: option '${flag}' argument '${value}' is invalid. must be zero or greater`);
  }
  return parsed;
}

function positiveInteger(value, flag) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new ArgError(`error: option '${flag}' argument '${value}' is invalid. must be a positive integer`);
  }
  return parsed;
}

function prNumber(value, flag) {
  try {
    return parsePrNumber(Number(String(value).replace(/^#/, "")));
  } catch {
    throw new ArgError(`error: option '${flag}' argument '${value}' is invalid. must be a positive integer`);
  }
}

function stackPrList(value) {
  const numbers = String(value)
    .split(",")
    .map((part) => prNumber(part.trim(), "--stack-prs"));
  if (new Set(numbers).size !== numbers.length) {
    throw new ArgError("error: option '--stack-prs' contains a duplicate PR");
  }
  const parsed = nonEmpty(numbers);
  if (parsed === null) {
    throw new ArgError("error: option '--stack-prs' cannot be empty");
  }
  return parsed;
}

function parseCliArgs(argv) {
  let parsed;
  try {
    parsed = nodeParseArgs({
      args: argv,
      strict: true,
      allowPositionals: false,
      options: {
        owner: { type: "string" },
        repo: { type: "string" },
        pr: { type: "string" },
        stack: { type: "boolean", default: false },
        "queued-stack": { type: "boolean", default: false },
        "stack-prs": { type: "string" },
        interval: { type: "string", default: "60" },
        "sweep-interval": { type: "string", default: "300" },
        timeout: { type: "string", default: "0" },
        "max-query-errors": { type: "string", default: "5" },
        "status-only": { type: "boolean", default: false },
        "allow-draft": { type: "boolean", default: false },
        pretty: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (err) {
    throw new ArgError(`error: ${err.message}`);
  }

  const v = parsed.values;
  if (v.help) {
    return { help: true };
  }
  if (v.stack && v["queued-stack"]) {
    throw new ArgError("error: option '--stack' cannot be used with option '--queued-stack'");
  }
  if (v["stack-prs"] !== undefined && !v["queued-stack"]) {
    throw new ArgError("error: --stack-prs requires --queued-stack");
  }

  return {
    help: false,
    owner: v.owner ?? null,
    repo: v.repo ?? null,
    pr: v.pr !== undefined ? prNumber(v.pr, "--pr") : null,
    mode: v["queued-stack"] ? "queued-stack" : v.stack ? "stack" : "single",
    stackPrs: v["stack-prs"] !== undefined ? stackPrList(v["stack-prs"]) : [],
    statusOnly: Boolean(v["status-only"]),
    pretty: Boolean(v.pretty),
    polling: {
      interval: positiveNumber(v.interval, "--interval"),
      sweepInterval: positiveNumber(v["sweep-interval"], "--sweep-interval"),
      timeout: nonNegativeNumber(v.timeout, "--timeout"),
      maxQueryErrors: positiveInteger(v["max-query-errors"], "--max-query-errors"),
      allowDraft: Boolean(v["allow-draft"]),
    },
  };
}

async function main(argv) {
  let options;
  try {
    options = parseCliArgs(argv);
  } catch (err) {
    if (err instanceof ArgError) {
      process.stderr.write(`${err.message}\n`);
      return 64;
    }
    throw err;
  }

  if (options.help) {
    process.stdout.write(HELP_TEXT);
    return 0;
  }

  const runtime = {
    reader: new GhGitHubReader(),
    clock: {
      now: () => performance.now() / 1_000,
      observedAt: () => new Date().toISOString(),
      sleep: async (seconds) => {
        await delay(seconds * 1_000);
      },
    },
    stdout: (value) => process.stdout.write(value),
    stderr: (value) => process.stderr.write(value),
  };

  const render = options.pretty ? renderPretty : renderJson;
  const emit = (verdict) => runtime.stdout(render(verdict));

  let contexts;
  try {
    const seed = await resolveContext({
      reader: runtime.reader,
      owner: options.owner,
      repo: options.repo,
      pr: options.pr ?? options.stackPrs[0] ?? null,
    });
    contexts =
      nonEmpty(options.stackPrs.map((number) => ({ ...seed, number }))) ??
      (options.mode === "single"
        ? [seed]
        : await discoverStack(runtime.reader, seed));
  } catch (error) {
    if (!(error instanceof WatcherQueryError)) throw error;
    const verdict = statusQueryVerdict(
      verdictFactory(runtime.clock, options.mode),
      1,
      error.failure
    );
    runtime.stdout(render(verdict));
    return verdict.exitCode;
  }

  const dependencies = { reader: runtime.reader, clock: runtime.clock, emit };
  const verdict =
    options.mode === "queued-stack" && !options.statusOnly
      ? await runQueued({ dependencies, contexts, options: options.polling })
      : await runSimple({
          dependencies,
          contexts,
          mode: options.mode,
          statusOnly: options.statusOnly,
          options: options.polling,
        });
  runtime.stdout(render(verdict));
  return verdict.exitCode;
}

process.exitCode = await main(process.argv.slice(2));
