# Agent Prism

A sidebar panel that shows every agent of a multi-agent run as a tree of cards. Rainbows flow through the ones that are working, a yellow card shakes while an agent waits for you, and a red one blinks when it failed. It covers Herdr terminals (team agents) and Claude Code subagents in one list.

![Agent Prism](preview.png)

## What you see

Top to bottom, in a sidebar block or a pane beside the tab. The background is `chrome`, with a 1px `border` line on top.

- **Header, 30px:** a 16px triangle whose outline is a moving rainbow, "Agent Prism" in 11px `dim`, a tree/box switch, and a ✕ (not in a pane, which has its own).
- **Space row, 26px:** chevron, folder icon in the space's color, name, number of runs. Runs whose leader is in no space go last under "Outside spaces".
- **Run row:** the title in 12px, and under it in 10.5px a summary such as `2 active · 1 needs you · 1 error · 12m · t25 · tab 1`. The summary is red with an error, yellow when someone only needs you.
- **Agent card:** 6px corners, 5px apart. First line: a Team or Sub badge, the name in 12.5px, the status on the right. Second line in 10.5px: model, turn and role.
- **Tree lines, 1.5px:** left of the cards, a rainbow that flows down and joins across the gaps. Child terminals of a team agent sit 12px further in.

Box view shows the same data as nested boxes: space, run, agent tile (solid accent border for team, dashed for sub), child terminals inside their parent's tile.

## How it behaves

| Status | Mark | Motion |
|---|---|---|
| Working / Running | blue ring | ring turns, text pulses, a faint rainbow slides behind the card |
| Done | neon green check | a strong rainbow pulses for 30 s after it finishes; hovering stops it |
| Needs you | yellow "!" | icon and text shake sideways until you answer; a still, faint yellow card |
| Error | red "×" | translucent red fades in and out (1 s); hovering stops it |
| Idle, Not started, Skipped, Ended | dot | none |

- Only a change to done that the panel saw is highlighted, so a restart does not light up old rows. Finished runs never call you, and their tree lines are fainter.
- Click a card: peek at its terminal, if it is live.
- Hover a team card: stop, resume or run again, and end (asks first). The leader session is told what you did.
- Hover an ended card: hide it. Finished runs have a clear button. Both only mark the run file.
- Light themes use deeper colors for thin lines and text.
- The interface is English, or Korean when the system language is Korean.

## Built from

- **One mod,** `mods/agent-prism/`: `main.js` (the view), `mod.json` (`place: "none"`), `prism-mask.svg`, and `hook.sh` + `hook.py` (the feed). No layout is included.
- **The feed.** The panel shows runs that something records. `sh hook.sh start "<title>" '<agents JSON>'` writes `~/.claude/agent-prism/runs/<leader>.json` and shows the panel: `layout.show {"id":"agent-prism"}` if the layout has that block, else `pane.split` to the right. `sh hook.sh finish` marks the run done and saves each team agent's last status.

  ```json
  [{"name": "api-impl", "kind": "team", "model": "sonnet", "role": "Build the API"},
   {"name": "docs", "kind": "sub", "model": "haiku", "role": "Update the guide"}]
  ```

- **Where status comes from.** Team: `terminals()`, matched by name and parent. Sub: `~/.claude/projects/*/<session>/subagents/*.meta.json`, matched by `description` = agent name, finished when `finished` is true.
- **Shipped mods it uses:** icons from `mods/workspace-chrome/`, and `confirm` for the End dialog.
- **`herdr` functions:** `terminals`, `panes`, `spaces`, `shared`, `setShared`, `theme`, `settings`, `window`, `exec`, `hc`, `readTextFile`, `writeTextFile`, `watchFolder`, `openOverlay`, `notify`, `nextCommand`, `props`, `checking`, `home`, `run`.
- **`herdr` commands:** `terminal.peek`, `terminal.kill`, `layout.show`, `layout.hide`, `pane.split`.
- **Programs it runs:** `hc` (interrupt, wait, send, run, ls), `ls` or `cmd dir`, the system's language query once at start (`defaults`, `reg` or `sh`), and Python 3 for the hook. No network.
- **Files outside its folder:** reads and writes `~/.claude/agent-prism/runs/`; reads subagent metadata under `~/.claude/projects/`.
- **Its own commands:** `agent-prism.view:tree|box`, `agent-prism.lang:en|ko|auto`, `agent-prism.controls:on|off`, `agent-prism.stop:<t>`, `rerun:<t>`, `kill:<t>`.
- **To dock it in the sidebar,** add this block to your own layout, hidden until a run starts:

  ```json
  { "type": "block", "id": "agent-prism", "size": { "weight": 1 }, "min": 120, "hidden": true, "content": { "mod": "agent-prism" } }
  ```

## Watch out

- **An empty panel is normal** until something calls the hook. The `herdr-team` skill in this repo does; so can any script.
- `bg()` takes plain colors only. Gradients need `window.paint_path(path, Background.linear_gradient(...))`.
- `herdr-app check` renders without runs, so it misses errors in the cards. Test with a run file in place.
- Clipping is rectangular. The rainbow cards get round corners from four corner pieces in the `chrome` color, and the triangle is a mask in that color over a flowing band. Both need a plain background.
- Animate with `.loop` and `.spin`, never a timer.
- Set the runs and the subagent data together. In between, finished subagents look "not started" and get highlighted by mistake.
- One leader reuses one run file. Tell runs apart by `started`.
- Looking at a done agent turns it idle in `hc`; count both as done at finish.
- `hc()` does not throw on failure. Check `code`.
- Tree colors join exactly at the usual 45px card. Cards without a second line show a small step.
- At most six runs are shown.
- Subagent status relies on Claude Code's own files, which may change.
- Claude Code inside WSL is not supported. Windows is untested on a real PC.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/agent-prism` passes.
- `hook.sh start` with one team and one sub agent opens the panel with two cards.
- A live `hc` terminal with the planned name shows Working, and Needs you while it asks a question.
- A subagent whose description equals its planned name goes from Running to Done and pulses for about 30 s.
- A child terminal of a team agent appears one step further in, joined by an unbroken line.
- After `hook.sh finish` and `hc rm`, the agents still show Done.
- Both views read well in a light and a dark theme.
