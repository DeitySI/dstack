# dstack model configuration for Antigravity. One line per role. Delete a line to fall back to the default.
# Valid Antigravity subagent/workflow tiers: `inherit` (session flagship model), `pro`, `flash`, `flash_lite`.
# For panel roles (arena runners, interrogate reviewers), list comma-separated tiers (list length sets fan-out count).
# defaults: 3
# budget: large (xhigh / inherit flagship)
feature, refactoring: inherit
bug-fix: inherit
perf-issue: inherit
hillclimb: inherit
judgment and prose: inherit
arena runners: inherit, pro, flash
arena cross-judge pool: pro, inherit
swarm workers: pro
interrogate reviewers: inherit, pro, flash
transcript mining: flash
