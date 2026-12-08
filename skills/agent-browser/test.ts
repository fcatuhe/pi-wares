import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const leave = join(import.meta.dirname, "leave.sh");
const start = join(import.meta.dirname, "start.sh");
const tabs = join(import.meta.dirname, "tabs.sh");

const stub = (bin: string, name: string, body: string) => {
  writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(join(bin, name), 0o755);
};

const machine = ({ browserUp = true, profileHeld = false, tabClose = "ok", pages = (_root: string): object[] => [] } = {}) => {
  const root = mkdtempSync(join(tmpdir(), "agent-browser-"));
  const bin = join(root, "bin");
  const state = join(root, "run", "agent-browser");
  const up = join(root, "up");
  const log = join(root, "agent-browser.log");
  const launches = join(root, "launches.log");
  mkdirSync(bin);
  mkdirSync(state, { recursive: true });
  mkdirSync(join(root, ".agent-browser"));
  writeFileSync(log, "");
  writeFileSync(launches, "");
  if (browserUp) writeFileSync(up, "");
  stub(bin, "pgrep", `exit ${profileHeld ? 0 : 1}`);
  stub(
    bin,
    "curl",
    `[ -e ${up} ] || exit 7
case "$*" in
  *9333/json/list*) echo '${JSON.stringify(pages(root))}' ;;
esac`,
  );
  stub(bin, "setsid", `echo "$*" >> ${launches}; touch ${up}`);
  stub(
    bin,
    "agent-browser",
    `echo "$*" >> ${log}
case "$*" in
  *"tab close"*)
    case ${tabClose} in
      ok) echo "✓ Tab [t2] closed" ;;
      gone) echo "✗ tab_gone: bound tab is gone" >&2; exit 1 ;;
      broken) echo "✗ Daemon refused the command" >&2; exit 1 ;;
    esac ;;
  *close) echo "✓ Browser closed" ;;
  *) exit 64 ;;
esac`,
  );
  const env = { ...process.env, HOME: root, XDG_RUNTIME_DIR: join(root, "run"), PATH: `${bin}:${process.env.PATH}` };
  const session = (name: string, targetId = "T-other") => {
    for (const suffix of ["config", "sock", "version"]) writeFileSync(join(state, `${name}.${suffix}`), "");
    writeFileSync(join(state, `${name}.target`), JSON.stringify({ targetId, url: "https://example.com/", pinned: true }));
  };
  const installBrowser = () => {
    const browser = join(root, "brave-origin");
    stub(root, "brave-origin", "exit 0");
    writeFileSync(join(root, ".agent-browser", "browser"), `${browser}\n`);
    return browser;
  };
  const calls = () => readFileSync(log, "utf8").split("\n").filter(Boolean);
  const launched = () => readFileSync(launches, "utf8").split("\n").filter(Boolean);
  return { root, state, env, session, installBrowser, calls, launched };
};

const run = (script: string, env: NodeJS.ProcessEnv, ...args: string[]) => spawnSync("bash", [script, ...args], { encoding: "utf-8", env });

// agent-browser's own launch hangs on a fixed port and relaunches the browser in a loop, so start.sh launches it
test("starting a cold browser launches it detached on port 9333 with the shared profile and the keeper", () => {
  const { root, env, installBrowser, launched } = machine({ browserUp: false });
  const browser = installBrowser();

  const result = run(start, env);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "✓ The browser is up on port 9333\n");
  assert.equal(launched().length, 1);
  const flags = launched()[0].split(" ");
  assert.equal(flags[0], "-f");
  assert.equal(flags[1], browser);
  assert.ok(flags.includes("--remote-debugging-port=9333"));
  assert.ok(flags.includes(`--user-data-dir=${root}/.agent-browser/profiles/agent-browser`));
  assert.equal(flags.at(-1), `file://${root}/.agent-browser/keeper.html`);
  assert.ok(!flags.includes("--disable-component-update"), "Brave needs component updates to load its Shields filter lists");
});

test("starting a browser already up launches nothing, so every agent can run it", () => {
  const { env, installBrowser, launched } = machine();
  installBrowser();

  const result = run(start, env);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "✓ The browser is up on port 9333\n");
  assert.deepEqual(launched(), []);
});

test("starting refuses when another browser holds the profile, which a second launch would hand a stray keeper tab", () => {
  const { env, installBrowser, launched } = machine({ browserUp: false, profileHeld: true });
  installBrowser();

  const result = run(start, env);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /^✗ A browser holds .* without port 9333/);
  assert.deepEqual(launched(), []);
});

test("starting before setup points at setup.sh", () => {
  const { env, launched } = machine({ browserUp: false });

  const result = run(start, env);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /^✗ No browser set up, run .*setup\.sh/);
  assert.deepEqual(launched(), []);
});

test("leaving closes the tab, then detaches", () => {
  const { state, env, session, calls } = machine();
  session("docs-review");

  const result = run(leave, env, "docs-review");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "✓ Left docs-review: tab closed, session cleared\n");
  assert.deepEqual(calls(), ["--session docs-review tab close", "--session docs-review close"]);
  assert.equal(existsSync(join(state, "docs-review.target")), false);
});

test("a tab already gone is what leaving wants, so the session still clears", () => {
  const { state, env, session } = machine({ tabClose: "gone" });
  session("docs-review");

  assert.equal(run(leave, env, "docs-review").status, 0);
  assert.equal(existsSync(join(state, "docs-review.target")), false);
});

test("a tab close failing for another reason keeps the session, so leaving can be retried", () => {
  const { state, env, session, calls } = machine({ tabClose: "broken" });
  session("docs-review");

  const result = run(leave, env, "docs-review");

  assert.equal(result.status, 1);
  assert.equal(result.stderr, "✗ Daemon refused the command\n");
  assert.deepEqual(calls(), ["--session docs-review tab close"]);
  assert.equal(existsSync(join(state, "docs-review.target")), true);
});

test("with the browser down, leaving stops the daemon without calling agent-browser", async () => {
  const { state, env, session, calls } = machine({ browserUp: false });
  session("docs-review");
  const daemon = spawn("sleep", ["30"]);
  const exited = new Promise((resolve) => daemon.on("exit", (_code, signal) => resolve(signal)));
  writeFileSync(join(state, "docs-review.pid"), String(daemon.pid));

  const result = run(leave, env, "docs-review");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(await exited, "SIGTERM");
  assert.deepEqual(calls(), []);
  assert.equal(existsSync(join(state, "docs-review.target")), false);
});

test("leaving refuses a name with no session", () => {
  const { env, calls } = machine();

  assert.match(run(leave, env, "docs-reveiw").stderr, /^✗ No session docs-reveiw/);
  assert.equal(run(leave, env).stderr, "✗ Usage: leave.sh <session>\n");
  assert.deepEqual(calls(), []);
});

test("listing tabs names each tab's owner from the DevTools endpoint, without opening a tab", () => {
  const pages = (root: string) => [
    { id: "T-keeper", type: "page", url: `file://${root}/.agent-browser/keeper.html` },
    { id: "T-docs", type: "page", url: "https://developer.mozilla.org/" },
    { id: "T-stray", type: "page", url: "about:blank" },
    { id: "T-worker", type: "service_worker", url: "https://developer.mozilla.org/sw.js" },
  ];
  const { root, env, session, calls } = machine({ pages });
  session("docs-review", "T-docs");

  const result = run(tabs, env);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    [
      `(keeper)     file://${root}/.agent-browser/keeper.html`,
      "docs-review  https://developer.mozilla.org/",
      "(none)       about:blank",
      "",
    ].join("\n"),
  );
  assert.deepEqual(calls(), []);
});

test("listing tabs with the browser down points at start.sh", () => {
  const { env, calls } = machine({ browserUp: false });

  const result = run(tabs, env);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /^✗ The browser is not running, start it with .*start\.sh/);
  assert.deepEqual(calls(), []);
});
