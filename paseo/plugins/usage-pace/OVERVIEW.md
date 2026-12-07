Paseo's own Usage, rebuilt as a plugin, with a pace marker taken from CodexBar. The sidebar row, the Usage window, the cards, the pins and the used or remaining setting follow Paseo 0.15.4's `packages/app/src/usage` line by line, so the plugin can replace the built-in Usage and its pace can be offered upstream as a small diff.

What the plugin adds to Paseo's Usage:

- Each bar gets a thin tick in the theme accent at the share of the window that has elapsed. Fill short of the tick means you are using less than an even pace, and fill past it means you are using more.
- A bar with a pace takes its fill color from the pace alone: green up to 2 points past the tick, yellow up to 12, red beyond. The sidebar bars, which Paseo keeps gray, take the same colors.
- Each window in the Usage window gets a pace line under its reset time, such as `Pace: 6% in reserve · Lasts until reset` or `Pace: 9% in deficit · Runs out in 1h 20m`.

Pace needs the window's length, which the plugin reads from the window ID: five-hour, daily, weekly, monthly and windows that state their length in seconds. Other windows show no pace. Pace stays hidden in the first 3% of a window, and is on pace within 2 points.

Where the plugin differs from Paseo, because the plugin API has no way to match it:

- On phones, Refresh all and Settings sit in a row at the top of the sheet, since the plugin sheet takes no title-row actions. Wide layouts draw Paseo's dialog themselves and keep them in the title row.
- Settings has no Summary in sidebar switch. Show or hide the row from Settings, Sidebar.
- Pins and Percentages are saved on the host, so every device shares them. Paseo saves them on each device.
- The plugin shows the host it is installed on. Paseo lets you pick among hosts.
- Text is in English only.
- Plugins get no `surface3`, `surface4`, extra-muted or popover colors, so the plugin blends them from the theme colors it does get, with weights that rebuild Paseo's built-in light and dark themes.

The plugin reads the same reports as Paseo's Usage, through `paseo usage --json` on the daemon host, so it needs no login of its own.

Paseo reads Codex usage from `~/.codex/auth.json` or from pi's legacy `openai-codex` login. Sign in with ChatGPT on pi's `openai` provider gives a token that the usage endpoint refuses, so with only that login no Codex row shows. Run `codex login` to see it.

Hide Paseo's own Usage row in Settings, Sidebar, so the footer shows one usage line.
