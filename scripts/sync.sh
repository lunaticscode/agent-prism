#!/bin/sh
# Copies the mod into the skill, which carries it for install-prism.sh.
cd "$(dirname "$0")/.." || exit 1
for f in main.js mod.json hook.sh hook.py prism-mask.svg; do cp "mods/agent-prism/$f" "skills/herdr-team/assets/agent-prism/$f" || exit 1; done
echo "synced"
