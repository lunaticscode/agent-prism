#!/bin/sh
# Entry point: finds Python 3 and passes its arguments to hook.py in the same folder.
#   sh hook.sh start "<title>" '<agents JSON>'   /   sh hook.sh finish
# Tries python3, python, then py -3 (Windows). On Windows, python3 can be a stub that opens the
# Microsoft Store, so it checks that Python 3 really runs.
# The panel is an extra: this always exits 0.

DIR=$(cd "$(dirname "$0")" && pwd)
HOOK="$DIR/hook.py"

is_py3() { "$@" -c 'import sys; sys.exit(0 if sys.version_info[0] == 3 else 1)' >/dev/null 2>&1; }

if is_py3 python3; then python3 "$HOOK" "$@"
elif is_py3 python; then python "$HOOK" "$@"
elif is_py3 py -3; then py -3 "$HOOK" "$@"
else echo "agent-prism: skipped (Python 3 not found: python3 / python / py -3)"
fi
exit 0
