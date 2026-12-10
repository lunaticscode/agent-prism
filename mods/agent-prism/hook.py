#!/usr/bin/env python3
"""Feeds the Agent Prism panel. Any skill or script can call it, if this file exists.

  hook.py start "<title>" '<agents JSON>'   record a run and show the panel
      agents: [{"name": "api-impl", "kind": "team"|"sub", "model": "sonnet", "role": "Build the API"}]
      A subagent's status is found by its Agent call: its description must equal the name.
  hook.py finish                            mark this run as done

Always exits 0: the panel is an extra and never blocks the caller's work.
"""
import glob, json, os, subprocess, sys, time

RUNS = os.path.expanduser("~/.claude/agent-prism/runs")
BLOCK = "agent-prism"


def run_key():
    return os.environ.get("HC_TERMINAL_ID") or os.environ.get("CLAUDE_CODE_SESSION_ID") or "local"


def subagents_dir():
    sid = os.environ.get("CLAUDE_CODE_SESSION_ID")
    if not sid:
        return None
    hits = glob.glob(os.path.expanduser(f"~/.claude/projects/*/{sid}.jsonl"))
    return hits[0][: -len(".jsonl")] + "/subagents" if hits else None


def herdr(*args):
    try:
        r = subprocess.run(["herdr-app", "do", *args], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=10)
        return r.returncode == 0 and '"ok": true' in r.stdout.replace('"ok":true', '"ok": true')
    except Exception:
        return False


def show():
    # In the layout's sidebar block if it has one, else as a pane beside the tab.
    if herdr("layout.show", json.dumps({"id": BLOCK})):
        return "sidebar"
    if herdr("pane.split", json.dumps({"direction": "right", "mod": BLOCK, "props": {"pane": True}})):
        return "pane"
    return "none"


def save(path, data):
    """Write a temp file, then swap it in. On Windows this can fail while another program holds the file, so retry."""
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    for i in range(10):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            if i == 9:
                os.remove(tmp)
                raise
            time.sleep(0.1)


def start(title, agents_json):
    agents = json.loads(agents_json)
    os.makedirs(RUNS, exist_ok=True)
    data = {
        "leader": os.environ.get("HC_TERMINAL_ID"),
        "title": title,
        "started": int(time.time() * 1000),
        "subagents_dir": subagents_dir(),
        "agents": agents,
    }
    path = f"{RUNS}/{run_key()}.json"
    save(path, data)
    print(f"agent-prism: {show()}")


def finish():
    path = f"{RUNS}/{run_key()}.json"
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    data["finished"] = True
    data["finished_at"] = int(time.time() * 1000)
    # Record each team agent's last status, so it still shows after its terminal is removed (hc rm).
    try:
        r = subprocess.run(["hc", "ls", "--all", "--json"], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=10)
        terms = json.loads(r.stdout).get("terminals", [])
        leader = data.get("leader")
        for a in data.get("agents", []):
            if a.get("kind") != "team":
                continue
            hits = [t for t in terms if t.get("name") == a.get("name") and (not leader or t.get("parent") in (leader, None))]
            if hits:
                t = hits[-1]
                a["final"] = {"status": t.get("status") or ("done" if t.get("state") != "live" else "working"),
                              "turn": t.get("turn"), "terminal": t.get("address")}
    except Exception:
        pass
    save(path, data)
    print("agent-prism: finished")


if __name__ == "__main__":
    # Keep non-ASCII output from failing on legacy Windows encodings (cp949 and others).
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    try:
        cmd = sys.argv[1] if len(sys.argv) > 1 else ""
        if cmd == "start" and len(sys.argv) >= 4:
            start(sys.argv[2], sys.argv[3])
        elif cmd == "finish":
            finish()
        else:
            print(__doc__)
    except Exception as e:  # never block the caller's work
        print(f"agent-prism: skipped ({e})")
    sys.exit(0)
