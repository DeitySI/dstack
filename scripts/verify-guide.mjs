#!/usr/bin/env node
/**
 * Deterministic verifier for the dstack user guide (`docs/`).
 *
 * Proves:
 *  1. Every guide page exists (hub, explanation, existing-project how-to, new-project how-to, reference).
 *  2. Every single skill (18 top-level + 21 library), playbook (22), principle (24),
 *     subagent (2), hook event (4), workflow engine (3), and Node script (4) present
 *     in `dstack/` appears in `docs/reference.md`.
 *  3. Zero unslop / technical-writing prose violations outside code blocks:
 *     no em dashes, en dashes, decorative emojis, Rule 7 AI words, Rule 26 abstract
 *     metaphor nouns, prose arrows (`->` or `→`), or Cursor-only `~/.cursor/` leaks.
 *  4. Every relative Markdown link in `docs/*.md` resolves on disk.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DOCS_DIR = join(ROOT, "docs");
const PLUGIN_DIR = join(ROOT, "dstack");

const REQUIRED_DOCS = [
  "README.md",
  "how-dstack-works.md",
  "existing-project.md",
  "new-project.md",
  "reference.md",
];

const AI_WORDS_RE =
  /\b(?:additionally|crucial|delve|enhance|foster|landscape|pivotal|showcase|testament|underscore|vibrant|utilize|leverage)\b/gi;
const METAPHOR_NOUNS_RE =
  /\b(?:substrate|wedge|vector|nexus|primitive|harness|surface|scaffolding|paradigm|ratchet|north star|flywheel)\b/gi;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const LINK_RE = /\]\(([^)\s]+)\)/g;

const errors = [];

for (const file of REQUIRED_DOCS) {
  const full = join(DOCS_DIR, file);
  if (!existsSync(full)) {
    errors.push(`missing required guide file: docs/${file}`);
  }
}

if (errors.length > 0) {
  for (const e of errors) console.error(`FAIL ${e}`);
  process.exit(1);
}

// Strip fenced code blocks and inline code spans before checking prose rules.
function stripCode(markdown) {
  const withoutFences = markdown.replace(/```[\s\S]*?```/g, "");
  return withoutFences.replace(/`[^`\n]+`/g, "");
}

// 1. Prose and link audit across every guide doc
for (const file of REQUIRED_DOCS) {
  const full = join(DOCS_DIR, file);
  const raw = readFileSync(full, "utf8");
  const prose = stripCode(raw);
  const lines = prose.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const loc = `docs/${file}:${idx + 1}`;
    if (/[—–]/.test(line)) {
      errors.push(`${loc}: contains em dash or en dash (unslop rule 13)`);
    }
    if (/(?:^|\s)--(?:\s|$)/.test(line)) {
      errors.push(`${loc}: contains double-hyphen dash (unslop rule 13)`);
    }
    if (/(?:->|→)/.test(line)) {
      errors.push(`${loc}: contains arrow in prose (unslop rule 33)`);
    }
    if (EMOJI_RE.test(line)) {
      errors.push(`${loc}: contains decorative emoji (unslop rule 18)`);
    }
    const aiMatch = line.match(AI_WORDS_RE);
    if (aiMatch) {
      errors.push(`${loc}: forbidden AI vocabulary ${JSON.stringify(aiMatch)} (unslop rule 7/31)`);
    }
    const metaMatch = line.match(METAPHOR_NOUNS_RE);
    if (metaMatch) {
      errors.push(`${loc}: abstract metaphor noun ${JSON.stringify(metaMatch)} (unslop rule 26)`);
    }
  });

  if (raw.includes("~/.cursor/") || raw.includes(".cursor/skills")) {
    errors.push(`docs/${file}: contains stale Cursor config path`);
  }

  // Relative links check
  for (const match of raw.matchAll(LINK_RE)) {
    const href = match[1].replace(/[#?].*/, "");
    if (!href || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("~") || href.startsWith("/")) {
      continue;
    }
    const target = resolve(dirname(full), href);
    if (!existsSync(target)) {
      errors.push(`docs/${file}: broken relative link -> ${href}`);
    }
  }
}

// 2. Inventory completeness check against actual plugin files on disk
const refText = readFileSync(join(DOCS_DIR, "reference.md"), "utf8");

function listDirNames(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

const topSkills = listDirNames(join(PLUGIN_DIR, "skills"));
const libSkills = listDirNames(join(PLUGIN_DIR, "skills", "poteto-mode", "library"));
const principles = listDirNames(join(PLUGIN_DIR, "skills", "poteto-mode", "principles"));
const playbooks = readdirSync(join(PLUGIN_DIR, "skills", "poteto-mode", "playbooks"))
  .filter((f) => f.endsWith(".md"))
  .map((f) => f.replace(/\.md$/, ""))
  .sort();
const agents = readdirSync(join(PLUGIN_DIR, "agents"))
  .filter((f) => f.endsWith(".md"))
  .map((f) => f.replace(/\.md$/, ""))
  .sort();
const workflows = readdirSync(join(PLUGIN_DIR, "workflows"))
  .filter((f) => f.endsWith(".py"))
  .sort();
const scripts = readdirSync(join(PLUGIN_DIR, "scripts"))
  .filter((f) => f.endsWith(".mjs"))
  .sort();
const hookEvents = ["SessionStart", "PreInvocation", "PreToolUse", "Stop"];

function requireAll(label, names) {
  for (const name of names) {
    if (!refText.includes(`\`${name}\``) && !refText.includes(`\`/${name}\``)) {
      errors.push(`docs/reference.md missing ${label}: ${name}`);
    }
  }
}

requireAll("top-level skill", topSkills);
requireAll("library skill", libSkills);
requireAll("principle", principles);
requireAll("playbook", playbooks);
requireAll("subagent", agents);
requireAll("workflow engine", workflows);
requireAll("CLI script", scripts);
requireAll("hook event", hookEvents);

if (errors.length > 0) {
  for (const e of errors) console.error(`FAIL ${e}`);
  process.exit(1);
}

console.log(
  `PASS docs/ verified: ${REQUIRED_DOCS.length} pages, ` +
    `${topSkills.length} top skills, ${libSkills.length} library skills, ` +
    `${playbooks.length} playbooks, ${principles.length} principles, ` +
    `${agents.length} subagents, ${hookEvents.length} hook events, ` +
    `${workflows.length} workflows, ${scripts.length} scripts, 0 prose/link issues.`
);
