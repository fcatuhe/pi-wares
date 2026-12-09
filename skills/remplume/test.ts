import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { detect } from "./tells.ts";

const tellsIn = (text: string) => detect(text).map(({ tell }) => tell);

const CASES: Record<string, string> = {
  "salience flag": "The cache expires after an hour. This matters.",
  "jargon as decoration": "The retry loop is load-bearing here.",
  "mannered phrase": "The second index earns its place.",
  "verdict intensifier": "Caching is the whole game.",
  announcer: "Here's where it gets interesting.",
  "context leak": "As discussed above, the job runs nightly.",
};

for (const [tell, text] of Object.entries(CASES)) {
  test(`flags ${tell}`, () => assert.ok(tellsIn(text).includes(tell), `${tellsIn(text)}`));
}

test("passes plain prose", () => {
  const text =
    "The import job runs at 2am UTC and writes one row per vehicle. It retries a failed batch three times, then pages the on-call engineer.";
  assert.deepEqual(detect(text), []);
});

test("passes the byline goat and flags other emoji", () => {
  assert.deepEqual(tellsIn("_🐐 [Azade](https://azade.dev) writing for François._ Shipped 🚀"), ["emoji"]);
});

test("ignores code and reports the line of each hit", () => {
  const text = "Run this:\n\n```sh\necho load-bearing\n```\n\nThe `load-bearing` flag stays.\nThis matters.\n";
  assert.deepEqual(detect(text), [{ tell: "salience flag", line: 8, match: "This matters." }]);
});

test("exits 1 and prints the hits when it finds tells", () => {
  const run = spawnSync("node", [`${import.meta.dirname}/detect.ts`, "-"], { input: "Caching is the whole game.\n" });
  assert.equal(run.status, 1);
  assert.equal(run.stdout.toString(), "1: verdict intensifier: the whole game\n");
});

test("exits 0 on clean text", () => {
  const run = spawnSync("node", [`${import.meta.dirname}/detect.ts`, "-"], { input: "The job runs nightly.\n" });
  assert.equal(run.status, 0);
});
