"""dstack Swarm workflow engine for Antigravity `run_workflow`.

Fans out N parallel slice or race workers with strict JSON-schema receipts
(PASS/ISSUES/BLOCKED, verified commit SHA, method, and executed command evidence).
Automatically respawns any worker that drops its required SHA or method receipt ONCE.

Expected `args` dict:
  goal (str): Operator goal.
  done_predicate (str): Concrete pass/fail done condition.
  mode (str): "slices" | "race" | "mixed".
  race_rule (str, optional): "first-pass" | "rank-all" | "best-of" (when mode != "slices").
  items (list[dict]): Each item has:
    - id (str)
    - brief (str)
    - verify_cmd (str, optional)
    - expected_sha (str, optional)
    - method (str, optional)
    - model (str, optional)
    - workspace (str, optional): "inherit" (default for read-only) or "branch" (for edits).
    - type_name (str, optional): "poteto-agent" (default) or "research".
  default_model (str, optional): Default worker model tier (default "pro").
  worker_md_path (str, optional): Absolute path to poteto-mode/worker.md.
"""

import json

goal = args["goal"]
done_predicate = args["done_predicate"]
mode = args.get("mode", "slices")
race_rule = args.get("race_rule", "")
items = args["items"]
default_model = args.get("default_model", "inherit")
worker_md_path = args.get("worker_md_path", "")

WORKER_SCHEMA = {
    "type": "object",
    "required": ["id", "status", "sha_verified", "method", "summary", "issues", "evidence", "patch"],
    "properties": {
        "id": {"type": "string"},
        "status": {"type": "string", "enum": ["PASS", "ISSUES", "BLOCKED"]},
        "sha_verified": {"type": "string", "description": "Exact git HEAD SHA verified, or 'N/A' only if not a git repo."},
        "method": {"type": "string", "description": "Exact verification or measurement method used."},
        "summary": {"type": "string"},
        "issues": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["title", "command", "actual_output", "expected"],
                "properties": {
                    "title": {"type": "string"},
                    "command": {"type": "string"},
                    "actual_output": {"type": "string"},
                    "expected": {"type": "string"},
                },
            },
        },
        "evidence": {"type": "string"},
        "patch": {"type": "string", "description": "Unified `git diff` if files were edited in an ephemeral branch workspace, else ''."},
    },
}

worker_prefix = f"Read {worker_md_path} before anything else.\n\n" if worker_md_path else ""

phase("Frame")
log(f"Swarm goal: {goal}")
log(f"Mode: {mode}" + (f" ({race_rule})" if race_rule else ""))
log(f"Done predicate: {done_predicate}")
log(f"Workers: {len(items)}")

def spawn_worker(item, retry_reason=""):
    item_id = item["id"]
    model = item.get("model", default_model)
    workspace = item.get("workspace", "inherit")
    type_name = item.get("type_name", "poteto-agent")
    expected_sha = item.get("expected_sha", "")
    method = item.get("method", "")
    verify_cmd = item.get("verify_cmd", "")

    requirements = []
    if expected_sha:
        requirements.append(f"- You MUST check and record exact SHA `{expected_sha}` in `sha_verified`.")
    if method:
        requirements.append(f"- You MUST follow and record method `{method}` in `method`.")
    if verify_cmd:
        requirements.append(f"- Run verification command: `{verify_cmd}` and record exact output in `evidence`.")
    if workspace in ("branch", "share"):
        requirements.append("- Because branch/share workspaces are ephemeral, return your full `git diff` in `patch` if you edited files.")
    if retry_reason:
        requirements.append(f"- RETRY NOTICE: Prior worker output was rejected because: {retry_reason}. Do not repeat this omission.")

    req_block = "\n".join(requirements)
    prompt = (
        f"{worker_prefix}"
        f"Swarm worker `{item_id}`.\n"
        f"Goal: {goal}\n"
        f"Done predicate: {done_predicate}\n\n"
        f"Assigned slice/arm brief:\n{item['brief']}\n\n"
        f"Contract:\n"
        f"- Report PASS, ISSUES, or BLOCKED with concrete executed evidence.\n"
        f"- If you prove defects, list EVERY defect you can prove in `issues`, not just the first.\n"
        f"{req_block}\n"
    )
    return agent(
        prompt=prompt,
        schema=WORKER_SCHEMA,
        role=f"Swarm {item_id} ({model})" + (" [retry]" if retry_reason else ""),
        type_name=type_name,
        workspace=workspace,
        model=model,
    )

phase("Fan out")
initial_results = await parallel(items, lambda item: spawn_worker(item))

def receipt_problem(item, res):
    expected_sha = item.get("expected_sha", "").strip()
    if expected_sha and expected_sha.lower() not in res.get("sha_verified", "").lower():
        return f"missing expected SHA {expected_sha} (got {res.get('sha_verified')!r})"
    expected_method = item.get("method", "").strip()
    if expected_method and not res.get("method", "").strip():
        return "missing required measurement/verification method"
    return ""

phase("Aggregate")
retries_needed = []
for idx, (item, res) in enumerate(zip(items, initial_results)):
    prob = receipt_problem(item, res)
    if prob:
        log(f"[{item['id']}] receipt rejected ({prob}) — respawning once")
        retries_needed.append((idx, item, prob))

final_results = list(initial_results)
gaps = []
if retries_needed:
    retry_outputs = await parallel(
        retries_needed,
        lambda pair: spawn_worker(pair[1], retry_reason=pair[2]),
    )
    for (idx, item, _), retry_res in zip(retries_needed, retry_outputs):
        prob2 = receipt_problem(item, retry_res)
        if prob2:
            gaps.append({"id": item["id"], "reason": f"failed receipt check twice: {prob2}"})
            log(f"[{item['id']}] GAP recorded after second receipt miss: {prob2}")
        else:
            final_results[idx] = retry_res
            log(f"[{item['id']}] retry accepted: status={retry_res['status']}")

for r in final_results:
    log(f"[{r['id']}] {r['status']} (sha={r['sha_verified']}) — {r['summary']}")

race_note = ""
if mode != "slices" and race_rule == "first-pass":
    race_note = (
        "Note: run_workflow parallel() awaits all arms to completion rather than cancelling siblings mid-flight; "
        "select the first passing arm from `results`."
    )
    log(race_note)

report = {
    "goal": goal,
    "mode": mode,
    "race_rule": race_rule,
    "race_note": race_note,
    "done_predicate": done_predicate,
    "results": final_results,
    "gaps": gaps,
}
print(json.dumps(report, indent=2))
