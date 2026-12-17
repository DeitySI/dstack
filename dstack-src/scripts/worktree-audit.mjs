#!/usr/bin/env node
// Read-only git worktree prune audit for Antigravity (Windows/macOS/Linux).
// Cross-platform replacement for worktree-audit.sh that reads Antigravity transcripts.
// Usage: node worktree-audit.mjs [-b|--base <ref>] [repo-path]
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

function run(cmd, argv, cwd) {
  const res = spawnSync(cmd, argv, { cwd, encoding: "utf8" });
  return {
    code: res.status ?? -1,
    stdout: res.stdout || "",
    stderr: res.stderr || "",
  };
}

let base = "";
const positional = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "-b" || a === "--base") {
    if (i + 1 >= argv.length) {
      console.error(`error: ${a} needs a ref`);
      process.exit(2);
    }
    base = argv[++i];
  } else if (a === "-h" || a === "--help") {
    console.log("Usage: node worktree-audit.mjs [-b|--base <ref>] [repo-path]");
    process.exit(0);
  } else if (a.startsWith("-")) {
    console.error(`error: unknown option: ${a}`);
    process.exit(2);
  } else {
    positional.push(a);
  }
}

let repo = positional[0] ? resolve(positional[0]) : "";
if (!repo) {
  const top = run("git", ["rev-parse", "--show-toplevel"], process.cwd());
  if (top.code !== 0 || !top.stdout.trim()) {
    console.error("not in a git repo; pass a repo path");
    process.exit(1);
  }
  repo = top.stdout.trim();
}

if (run("git", ["rev-parse", "--git-dir"], repo).code !== 0) {
  console.error(`error: not a git repo: ${repo}`);
  process.exit(1);
}

const wtList = run("git", ["worktree", "list", "--porcelain"], repo);
const worktrees = wtList.stdout
  .split(/\r?\n/)
  .filter((line) => line.startsWith("worktree "))
  .map((line) => line.slice("worktree ".length).trim());

const mainWt = worktrees[0];

if (!base) {
  const sym = run("git", ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"], repo).stdout.trim();
  const candidates = [sym, "origin/main", "origin/master"].filter(Boolean);
  for (const cand of candidates) {
    if (run("git", ["rev-parse", "--verify", "--quiet", `${cand}^{commit}`], repo).code === 0) {
      base = cand;
      break;
    }
  }
  if (!base) {
    console.error("error: no base ref (origin/HEAD, origin/main, origin/master all missing); pass -b <ref>");
    process.exit(1);
  }
  console.error(`warn: no -b given; MERGED checks against ${base}`);
}

if (base.startsWith("origin/")) {
  const branchName = base.slice("origin/".length);
  const fetchRes = run("git", ["fetch", "origin", `+refs/heads/${branchName}:refs/remotes/${base}`, "--quiet"], repo);
  if (fetchRes.code !== 0) {
    console.error(`warn: could not fetch ${base}; merged column may be stale`);
  }
}

if (run("git", ["rev-parse", "--verify", "--quiet", `${base}^{commit}`], repo).code !== 0) {
  console.error(`error: base ref not found: ${base}`);
  process.exit(1);
}

let prs = [];
const ghBin =
  run("gh", ["--version"], repo).code === 0
    ? "gh"
    : process.platform === "win32" && existsSync("C:\\Program Files\\GitHub CLI\\gh.exe")
      ? "C:\\Program Files\\GitHub CLI\\gh.exe"
      : "gh";
const ghRes = run(
  ghBin,
  ["pr", "list", "--author", "@me", "--state", "all", "--limit", "1000", "--json", "number,state,headRefName"],
  repo
);
if (ghRes.code === 0 && ghRes.stdout.trim()) {
  try {
    const parsed = JSON.parse(ghRes.stdout);
    if (Array.isArray(parsed)) {
      prs = parsed.map((p) => ({
        number: p.number,
        state: String(p.state || "").toLowerCase(),
        head: p.headRefName,
      }));
    }
  } catch {
    prs = [];
  }
}

function collectAntigravityTranscripts() {
  const brainDir = join(homedir(), ".gemini", "antigravity", "brain");
  if (!existsSync(brainDir)) return [];
  const files = [];
  for (const entry of readdirSync(brainDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const tPath = join(brainDir, entry.name, ".system_generated", "logs", "transcript.jsonl");
    if (existsSync(tPath)) {
      try {
        files.push({ path: tPath, mtimeMs: statSync(tPath).mtimeMs });
      } catch {
        // ignore unreadable files
      }
    }
  }
  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return files;
}

const transcripts = collectAntigravityTranscripts();

function dirSizeBytes(root) {
  let total = 0;
  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      try {
        const st = lstatSync(full);
        if (st.isSymbolicLink()) continue;
        if (st.isDirectory()) stack.push(full);
        else total += st.size;
      } catch {
        // ignore
      }
    }
  }
  return total;
}

function formatSize(bytes) {
  const units = ["B", "K", "M", "G", "T"];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return i === 0 ? `${v}B` : `${v.toFixed(1)}${units[i]}`;
}

function findLastChat(wtPath) {
  const normForward = wtPath.replace(/\\/g, "/").toLowerCase();
  const normBack = wtPath.replace(/\//g, "\\").toLowerCase();
  for (const t of transcripts) {
    try {
      const content = readFileSync(t.path, "utf8").toLowerCase();
      if (content.includes(normForward) || content.includes(normBack)) {
        const d = new Date(t.mtimeMs);
        return {
          day: d.toISOString().slice(0, 10),
          ts: Math.floor(t.mtimeMs / 1000),
        };
      }
    } catch {
      // ignore
    }
  }
  return { day: "-", ts: 0 };
}

const nowSec = Math.floor(Date.now() / 1000);
const rows = [];

for (const wt of worktrees) {
  if (wt === mainWt) continue;
  const bytes = dirSizeBytes(wt);
  const head = run("git", ["-C", wt, "rev-parse", "HEAD"], repo).stdout.trim();
  const headTs = Number(run("git", ["-C", wt, "log", "-1", "--format=%ct", "HEAD"], repo).stdout.trim() || 0);
  const age = headTs > 0 ? `${Math.floor((nowSec - headTs) / 86400)}d` : "?";
  const merged =
    head && run("git", ["merge-base", "--is-ancestor", head, base], repo).code === 0 ? "YES" : "no";

  const porcelainLines = run("git", ["-C", wt, "status", "--porcelain"], repo)
    .stdout.split(/\r?\n/)
    .filter(Boolean);
  let dirty = "clean";
  if (porcelainLines.length > 0) {
    const tracked = porcelainLines.filter((l) => !l.startsWith("??"));
    dirty = tracked.length > 0 ? `wip:${tracked.length}` : `scratch:${porcelainLines.length}`;
  }

  const branch = run("git", ["-C", wt, "symbolic-ref", "--quiet", "--short", "HEAD"], repo).stdout.trim();
  let remote = "no-remote";
  if (!branch) {
    remote = "detached";
  } else if (run("git", ["-C", wt, "show-ref", "--verify", "--quiet", `refs/remotes/origin/${branch}`], repo).code === 0) {
    const remoteHead = run("git", ["-C", wt, "rev-parse", `origin/${branch}`], repo).stdout.trim();
    if (remoteHead === head) {
      remote = "pushed";
    } else {
      const ahead = run("git", ["-C", wt, "rev-list", "--count", `origin/${branch}..HEAD`], repo).stdout.trim();
      remote = `ahead${ahead}`;
    }
  }

  const matchedPr = branch ? prs.find((p) => p.head === branch) : null;
  const prCol = matchedPr ? `#${matchedPr.number}/${matchedPr.state}` : "-";

  const chat = findLastChat(wt);
  const recent = chat.ts > 0 && Math.floor((nowSec - chat.ts) / 86400) <= 4;

  let bucket = "review";
  if (dirty.startsWith("wip:")) bucket = "hold-wip";
  else if (prCol.endsWith("/open") || prCol.endsWith("/draft")) bucket = "hold-open-pr";
  else if (recent) bucket = "verify-recent-chat";
  else if (merged === "YES" || prCol !== "-") bucket = "safe";

  rows.push({
    bytes,
    line: [formatSize(bytes), age, merged, dirty, remote, prCol, chat.day, bucket, wt].join("\t"),
  });
}

rows.sort((a, b) => b.bytes - a.bytes);
console.log(`# base: ${base}`);
console.log("SIZE\tAGE\tMERGED\tDIRTY\tREMOTE\tPR\tLAST_CHAT\tBUCKET\tWORKTREE");
for (const r of rows) console.log(r.line);
