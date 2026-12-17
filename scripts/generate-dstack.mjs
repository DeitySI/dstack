#!/usr/bin/env node
/**
 * Deterministic generator for the `dstack` Antigravity plugin.
 *
 * Compiles upstream `cursor-plugins/pstack` + Antigravity-native overrides in `dstack-src/`
 * into:
 *   1. Workspace distributable copy: `./dstack`
 *   2. Live global Antigravity plugin: `~/.gemini/config/plugins/dstack`
 *
 * Re-run after `git -C cursor-plugins pull` to pick up upstream pstack updates while
 * preserving your custom `rules/dstack-models.md`, `.state/`, and installed `node_modules`.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, posix, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const UPSTREAM = join(ROOT, "cursor-plugins", "pstack");
const SRC = join(ROOT, "dstack-src");
const WORKSPACE_OUT = join(ROOT, "dstack");
const GLOBAL_OUT = join(homedir(), ".gemini", "config", "plugins", "dstack");
const GITHUB_UPSTREAM = "https://github.com/cursor/plugins";

const TOP_LEVEL_UPSTREAM_SKILLS = new Set([
  "poteto-mode",
  "arena",
  "swarm",
  "interrogate",
  "architect",
  "no-comments",
  "tdd",
  "how",
  "why",
  "blast-radius",
  "unslop",
  "ketchup",
  "recall",
  "sharpen",
  "reframe",
]);

const REPLACED_UPSTREAM_SKILLS = new Set(["setup-pstack", "poteto-help"]);

const ALLOWED_PLUGIN_JSON_KEYS = new Set([
  "name",
  "displayName",
  "version",
  "description",
  "logo",
  "suggestedPrompts",
  "author",
  "homepage",
  "repository",
  "disabled",
]);

const CURSOR_TERM_RE =
  /`Task`|\bTask (tool|subagent|call)|AskQuestion|\btodo ?list\b|generalPurpose|readonly: (true|false)|environment: "(cloud|local)"|cloud_base_branch|run_in_background|file_attachments|pstack-models\.mdc|\.cursor\/|agent-transcripts|\bclaude-[a-z]+-\d|\/loop\b|cursor-team-kit|Bugbot/i;

const LINK_RE = /\]\(([^)\s]+)\)/g;
const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const args = new Set(process.argv.slice(2));
const skipGlobal = args.has("--workspace-only");
const resetConfig = args.has("--reset-config");

function toPosix(p) {
  return p.replace(/\\/g, "/");
}

function walkFiles(dir, { skipDirs = new Set([".DS_Store", "node_modules", ".git"]) } = {}) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, { skipDirs }));
    } else {
      out.push(full);
    }
  }
  return out;
}

function stripCursorFrontmatterKeys(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
  if (!match) return markdown;
  const keptLines = match[1]
    .split(/\r?\n/)
    .filter((line) => !/^(?:disable-model-invocation|icon|color):/.test(line.trim()));
  return `---\n${keptLines.join("\n")}\n---${match[2]}${markdown.slice(match[0].length)}`;
}

function injectAfterH1(markdown, block) {
  if (!/^# /m.test(markdown)) return `${block}\n\n${markdown}`;
  const updated = markdown.replace(/^(# [^\r\n]+)\r?\n+/m, `$1\n\n${block}\n\n`);
  if (updated === markdown) {
    throw new Error("injectAfterH1 matched H1 test but failed to replace");
  }
  return updated;
}

function buildWorkflowCallout(workflowName, summary, exampleArgs) {
  return [
    `> **Antigravity Native Engine (Preferred):** Run this workflow programmatically via \`run_workflow\` using \`ScriptPath="{{DSTACK_ROOT}}/workflows/${workflowName}.py"\` (${summary}).`,
    `> Expected \`Args\` keys: \`${exampleArgs}\` (pass \`worker_md_path="{{DSTACK_ROOT}}/skills/poteto-mode/worker.md"\`). Fall back to manual \`invoke_subagent\` calls only if \`run_workflow\` is unavailable.`,
  ].join("\n");
}

function normalizeAntigravityPaths(destRel, content) {
  let out = content;
  if (!destRel.startsWith("skills/")) return out;

  // Replace Cursor companion plugin references with bundled dstack locations
  out = out.replaceAll(
    "(the `deslop` skill from the `cursor-team-kit` plugin (`/deslop`))",
    "(`/deslop` at `{{DSTACK_ROOT}}/skills/deslop/SKILL.md`)"
  );
  out = out.replaceAll(
    "`/deslop` from `cursor-team-kit`",
    "`/deslop` (`{{DSTACK_ROOT}}/skills/deslop/SKILL.md`)"
  );
  out = out.replaceAll(
    "from `cursor-team-kit`",
    "(bundled in `dstack` under `{{DSTACK_ROOT}}/skills/poteto-mode/library/`)"
  );

  // Replace Cursor skill installation paths with Antigravity customization roots
  out = out.replaceAll(".cursor/skills/", ".agents/skills/");
  out = out.replaceAll("~/.cursor/skills/", "~/.gemini/config/skills/");
  out = out.replaceAll("`.cursor/skills/**`", "`.agents/skills/**`");
  out = out.replaceAll("`.cursor/rules/**`", "`.agents/rules/**`");

  // Replace Cursor transcript path references with Antigravity transcript paths
  out = out.replaceAll(
    "Transcripts live at `~/.cursor/projects/<slug>/agent-transcripts/<uuid>/<uuid>.jsonl`, where `<slug>` is the workspace path with the leading slash dropped and each \"/\" turned into \"-\" (so `/Users/you/proj` becomes `Users-you-proj`). Every line is one chat message.",
    "In Antigravity, transcripts live at `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (and `transcript_full.jsonl` when `truncated_fields` is present). Inside `run_workflow`, you can also inspect prior steps via `await trajectory(...)`."
  );
  out = out.replaceAll(
    "under the active workspace's `agent-transcripts/` directory (the system prompt names the path. Do not glob across `~/.cursor/projects/*/`, that crosses workspace boundaries and reads private chats from unrelated projects)",
    "under `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (never read transcripts belonging to unrelated workspaces without being asked)"
  );
  out = out.replaceAll(
    "under the active workspace's `agent-transcripts/` directory (the system prompt names this path). Do not glob across `~/.cursor/projects/*/`. That crosses workspace boundaries and reads private chats from unrelated projects.",
    "under `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (and `transcript_full.jsonl` for truncated tool outputs). Stay scoped to this run's conversations."
  );
  out = out.replaceAll(
    "under the active workspace's `agent-transcripts/` directory (the system prompt names the path). Don't glob across `~/.cursor/projects/*/`. That reads unrelated private chats.",
    "at `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (and `transcript_full.jsonl`). Stay scoped to this conversation."
  );
  out = out.replaceAll(
    "The system prompt names the workspace's `agent-transcripts/` directory. Use only that path. Don't glob across `~/.cursor/projects/*/`. That crosses workspace boundaries and reads private chats from unrelated projects.",
    "Read Antigravity transcripts under `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` filtered to conversations that operated in the active workspace."
  );

  return out;
}

function patchSpecialMarkdown(destRel, content) {
  let out = normalizeAntigravityPaths(destRel, content);

  if (destRel === "skills/poteto-mode/SKILL.md") {
    out = out.replace(
      "Bundled skills live at `../<name>/SKILL.md` from this file, so put this file's absolute path in every `poteto-agent` prompt.",
      "Bundled skills live in three locations relative to `{{DSTACK_ROOT}}`: top-level `skills/<name>/SKILL.md`, secondary `skills/poteto-mode/library/<name>/SKILL.md`, and leaf principles `skills/poteto-mode/principles/principle-<name>/SKILL.md`. Put this file's absolute path (`{{DSTACK_ROOT}}/skills/poteto-mode/SKILL.md`) in every `poteto-agent` prompt."
    );
    out = out.replace(
      "- Before commit → `/deslop` from the `cursor-team-kit` plugin. Before review → **no-comments**.",
      "- Before commit → `/deslop` (`{{DSTACK_ROOT}}/skills/deslop/SKILL.md`). Before review → **no-comments**."
    );
    out = out.replace(
      "- Shipping UI / IDE / CLI → `control-ui` or `control-cli` (bundled in `dstack` under `{{DSTACK_ROOT}}/skills/poteto-mode/library/`).",
      "- Shipping UI / IDE / CLI → `control-ui` (`browser` subagent + Chrome DevTools MCP) or `control-cli` under `{{DSTACK_ROOT}}/skills/poteto-mode/library/`."
    );
    out = out.replace(
      "Each leaf is the **principle-<title>** skill, with the title in kebab case, hyphens kept and other punctuation dropped, unless the entry gives its name.",
      "Each leaf lives at `principles/principle-<title>/SKILL.md` relative to this file, with the title in kebab case (hyphens kept, other punctuation dropped) unless the entry gives its name."
    );
    out = out.replaceAll("/setup-pstack", "/setup-dstack");
    out = out.replaceAll("~/.cursor/rules/pstack-models.mdc", "{{DSTACK_ROOT}}/rules/dstack-models.md");
    out = out.replace(
      /\*\*Defaults for every `Task` call\.\*\*[\s\S]*?(?=\nYou own every subagent's work\.)/,
      [
        "**Defaults for every `invoke_subagent` / `run_workflow` call (Antigravity `dstack`).** Subagents and workflow runs execute in the background by default (reactive wakeup; never poll), receive file pointers rather than raw inlined dumps, and read their tier from `{{DSTACK_ROOT}}/rules/dstack-models.md` (configured by `/setup-dstack`).",
        "",
        "Antigravity's `invoke_subagent` (`Model`) and `run_workflow` (`agent(model=...)`) strictly accept four abstract tier enums (`inherit`, `pro`, `flash`, `flash_lite`) rather than raw Cursor slugs:",
        "",
        "- Code, prose, judgment, swarm verification, Arena candidates, and Interrogate adversaries: `inherit` (your active flagship session model, e.g., Gemini 4 Neon XHigh).",
        "- Bulk transcript mining (`recall`, `automate-me`) and `browser` subagent UI driving: `flash`.",
        "- Trivial high-fan-out classification: `flash_lite`.",
        "- Multi-vendor panels: `invoke_subagent` and `run_workflow` run same-vendor tiers with independent context; for true cross-vendor panels (when third-party models are enabled on your plan), use Antigravity's `/swarm` (`swarm(action=\"models\")`).",
        "",
        "Use `Workspace=\"branch\"` (or `\"share\"`) whenever parallel workers edit files so actors never collide on the same checkout. Remember ephemeral `run_workflow` branch workspaces are deleted on exit, so workers must commit/push or return diffs in their `finish` JSON payload.",
        "",
      ].join("\n")
    );
    out = out.replace(
      "Copy its steps into the todolist tool first.",
      "Copy its steps verbatim into `update_steps` first."
    );
    out = injectAfterH1(
      out,
      [
        "> **Antigravity (`dstack`) Native Upgrades:**",
        "> - Harness map: read [antigravity-harness.md](../../docs/antigravity-harness.md) (`update_steps` for playbooks, `ask_question`, `invoke_subagent`, `schedule` for `/loop`).",
        "> - Mechanical hooks (`hooks.json`): auto-prepends `worker.md` to `invoke_subagent`, gates irreversible force-pushes/deletes with `force_ask`, enforces sticky mode (`dstack-ctl.mjs sticky on|off`), and guards autonomous predicates (`dstack-ctl.mjs autonomous start`).",
        "> - Parallel engines: use `run_workflow` with `{{DSTACK_ROOT}}/workflows/{arena,swarm,interrogate}.py` for isolated `workspace=\"branch\"` fan-out with JSON-schema receipts.",
      ].join("\n")
    );
  } else if (destRel === "skills/arena/SKILL.md") {
    out = out.replaceAll("~/.cursor/rules/pstack-models.mdc", "{{DSTACK_ROOT}}/rules/dstack-models.md");
    out = injectAfterH1(
      out,
      buildWorkflowCallout(
        "arena",
        "isolated branch candidates on flagship `inherit` with schema-validated diffs/rationales + independent-context judge",
        "goal, artifact, task, rubric, grounding_paths, runners, cross_judge_model, workspace_mode, worker_md_path"
      )
    );
  } else if (destRel === "skills/swarm/SKILL.md") {
    out = out.replaceAll("~/.cursor/rules/pstack-models.mdc", "{{DSTACK_ROOT}}/rules/dstack-models.md");
    out = injectAfterH1(
      out,
      buildWorkflowCallout(
        "swarm",
        "parallel slice/race workers with strict PASS/ISSUES/BLOCKED + SHA receipts and automatic single retry on missing receipts",
        "goal, done_predicate, mode, race_rule, items, default_model, worker_md_path"
      )
    );
  } else if (destRel === "skills/interrogate/SKILL.md") {
    out = out.replaceAll("~/.cursor/rules/pstack-models.mdc", "{{DSTACK_ROOT}}/rules/dstack-models.md");
    out = injectAfterH1(
      out,
      buildWorkflowCallout(
        "interrogate",
        "parallel adversarial reviewers in isolated branches on flagship `inherit` returning only run-proven findings + exact repro commands",
        "intent, scope, diff_patch, reviewers, workspace_mode, worker_md_path"
      )
    );
  } else if (destRel === "skills/poteto-mode/playbooks/babysit.md") {
    out = out.replace(
      "`scripts/watch-pr/watch-pr`",
      "`node \"{{DSTACK_ROOT}}/scripts/watch-pr.mjs\"`"
    );
  } else if (destRel === "skills/poteto-mode/playbooks/shipping.md") {
    out = out.replace(
      "`scripts/watch-pr/watch-pr --queued-stack`",
      "`node \"{{DSTACK_ROOT}}/scripts/watch-pr.mjs\" --queued-stack`"
    );
  } else if (destRel === "skills/poteto-mode/playbooks/worktree-cleanup.md") {
    out = out.replace(
      "`scripts/worktree-audit.sh [-b <pr-base-ref>] [repo-path]`",
      "`node \"{{DSTACK_ROOT}}/scripts/worktree-audit.mjs\" [-b <pr-base-ref>] [repo-path]`"
    );
  } else if (destRel === "skills/poteto-mode/playbooks/autonomous-run.md") {
    out = out.replace(
      "2. Pick the wake mechanism using Cursor's `/loop` command (a built-in, not a pstack skill).",
      "2. Arm the Antigravity `Stop` hook guard (`node \"{{DSTACK_ROOT}}/scripts/dstack-ctl.mjs\" autonomous start --artifact-dir \"<Artifact Directory Path>\" --predicate \"<predicate>\" --check \"<cmd>\"`) and pick the wake mechanism using Antigravity's `schedule` tool (`DurationSeconds` with `TimerCondition` for event wakeup, or `CronExpression` for heartbeat)."
    );
  } else if (destRel === "skills/poteto-mode/library/show-me-your-work/SKILL.md") {
    out = out.replace(
      "`scripts/log.sh <logfile> <phase> <decision> <why> <evidence> <result>`",
      "`node \"{{DSTACK_ROOT}}/scripts/log.mjs\" <logfile> <phase> <decision> <why> <evidence> <result>`"
    );
  }

  return out;
}

function buildFilePlan() {
  if (!existsSync(UPSTREAM)) {
    throw new Error(`Upstream pstack directory not found at ${UPSTREAM}`);
  }

  const upstreamMeta = JSON.parse(readFileSync(join(UPSTREAM, "plugin.json"), "utf8"));
  const upstreamVersion = upstreamMeta.version || "0.15.51";

  // Map destRel (posix) -> { srcPath?, content?, binary?, upstreamRel?, isTopLevelSkill? }
  const plan = new Map();
  // Map upstreamRel (posix) -> destRel (posix) for link rewriting
  const upstreamToDest = new Map([
    ["skills/setup-pstack/SKILL.md", "skills/setup-dstack/SKILL.md"],
    ["skills/setup-pstack", "skills/setup-dstack"],
    ["skills/poteto-help/SKILL.md", "skills/dstack-help/SKILL.md"],
    ["skills/poteto-help", "skills/dstack-help"],
    ["docs/harness/claude-code.md", "docs/antigravity-harness.md"],
    ["README.md", "README.md"],
    ["LICENSE", "LICENSE"],
  ]);

  // 1. Upstream skills -> partitioned cleanly into top-level, principles/, and library/
  const upstreamSkillsDir = join(UPSTREAM, "skills");
  for (const skillEntry of readdirSync(upstreamSkillsDir, { withFileTypes: true })) {
    if (!skillEntry.isDirectory()) continue;
    const skillName = skillEntry.name;
    if (REPLACED_UPSTREAM_SKILLS.has(skillName)) continue;

    let destSkillBase;
    let isTopLevel = false;
    if (TOP_LEVEL_UPSTREAM_SKILLS.has(skillName)) {
      destSkillBase = `skills/${skillName}`;
      isTopLevel = true;
    } else if (skillName.startsWith("principle-")) {
      destSkillBase = `skills/poteto-mode/principles/${skillName}`;
    } else {
      destSkillBase = `skills/poteto-mode/library/${skillName}`;
    }

    upstreamToDest.set(`skills/${skillName}`, destSkillBase);

    const skillSrcDir = join(upstreamSkillsDir, skillName);
    const skipDirs =
      skillName === "statechart"
        ? new Set([".DS_Store", "node_modules", ".git", "test"])
        : new Set([".DS_Store", "node_modules", ".git"]);

    for (const full of walkFiles(skillSrcDir, { skipDirs })) {
      const relInside = toPosix(relative(skillSrcDir, full));
      const upstreamRel = `skills/${skillName}/${relInside}`;
      const destRel = `${destSkillBase}/${relInside}`;
      upstreamToDest.set(upstreamRel, destRel);
      plan.set(destRel, {
        srcPath: full,
        upstreamRel,
        isTopLevelSkill: isTopLevel && relInside === "SKILL.md",
      });
    }
  }

  // Copy poteto-help/references/* into dstack-help/references/*
  const helpRefsDir = join(UPSTREAM, "skills", "poteto-help", "references");
  for (const full of walkFiles(helpRefsDir)) {
    const relInside = toPosix(relative(helpRefsDir, full));
    const upstreamRel = `skills/poteto-help/references/${relInside}`;
    const destRel = `skills/dstack-help/references/${relInside}`;
    upstreamToDest.set(upstreamRel, destRel);
    plan.set(destRel, { srcPath: full, upstreamRel });
  }

  // 2. Upstream guide docs + images
  const guideDir = join(UPSTREAM, "docs", "guide");
  upstreamToDest.set("docs/guide", "docs/guide");
  for (const full of walkFiles(guideDir)) {
    const relInside = toPosix(relative(guideDir, full));
    const upstreamRel = `docs/guide/${relInside}`;
    const destRel = `docs/guide/${relInside}`;
    upstreamToDest.set(upstreamRel, destRel);
    plan.set(destRel, { srcPath: full, upstreamRel });
  }

  // 3. Upstream logo asset
  const logoSrc = join(UPSTREAM, "assets", "logo.png");
  if (existsSync(logoSrc)) {
    plan.set("assets/logo.png", { srcPath: logoSrc, binary: true });
    upstreamToDest.set("assets/logo.png", "assets/logo.png");
  }

  // 4. Native dstack-src overrides (docs, rules, agents, hooks, workflows, scripts, companion skills)
  const srcMappings = [
    ["docs/antigravity-harness.md", "docs/antigravity-harness.md"],
    ["rules/AGENTS.md", "rules/AGENTS.md"],
    ["rules/dstack-models.md", "rules/dstack-models.md"],
    ["agents/poteto-agent.md", "agents/poteto-agent.md"],
    ["agents/comment-sicko.md", "agents/comment-sicko.md"],
    ["hooks/hooks.json", "hooks.json"],
    ["hooks/dstack-hook.mjs", "hooks/dstack-hook.mjs"],
    ["workflows/arena.py", "workflows/arena.py"],
    ["workflows/swarm.py", "workflows/swarm.py"],
    ["workflows/interrogate.py", "workflows/interrogate.py"],
    ["scripts/dstack-ctl.mjs", "scripts/dstack-ctl.mjs"],
    ["scripts/log.mjs", "scripts/log.mjs"],
    ["scripts/worktree-audit.mjs", "scripts/worktree-audit.mjs"],
    ["scripts/watch-pr.mjs", "scripts/watch-pr.mjs"],
    ["skills/setup-dstack/SKILL.md", "skills/setup-dstack/SKILL.md"],
    ["skills/dstack-help/SKILL.md", "skills/dstack-help/SKILL.md"],
    ["skills/deslop/SKILL.md", "skills/deslop/SKILL.md"],
    ["skills/control-ui/SKILL.md", "skills/poteto-mode/library/control-ui/SKILL.md"],
    ["skills/control-cli/SKILL.md", "skills/poteto-mode/library/control-cli/SKILL.md"],
  ];

  for (const [srcRel, destRel] of srcMappings) {
    const full = join(SRC, srcRel);
    if (!existsSync(full)) {
      throw new Error(`Missing dstack-src file: ${full}`);
    }
    plan.set(destRel, {
      srcPath: full,
      isNativeOverride: true,
      isTopLevelSkill: /^skills\/[^/]+\/SKILL\.md$/.test(destRel),
    });
  }

  // 4b. Native dstack user guide (`docs/*.md` -> `docs/user-guide/*.md`)
  const userGuideDir = join(ROOT, "docs");
  if (existsSync(userGuideDir)) {
    for (const full of walkFiles(userGuideDir)) {
      if (!full.endsWith(".md")) continue;
      const relInside = toPosix(relative(userGuideDir, full));
      plan.set(`docs/user-guide/${relInside}`, {
        srcPath: full,
        isNativeOverride: true,
      });
    }
  }

  // 5. Generated plugin.json (strictly Antigravity-allowed top-level keys)
  const pluginManifest = {
    name: "dstack",
    displayName: "dstack",
    version: `1.0.0-pstack.${upstreamVersion}`,
    description:
      "Antigravity-native engineering workflows (poteto-mode, 22 playbooks, 24 principles, parallel run_workflow engines, and lifecycle enforcement hooks) by DeitySI, adapted from pstack by Lauren Tan (@poteto).",
    author: {
      name: "DeitySI (adapted from pstack by Lauren Tan / @poteto)",
      url: "https://github.com/DeitySI",
    },
    homepage: "https://github.com/DeitySI/dstack",
    repository: "https://github.com/DeitySI/dstack",
    logo: "assets/logo.png",
    suggestedPrompts: [
      "/poteto-mode reproduce and fix the bug with runtime proof before declaring done",
      "/setup-dstack configure my model tiers, sticky poteto-mode, and verification skill",
      "/interrogate stress-test my current branch diff and keep only findings proven by a run",
    ],
  };
  plan.set("plugin.json", {
    content: JSON.stringify(pluginManifest, null, 2) + "\n",
  });

  // 6. LICENSE (preserves upstream MIT notice + dstack derivative attribution)
  const upstreamLicense = readFileSync(join(UPSTREAM, "LICENSE"), "utf8").trim();
  plan.set("LICENSE", {
    content: [
      "MIT License — dstack (Antigravity-native engineering workflow plugin by DeitySI)",
      "",
      "Adapted and derived from pstack (https://github.com/cursor/plugins/tree/main/pstack)",
      "created by Lauren Tan (@poteto, https://x.com/poteto).",
      "",
      "Original upstream MIT license:",
      "",
      upstreamLicense,
      "",
    ].join("\n"),
  });

  // 7. Plugin README.md
  plan.set("README.md", {
    content: [
      "# dstack",
      "",
      "`dstack` is an Antigravity-native engineering workflow plugin by [@DeitySI](https://github.com/DeitySI), adapted from [`pstack`](https://github.com/cursor/plugins/tree/main/pstack) (v" +
        upstreamVersion +
        ") by **Lauren Tan ([@poteto](https://x.com/poteto))** and upgraded for Antigravity's native lifecycle hooks, `run_workflow` parallel engines, browser/CDP verification, scheduling, and cross-platform Node v24 scripts.",
      "",
      "## Credits",
      "",
      "All credit for `pstack`, `poteto-mode`, the 22 playbooks, 24 principles, `poteto-agent`, and `comment-sicko` goes to **Lauren Tan ([@poteto](https://x.com/poteto))** and [`cursor/plugins/pstack`](https://github.com/cursor/plugins/tree/main/pstack) (MIT License).",
      "",
      "## Quick Start",
      "",
      "1. Run `/setup-dstack` to pick your model tier budget, toggle sticky `poteto-mode`, and optionally generate a project verification skill.",
      "2. Invoke `/poteto-mode <goal + done check>` on any non-trivial engineering task.",
      "3. Use `/dstack-help` anytime to pick the right skill, playbook, or principle.",
      "",
      "## Native Antigravity Upgrades",
      "",
      "- **Lifecycle hooks (`hooks.json`):** auto-injects `worker.md` on `invoke_subagent` via `overwrite`, gates irreversible force-pushes/deletes with `force_ask`, supports sticky `poteto-mode` across turns (`dstack-ctl.mjs sticky on|off`), and guards autonomous exit predicates via `Stop`.",
      "- **Parallel workflow engines (`workflows/`):** `arena.py`, `swarm.py`, and `interrogate.py` run isolated `workspace=\"branch\"` fan-out via `run_workflow` with JSON-schema-validated outputs and automatic SHA-receipt retries.",
      "- **Bundled verification & cleanup companions:** `deslop`, `control-ui` (`browser` subagent + Chrome DevTools MCP), and cross-platform `control-cli`.",
      "- **Pure Node v24 Windows-safe scripts (`scripts/`):** `watch-pr.mjs`, `log.mjs`, `worktree-audit.mjs` (reads Antigravity transcripts), and `dstack-ctl.mjs`.",
      "- **Compact skill catalog:** 18 direct-entry skills in `skills/`, with 24 leaf principles under `skills/poteto-mode/principles/` and 21 secondary skills under `skills/poteto-mode/library/`.",
      "",
      "See [docs/user-guide/README.md](docs/user-guide/README.md) for the complete user guide and [docs/antigravity-harness.md](docs/antigravity-harness.md) for the harness reference.",
      "",
    ].join("\n"),
  });

  return { plan, upstreamToDest, upstreamVersion };
}

function resolveDirExistsInPlan(plan, relPosix) {
  if (plan.has(relPosix)) return true;
  const prefix = `${relPosix}/`;
  for (const key of plan.keys()) {
    if (key.startsWith(prefix)) return true;
  }
  return false;
}

function renderForTarget(targetRoot, rootPlaceholderValue, { plan, upstreamToDest }) {
  const rendered = new Map();

  for (const [destRel, spec] of plan) {
    if (spec.binary) {
      rendered.set(destRel, { bytes: readFileSync(spec.srcPath) });
      continue;
    }

    let text =
      spec.content !== undefined ? spec.content : readFileSync(spec.srcPath, "utf8");

    if (destRel.endsWith(".md")) {
      if (spec.isTopLevelSkill && !spec.isNativeOverride) {
        text = stripCursorFrontmatterKeys(text);
      }

      if (spec.upstreamRel) {
        text = patchSpecialMarkdown(destRel, text);

        // Inject Antigravity harness adapter pointer into upstream SKILL.md files using Cursor terms
        if (
          destRel.endsWith("/SKILL.md") &&
          destRel !== "skills/poteto-mode/SKILL.md" &&
          destRel !== "skills/arena/SKILL.md" &&
          destRel !== "skills/swarm/SKILL.md" &&
          destRel !== "skills/interrogate/SKILL.md" &&
          CURSOR_TERM_RE.test(text)
        ) {
          const harnessRel = posix.relative(
            posix.dirname(destRel),
            "docs/antigravity-harness.md"
          );
          text = injectAfterH1(
            text,
            `> **Antigravity (\`dstack\`):** Follow [antigravity-harness.md](${harnessRel}) for native Antigravity tool, subagent, script, and path mappings.`
          );
        }

        // Rewrite relative links from upstream topology to dstack topology
        text = text.replace(LINK_RE, (fullMatch, href) => {
          const suffixIdx = href.search(/[#?]/);
          const cleanHref = suffixIdx === -1 ? href : href.slice(0, suffixIdx);
          const suffix = suffixIdx === -1 ? "" : href.slice(suffixIdx);
          if (!cleanHref || /^[a-z][a-z0-9+.-]*:/i.test(cleanHref) || cleanHref.startsWith("{{")) {
            return fullMatch;
          }

          // If link already resolves inside dest plan (e.g., from patchSpecialMarkdown), keep it
          const directDest = posix.normalize(posix.join(posix.dirname(destRel), cleanHref)).replace(/\/$/, "");
          if (!directDest.startsWith("..") && resolveDirExistsInPlan(plan, directDest)) {
            return fullMatch;
          }

          const origTarget = posix
            .normalize(posix.join(posix.dirname(spec.upstreamRel), cleanHref))
            .replace(/\/$/, "");

          if (upstreamToDest.has(origTarget)) {
            const mapped = upstreamToDest.get(origTarget);
            let rel = posix.relative(posix.dirname(destRel), mapped);
            if (!rel) rel = ".";
            return `](${rel}${suffix})`;
          }

          // Point excluded upstream paths (e.g., automations/benny) to upstream GitHub
          const upstreamFull = join(UPSTREAM, origTarget);
          if (!origTarget.startsWith("..") && existsSync(upstreamFull)) {
            const kind = statSync(upstreamFull).isDirectory() ? "tree" : "blob";
            return `](${GITHUB_UPSTREAM}/${kind}/main/pstack/${origTarget}${suffix})`;
          }

          return fullMatch;
        });
      }
    }

    text = text.replaceAll("{{DSTACK_ROOT}}", rootPlaceholderValue);
    rendered.set(destRel, { bytes: Buffer.from(text, "utf8") });
  }

  // Strict verification before writing!
  const errors = [];

  // 1. Validate plugin.json
  const pluginJson = JSON.parse(rendered.get("plugin.json").bytes.toString("utf8"));
  for (const key of Object.keys(pluginJson)) {
    if (!ALLOWED_PLUGIN_JSON_KEYS.has(key)) {
      errors.push(`plugin.json has unsupported top-level key: ${key}`);
    }
  }

  // 2. Validate hooks.json
  try {
    JSON.parse(rendered.get("hooks.json").bytes.toString("utf8"));
  } catch (err) {
    errors.push(`hooks.json invalid JSON: ${err.message}`);
  }

  // 3. Validate rules/AGENTS.md size limit (24,000 bytes cap)
  const agentsRuleSize = rendered.get("rules/AGENTS.md").bytes.length;
  if (agentsRuleSize > 20000) {
    errors.push(`rules/AGENTS.md is ${agentsRuleSize} bytes (keep well below 24,000 byte cap)`);
  }

  // 4. Validate every top-level skill frontmatter (`name` == dir, non-empty `description`)
  let topSkillCount = 0;
  for (const [destRel, entry] of rendered) {
    const m = destRel.match(/^skills\/([^/]+)\/SKILL\.md$/);
    if (!m) continue;
    topSkillCount++;
    const folder = m[1];
    const text = entry.bytes.toString("utf8");
    const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || "";
    const name = fm.match(/^name:\s*(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "");
    const hasDesc = /^description:\s*\S/m.test(fm);
    if (name !== folder) {
      errors.push(`${destRel}: frontmatter name ${JSON.stringify(name)} !== folder ${folder}`);
    }
    if (!SKILL_NAME_RE.test(folder)) {
      errors.push(`${destRel}: invalid skill folder name ${folder}`);
    }
    if (!hasDesc) {
      errors.push(`${destRel}: missing non-empty description in frontmatter`);
    }
  }

  // 5. Validate zero dangling relative links in every Markdown file
  for (const [destRel, entry] of rendered) {
    if (!destRel.endsWith(".md")) continue;
    const text = entry.bytes.toString("utf8");
    for (const match of text.matchAll(LINK_RE)) {
      const href = match[1];
      const cleanHref = href.replace(/[#?].*/, "");
      if (
        !cleanHref ||
        /^[a-z][a-z0-9+.-]*:/i.test(cleanHref) ||
        cleanHref.startsWith("~") ||
        cleanHref.startsWith("/") ||
        cleanHref.startsWith("<")
      ) {
        continue;
      }
      const resolved = posix
        .normalize(posix.join(posix.dirname(destRel), cleanHref))
        .replace(/\/$/, "");
      if (resolved.startsWith("..") || !resolveDirExistsInPlan(rendered, resolved)) {
        errors.push(`dangling link in ${destRel} -> ${href} (resolved: ${resolved})`);
      }
    }
  }

  // 6. Structural regression assertions (Encode Lessons in Structure)
  const mustContain = [
    ["skills/poteto-mode/SKILL.md", "Antigravity (`dstack`) Native Upgrades"],
    ["skills/arena/SKILL.md", "Antigravity Native Engine (Preferred)"],
    ["skills/arena/SKILL.md", "workflows/arena.py"],
    ["skills/swarm/SKILL.md", "Antigravity Native Engine (Preferred)"],
    ["skills/swarm/SKILL.md", "workflows/swarm.py"],
    ["skills/interrogate/SKILL.md", "Antigravity Native Engine (Preferred)"],
    ["skills/interrogate/SKILL.md", "workflows/interrogate.py"],
    ["skills/poteto-mode/playbooks/worktree-cleanup.md", "scripts/worktree-audit.mjs"],
  ];
  for (const [rel, needle] of mustContain) {
    const txt = rendered.get(rel)?.bytes.toString("utf8") || "";
    if (!txt.includes(needle)) {
      errors.push(`regression check failed: ${rel} missing expected text ${JSON.stringify(needle)}`);
    }
  }

  const mustNotContainInSkills = [
    "cursor-team-kit",
    "pstack-models.mdc",
    ".cursor/skills/",
    "scripts/log.sh",
    "scripts/watch-pr/watch-pr",
    "scripts/worktree-audit.sh",
    "poteto-agent defaults to Opus 5.5",
  ];
  for (const [destRel, entry] of rendered) {
    if (!destRel.startsWith("skills/") || !destRel.endsWith(".md")) continue;
    const txt = entry.bytes.toString("utf8");
    for (const forbidden of mustNotContainInSkills) {
      if (txt.includes(forbidden)) {
        errors.push(`regression check failed: ${destRel} still contains ${JSON.stringify(forbidden)}`);
      }
    }
  }

  if (errors.length > 0) {
    for (const e of errors) console.error(`FAIL [${targetRoot}] ${e}`);
    process.exit(1);
  }

  // Preserve user-owned state & node_modules if target already exists.
  // Auto-upgrade legacy `# defaults: 3` dstack-models.md to `# defaults: 4` unless user customized it.
  let preservedModels = null;
  const existingModelsPath = join(targetRoot, "rules", "dstack-models.md");
  if (!resetConfig && existsSync(existingModelsPath)) {
    const existingText = readFileSync(existingModelsPath, "utf8");
    if (existingText.includes("# defaults: 4")) {
      preservedModels = Buffer.from(existingText, "utf8");
    }
  }
  const preservedStateDir =
    !resetConfig && existsSync(join(targetRoot, ".state"))
      ? join(targetRoot, ".state")
      : null;
  const preservedNodeModules = existsSync(
    join(targetRoot, "skills", "poteto-mode", "scripts", "node_modules")
  )
    ? join(targetRoot, "skills", "poteto-mode", "scripts", "node_modules")
    : null;

  // Snapshot preserved dirs into a sibling temp dir before wiping target
  const tempPreserve = `${targetRoot}.__preserve_tmp`;
  rmSync(tempPreserve, { recursive: true, force: true });
  if (preservedStateDir) {
    cpSync(preservedStateDir, join(tempPreserve, ".state"), { recursive: true });
  }
  if (preservedNodeModules) {
    cpSync(preservedNodeModules, join(tempPreserve, "node_modules"), { recursive: true });
  }

  rmSync(targetRoot, { recursive: true, force: true });
  mkdirSync(targetRoot, { recursive: true });

  for (const [destRel, { bytes }] of rendered) {
    const outPath = join(targetRoot, destRel);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, bytes);
  }

  if (preservedModels) {
    writeFileSync(join(targetRoot, "rules", "dstack-models.md"), preservedModels);
  }
  if (existsSync(join(tempPreserve, ".state"))) {
    cpSync(join(tempPreserve, ".state"), join(targetRoot, ".state"), { recursive: true });
  }
  if (existsSync(join(tempPreserve, "node_modules"))) {
    cpSync(
      join(tempPreserve, "node_modules"),
      join(targetRoot, "skills", "poteto-mode", "scripts", "node_modules"),
      { recursive: true }
    );
  }
  rmSync(tempPreserve, { recursive: true, force: true });

  return { fileCount: rendered.size, topSkillCount, agentsRuleSize };
}

const built = buildFilePlan();

const wsRes = renderForTarget(
  WORKSPACE_OUT,
  "~/.gemini/config/plugins/dstack",
  built
);
console.log(
  `OK workspace -> ${WORKSPACE_OUT} (${wsRes.fileCount} files, ${wsRes.topSkillCount} top-level skills, AGENTS.md=${wsRes.agentsRuleSize}B)`
);

if (!skipGlobal) {
  const globalRes = renderForTarget(GLOBAL_OUT, toPosix(GLOBAL_OUT), built);
  console.log(
    `OK global    -> ${GLOBAL_OUT} (${globalRes.fileCount} files, ${globalRes.topSkillCount} top-level skills, AGENTS.md=${globalRes.agentsRuleSize}B)`
  );
}
