# Planning (read only after deciding to split)

Contents: 1 Kind · 2 Model · 3 Plan table · 4 Why split · 5 Brief template · 6 Reasons form · 7 Agent Prism · 8 Final report

## 1. Kind: subagent or team agent (hc)

- **Subagent**: Claude Code's built-in Agent tool. Runs inside this session and returns a summary.
- **Team agent**: a separate Claude started with `hc run`, in a terminal that stays alive.

| Criterion | Subagent | Team agent (hc) |
|---|---|---|
| Length | done in minutes | tens of minutes or more (building, migration, long tests) |
| Result | only a conclusion or summary (search, research, locating) | edited files, or work with several exchanges |
| Watching, stepping in | not needed | you want to watch with `hc attach` or change course midway |
| Human approval | rarely | a person can handle shell and permission prompts directly |
| Follow-up | one answer and done | more instructions to the same agent, context kept |
| Where it runs | this machine, Claude only | another machine (`--on`), another CLI (codex, pi, ...) or a template |
| Lifetime | may end with this session | must live on its own (`--outlive-parent`), tracked with `hc ls` |
| Setup cost | starts at once | needs a terminal, a brief file and cleanup |
| Condition | use this outside hc | needs `HC_TERMINAL_ID` to receive reports |

- The default is a **subagent**. Use hc only when at least one team criterion clearly fits.
- Mixing is fine. For example, locate code with a subagent first, then hand the scoped build to a team agent.
- If the user names a kind, follow it.
- For each part, note **which criterion fits** and **the fact of this task behind it**, and why the other kind was not chosen.
  This goes straight into the "Reasons" table in section 6.
  - Bad: "It is a build task, so a team agent."
  - Good: "Length: edits 6 files in `src/api/`, 30+ minutes with tests / stepping in: the auth method needs a decision midway
    → team agent. A subagent can be read and stopped in `/tasks`, but it ends with this session and returns only a summary."

## 2. Model (to save tokens)

Most tokens go into running the agents (each turn rereads the whole context).
**Match the agent's model to the difficulty; keep judgment (analysis, planning, merging) in this session.**

| Work | Model |
|---|---|
| locating files or code, simple research, summing up logs | `haiku` |
| building, tests, refactoring, focused reviews or docs with a clear scope and finish line | `sonnet` (default) |
| design decisions, debugging with an unclear cause, changes across modules, security review | `opus` |

- If you cannot write an exact file list and finish line, go up to `opus`. A failed rerun costs more than it saved.
- If a smaller model's result is poor (fails checks, leaves its scope), rerun the same brief once, one model up.
- If the user names a model, follow it.

## 3. Plan table

| Item | Rule |
|---|---|
| Name | 1–32 of a-z 0-9 `-` `_`, showing the role (`api-impl`, `review-sec`). Must not match a live hc terminal |
| Kind, model | from 1 and 2, with a one-line reason |
| Role | one sentence |
| Scope | exact files or folders. **Agents must not write to the same places** |
| Access | read only / may edit |
| Folder | if write scopes must overlap, give each agent its own git worktree |
| Output | team agent: `$RUN_DIR/<name>.md` / subagent: its final message |

- No more agents than `--max`, and only as many as needed (2–3 is usually best).
- List what this session does itself as "me (this session)".
- Add one line on merging: what is combined, and how it is checked.

## 4. Why several agents (right before the plan table, required)

Give **only reasons that apply to this task**, not general ones, and say which part each applies to.

| Reason | How to say it |
|---|---|
| Faster | "A and B do not wait for each other, so doing them together ends sooner" |
| Focused context | "each reads only its own files, so less gets mixed up" |
| Independent views | "security and performance are reviewed apart, so one does not sway the other" |
| This session stays free | "while the long build runs, this session can do other work and answer questions" |
| Watching, stepping in | "it lives in an hc terminal; `hc attach <name>` lets you look or change course" |

Then state cost and risk in a line or two.
- More agents use more tokens.
- Agents do not share context. What a brief leaves out, they do not know; that is why the scopes are separate.
- This session checks every result before accepting it.

## 5. Brief template (subagents and team agents)

```markdown
You are the '<name>' agent on the '<task title>' team. Role: <role>.

## Goal
<what must be finished, including the finish line>

## Scope
- Folder: <cwd>
- Files: <exact paths>
- <if read only> Do not change any file.
- <if it may edit> Do not change files outside this scope. Other agents are editing <other scope> at the same time.
- Do not start subagents or other hc terminals.

## Background
<the user's request in short, facts already found, assumptions ruled out>

## Report
<subagent> Sum up in your final message: what you did, files changed, checks (commands run and their real output), what is left.
<team agent>
1. Write the above to <RUN_DIR>/<name>.md.
2. When done or stuck, run `hc send <HC_TERMINAL_ID> "<name>: done - <one-line summary> (<result file path>)"`.
   If stuck, send "stuck - <reason>". (Leave this out when this session is outside hc.)
Answer in <the user's language>.
```

A subagent has no context beyond this brief. Put in every fact it needs.

## 6. Reasons form (before the plan table, required)

```markdown
### Reasons
**1. Why split**: only reasons that apply here, and to which part
(section 4: faster / focused context / independent views / this session stays free / watching and stepping in)

**2. Kind per part**
| Part | Kind | Why this kind (section 1 criterion + fact of this task) | Why not the other |
|---|---|---|---|
| Build the API | Team agent | Length: edits 6 files, 30+ minutes / stepping in: needs a design check midway | a subagent ends with the main session and returns only a summary |

**3. Models**: one line per part (section 2)
**4. Cost and risk**: how many agents of which kind, the cost level (a team agent is a new Claude session, so it costs more to start than a subagent, and grows as it rereads context; compare `/usage` before and after for exact numbers), and risks to watch.
When giving token counts, say whether cache reads are included.
```

## 7. Agent Prism (status panel mod, optional)

An extra. Whatever happens here, the work goes on.

- Check (while planning): `sh "<this skill's folder>/scripts/install-prism.sh"`. Act on its first line.
  - `READY`: keep the `HOOK=` path on the next line for below.
  - `NOT_INSTALLED`: add an "Install Agent Prism" question to the plan approval (install / not now / do not ask again).
    Say that "it copies 5 mod files into herdr-app; the mod runs `hc` and reads and writes run records in `~/.claude`".
    For install, run the same command with `install`; for do not ask again, with `decline`. Tell the user about any `WARN` or `CHECK: failed`.
    With `--yes`, neither ask nor install; mention in the final report, in one line, that it can be installed.
  - Anything else (`NO_APP`, `DECLINED`, `CONFLICT`, `FAILED`): skip Agent Prism. Mention `CONFLICT` and `FAILED` in one line.
- Start, before starting agents:
  `sh "<HOOK path>" start "<task title>" '<JSON: [{"name","kind":"team"|"sub","model","role"}]>'`
  - Each subagent's Agent `description` must then equal its name in the plan table.
- Finish: if it was started, run `sh "<HOOK path>" finish` **before** cleaning up terminals (it records the last statuses).

## 8. Final report

1. One line each on why it was split and why these kinds and models, then what splitting really gained. If nothing, say so.
2. Results per agent: name · kind · model · role · status · key result · result file (full absolute path)
3. The overall conclusion and what you checked yourself. Say what you could not check.
4. What is left, and what the user has to decide
