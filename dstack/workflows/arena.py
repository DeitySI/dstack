"""dstack Arena workflow engine for Antigravity `run_workflow`.

Fans out N isolated candidates on the same task (workspace="branch" by default),
collects schema-validated artifacts/diffs + rationales, and runs a read-only
cross-judge scoring every candidate criterion-by-criterion against the rubric.

Expected `args` dict:
  goal (str): Operator goal for this arena run.
  artifact (str): Description of the concrete artifact each candidate produces.
  task (str): Exact task brief given identically to every candidate.
  rubric (list[str]): 3-6 concrete gradeable criteria (shown ONLY to judge, not candidates).
  grounding_paths (list[str], optional): Files/paths candidates should inspect first.
  runners (list[dict], optional): [{"label": "A", "model": "inherit", "angle": "..."}].
  cross_judge_model (str, optional): Model tier for Phase C judge (default "pro").
  workspace_mode (str, optional): "branch" (default), "share", or "inherit".
  worker_md_path (str, optional): Absolute path to poteto-mode/worker.md.
"""

import json

goal = args["goal"]
artifact = args.get("artifact", "the requested code or design artifact")
task = args["task"]
rubric = args.get("rubric", [
    "Correctness against requirements and edge cases",
    "Clarity of domain model and minimal reader load",
    "Boundary discipline and maintainability",
    "Real-artifact verification quality",
])
grounding_paths = args.get("grounding_paths", [])
runners = args.get("runners") or [
    {"label": "candidate-1", "model": "inherit", "angle": "Minimal, idiomatic solution optimizing for smallest diff and clearest data model."},
    {"label": "candidate-2", "model": "inherit", "angle": "First-principles architecture optimizing for clean boundaries and extensibility."},
    {"label": "candidate-3", "model": "inherit", "angle": "Adversarial edge-case-first design optimizing for failure modes, invariants, and testability."},
]
cross_judge_model = args.get("cross_judge_model", "inherit")
workspace_mode = args.get("workspace_mode", "branch")
worker_md_path = args.get("worker_md_path", "")

CANDIDATE_SCHEMA = {
    "type": "object",
    "required": [
        "label",
        "status",
        "summary",
        "files_changed",
        "patch_or_artifact",
        "verification_command",
        "verification_output",
        "rationale",
        "alternatives_rejected",
    ],
    "properties": {
        "label": {"type": "string"},
        "status": {"type": "string", "enum": ["OK", "BLOCKED"]},
        "summary": {"type": "string"},
        "files_changed": {"type": "array", "items": {"type": "string"}},
        "patch_or_artifact": {
            "type": "string",
            "description": "Full unified `git diff` (for code) or full artifact text, because branch workspaces are ephemeral and cleaned up on exit.",
        },
        "verification_command": {"type": "string"},
        "verification_output": {"type": "string"},
        "rationale": {"type": "string"},
        "alternatives_rejected": {"type": "array", "items": {"type": "string"}},
    },
}

JUDGE_SCHEMA = {
    "type": "object",
    "required": ["scores", "recommended_base", "why_base", "grafts", "divergence_warning"],
    "properties": {
        "scores": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["label", "criterion_scores", "strengths", "weaknesses"],
                "properties": {
                    "label": {"type": "string"},
                    "criterion_scores": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "required": ["criterion", "score_1_to_5", "note"],
                            "properties": {
                                "criterion": {"type": "string"},
                                "score_1_to_5": {"type": "integer"},
                                "note": {"type": "string"},
                            },
                        },
                    },
                    "strengths": {"type": "array", "items": {"type": "string"}},
                    "weaknesses": {"type": "array", "items": {"type": "string"}},
                },
            },
        },
        "recommended_base": {"type": "string"},
        "why_base": {"type": "string"},
        "grafts": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["from_label", "what_to_graft", "why"],
                "properties": {
                    "from_label": {"type": "string"},
                    "what_to_graft": {"type": "string"},
                    "why": {"type": "string"},
                },
            },
        },
        "divergence_warning": {"type": "string"},
    },
}

phase("Frame")
log(f"Arena goal: {goal}")
log(f"Artifact: {artifact}")
log(f"Runners ({len(runners)}): " + ", ".join(f"{r['label']} ({r.get('model', 'inherit')})" for r in runners))

grounding_block = ""
if grounding_paths:
    grounding_block = "\nShared grounding paths to read first:\n" + "\n".join(f"- {p}" for p in grounding_paths) + "\n"

worker_prefix = f"Read {worker_md_path} before anything else.\n\n" if worker_md_path else ""

phase("Fan out")

def make_candidate(runner):
    label = runner["label"]
    model = runner.get("model", "inherit")
    angle = runner.get("angle", "")
    angle_line = f"\nDesign emphasis: {angle}\n" if angle else ""
    prompt = (
        f"{worker_prefix}"
        f"You are Arena candidate `{label}` working in an isolated workspace.\n"
        f"Goal: {goal}\n"
        f"Target artifact: {artifact}\n"
        f"{grounding_block}"
        f"{angle_line}\n"
        f"Task:\n{task}\n\n"
        "Requirements:\n"
        "1. Produce the artifact and verify it by running real checks/tests.\n"
        "2. Because branch workspaces are ephemeral, include your complete `git diff` (or full artifact content if non-code) inside `patch_or_artifact` in your `finish` output.\n"
        "3. Record your rationale and the alternatives you considered and rejected.\n"
    )
    return agent(
        prompt=prompt,
        schema=CANDIDATE_SCHEMA,
        role=f"Arena {label} ({model})",
        type_name="poteto-agent",
        workspace=workspace_mode,
        model=model,
    )

candidates = await parallel(runners, make_candidate)
for c in candidates:
    log(f"[{c['label']}] status={c['status']} files={len(c['files_changed'])} — {c['summary']}")

phase("Independent Judge")
rubric_text = "\n".join(f"{i+1}. {crit}" for i, crit in enumerate(rubric))
judge_prompt = (
    f"{worker_prefix}"
    "You are the read-only Arena Judge (fresh independent context). DO NOT edit, create, or delete any files. "
    "Score every candidate criterion-by-criterion (never holistic feel), pick the strongest maintainable base, "
    "and name concrete grafts worth porting from losers.\n\n"
    f"Goal: {goal}\n"
    f"Target artifact: {artifact}\n\n"
    f"Rubric:\n{rubric_text}\n\n"
    f"Candidates JSON:\n{json.dumps(candidates, indent=2)}\n"
)

verdict = await agent(
    prompt=judge_prompt,
    schema=JUDGE_SCHEMA,
    role=f"Arena Judge ({cross_judge_model})",
    type_name="self",
    workspace="inherit",
    model=cross_judge_model,
)
log(f"Independent judge recommended base: {verdict['recommended_base']} — {verdict['why_base']}")

result = {
    "goal": goal,
    "artifact": artifact,
    "rubric": rubric,
    "judge_mode": "same-vendor-independent-context (use /swarm for multi-vendor panels)",
    "candidates": candidates,
    "cross_judge": verdict,
}
print(json.dumps(result, indent=2))
