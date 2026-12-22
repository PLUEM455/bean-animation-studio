#!/bin/bash
# PostToolUse hook: syntax-check the file that was just edited. Exit 2 reports the error back to Claude.
f=$(jq -r '.tool_input.file_path // empty')
[ -f "$f" ] || exit 0
case "$f" in
  *.sh)        bash -n "$f" >&2 || exit 2 ;;
  *.py)        python3 -I -c 'import ast,sys; ast.parse(open(sys.argv[1],"rb").read(), sys.argv[1])' "$f" >&2 || exit 2 ;;
  *.js|*.mjs)  node --check "$f" >&2 || exit 2 ;;
  *.json)      jq empty "$f" >&2 || exit 2 ;;
esac
exit 0
