#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "$0")/env.sh"

if browser_up; then
  echo "✓ The browser is up on port $port"
  exit 0
fi

if pgrep -f "user-data-dir=$profile" >/dev/null; then
  echo "✗ A browser holds $profile without port $port, quit it and start again" >&2
  exit 1
fi

[ -x "$(cat "$home_dir/browser" 2>/dev/null)" ] || {
  echo "✗ No browser set up, run $(dirname "$0")/setup.sh" >&2
  exit 1
}
browser=$(cat "$home_dir/browser")

flags=(
  --remote-debugging-port=$port
  --user-data-dir="$profile"
  --no-first-run
  --no-default-browser-check
  --disable-default-apps
  --disable-sync
  --disable-backgrounding-occluded-windows
  --disable-renderer-backgrounding
  --disable-hang-monitor
  --disable-popup-blocking
  --disable-prompt-on-repost
  --metrics-recording-only
  --use-mock-keychain
  --hide-crash-restore-bubble
  --deny-permission-prompts
  --disable-search-engine-choice-screen
  --propagate-iph-for-testing
  --disable-blink-features=AutomationControlled
  --test-type
)
[ "$(uname -s)" = Linux ] && flags+=(--class=agent-browser)

# INFO: fc 08dec26 we launch the browser ourselves, since agent-browser's own launch hangs on a fixed port and relaunches it in a loop
if command -v setsid >/dev/null; then
  setsid -f "$browser" "${flags[@]}" "file://$keeper" >/dev/null 2>&1
else
  nohup "$browser" "${flags[@]}" "file://$keeper" >/dev/null 2>&1 &
fi

curl -sf -o /dev/null --retry 20 --retry-delay 1 --retry-connrefused "$devtools/json/version" || {
  echo "✗ The browser did not open port $port" >&2
  exit 1
}
echo "✓ The browser is up on port $port"
