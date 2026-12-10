// Agent runs as a tree by Herdr space: team agents (hc terminals) and subagents (Claude Code's Agent tool) together.
//   ▾ space
//     ▾ run title (leader terminal · tab)
//       ├ [Team] name     status    ← from terminals(), by name (+ parent)
//       │  └ [Team] child hc terminal ← terminals a team agent started (parent)
//       └ [Sub]  name     status    ← from the description in subagents_dir/*.meta.json
// Data: ~/.claude/agent-prism/runs/<leader>.json (written by hook.py)
//   { leader, title, started(ms), finished?, finished_at?, subagents_dir?,
//     agents: [{name, kind:"team"|"sub", model?, role?, final?}] }

import { View, div, svg, Background, PathBuilder } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { terminals, panes, spaces, shared, setShared, theme, run, home, exec, hc, readTextFile, writeTextFile, watchFolder, checking, props, openOverlay, notify, nextCommand, window, settings } from "herdr";

const runsDir = () => `${home()}/.claude/agent-prism/runs`;
const MAX_RUNS = 6;
const ICON = (n) => `mods/workspace-chrome/${n}.svg`;
const VIEW_KEY = "agent-prism.view"; // "tree" | "box", shared by all windows and saved
const viewOf = () => (shared(VIEW_KEY) === "box" ? "box" : "tree");
// Adds alpha to a #rrggbb color (status colors as faint tile backgrounds).
const tint = (c, a) => (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c + a : c);
// The same space colors as the stock Spaces list (MARK in mods/spaces; the name is saved in shared("space.colors")).
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };

// Interface text. English by default; Korean when the system language is Korean.
// Pick one yourself: `herdr-app do agent-prism.lang:ko` / `lang:en` / `lang:auto`
const LANG_KEY = "agent-prism.lang";
let autoLang = "en";
const STR = {
  en: {
    status: { working: "Working", blocked: "Needs you", idle: "Idle", done: "Done", running: "Running", pending: "Not started", skipped: "Skipped", error: "Error", gone: "Ended" },
    team: "Team", sub: "Sub", noSpace: "Outside spaces", empty: "No agent runs yet.",
    sum: { done: "Done", active: (n) => `${n} active`, blocked: (n) => `${n} need${n === 1 ? "s" : ""} you`, failed: (n) => `${n} error${n === 1 ? "" : "s"}`, tab: (n) => `tab ${n}` },
    hidden: (n) => `${n} hidden · show`, showHidden: "Show hidden agents", hide: "Hide from this panel", dismiss: "Clear this run from the panel",
    treeView: "Tree view", boxView: "Box view",
    stopping: "Stopping…", resuming: "Asking it to resume…", restarting: "Starting it again…",
    stop: "Stop", stopBlocked: "Stop (declines the open request)", resume: "Resume where it left off", restart: "Run again from the start (its terminal ended)", end: "End",
    notFound: (x) => `Agent Prism: no terminal ${x}`,
    notStopped: (n) => `${n} did not stop`, notStoppedBody: "It was still working after 10 seconds. Try again or check its terminal.",
    resumeFailed: (n) => `Could not resume ${n}`, restartFailed: (n) => `Could not run ${n} again`,
    endTitle: (n) => `End ${n}?`, endDetail: (t) => `This ends terminal ${t} and the terminals under it. Work in progress and its context are lost.`,
    resumePrompt: "Continue what you were doing before you were stopped.",
    told: { stopped: (n, t) => `The user stopped ${n} (${t}). Do not resume it until told to.`, resumed: (n, t) => `The user resumed ${n} (${t}).`,
      restarted: (n) => `The user ran ${n} again with the same brief.`, ended: (n, t) => `The user ended ${n} (${t}).` },
  },
  ko: {
    status: { working: "작업 중", blocked: "확인 필요", idle: "대기", done: "완료", running: "실행 중", pending: "시작 전", skipped: "실행 안 함", error: "오류", gone: "종료됨" },
    team: "팀", sub: "서브", noSpace: "space 밖", empty: "에이전트 실행 기록이 없습니다.",
    sum: { done: "완료", active: (n) => `${n}개 진행 중`, blocked: (n) => `${n}개 확인 필요`, failed: (n) => `${n}개 오류`, tab: (n) => `탭 ${n}` },
    hidden: (n) => `숨김 ${n} · 보기`, showHidden: "숨긴 에이전트 다시 보기", hide: "화면에서 숨기기", dismiss: "실행 정리 (화면에서 숨기기)",
    treeView: "트리 보기", boxView: "박스 보기",
    stopping: "중지 중…", resuming: "재개 요청 중…", restarting: "다시 띄우는 중…",
    stop: "중지", stopBlocked: "중지 (떠 있는 승인 요청은 거절됨)", resume: "재실행 (이어서 진행)", restart: "재실행 (터미널이 끝나 처음부터 다시)", end: "종료",
    notFound: (x) => `Agent Prism: 터미널 ${x}을 찾지 못했습니다`,
    notStopped: (n) => `${n}이 중지되지 않았습니다`, notStoppedBody: "10초 안에 작업이 멈추지 않았습니다. 다시 시도하거나 터미널을 직접 확인하세요.",
    resumeFailed: (n) => `${n} 재개 실패`, restartFailed: (n) => `${n} 재실행 실패`,
    endTitle: (n) => `${n} 종료?`, endDetail: (t) => `터미널 ${t}과 그 하위 터미널을 끝냅니다. 진행 중인 작업과 맥락은 사라집니다.`,
    resumePrompt: "중지하기 전에 하던 작업을 이어서 진행해.",
    told: { stopped: (n, t) => `사용자가 ${n}(${t})을 중지했습니다. 지시가 있기 전까지 재개하지 마세요.`, resumed: (n, t) => `사용자가 ${n}(${t})을 다시 진행시켰습니다.`,
      restarted: (n) => `사용자가 끝난 ${n}을 같은 지시문으로 다시 실행했습니다.`, ended: (n, t) => `사용자가 ${n}(${t})을 종료했습니다.` },
  },
};
const L = () => STR[shared(LANG_KEY)] ?? STR[autoLang];

// Is the system language Korean? English when it cannot tell.
async function detectLang() {
  const ask = { macos: ["defaults", ["read", "-g", "AppleLanguages"]], windows: ["reg", ["query", "HKCU\\Control Panel\\International", "/v", "LocaleName"]] }[window()?.platform]
    ?? ["sh", ["-c", 'echo "${LC_ALL:-${LC_MESSAGES:-$LANG}}"']];
  try {
    const r = await exec(ask[0], ask[1], { timeout: 5000 });
    const first = r.stdout.match(/\b([a-z]{2})[-_][A-Za-z]/)?.[1];
    return r.code === 0 && first === "ko" ? "ko" : "en";
  } catch { return "en"; }
}

// Did the agent finish its work, by the last status recorded at finish? Looking at a done agent turns it idle in hc, so both count.
const finalDone = (a) => a.final?.status === "done" || a.final?.status === "idle";
const isActive = (status) => status === "working" || status === "running";
// Prism effect: a band of repeated rainbows that slides sideways by one cycle.
const PRISM = ["#ff5f6d", "#ff9f45", "#ffe15a", "#4ade80", "#38bdf8", "#818cf8", "#e879f9"];
// Deeper colors for thin lines on light themes, where the bright ones wash out.
const PRISM_DEEP = ["#e11d48", "#ea580c", "#ca8a04", "#16a34a", "#0284c7", "#4f46e5", "#c026d3"];
const isLight = () => settings()?.dark === false;
// Yellow for "Needs you". A darker one on light themes so it reads on white.
const attention = () => (isLight() ? "#a16207" : "#facc15");
// Neon green for "Done". A deeper green on light themes, where neon washes out.
const finished = () => (isLight() ? "#008a2e" : "#2bff5e");
const PRISM_SEG = 60;    // width of one color (px)
const CARD_GAP = 5;      // gap between agent cards (px)
const TREE_ROW = 45 + CARD_GAP; // usual height of one tree row (px: name + details + gap)
const TREE_MID = 13.5;   // from the top of a row to the middle of its name (px)
const PRISM_REPEAT = 5;  // repeats; covers rows up to 1680px wide
// Gradients can only be painted with paint_path, not bg().
const FULL_RECT = () => PathBuilder.fill().move_to("0%", "0%").line_to("100%", "0%").line_to("100%", "100%").line_to("0%", "100%").close().build();
const CELEBRATE_MS = 30000; // how long a just-finished row stays highlighted (hovering it stops it)

function elapsed(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;
}

// File names in a folder. Windows has no ls, so it uses cmd's dir /b (/a-d: no folders).
async function listDir(dir) {
  const win = window()?.platform === "windows";
  try {
    const r = win
      ? await exec("cmd", ["/d", "/c", "dir", "/b", "/a-d", dir.replace(/\//g, "\\")], { timeout: 5000 })
      : await exec("ls", ["-1", dir], { timeout: 5000 });
    return r.code === 0 ? r.stdout.split(/\r?\n/).map((x) => x.trim()).filter(Boolean) : [];
  } catch { return []; }
}

async function readJson(path) {
  try { const s = await readTextFile(path); return s ? JSON.parse(s) : null; } catch { return null; }
}

export default class AgentPrism extends View {
  init(_props, cx) {
    this.runs = [];
    this.subs = new Map(); // subagents_dir -> meta[]
    this.folded = new Set(); // folded space ids / run files
    this.loading = false;
    this.hovered = null;     // key of the hovered row (shows its buttons)
    this.ops = new Map();    // terminal -> { kind: "stopping" | "resuming" | "restarting" }: control in progress
    this.killAsked = new Map(); // terminal -> { leader, name, at }: an End dialog was opened
    this.doneAt = new Map(); // row -> when it was seen turning done (0: no highlight, null: not done yet)
    this.errSeen = new Set(); // error rows the person has hovered
    this.seen = new Map();   // "file:started:name" -> the terminal last seen (ended ones leave terminals(); kept for Run again)
    if (checking()) return;
    this.reload(cx);
    cx.spawn(async (cx) => { autoLang = await detectLang(); cx.notify(); });
    // Run files reload at once on change; subagent status every 3 s while a run is active.
    this.watchOk = true;
    cx.spawn(async (cx) => {
      try {
        for (;;) { await watchFolder(runsDir()); this.reload(cx); }
      } catch { this.watchOk = false; } // if watching fails, the timer below reads instead
    });
    // Commands: `herdr-app do agent-prism.<command>`, or "agent-prism:<command>" in keys.json.
    //   stop:<t> / rerun:<t> / kill:<t>   same as the buttons (rerun resumes or starts over, by status)
    //   controls:on / controls:off        always show the buttons on team rows (for checking)
    //   lang:ko / lang:en / lang:auto     interface language
    //   view:tree / view:box / view       switch views (no argument: toggle)
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        this.command(String(c), cx);
        cx.notify();
      }
    });
    cx.timer.every(3000, (cx) => {
      this.checkKills();
      if (!this.watchOk || this.runs.some((r) => !r.finished)) this.reload(cx);
      else cx.notify(); // refresh elapsed times
    });
  }

  reload(cx) {
    // A change during a read is not dropped: read once more when it ends.
    if (this.loading) { this.again = true; return; }
    this.loading = true;
    cx.spawn(async (cx) => {
      try {
        const files = (await listDir(runsDir())).filter((f) => f.endsWith(".json"));
        const runs = [];
        for (const f of files) {
          const r = await readJson(`${runsDir()}/${f}`);
          if (r && Array.isArray(r.agents)) runs.push({ ...r, file: f });
        }
        runs.sort((a, b) => (b.started ?? 0) - (a.started ?? 0));
        // Dismissed runs leave the panel; their files stay.
        const shown = runs.filter((r) => !r.dismissed).slice(0, MAX_RUNS);
        const subs = new Map();
        for (const r of shown) {
          const dir = r.subagents_dir;
          if (!dir || subs.has(dir) || !r.agents.some((a) => a.kind === "sub")) continue;
          const metas = [];
          for (const f of (await listDir(dir)).filter((f) => f.endsWith(".meta.json"))) {
            const m = await readJson(`${dir}/${f}`);
            if (m) metas.push(m);
          }
          subs.set(dir, metas);
        }
        // Set both together. If the runs changed first, a frame in between would show "not started → done" and highlight it wrongly.
        this.runs = shown;
        this.subs = subs;
      } finally {
        this.loading = false;
        cx.notify();
        if (this.again) { this.again = false; this.reload(cx); }
      }
    });
  }

  // ---------- data ----------

  // The space and tab of the leader terminal: from its pane if one is shown, else from Herdr's labels.
  placeOf(leader, all, allPanes, allSpaces) {
    const pane = allPanes.find((p) => p.terminal === leader);
    const term = all.find((t) => t.address === leader);
    const tabId = pane?.tab ?? term?.labels?.["herdr.tab"];
    const spaceId = term?.labels?.["herdr.space"];
    for (const s of allSpaces) {
      const tab = s.tabs.find((x) => x.id === tabId);
      if (tab || s.id === spaceId) return { space: s, tab: tab ?? null };
    }
    return { space: null, tab: null };
  }

  // Status of one agent: { status, terminal?, turn? }
  stateOf(r, a, all) {
    if (a.kind === "team") {
      const cands = all.filter((t) => t.name === a.name && (!r.leader || t.parent === r.leader || !t.parent));
      let t = cands.find((t) => t.state === "live") ?? cands[cands.length - 1];
      const seenKey = `${r.file}:${r.started}:${a.name}`; // the same leader's next run reuses the file name, so the start time tells them apart
      if (t) this.seen.set(seenKey, { address: t.address, name: t.name, argv: t.argv, cwd: t.cwd, labels: t.labels, parent: t.parent, state: t.state, turn: t.turn });
      else if (this.seen.has(seenKey)) {
        // A terminal that ended and left the list: show "Ended" and keep what Run again needs.
        const g = this.seen.get(seenKey);
        if (finalDone(a)) return { status: "done", turn: a.final.turn, terminal: g.address, ghost: { ...g, state: "exited" } };
        return { status: "gone", terminal: g.address, turn: g.turn, ghost: { ...g, state: "exited" } };
      }
      if (!t) {
        // The terminal was removed (hc rm): use the last status recorded at finish.
        if (a.final) return { status: finalDone(a) ? "done" : a.final.status, turn: a.final.turn };
        return { status: r.finished ? "skipped" : "pending" };
      }
      if (t.state !== "live") return { status: finalDone(a) ? "done" : "gone", terminal: t.address };
      return { status: this.termStatus(t), terminal: t.address, turn: t.turn };
    }
    const metas = this.subs.get(r.subagents_dir) ?? [];
    const m = metas.filter((m) => m.description === a.name || m.description?.startsWith(`${a.name}:`)).pop();
    if (!m) return { status: r.finished ? "skipped" : "pending" };
    return { status: m.finished ? "done" : "running", type: m.agentType };
  }

  termStatus(t) {
    if (t.state !== "live") return "gone";
    return t.status === "error" ? "error" : (t.status ?? "working");
  }

  // hc terminals a team agent started (live ones, depth first)
  kids(all, addr, depth) {
    return all.filter((k) => k.parent === addr && k.state === "live").flatMap((k) => [
      { t: k, depth },
      ...this.kids(all, k.address, depth + 1),
    ]);
  }

  // ---------- controls (team agents) ----------

  command(c, cx) {
    const [verb, arg] = c.split(":");
    if (verb === "controls") { this.alwaysCtl = arg === "on"; return; }
    if (verb === "lang") { setShared(LANG_KEY, STR[arg] ? arg : null); return; }
    if (verb === "view") { setShared(VIEW_KEY, arg === "box" ? "box" : arg === "tree" ? "tree" : viewOf() === "box" ? "tree" : "box"); return; }
    const ghost = [...this.seen.values()].reverse().find((g) => g.address === arg || g.name === arg);
    const term = terminals().find((x) => x.address === arg || x.name === arg) ?? (ghost && { ...ghost, state: "exited" });
    if (!term) return notify({ title: L().notFound(arg), level: "warning" });
    const run = this.runs.find((r) => r.agents.some((a) => a.name === term.name));
    const name = term.name || term.address, leader = run?.leader ?? term.parent;
    if (verb === "stop") this.stop(term.address, name, leader, cx);
    else if (verb === "rerun") {
      if (term.state !== "live") this.restart(term, name, leader, cx);
      else this.resume(term.address, name, leader, cx);
    } else if (verb === "kill") this.askKill(term.address, name, leader);
  }

  // Tell the leader session what the person did, so a sudden status change does not confuse it.
  tellLeader(leader, text) {
    if (!leader) return;
    hc(["send", leader, `[Agent Prism] ${text}`]).catch(() => {});
  }

  // Working → stop. The button stays disabled until it ends: hc interrupt (up to 10 s to take effect),
  // then hc wait must confirm it left "working" before it counts as stopped.
  stop(term, name, leader, cx) {
    if (this.ops.has(term)) return;
    this.ops.set(term, { kind: "stopping" });
    cx.notify();
    cx.spawn(async (cx) => {
      let ok = false;
      try {
        await hc(["interrupt", term, "--json", "--timeout", "10"]);
        await hc(["wait", term, "--json", "--timeout", "5"]);
        const t = terminals().find((x) => x.address === term);
        ok = !t || t.state !== "live" || (t.status !== "working" && t.status != null);
      } catch { ok = false; }
      this.ops.delete(term);
      if (ok) this.tellLeader(leader, L().told.stopped(name, term));
      else notify({ title: L().notStopped(name), body: L().notStoppedBody, level: "warning" });
      cx.notify();
    });
  }

  // Stopped agent → continue in the same terminal (keeps its context)
  resume(term, name, leader, cx) {
    if (this.ops.has(term)) return;
    this.ops.set(term, { kind: "resuming" });
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        // hc does not throw on failure, so check the exit code.
        const r = await hc(["send", term, L().resumePrompt]);
        if (r.code !== 0) throw new Error(r.stderr || r.stdout);
        this.tellLeader(leader, L().told.resumed(name, term));
      } catch (e) {
        notify({ title: L().resumeFailed(name), body: String(e), level: "error" });
      }
      this.ops.delete(term);
      cx.notify();
    });
  }

  // Agent whose terminal ended → start again with the same argv, folder, name and labels (from scratch)
  restart(t, name, leader, cx) {
    if (this.ops.has(t.address) || !Array.isArray(t.argv) || !t.argv.length) return;
    this.ops.set(t.address, { kind: "restarting" });
    cx.notify();
    cx.spawn(async (cx) => {
      const labels = Object.entries(t.labels ?? {}).filter(([k]) => !k.startsWith("herdr.")).flatMap(([k, v]) => ["--label", `${k}=${v}`]);
      const args = ["run", "--bg", "--json", "--name", name, ...(t.cwd ? ["--cwd", t.cwd] : []), ...labels, "--", ...t.argv];
      try {
        const r = await hc(args);
        if (r.code !== 0) throw new Error(r.stderr || r.stdout);
        this.tellLeader(leader, L().told.restarted(name));
      } catch (e) {
        notify({ title: L().restartFailed(name), body: String(e).slice(0, 300), level: "error" });
      }
      this.ops.delete(t.address);
      cx.notify();
    });
  }

  // End: cannot be undone, so it goes through the confirm mod, then terminal.kill
  askKill(term, name, leader) {
    this.killAsked.set(term, { leader, name, at: Date.now() });
    openOverlay({
      mod: "confirm", kind: "dialog", width: 380, height: 180,
      props: {
        title: L().endTitle(name),
        detail: L().endDetail(term),
        command: { name: "terminal.kill", args: { terminal: term } },
      },
    });
  }

  // Once the dialog really ended it, tell the leader. Unchanged after 2 minutes counts as cancelled.
  checkKills() {
    const all = terminals();
    for (const [term, k] of this.killAsked) {
      const t = all.find((x) => x.address === term);
      if (!t || t.state !== "live") {
        this.tellLeader(k.leader, L().told.ended(k.name, term));
        this.killAsked.delete(term);
      } else if (Date.now() - k.at > 120000) this.killAsked.delete(term);
    }
  }

  iconButton(t, id, { icon, glyph, tip, onClick, disabled, danger }) {
    return div().id(id).flex_none().size(20).flex().items_center().justify_center().rounded(4)
      .text_size(12).text_color(disabled ? t.dim : t.muted)
      .when(!disabled, (el) => el.cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(danger ? t.blocked : t.foreground)))
      .tooltip(tip)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); if (!disabled) onClick(cx); })
      .child(icon ? svg(ICON(icon)).size(12).text_color(disabled ? t.dim : t.muted) : glyph);
  }

  // Buttons on a team row: [stop ⇄ run again] [end]
  controls(t, key, ctl, all) {
    const term = all.find((x) => x.address === ctl.term) ?? ctl.ghost;
    if (!term) return null;
    const op = this.ops.get(term.address);
    const live = term.state === "live";
    let toggle;
    if (op) {
      const label = L()[op.kind];
      toggle = this.iconButton(t, `${key}-tg`, { icon: "spinner", tip: label, disabled: true });
    } else if (live && (term.status === "working" || term.status === "blocked" || term.status == null)) {
      const tip = term.status === "blocked" ? L().stopBlocked : L().stop;
      toggle = this.iconButton(t, `${key}-tg`, { icon: "square", tip, onClick: (cx) => this.stop(term.address, ctl.name, ctl.leader, cx) });
    } else if (live) {
      toggle = this.iconButton(t, `${key}-tg`, { glyph: "↻", tip: L().resume, onClick: (cx) => this.resume(term.address, ctl.name, ctl.leader, cx) });
    } else if (Array.isArray(term.argv) && term.argv.length) {
      toggle = this.iconButton(t, `${key}-tg`, { glyph: "↻", tip: L().restart, onClick: (cx) => this.restart(term, ctl.name, ctl.leader, cx) });
    }
    return h_flex().flex_none().gap(2).items_center()
      .when(Boolean(toggle), (el) => el.child(toggle))
      .when(live, (el) => el.child(this.iconButton(t, `${key}-kill`, { icon: "x", tip: L().end, danger: true,
        disabled: Boolean(op), onClick: () => this.askKill(term.address, ctl.name, ctl.leader) })));
  }

  color(t, status) {
    return {
      working: t.done ?? t.working, running: t.done ?? t.working, // blue (yellow belongs to "Needs you")
      blocked: attention(), error: t.blocked,
      done: finished(), idle: t.idle, pending: t.dim, gone: t.dim, skipped: t.dim,
    }[status] ?? t.dim;
  }

  // ---------- drawing ----------

  // Did it just finish? Only rows seen turning done are highlighted, not ones done from the start (after an app restart).
  justDone(key, status) {
    if (status === "done") {
      if (!this.doneAt.has(key)) this.doneAt.set(key, 0);
      else if (this.doneAt.get(key) === null) this.doneAt.set(key, Date.now());
      return Date.now() - this.doneAt.get(key) < CELEBRATE_MS;
    }
    // Going from done to idle is not new work; reset only when it starts working again.
    if (!this.doneAt.has(key) || isActive(status)) this.doneAt.set(key, null);
    return false;
  }

  // Should this row call the person? "blocked": until answered. "error": until hovered. Finished runs never call.
  alertOf(key, status, live) {
    if (status !== "error") this.errSeen.delete(key);
    if (!live) return null;
    if (status === "blocked") return "blocked";
    return status === "error" && !this.errSeen.has(key) ? "error" : null;
  }

  // Hovering a done or error row stops its highlight.
  acknowledge(key, status) {
    if (status === "error") this.errSeen.add(key);
    if (this.doneAt.get(key)) this.doneAt.set(key, 0);
  }

  // Status mark: a spinning ring and pulsing text while working, a check when done.
  // The app animates natively (spin/loop); nothing is redrawn on a timer.
  statusMark(t, status, fresh, textSize, alert) {
    const c = this.color(t, status);
    const mark = isActive(status) ? svg(ICON("spinner")).size(11).flex_none().text_color(c).spin(900)
      : status === "blocked" ? this.sign(c, "!")
      : status === "error" ? this.sign(c, "×")
      : status === "done" ? svg(ICON("circle-check")).size(12).flex_none().text_color(c)
      : div().size(6).rounded(3).flex_none().bg(c);
    return h_flex().relative().flex_none().gap(4).items_center()
      // Needs you: icon and text shake sideways together (until answered)
      .when(alert === "blocked", (e) => e.loop("left", { from: -2.5, to: 2.5, period: 360 }))
      .child(mark)
      .child(div().flex_none().text_size(textSize).text_color(c)
        .when(isActive(status), (e) => e.loop("opacity", { from: isLight() ? 0.75 : 0.5, to: 1, period: 1600 }))
        .when(fresh || status === "blocked" || status === "error", (e) => e.font_semibold())
        .child(L().status[status] ?? status));
  }

  // A flowing rainbow band. alpha: "00" to "ff"; period: there and back (ms). The parent needs relative() + overflow_hidden().
  // seg: width of one color; repeat: how many rainbows are joined.
  prismBand(alpha, period, colors = PRISM, seg = PRISM_SEG, repeat = PRISM_REPEAT) {
    const n = PRISM.length;
    const cycle = n * seg;
    return h_flex().absolute().top(0).bottom(0).left(-cycle).w(cycle * repeat)
      .children(Array.from({ length: n * repeat }, (_, i) => div().relative().w(seg).h_full().flex_none()
        .child(globalThis.window.paint_path(FULL_RECT(), Background.linear_gradient(90, colors[i % n] + alpha, colors[(i + 1) % n] + alpha))
          .absolute().top(0).left(0).size_full())))
      .loop("left", { from: -cycle, to: 0, period, easing: "linear" });
  }

  // The prism icon beside the title: a mask in the panel color with only a triangle outline cut out, over a flowing rainbow.
  logo(t) {
    return div().relative().size(16).flex_none().overflow_hidden()
      .child(this.prismBand("ff", 3200, isLight() ? PRISM_DEEP : PRISM, 6, 2))
      .child(svg("mods/agent-prism/prism-mask.svg").absolute().top(-1).left(-1).size(18).text_color(t.chrome));
  }

  // Detail text color, clearer on stronger backgrounds (just done: foreground; working, needs you, error: muted; else: dim).
  metaColor(t, fresh, tinted) {
    return fresh ? t.foreground : tinted ? t.muted : t.dim;
  }

  // The prism behind a row or tile. Working: a faint rainbow. Just done: a strong one that pulses. The parent needs relative().
  prism(fresh) {
    const layer = () => div().absolute().left(0).right(0).overflow_hidden();
    const box = div().absolute().top(0).left(0).right(0).bottom(0);
    if (fresh) return box.child(layer().top(0).bottom(0).child(this.prismBand(isLight() ? "59" : "80", 2800)))
      .loop("opacity", { from: 0.35, to: 1, period: 1300 });
    return box.child(layer().top(0).bottom(0).child(this.prismBand("38", 5000)));
  }

  // The band is clipped to a rectangle, so cover its corners in the panel color to make a rounded card.
  roundCorners(bg, size = 6) {
    const P = { tl: ["0%", "0%", "100%", "0%", "0%", "100%"], tr: ["100%", "0%", "100%", "100%", "0%", "0%"],
      br: ["100%", "100%", "0%", "100%", "100%", "0%"], bl: ["0%", "100%", "0%", "0%", "100%", "100%"] };
    const corner = ([x, y, ax, ay, bx, by]) => globalThis.window.paint_path(
      PathBuilder.fill().move_to(x, y).line_to(ax, ay).curve_to(bx, by, x, y).close().build(), bg).absolute().size(size);
    return div().absolute().top(0).left(0).right(0).bottom(0)
      .child(corner(P.tl).top(0).left(0)).child(corner(P.tr).top(0).right(0))
      .child(corner(P.br).bottom(0).right(0)).child(corner(P.bl).bottom(0).left(0));
  }

  // A symbol in a filled circle ("!" needs you, "×" error)
  sign(color, glyph) {
    const yellow = glyph === "!";
    const c = yellow ? "#facc15" : color; // yellow keeps a bright circle and a dark symbol on light themes too
    return div().size(13).rounded(7).flex_none().flex().items_center().justify_center().bg(c)
      .text_size(10).line_height(13).font_bold().text_color(isLight() && !yellow ? "#ffffff" : "#16151b").child(glyph);
  }

  // Background that calls the person. Needs you: a still, faint yellow (statusMark does the shaking). Error: translucent red that fades in and out.
  alarm(c, kind) {
    const full = div().absolute().top(0).left(0).right(0).bottom(0).rounded(6);
    if (kind === "blocked") return full.bg(isLight() ? "#facc1559" : tint(c, "24"));
    return full.bg(isLight() ? "#ff1f3d47" : "#ff1f3d5c").loop("opacity", { from: 0, to: 1, period: 1000 });
  }

  // Kind badge: team has a terminal icon and accent border, sub a branch icon and quiet fill.
  badge(t, kind) {
    const team = kind === "team";
    const c = team ? (t.accent ?? t.foreground) : t.muted;
    return h_flex().flex_none().h(16).px(5).gap(3).items_center().rounded(4)
      .border(1).border_color(team ? c : t.border).when(!team, (el) => el.bg(t.raised ?? t.hover))
      .text_size(10).text_color(c)
      .child(svg(ICON(team ? "terminal" : "git-branch")).size(10).text_color(c))
      .child(team ? L().team : L().sub);
  }

  // A rainbow that flows down (tree lines). One cycle equals the usual row height (TREE_ROW), so colors join across rows.
  prismColumn(period, colors, repeat = 3) {
    const n = PRISM.length;
    const seg = TREE_ROW / n;
    return v_flex().absolute().left(0).right(0).top(-TREE_ROW).h(TREE_ROW * repeat)
      .children(Array.from({ length: n * repeat }, (_, i) => div().relative().h(seg).w_full().flex_none()
        .child(globalThis.window.paint_path(FULL_RECT(), Background.linear_gradient(180, colors[i % n], colors[(i + 1) % n]))
          .absolute().top(0).left(0).size_full())))
      .loop("top", { from: -TREE_ROW, to: 0, period, easing: "linear" });
  }

  // Tree lines: a vertical one (to the name only, for the last sibling) and a twig to the card. rails: depths of ancestors that continue below.
  // The row needs relative(). Finished runs are drawn fainter.
  branch(depth, last, rails, live) {
    const colors = isLight() ? PRISM_DEEP : PRISM;
    const x = (d) => d * 12 + 5;
    const column = (d, short) => {
      const el = div().absolute().left(x(d)).w(1.5).top(0).overflow_hidden().child(this.prismColumn(3200, colors));
      return short ? el.h(TREE_MID + 0.75) : el.bottom(0);
    };
    return div().absolute().top(0).bottom(0).left(0).w(depth * 12 + 14).opacity(live ? 1 : 0.45)
      .children(rails.map((d) => column(d, false)))
      .child(column(depth, last))
      .child(div().absolute().left(x(depth)).top(TREE_MID - 0.75).w(9).h(1.5).overflow_hidden()
        .child(this.prismBand("ff", 3200, colors, TREE_ROW / PRISM.length, 2)));
  }

  agentRow(t, key, { depth, last, kind, name, st, model, role, clickable, ctl, hide, doneKey, live, rails = [] }, all) {
    const meta = [model, st.turn != null ? `turn ${st.turn}` : null, role].filter(Boolean).join(" · ");
    // Control and hide buttons show only on hover, or while a control is in progress.
    const over = this.alwaysCtl || this.hovered === key;
    const showCtl = ctl && (over || this.ops.has(ctl.term));
    const ctlEl = showCtl ? this.controls(t, key, ctl, all) : null;
    const hideEl = hide && over ? this.hideButton(t, `${key}-hide`, L().hide, (cx) =>
      this.updateRun(hide.file, (o) => { o.hidden = [...new Set([...(o.hidden ?? []), hide.name])]; }, cx)) : null;
    const buttons = ctlEl || hideEl ? h_flex().flex_none().gap(2).items_center()
      .when(Boolean(ctlEl), (e) => e.child(ctlEl)).when(Boolean(hideEl), (e) => e.child(hideEl)) : null;
    const fresh = this.justDone(doneKey, st.status);
    const alert = this.alertOf(doneKey, st.status, live);
    const lit = fresh || isActive(st.status);
    const card = v_flex().relative()
      .id(key).py(4).pl(8).pr(6).rounded(6)
      .when(!lit && !alert, (el) => el.bg(tint(t.foreground, "0a")))
      .when(Boolean(ctl || hide || alert), (el) => el.on_hover((on, cx) => {
        if (on) { this.hovered = key; this.acknowledge(doneKey, st.status); } else if (this.hovered === key) this.hovered = null;
        cx.notify();
      }))
      .when(clickable, (el) => el.hover((s) => s.bg(t.hover)).on_click(() => run("terminal.peek", { terminal: st.terminal })))
      .when(lit, (el) => el.child(this.prism(fresh)).child(this.roundCorners(t.chrome)))
      .when(Boolean(alert), (el) => el.child(this.alarm(this.color(t, st.status), alert)))
      .child(h_flex().gap(6).items_center().text_size(12.5)
        .child(this.badge(t, kind))
        .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(name))
        .when(Boolean(buttons), (el) => el.child(buttons))
        .child(this.statusMark(t, st.status, fresh, 11, alert)))
      .when(Boolean(meta), (el) => el.child(h_flex()
        .text_size(10.5).text_color(this.metaColor(t, fresh, alert || isActive(st.status)))
        .child(div().flex_1().min_w(0).truncate().child(meta))));
    // Tree lines sit left of the card and run through the gap (CARD_GAP), so they join although the cards are apart.
    return div().relative().pl(depth * 12 + 15).pb(CARD_GAP)
      .child(this.branch(depth, last, rails, live))
      .child(card);
  }

  // ---------- hiding: only marks the run file, never touches a process ----------

  // Read the run file, change it, write it. If hook.py wrote in between, try once more.
  updateRun(file, mutate, cx) {
    const path = `${runsDir()}/${file}`;
    cx.spawn(async (cx) => {
      for (let i = 0; i < 2; i++) {
        try {
          const cur = await readTextFile(path);
          if (!cur) return;
          const obj = JSON.parse(cur);
          mutate(obj);
          await writeTextFile(path, JSON.stringify(obj, null, 1), cur);
          break;
        } catch { /* lost the race: read again and retry once */ }
      }
      this.reload(cx);
    });
  }

  // What may be hidden: ended agents only (not working, needs you or idle)
  hideable(status) {
    return status === "done" || status === "gone" || status === "skipped";
  }

  hideButton(t, id, tip, onClick) {
    return this.iconButton(t, id, { icon: "archive", tip, onClick });
  }

  // Rows of a run: planned agents, with child hc terminals under team agents (by depth). Both views use it.
  runRows(r, all) {
    const rows = [];
    const liveTerm = (addr) => Boolean(addr) && all.some((x) => x.address === addr && x.state === "live");
    const hidden = new Set(r.hidden ?? []);
    r.agents.forEach((a, i) => {
      if (hidden.has(a.name)) return;
      const st = this.stateOf(r, a, all);
      const sub = a.kind === "team" && st.terminal ? this.kids(all, st.terminal, 1) : [];
      rows.push({ depth: 0, kind: a.kind, name: a.name, st, model: a.model, role: a.role,
        // peek only a live terminal (clicking an ended one would fail)
        clickable: liveTerm(st.terminal), key: `ad-${r.file}-${i}`,
        hide: this.hideable(st.status) ? { file: r.file, name: a.name } : null,
        ctl: a.kind === "team" && st.terminal ? { term: st.terminal, name: a.name, leader: r.leader, ghost: st.ghost } : null });
      sub.forEach((k) => rows.push({ depth: k.depth, kind: "team", name: k.t.name || k.t.address,
        st: { status: this.termStatus(k.t), terminal: k.t.address, turn: k.t.turn },
        clickable: liveTerm(k.t.address), key: `ad-${r.file}-${i}-${k.t.address}`,
        ctl: { term: k.t.address, name: k.t.name || k.t.address, leader: r.leader } }));
    });
    rows.forEach((row, i) => {
      row.live = !r.finished;
      row.doneKey = `${r.started}:${row.key}`; // the same leader's next run reuses the file name, so use the start time
      const next = rows.slice(i + 1).find((x) => x.depth <= row.depth);
      row.last = !next || next.depth < row.depth;
      // Ancestors with more siblings below run their line past this row.
      row.rails = Array.from({ length: row.depth }, (_, d) => d).filter((d) => rows.slice(i + 1).find((x) => x.depth <= d)?.depth === d);
    });
    return rows;
  }

  // One-line summary of a run ("2 active · 1m · t27 · tab 1")
  runSummary(r, all, place, now) {
    const states = r.agents.map((a) => this.stateOf(r, a, all).status);
    const active = states.filter((s) => s === "working" || s === "running").length;
    const blocked = states.filter((s) => s === "blocked").length;
    const failed = states.filter((s) => s === "error").length;
    const need = blocked + failed;
    const end = r.finished ? (r.finished_at ?? now) : now;
    const summary = r.finished ? `${L().sum.done} · ${elapsed(end - (r.started ?? end))}`
      : `${L().sum.active(active)}${blocked ? ` · ${L().sum.blocked(blocked)}` : ""}${failed ? ` · ${L().sum.failed(failed)}` : ""} · ${elapsed(now - (r.started ?? now))}`;
    const where = [r.leader, place.tab ? L().sum.tab(place.tab.name) : null].filter(Boolean).join(" · ");
    const hiddenN = (r.hidden ?? []).length;
    return { text: where ? `${summary} · ${where}` : summary, need, failed, hiddenN };
  }

  // Right side of a run's header: show hidden agents, clear a finished run
  runActions(t, r, hiddenN) {
    return h_flex().flex_none().gap(4).items_center()
      .when(hiddenN > 0, (e) => e.child(div().id(`ad-unhide-${r.file}`).px(4).rounded(4).text_size(10.5).text_color(t.dim)
        .cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground)).tooltip(L().showHidden)
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => { cx.stop_propagation(); this.updateRun(r.file, (o) => { delete o.hidden; }, cx); })
        .child(L().hidden(hiddenN))))
      .when(Boolean(r.finished), (e) => e.child(this.hideButton(t, `ad-dismiss-${r.file}`, L().dismiss, (cx) =>
        this.updateRun(r.file, (o) => { o.dismissed = true; }, cx))));
  }

  runNode(t, r, all, place, now) {
    const { text: sumText, need, failed, hiddenN } = this.runSummary(r, all, place, now);
    const folded = this.folded.has(r.file);

    const rows = this.runRows(r, all);

    return v_flex().pl(10)
      .child(h_flex().id(`ad-run-${r.file}`).py(4).pr(6).gap(6).items_center().rounded(6)
        .hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => { folded ? this.folded.delete(r.file) : this.folded.add(r.file); cx.notify(); })
        .child(svg(ICON(folded ? "chevron-right" : "chevron-down")).size(11).flex_none().text_color(t.dim))
        .child(v_flex().flex_1().min_w(0)
          .child(div().text_size(12).truncate().text_color(r.finished ? t.muted : t.foreground).child(r.title ?? r.leader ?? r.file))
          .child(div().text_size(10.5).truncate().text_color(failed ? t.blocked : need ? attention() : t.dim)
            .child(sumText)))
        .child(this.runActions(t, r, hiddenN)))
      .when(!folded, (el) => el.child(v_flex().pl(10).children(rows.map((row) => this.agentRow(t, row.key, row, all)))));
  }

  spaceNode(t, group, all, now) {
    const id = `space:${group.key}`;
    const folded = this.folded.has(id);
    const s = group.space;
    return v_flex().pb(4)
      .child(h_flex().id(`ad-${id}`).h(26).px(6).gap(6).items_center().rounded(6)
        .hover((el) => el.bg(t.hover))
        .on_click((_e, cx) => { folded ? this.folded.delete(id) : this.folded.add(id); cx.notify(); })
        .child(svg(ICON(folded ? "chevron-right" : "chevron-down")).size(11).flex_none().text_color(t.dim))
        .child(svg(ICON("folder")).size(13).flex_none().text_color(MARK[shared("space.colors")?.[s?.id]] ?? t.dim))
        .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(s?.active ? t.foreground : t.muted)
          .child(s ? s.name : L().noSpace))
        .child(div().flex_none().text_size(10.5).text_color(t.dim).child(`${group.runs.length}`)))
      .when(!folded, (el) => el.children(group.runs.map(({ r, place }) => this.runNode(t, r, all, place, now))));
  }

  // ---------- box view: space ⊃ run ⊃ agent tile ⊃ child terminals ----------

  // Agent tile. Team: solid accent border. Sub: dashed border and quiet fill. Background: the status color, faint.
  tile(t, row, kids, all) {
    const team = row.kind === "team";
    const c = this.color(t, row.st.status);
    const over = this.alwaysCtl || this.hovered === row.key;
    const showCtl = row.ctl && (over || this.ops.has(row.ctl.term));
    const ctlEl = showCtl ? this.controls(t, row.key, row.ctl, all) : null;
    const hideEl = row.hide && over ? this.hideButton(t, `${row.key}-hide`, L().hide, (cx) =>
      this.updateRun(row.hide.file, (o) => { o.hidden = [...new Set([...(o.hidden ?? []), row.hide.name])]; }, cx)) : null;
    const buttons = ctlEl || hideEl ? h_flex().flex_none().gap(2).items_center()
      .when(Boolean(ctlEl), (e) => e.child(ctlEl)).when(Boolean(hideEl), (e) => e.child(hideEl)) : null;
    const meta = [row.model, row.st.turn != null ? `turn ${row.st.turn}` : null].filter(Boolean).join(" · ");
    const fresh = this.justDone(row.doneKey, row.st.status);
    const alert = this.alertOf(row.doneKey, row.st.status, row.live);
    let el = v_flex().relative().id(row.key).flex_1().min_w(row.depth ? 0 : 104).p(6).gap(3).rounded(6)
      .border(1)
      .when(team, (e) => e.border_color(t.accent ?? t.foreground))
      .when(!team, (e) => e.border_dashed().border_color(t.muted))
      .bg(tint(c, team ? "1f" : "14"))
      .when(Boolean(row.ctl || row.hide || alert), (e) => e.on_hover((on, cx) => {
        if (on) { this.hovered = row.key; this.acknowledge(row.doneKey, row.st.status); } else if (this.hovered === row.key) this.hovered = null;
        cx.notify();
      }))
      .when(row.clickable, (e) => e.hover((s) => s.bg(tint(c, "33"))).on_click((_e, cx) => { cx.stop_propagation(); run("terminal.peek", { terminal: row.st.terminal }); }))
      .when(fresh || isActive(row.st.status), (e) => e.child(this.prism(fresh)))
      .when(Boolean(alert), (e) => e.child(this.alarm(c, alert)))
      .child(h_flex().gap(4).items_center().text_size(12)
        .child(svg(ICON(team ? "terminal" : "git-branch")).size(11).flex_none().text_color(team ? (t.accent ?? t.foreground) : t.muted))
        .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(row.name))
        .when(Boolean(buttons), (e) => e.child(buttons)))
      .child(h_flex().gap(4).items_center().text_size(10.5)
        .child(this.statusMark(t, row.st.status, fresh, 10.5, alert))
        .when(Boolean(meta), (e) => e.child(div().flex_1().min_w(0).truncate().text_color(this.metaColor(t, fresh, alert || isActive(row.st.status))).child(`· ${meta}`))));
    // child terminals of a team agent are small boxes inside its tile
    if (kids.length) el = el.child(h_flex().flex_wrap().gap(4).pt(2).children(kids.map((k) => this.tile(t, k, [], all))));
    return el;
  }

  runBox(t, r, all, place, now) {
    const { text: sumText, need, failed, hiddenN } = this.runSummary(r, all, place, now);
    const rows = this.runRows(r, all);
    // Group the child rows (depth > 0) that follow each depth 0 tile.
    const tops = [];
    for (const row of rows) {
      if (row.depth === 0) tops.push({ row, kids: [] });
      else tops[tops.length - 1]?.kids.push(row);
    }
    return v_flex().p(6).gap(6).rounded(7).border(1).border_color(failed ? t.blocked : need ? attention() : t.border)
      .when(Boolean(r.finished), (e) => e.opacity(0.75))
      .child(h_flex().gap(6).items_center()
        .child(v_flex().flex_1().min_w(0)
          .child(div().text_size(12).truncate().text_color(r.finished ? t.muted : t.foreground).child(r.title ?? r.leader ?? r.file))
          .child(div().text_size(10.5).truncate().text_color(failed ? t.blocked : need ? attention() : t.dim).child(sumText)))
        .child(this.runActions(t, r, hiddenN)))
      .child(h_flex().flex_wrap().items_start().gap(6).children(tops.map(({ row, kids }) => this.tile(t, row, kids, all))));
  }

  spaceBox(t, group, all, now) {
    const s = group.space;
    const mark = MARK[shared("space.colors")?.[s?.id]] ?? t.border;
    return v_flex().mb(8).p(6).gap(6).rounded(9).border(1).border_color(mark).bg(tint(mark, "0d"))
      .child(h_flex().gap(6).items_center().px(2)
        .child(svg(ICON("folder")).size(13).flex_none().text_color(mark))
        .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(s?.active ? t.foreground : t.muted).child(s ? s.name : L().noSpace))
        .child(div().flex_none().text_size(10.5).text_color(t.dim).child(`${group.runs.length}`)))
      .children(group.runs.map(({ r, place }) => this.runBox(t, r, all, place, now)));
  }

  // The tree/box switch in the header
  viewSwitch(t) {
    const cur = viewOf();
    const seg = (id, icon, tip) => div().id(`ad-view-${id}`).px(5).h(18).flex().items_center().rounded(4)
      .when(cur === id, (e) => e.bg(t.raised ?? t.hover))
      .when(cur !== id, (e) => e.cursor_pointer().hover((s) => s.bg(t.hover)))
      .tooltip(tip)
      .on_click((_e, cx) => { setShared(VIEW_KEY, id); cx.notify(); })
      .child(svg(ICON(icon)).size(11).text_color(cur === id ? t.foreground : t.dim));
    return h_flex().flex_none().gap(1).p(1).rounded(5).border(1).border_color(t.border)
      .child(seg("tree", "git-branch", L().treeView))
      .child(seg("box", "square", L().boxView));
  }

  render() {
    const t = theme();
    const all = terminals();
    const allPanes = panes();
    const allSpaces = spaces();
    const now = Date.now();

    // Group by space (in space order; runs without a space go last)
    const groups = new Map();
    for (const r of this.runs) {
      const place = this.placeOf(r.leader, all, allPanes, allSpaces);
      const key = place.space?.id ?? "none";
      if (!groups.has(key)) groups.set(key, { key, space: place.space, runs: [] });
      groups.get(key).runs.push({ r, place });
    }
    const order = (g) => (g.space ? g.space.index : Infinity);
    const list = [...groups.values()].sort((a, b) => order(a) - order(b));

    const body = list.length === 0
      ? [div().px(10).py(8).text_size(11.5).text_color(t.dim).child(L().empty)]
      : viewOf() === "box"
        ? list.map((g) => this.spaceBox(t, g, all, now))
        : list.map((g) => this.spaceNode(t, g, all, now));

    return v_flex().size_full().bg(t.chrome).border_t(1).border_color(t.border)
      .child(h_flex().h(30).flex_none().px(14).gap(8).items_center().text_size(11).text_color(t.dim)
        .child(h_flex().flex_1().min_w(0).gap(6).items_center()
          .child(this.logo(t))
          .child(div().truncate().child("Agent Prism")))
        .child(this.viewSwitch(t))
        // Opened as a pane beside the tab (pane.split), it uses the pane header's close button.
        .when(!props()?.pane, (el) => el.child(div().id("ad-close").px(4).rounded(4).hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click(() => run("layout.hide", { id: "agent-prism" })).child("✕"))))
      .child(v_flex().id("ad-list").flex_1().min_h(0).px(6).overflow_y_scrollbar().children(body));
  }
}
