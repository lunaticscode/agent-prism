#!/bin/sh
# herdr-team: prepare a run. Creates the results folder and finds the claude executable.
RUN_ID="$(date +%Y%m%d-%H%M%S)"; RUN_DIR="${TMPDIR:-/tmp}/herdr-team/$RUN_ID"; mkdir -p "$RUN_DIR/briefs"
# Windows (Git Bash): turn /tmp/... into the C:/Users/... form that Read, Write and the agents understand
WIN=""; command -v cygpath >/dev/null 2>&1 && { WIN=1; RUN_DIR="$(cygpath -m "$RUN_DIR")"; }
printf 'RUN_ID=%s\nRUN_DIR=%s\n' "$RUN_ID" "$RUN_DIR"
# Find claude: the hc server may hold an old PATH (an old node version), so plain `claude` can fail.
# 1) claude beside the current node → 2) absolute paths from PATH and common install spots. Takes the first that runs --version.
# On Windows only claude.exe / claude.cmd count, as hc can run those directly (not npm's sh script).
ok() { [ -n "$1" ] && [ -x "$1" ] && "$1" --version >/dev/null 2>&1; }
N="$(command -v node 2>/dev/null)"; CLAUDE_BIN=""
if [ -n "$WIN" ]; then
  set -- ${N:+"$(dirname "$N")/claude.cmd"} "$(command -v claude.exe 2>/dev/null)" "$HOME/.local/bin/claude.exe" \
         ${APPDATA:+"$(cygpath -u "$APPDATA")/npm/claude.cmd"} "$(command -v claude.cmd 2>/dev/null)"
else
  set -- ${N:+"$(dirname "$N")/claude"} "$(command -v claude 2>/dev/null)" "$HOME/.local/bin/claude" \
         "$HOME/.claude/local/claude" /opt/homebrew/bin/claude /usr/local/bin/claude
fi
for c in "$@"; do ok "$c" && { CLAUDE_BIN="$c"; break; }; done
[ -n "$CLAUDE_BIN" ] && [ -n "$WIN" ] && CLAUDE_BIN="$(cygpath -w "$CLAUDE_BIN")"   # a path hc (a Windows program) accepts
if [ -n "$CLAUDE_BIN" ]; then printf '%s\n' "$CLAUDE_BIN" > "$RUN_DIR/claude-bin"; printf 'claude: %s\n' "$CLAUDE_BIN"   # echo would interpret the \ in C:\ paths in some shells
else echo "CLAUDE_NOT_FOUND: could not find the claude executable. Check that Claude Code is installed ('claude --version')."; fi
