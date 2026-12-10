#!/bin/sh
# Installs the Agent Prism mod (agent status in the herdr-app sidebar). It is an extra, so this always exits 0.
#   sh install-prism.sh          only check (changes nothing)
#   sh install-prism.sh install  install if missing (never overwrites)
#   sh install-prism.sh update   back up the installed files, then replace them with the copy in this skill
#   sh install-prism.sh decline  remember not to ask again (install clears it)
# First line of output: READY | NOT_INSTALLED | DECLINED | NO_APP | CONFLICT | FAILED   (READY is followed by HOOK=<path to hook.sh>)
FILES="main.js mod.json hook.sh hook.py prism-mask.svg"
SRC="$(cd "$(dirname "$0")/../assets/agent-prism" 2>/dev/null && pwd)"
APP="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
command -v cygpath >/dev/null 2>&1 && APP="$(cygpath -u "$APP")"   # Windows C:\ path → Git Bash form
DEST="$APP/mods/agent-prism"
DECLINED="$HOME/.claude/agent-prism/install-declined"

ready() {
  printf 'READY\nHOOK=%s\n' "$DEST/hook.sh"
  for f in $FILES; do
    tr -d '\r' < "$SRC/$f" | cmp -s - "$DEST/$f" || { echo "NOTE: the installed mod differs from the copy in this skill (edited, or another version). Using it as is."; break; }
  done
}

# Copies as LF even if the files arrived with CRLF. Builds everything in a temp folder first, so a failure never leaves half a mod.
copy_files() {
  for f in $FILES; do [ -s "$SRC/$f" ] || { echo "FAILED"; echo "Missing from the skill folder: $f"; return 1; }; done
  # Not inside mods/: the app would take the temp folder for a mod.
  TMP="$APP/.agent-prism-install.$$"
  if mkdir "$TMP" && ( for f in $FILES; do tr -d '\r' < "$SRC/$f" > "$TMP/$f" || exit 1; done ) && chmod +x "$TMP/hook.sh" "$TMP/hook.py"; then
    if [ -d "$DEST" ]; then
      for f in $FILES; do mv -f "$TMP/$f" "$DEST/$f" || { rm -rf "$TMP"; echo "FAILED"; return 1; }; done; rmdir "$TMP"
    else mv "$TMP" "$DEST" || { rm -rf "$TMP"; echo "FAILED"; return 1; }; fi
  else rm -rf "$TMP"; echo "FAILED"; echo "Could not copy the files to: $DEST"; return 1; fi
}

# After installing: point out what is missing. The mod installs without these, with fewer features.
verify() {
  if command -v herdr-app >/dev/null 2>&1; then
    OUT="$(herdr-app check "$DEST" 2>&1)" && echo "CHECK: passed" || printf 'CHECK: failed\n%s\n' "$OUT"
  else echo "WARN: herdr-app is not on PATH, so the check was skipped and the panel will not open by itself."; fi
  command -v hc >/dev/null 2>&1 || echo "WARN: hc not found, so team agent status will not show."
  PY=""; for p in python3 python "py -3"; do $p -c 'import sys; sys.exit(sys.version_info[0] != 3)' >/dev/null 2>&1 && { PY=1; break; }; done
  [ -n "$PY" ] || echo "WARN: Python 3 not found, so nothing will be recorded for Agent Prism."
}

main() {
  # The mods folder exists once the app has run. Inside WSL the app's folder is on the Windows side, so this is NO_APP.
  [ -d "$APP/mods" ] || { echo "NO_APP"; return; }
  if [ -d "$DEST" ] && [ ! -f "$DEST/hook.sh" ]; then echo "CONFLICT"; echo "A folder with this name exists but has no hook.sh, so it was left alone: $DEST"; return; fi
  case "${1:-check}" in
    check)
      if [ -f "$DEST/hook.sh" ]; then ready
      elif [ -f "$DECLINED" ]; then echo "DECLINED"
      else echo "NOT_INSTALLED"; fi ;;
    install)
      [ -f "$DEST/hook.sh" ] && { ready; return; }
      copy_files || return; rm -f "$DECLINED"; ready; verify ;;
    update)
      [ -d "$DEST" ] || { echo "NOT_INSTALLED"; return; }
      BK="$HOME/.claude/skill-backups/agent-prism/$(date +%Y%m%d-%H%M%S)"
      mkdir -p "$BK" && cp -R "$DEST/." "$BK/" || { echo "FAILED"; echo "Backup failed, so nothing was changed."; return; }
      copy_files || return; ready; echo "BACKUP=$BK"; verify ;;
    decline) mkdir -p "$(dirname "$DECLINED")" && : > "$DECLINED"; echo "DECLINED" ;;
    *) echo "FAILED"; echo "Usage: install-prism.sh [install|update|decline]" ;;
  esac
}
main "$@"
exit 0
