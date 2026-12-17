# Agent Prism

A [Herdr](https://herdr.dev) mod that shows what each of your agents is doing, and a Claude Code skill, **herdr-team**, that splits work across them.

![Agent Prism](preview.png)

[한국어](README.ko.md)

| You see | It means |
|---|---|
| 🌈 Rainbow | working |
| 🟢 Green check | done (pulses for 30 s) |
| 🟡 Shaking yellow | waiting for your answer |
| 🔴 Blinking red | failed |

## Install

**Both** (recommended: the skill feeds the panel)

```sh
git clone https://github.com/lunaticscode/agent-prism.git
mkdir -p ~/.claude/skills
cp -R agent-prism/skills/herdr-team ~/.claude/skills/
sh ~/.claude/skills/herdr-team/scripts/install-prism.sh install
```

If you already have a `herdr-team` skill, move it away first. On Windows, run this in Git Bash.

**Only the mod:** ask your agent

> Read ~/.config/herdr-app/AGENTS.md, then add this mod: github.com/lunaticscode/agent-prism

The panel stays empty until something records a run. See [Use it without the skill](#use-it-without-the-skill).

| You have | You get |
|---|---|
| Claude Code | herdr-team with subagents |
| + [herdr-core](https://herdr.dev) (`hc`), with Claude Code open in an hc terminal | team agents you can watch and steer |
| + herdr-app and Python 3 | the Agent Prism panel |

## Use

```
/herdr-team review the auth module for security and for performance, separately
/herdr-team --max 2 add tests to src/api and update the README
/herdr-team --perm auto --yes add refunds to the orders API
```

The skill decides first whether splitting is worth it. If so, it shows its reasons and a plan, asks you, runs the agents, checks their work and reports. It answers in your language.

| Option | Effect |
|---|---|
| `--perm auto\|edits\|ask` | sets the permission mode, skips that question |
| `--yes` | skips the plan approval (not the permission question) |
| `--max N` | most agents at once (default 4, at most 6) |

Splitting uses far more tokens than doing the work in one session. Use it for long or independent work, not small edits.

## Use it without the skill

Any script or skill can feed the panel:

```sh
H=~/.config/herdr-app/mods/agent-prism/hook.sh
sh $H start "Add refunds" '[{"name":"api-impl","kind":"team","model":"sonnet","role":"Build the API"}]'
hc run --bg --name api-impl claude "..."   # the name must match
sh $H finish
```

For a subagent, use `"kind":"sub"` and give the Agent call the same `description` as the name.

- Sidebar: add the block from [RECIPE.md](RECIPE.md) to your layout. Without it, the panel opens beside the tab.
- Language: `herdr-app do agent-prism.lang:en` (`ko`, `auto`).

## What it touches

The mod runs `hc`, reads subagent metadata under `~/.claude/projects`, and reads and writes `~/.claude/agent-prism`. It does not use the network.

To update: `git pull`, copy the skill again, then run `install-prism.sh update` (it backs up first). To remove: delete `~/.config/herdr-app/mods/agent-prism`, `~/.claude/skills/herdr-team` and `~/.claude/agent-prism`.

## Limits

- Built and tested on macOS. Windows support is written but not yet tested on a real PC.
- Claude Code inside WSL is not supported by the panel.

## Agent PrismDeck, the paid version

This version is free and stays MIT licensed. [Agent PrismDeck](https://agent-prismdeck.pages.dev) ($9, once) adds:

- each agent's instructions, replies, commands and results, live
- up to 4 agents at once, stacked or side by side
- Claude Code teammates in the panel
- ending teammates and subagents, one at a time or all together

## Develop

Edit `mods/agent-prism/`, then run `sh scripts/sync.sh` to copy it into the skill.

[MIT](LICENSE) © lunaticscode
