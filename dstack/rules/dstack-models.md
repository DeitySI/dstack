# dstack model configuration for Antigravity. One line per role. Delete a line to fall back to the default.
#
# How Antigravity model routing works:
# - Your flagship session models are Gemini 4 Neon (Low/Medium/High/XHigh), Gemini 4 Carbon, Gemini 4 Hydrogen, and Orchestrator.
# - Antigravity's `invoke_subagent` and `run_workflow` APIs strictly accept four abstract tier enums:
#     `inherit` (your active session model — e.g., Gemini 4 Neon XHigh)
#     `pro`     (larger reasoning tier)
#     `flash`   (faster, lighter tier — best for bulk scanning, transcript mining, and browser UI driving)
#     `flash_lite` (lightest tier for trivial high-fan-out classification)
# - For true multi-vendor panels (e.g., mixing Gemini 4 Neon with third-party models on your plan),
#   invoke Antigravity's `/swarm` where `swarm(action="models")` supports explicit model names.
#
# For panel roles (arena runners, interrogate reviewers), list comma-separated tiers (list length sets fan-out count).
# defaults: 4
# budget: large (flagship inherit across code, judgment, swarm, and review panels)
feature, refactoring: inherit
bug-fix: inherit
perf-issue: inherit
hillclimb: inherit
judgment and prose: inherit
arena runners: inherit, inherit, inherit
arena cross-judge pool: inherit, pro
swarm workers: inherit
interrogate reviewers: inherit, inherit, inherit
transcript mining: flash
browser verification: flash
