#!/usr/bin/env node
// Append a well-formed row to a show-me-your-work decision log (TSV).
// Cross-platform Node v24 replacement for scripts/log.sh.
// Usage: node log.mjs <logfile> <phase> <decision> <why> <evidence> <result>
import { appendFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname } from "node:path";

const args = process.argv.slice(2);
if (args.length !== 6) {
  process.stderr.write(
    "usage: node log.mjs <logfile> <phase> <decision> <why> <evidence> <result>\n"
  );
  process.exit(1);
}

const [logfile, phase, decision, why, evidence, result] = args;
const dir = dirname(logfile);
if (dir && dir !== "." && !existsSync(dir)) {
  mkdirSync(dir, { recursive: true });
}

let needsHeader = true;
if (existsSync(logfile)) {
  try {
    needsHeader = statSync(logfile).size === 0;
  } catch {
    needsHeader = false;
  }
}

if (needsHeader) {
  appendFileSync(logfile, "ts\tphase\tdecision\twhy\tevidence\tresult\n", "utf8");
}

function clean(value) {
  const flat = String(value).replace(/[\t\n\r]/g, " ");
  return /^[=+\-@]/.test(flat) ? `'${flat}` : flat;
}

const ts = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
const row = [ts, phase, decision, why, evidence, result].map(clean).join("\t") + "\n";
appendFileSync(logfile, row, "utf8");
