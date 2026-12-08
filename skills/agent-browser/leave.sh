#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "$0")/env.sh"

[ $# -eq 1 ] || {
  echo "✗ Usage: leave.sh <session>" >&2
  exit 1
}
you=$1

set -- "$state/$you".*
[ -e "$1" ] || {
  echo "✗ No session $you in $state" >&2
  exit 1
}

if browser_up; then
  if ! closed=$(agent-browser --session "$you" tab close 2>&1); then
    case "$closed" in
      *"✗ tab_gone:"*) ;;
      *)
        echo "$closed" >&2
        exit 1
        ;;
    esac
  fi
  agent-browser --session "$you" close >/dev/null
elif [ -e "$state/$you.pid" ] && kill -0 "$(cat "$state/$you.pid")" 2>/dev/null; then
  kill "$(cat "$state/$you.pid")"
fi

rm -f "$state/$you".*
echo "✓ Left $you: tab closed, session cleared"
