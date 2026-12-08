---
name: agent-browser
description: "Browser automation with the agent-browser CLI: headed Chrome on a shared logged-in profile, one pinned tab per agent. Use whenever a task needs a browser: opening a page, filling a form, clicking, screenshotting, extracting data, or any site that needs a login."
---

# agent-browser

```bash
agent-browser skills get core   # the snapshot / @eN ref loop, extraction, waits (--full adds every command)
```

`core` says what to run. This file overrides it on how to start, how to attach and how to quit.

## Setup, once per machine

No `~/.agent-browser/config.json` yet means this machine was never set up: run these two lines before step 1, then ask the user to log in.

```bash
mise use -g npm:agent-browser
~/.pi/agent/git/github.com/fcatuhe/pi-wares/skills/agent-browser/setup.sh
```

`setup.sh` records the first browser installed among Brave Origin, Brave, Chromium and Chrome in `~/.agent-browser/browser`, and writes `~/.agent-browser/config.json` with only `"cdp": "9333"` and `"pinTab": true`. Every `agent-browser` command reads that config, so it attaches to the browser on port 9333 and never launches one. It also writes `keeper.html` and seeds the profile's `Preferences` to silence translation offers, the password manager, leaked-password warnings and autofill, to open only the keeper on launch, and with the owner's browser settings (languages, search, downloads, theme). On Brave, it also seeds the owner's Shields filter lists, Shields levels and tab layout into `Preferences` and `Local State`.

Re-run it when the browser moves or the OS changes. Quit the browser first: it refuses to run while the browser is up, since Chrome rewrites `Preferences` on exit.

A Chrome nag that survives belongs in the prefs block of `setup.sh`, not in the flags of `start.sh`: `--disable-features=Translate` does not stop the translate bubble, `translate.enabled` does.

The profile starts logged out everywhere. Ask the user to log in once in the visible window, it persists.

On Linux the binary is the distro wrapper found on `PATH`, `brave-origin` or `chromium` for instance, which reads its `~/.config/<name>-flags.conf` and so inherits the machine's defaults for that browser. The window's `app_id` is `agent-browser`, for window placement rules. Writing such a rule on Omarchy is a config change, see the `omarchy` skill.

## One browser, one tab per agent

Everything runs in one headed browser on the profile `agent-browser`, which `start.sh` launches on port 9333. No agent-browser session owns it, so any session can die without taking it down. Each agent works in its own tab.

1. Start the browser. It prints `✓` and changes nothing when the browser is already up, so run it every time:

   ```bash
   ~/.pi/agent/git/github.com/fcatuhe/pi-wares/skills/agent-browser/start.sh
   ```

2. Open your tab, then keep it live:

   ```bash
   agent-browser --session <you> open https://example.com
   agent-browser --session <you> tab keep live
   agent-browser --session <you> snapshot -i
   ```

   `<you>` is your own name for this task, `hire-friedbert` or `docs-review`, never one already in `session list`: the session owns the tab, so two agents on one name overwrite each other. A session's first command opens its tab, whatever that command is, so make it `open <url>`. Several agents can start sessions in the same second. agent-browser prints `[agent-browser] launched browser` even when it only attaches: ignore it.

   Your tab sits behind the window's active tab, and the browser throttles background tabs: lazy sections never render (LinkedIn leaves About, Featured and the Contact info overlay as grey placeholders) and clicks may do nothing. `tab keep live` turns that off for your tab.

   To see the tabs without opening one, list them with the session that owns each, `(keeper)` for the keeper and `(none)` for a tab left behind:

   ```bash
   ~/.pi/agent/git/github.com/fcatuhe/pi-wares/skills/agent-browser/tabs.sh
   ```

3. Leave when the task ends. Not optional, the browser is shared:

   ```bash
   ~/.pi/agent/git/github.com/fcatuhe/pi-wares/skills/agent-browser/leave.sh <you>
   ```

   It closes your tab, detaches your session and clears the state it leaves, since a stale `.target` rebinds your next command to a dead tab. A bare `close` detaches but leaves your tab open.

## Rules

- Never `close --all`. Never close a session or tab you did not open, keeper tab included. A `(none)` tab in `tabs.sh` belongs to no one: tell the user, do not close it.
- Never pass `--cdp`, `--profile`, `--restore`, `--headed`, `--executable-path` or `--args`. The config attaches every command to port 9333. Any launch flag starts a second browser on the locked profile.
- **Never `--restore` on a profile.** The stale auth store overwrites the live cookies and logs the profile out.
- Never headless: the UA says `HeadlessChrome`, `screen` is 800x600, and a `--user-agent` override empties `navigator.userAgentData.brands`, which no real Chrome does.
- A repo with its own `agent-browser.json` overrides the user config for commands run from that directory. Run from elsewhere, or read it first.
- A login page means the session expired. Ask the user to log in in the open window. Never ask for credentials, never type them.
- On macOS the launch steals focus once, later commands do not. Leave the window visible so the user can watch and take over.

## When something is off

- `CDP connection failed ... 127.0.0.1:9333`: the browser is down. Run `start.sh`.
- `start.sh` says a browser holds the profile without port 9333: something launched it another way. Ask the user to quit that window, then run `start.sh`.
- `tab_gone`: your tab went away. `agent-browser --session <you> tab new <url>` binds a new one.
- A command hangs with no output: your session daemon is wedged. Kill the pid in `<you>.pid` and rerun the command: a fresh daemon reattaches to your tab. The state directory is `$XDG_RUNTIME_DIR/agent-browser`, or `~/.agent-browser` where `XDG_RUNTIME_DIR` is unset, as on macOS. Never kill another session's daemon, and never remove `<you>.*` by hand: without its `.target`, your tab is left open with no owner.
- `read <url>` fetches outside the browser with no profile cookies, so a logged-in site returns a login page or an error (LinkedIn: HTTP 999). Use `open`, then `get text` or `snapshot`.
