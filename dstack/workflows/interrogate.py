"""dstack Interrogate workflow engine for Antigravity `run_workflow`.

Spawns parallel adversarial reviewers in isolated branch workspaces to break a
change or design. Only findings proven by an actual executed command survive.
Returns consolidated findings with exact repro commands for parent re-verification.

Expected `args` dict:
  intent (str): Restated intent (from in-your-own-words / PR / commits).
  scope (str): Files, commit range, or diff description under review.
  diff_patch (str, optional): Uncommitted diff/patch to apply inside branch workspaces if needed.
  reviewers (list[dict], optional): [{"label": "...", "focus": "...", "model": "..."}].
  workspace_mode (str, optional): "branch" (default) or "inherit".
  worker_md_path (str, optional): Absolute path to poteto-mode/worker.md.
"""

import json

intent = args["intent"]
scope = args["scope"]
diff_patch = args.get("diff_patch", "")
reviewers = args.get("reviewers") or [
    {
        "label": "adversary-correctness",
        "model": "inherit",
        "focus": "Boundary inputs, edge cases, contract mismatches, silent error swallowing, and regressions against stated intent.",
    },
    {
        "label": "adversary-state-security",
        "model": "inherit",
        "focus": "State transitions, concurrency/idempotency bugs, injection/escaping, path/platform issues, and failure recovery.",
    },
    {
        "label": "adversary-integration",
        "model": "inherit",
        "focus": "Caller breakage, CLI/API schema mismatches, missing files/links, and real end-to-end execution failures.",
    },
]
workspace_mode = args.get("workspace_mode", "branch")
worker_md_path = args.get("worker_md_path", "")

ADVERSARY_SCHEMA = {
    "type": "object",
    "required": ["reviewer", "verified_findings", "dropped_count", "dropped_reasons"],
    "properties": {
        "reviewer": {"type": "string"},
        "verified_findings": {
            "type": "array",
            "items": {
                "type": "object",
                "required": [
                    "title",
                    "root_cause",
                    "repro_command",
                    "actual_output",
                    "expected_output",
                    "breaks_intent",
                ],
                "properties": {
                    "title": {"type": "string"},
                    "root_cause": {"type": "string"},
                    "repro_command": {"type": "string"},
                    "actual_output": {"type": "string"},
                    "expected_output": {"type": "string"},
                    "breaks_intent": {"type": "string"},
                },
            },
        },
        "dropped_count": {"type": "integer"},
        "dropped_reasons": {"type": "array", "items": {"type": "string"}},
    },
}

worker_prefix = f"Read {worker_md_path} before anything else.\n\n" if worker_md_path else ""
patch_note = (
    "\nUncommitted changes in scope (apply cleanly in your isolated workspace before testing if not already present):\n"
    f"```diff\n{diff_patch}\n```\n"
    if diff_patch
    else ""
)

phase("Adversarial Fan-out")
log(f"Interrogate scope: {scope}")
log(f"Reviewers ({len(reviewers)}): " + ", ".join(f"{r['label']} ({r.get('model', 'inherit')})" for r in reviewers))

def make_adversary(rev):
    label = rev["label"]
    model = rev.get("model", "inherit")
    focus = rev.get("focus", "")
    prompt = (
        f"{worker_prefix}"
        f"Adversarial reviewer `{label}`.\n"
        f"Intent: {intent}\n"
        f"Scope: {scope}\n"
        f"Primary attack angle: {focus}\n"
        f"{patch_note}\n"
        "Brief:\n"
        "Break this change. Prove each finding with a run against the real code, such as a failing test, "
        "a repro script, or command output that shows the wrong behavior. For a design or plan, run a prototype "
        "or probe the current tree. Keep repros in your own workspace. Do NOT fix application code.\n"
        "Report each finding with a title, root cause, exact reproducible command, the output it printed, "
        "and the output the intent requires. Leave out anything you did not run (style, naming, structure, "
        "hypothetical future risks). No findings is a valid result.\n"
    )
    return agent(
        prompt=prompt,
        schema=ADVERSARY_SCHEMA,
        role=f"Interrogate {label} ({model})",
        type_name="poteto-agent",
        workspace=workspace_mode,
        model=model,
    )

reports = await parallel(reviewers, make_adversary)

phase("Consolidate")
total_findings = 0
for rep in reports:
    count = len(rep["verified_findings"])
    total_findings += count
    log(f"[{rep['reviewer']}] {count} candidate finding(s), {rep['dropped_count']} dropped")

output = {
    "intent": intent,
    "scope": scope,
    "total_candidate_findings": total_findings,
    "reports": reports,
}
print(json.dumps(output, indent=2))
