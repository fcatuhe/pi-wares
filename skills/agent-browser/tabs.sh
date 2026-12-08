#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "$0")/env.sh"

targets=$(curl -sf "$devtools/json/list") || {
  echo "✗ The browser is not running, start it with $(dirname "$0")/start.sh" >&2
  exit 1
}

STATE=$state KEEPER="file://$keeper" TARGETS=$targets node <<'JS'
const fs = require("fs")
const { STATE, KEEPER, TARGETS } = process.env

const owners = new Map(
  fs
    .readdirSync(STATE)
    .filter((file) => file.endsWith(".target"))
    .map((file) => [JSON.parse(fs.readFileSync(`${STATE}/${file}`, "utf8")).targetId, file.slice(0, -".target".length)]),
)

const rows = JSON.parse(TARGETS)
  .filter((target) => target.type === "page")
  .map((target) => [target.url === KEEPER ? "(keeper)" : (owners.get(target.id) ?? "(none)"), target.url])
const width = Math.max(...rows.map(([owner]) => owner.length))
for (const [owner, url] of rows) console.log(`${owner.padEnd(width)}  ${url}`)
JS
