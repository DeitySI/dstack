# dstack user guide

`dstack` is an Antigravity plugin by [@DeitySI](https://github.com/DeitySI), adapted from [`pstack`](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan ([@poteto](https://x.com/poteto)). It turns Antigravity into a structured engineering workflow built around `/poteto-mode`, 39 skills, 22 playbooks, 24 engineering principles, 2 specialist subagents, 4 automatic lifecycle hooks, 3 parallel `run_workflow` engines, and 4 Node v24 scripts.

## Read the page that fits your goal

Each page in this guide serves one job. Pick the one you need now.

| Page | Mode | Read it when you want to |
| --- | --- | --- |
| [How dstack works](./how-dstack-works.md) | Explanation | Understand how `/poteto-mode`, playbooks, principles, hooks, workflows, and Antigravity model tiers fit together. |
| [Using dstack in an existing project](./existing-project.md) | How-to | Onboard into a codebase, add verification, fix bugs, ship features, refactor, review PRs, and run overnight tasks. |
| [Using dstack in a new project](./new-project.md) | How-to | Go from a rough idea in an empty folder to a designed, verified, and shipped first release. |
| [Complete dstack reference](./reference.md) | Reference | Look up every skill (all 18 top-level and 21 library skills), all 22 playbooks, all 24 principles, subagents, hooks, workflow engines, and scripts with concrete examples. |

## Quick start in three steps

1. Configure your model tier budget and optional sticky mode once by typing `/setup-dstack` in Antigravity chat.
2. Start any non-trivial task with `/poteto-mode`, your goal, and a check that can pass or fail.
3. Ask `/dstack-help <question>` whenever you are unsure which skill or playbook fits your situation.

```text
/poteto-mode the CSV exporter drops the final row when the input has no trailing newline. repro first, then fix and verify with a test that checks exact row counts before and after.
```

You do not need to name a playbook or list skills in your prompt. A clear goal and a checkable outcome give `/poteto-mode` all the signal it needs to pick a playbook, copy its steps into `update_steps`, call supporting skills when each step requires them, and show real verification output before declaring done.

## What to type right now

Use this lookup when you want the fastest command for a common job.

| Situation | What to type |
| --- | --- |
| Any real engineering task | `/poteto-mode <goal and checkable done condition>` |
| First-time configuration or budget change | `/setup-dstack` |
| Unsure which skill fits | `/dstack-help <your question>` |
| Explain how a module works | `/how <subsystem or question>` |
| Explain why code was built this way | `/why <code, flag, or decision>` |
| Design types and boundaries before coding | `/architect <design problem>` |
| Compare multiple implementations and graft the best parts | `/arena <task>` |
| Fan out independent checks across slices or race workers | `/swarm <task>` |
| Stress-test a diff and keep only run-proven bugs | `/interrogate` |
| Check what a small diff could break elsewhere | `/blast-radius` |
| Clean AI code slop before committing | `/deslop` |
| Strip bad comments and flag workarounds | `/no-comments` |
| Fix a bug test-first | `/tdd <bug description>` |
| Rewrite a vague prompt to be deeper before running it | `/sharpen <prompt>` |
| Find the real domain vocabulary for an unnamed idea | `/reframe <description>` |
| Rebuild working context across recent chats | `/recall <topic>` |
| Catch up on what changed in the current chat | `/ketchup` |
| Clean AI tells out of prose or docs | `/unslop <text or file>` |

## Credits

All credit for `pstack`, `poteto-mode`, the 22 playbooks, the 24 principles, `poteto-agent`, and `comment-sicko` belongs to Lauren Tan ([@poteto](https://x.com/poteto)) and [`cursor/plugins/pstack`](https://github.com/cursor/plugins/tree/main/pstack) under the MIT License.
