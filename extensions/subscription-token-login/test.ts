import assert from "node:assert/strict";
import { test } from "node:test";

import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { registerFailover, spentUntil } from "./failover.ts";
import { failOver, planFailover, readPool, tokenCredential, withAccount } from "./pool.ts";
import { installTokenLogin, normalizeToken, rotationMs, tokenRejection, withTokenLogin } from "./token-login.ts";

const WHOLE_TOKEN = `sk-ant-oat01-${"x".repeat(80)}`;
const BROWSER_CREDENTIAL = { type: "oauth", access: "browser-access", refresh: "browser-refresh", expires: 1 };
const REFRESHED_CREDENTIAL = { type: "oauth", access: "refreshed", refresh: "next-refresh", expires: 2 };

function fakeBase(): any {
  return {
    name: "Anthropic (Claude Pro/Max)",
    isSubscription: true,
    loginCalls: 0,
    refreshCalls: [] as unknown[],
    async login(interaction: any) {
      this.loginCalls += 1;
      const method = await interaction.prompt({
        type: "select",
        message: "Select Anthropic login method:",
        options: [
          { id: "browser", label: "Browser login (default)" },
          { id: "copy-code", label: "Copy code login (headless)" },
        ],
      });
      if (method === "browser") return BROWSER_CREDENTIAL;
      return { ...BROWSER_CREDENTIAL, access: "copy-code-access" };
    },
    async refresh(credential: unknown) {
      this.refreshCalls.push(credential);
      return REFRESHED_CREDENTIAL;
    },
    async toAuth(credential: any) {
      return { apiKey: credential.access };
    },
  };
}

function fakeInteraction(answers: { select?: string; secret?: string; text?: string }): any {
  const prompts: any[] = [];
  return {
    prompts,
    notify() {},
    signal: new AbortController().signal,
    async prompt(prompt: any) {
      prompts.push(prompt);
      return answers[prompt.type as keyof typeof answers] ?? "";
    },
  };
}

const types = (interaction: any) => interaction.prompts.map((prompt: any) => prompt.type);

const NOW = 1_800_000_000_000;
const HOUR = 3_600_000;
const RIDECELL_TOKEN = `sk-ant-oat01-ridecell-${"r".repeat(80)}`;
const INSTACAB_TOKEN = `sk-ant-oat01-instacab-${"i".repeat(80)}`;

const dir = mkdtempSync(join(tmpdir(), "subscription-token-login-"));
const paths = { auth: join(dir, "auth.json"), pool: join(dir, "subscription-token-login", "accounts.json") };
const usePaths = () => paths;

function registrationsFor(oauth: unknown): unknown[] {
  const registered: unknown[] = [];
  const provider = { id: "anthropic", auth: { apiKey: {}, oauth } };
  const pi: any = { registerProvider: (next: unknown) => registered.push(next) };
  const ctx: any = { modelRegistry: { getProvider: (id: string) => (id === "anthropic" ? provider : undefined) } };
  installTokenLogin(pi, ctx, usePaths);
  return registered;
}

let defaulted: any;

test("a token pasted over SSH wraps, and the newlines and spaces the terminal hands back are dropped", () => {
  assert.equal(normalizeToken(`  sk-ant-oat01-abc\n  def \t`), "sk-ant-oat01-abcdef");
});

test("tokenRejection wants a whole sk-ant-oat01- token, and a truncated paste is caught by its length", () => {
  assert.equal(tokenRejection(""), "Required");
  assert.match(tokenRejection("sk-ant-api03-notthisone") ?? "", /^Expected a token starting with sk-ant-oat01-/);
  assert.match(tokenRejection("sk-ant-oat01-tooshort") ?? "", /too short to be whole/);
  assert.equal(tokenRejection(WHOLE_TOKEN), undefined);
  assert.deepEqual(tokenCredential(WHOLE_TOKEN, 7), { type: "oauth", access: WHOLE_TOKEN, refresh: "", expires: 7 });
});

test("the token method is a third option in pi's own Anthropic menu, so the browser and copy code logins stay one step", async () => {
  const base = fakeBase();
  const interaction = fakeInteraction({ select: "copy-code" });
  const credential = await withTokenLogin(base, usePaths).login(interaction);
  assert.deepEqual(
    interaction.prompts[0].options.map((option: any) => option.id),
    ["browser", "copy-code", "long-lived-token"],
  );
  assert.equal(credential.access, "copy-code-access");
  assert.deepEqual(types(interaction), ["select"], "pi's method went through a second menu");
});

test("the token method takes a paste and a name, stores the account in the pool, and expires a year less a week on", async () => {
  const interaction = fakeInteraction({ select: "long-lived-token", secret: `${RIDECELL_TOKEN}\n`, text: " ridecell " });
  const before = Date.now();
  defaulted = await withTokenLogin(fakeBase(), usePaths).login(interaction);
  assert.deepEqual(types(interaction), ["select", "secret", "text"]);
  assert.equal(defaulted.access, RIDECELL_TOKEN, "the pasted newline was stored with the token");
  assert.equal(defaulted.refresh, "");
  assert.ok(defaulted.expires >= rotationMs(before) && defaulted.expires <= rotationMs(Date.now()));
  assert.deepEqual(readPool(paths.pool), { ridecell: { access: RIDECELL_TOKEN, expires: defaulted.expires } });
  assert.equal(statSync(paths.pool).mode & 0o777, 0o600);
});

test("a truncated paste or a missing name ends the login before anything is stored", async () => {
  writeFileSync(paths.pool, "{}");
  await assert.rejects(
    withTokenLogin(fakeBase(), usePaths).login(fakeInteraction({ select: "long-lived-token", secret: "sk-ant-oat01-cut" })),
    /too short to be whole/,
  );
  await assert.rejects(
    withTokenLogin(fakeBase(), usePaths).login(fakeInteraction({ select: "long-lived-token", secret: RIDECELL_TOKEN, text: " " })),
    /needs a name/,
  );
  assert.deepEqual(readPool(paths.pool), {});
});

test("a new token under a known name replaces it, and a known token under a new name renames it", () => {
  const pool = { ridecell: { access: "old", expires: 1 }, instacab: { access: INSTACAB_TOKEN, expires: 1 } };
  assert.deepEqual(withAccount(pool, "ridecell", { access: "new", expires: 2 }), {
    instacab: { access: INSTACAB_TOKEN, expires: 1 },
    ridecell: { access: "new", expires: 2 },
  });
  assert.deepEqual(Object.keys(withAccount(pool, "ic", { access: INSTACAB_TOKEN, expires: 1 })), ["ridecell", "ic"]);
});

const rejected = (reset: number) => ({
  "anthropic-ratelimit-unified-status": "rejected",
  "anthropic-ratelimit-unified-reset": String(reset / 1000),
});

test("only a 429 that says the subscription is spent counts, and it lasts until Anthropic's reset", () => {
  assert.equal(spentUntil(429, rejected(NOW + 2 * HOUR), NOW), NOW + 2 * HOUR);
  assert.equal(spentUntil(429, { "retry-after": "1" }, NOW), undefined, "a burst rate limit is pi's retry to wait out");
  assert.equal(spentUntil(200, rejected(NOW + HOUR), NOW), undefined);
  assert.equal(
    spentUntil(429, { "anthropic-ratelimit-unified-status": "rejected" }, NOW),
    NOW + HOUR,
    "a rejection without a reset is held an hour",
  );
});

test("failover marks the spent account and moves to the next one that is neither spent nor expired", () => {
  const pool = {
    ridecell: { access: RIDECELL_TOKEN, expires: NOW + HOUR },
    old: { access: "old", expires: NOW - 1 },
    waiting: { access: "waiting", expires: NOW + HOUR, limitedUntil: NOW + 1 },
    instacab: { access: INSTACAB_TOKEN, expires: NOW + HOUR, limitedUntil: NOW - 1 },
  };
  const plan = planFailover(pool, RIDECELL_TOKEN, RIDECELL_TOKEN, NOW + HOUR, NOW);
  assert.equal(plan.target, "instacab");
  assert.equal(plan.pool.ridecell.limitedUntil, NOW + HOUR);
  assert.equal(planFailover(pool, "another-pi-moved-on", RIDECELL_TOKEN, NOW + HOUR, NOW).target, undefined, "it moved twice for one 429");
});

test("a spent subscription switches pi to the other account before pi retries, and never back to a spent one", async () => {
  const expires = Date.now() + 24 * HOUR;
  writeFileSync(paths.auth, JSON.stringify({ openai: { type: "oauth" }, anthropic: tokenCredential(RIDECELL_TOKEN, expires) }));
  writeFileSync(
    paths.pool,
    JSON.stringify({ ridecell: { access: RIDECELL_TOKEN, expires }, instacab: { access: INSTACAB_TOKEN, expires } }),
  );
  const handlers: Record<string, (event: any, ctx: any) => unknown> = {};
  const notices: string[] = [];
  const switched: string[] = [];
  const pi: any = { on: (name: string, handler: (event: any, ctx: any) => unknown) => (handlers[name] = handler) };
  const ctx = { model: { provider: "anthropic" }, ui: { notify: (text: string) => notices.push(text) } };
  registerFailover(pi, usePaths, (name) => switched.push(name));
  const auth = () => JSON.parse(readFileSync(paths.auth, "utf8"));

  handlers.before_provider_request({}, ctx);
  await handlers.after_provider_response({ status: 429, headers: rejected(Date.now() + HOUR) }, ctx);
  assert.deepEqual(auth().anthropic, tokenCredential(INSTACAB_TOKEN, expires));
  assert.deepEqual(auth().openai, { type: "oauth" }, "another provider's login was lost");
  assert.deepEqual(switched, ["instacab"]);
  assert.match(notices[0], /^ridecell is out of quota until \d\d:\d\d, switched to instacab$/);

  handlers.before_provider_request({}, ctx);
  await handlers.after_provider_response({ status: 429, headers: rejected(Date.now() + HOUR) }, ctx);
  assert.equal(auth().anthropic.access, INSTACAB_TOKEN, "it switched back to the account it had just left");
  assert.match(notices[1], /^instacab is out of quota until \d\d:\d\d, and no other account has quota left$/);
});

test("refresh belongs to pi when there is a refresh token, and a long-lived token says to mint another", async () => {
  const refreshBase = fakeBase();
  const refreshWrapped = withTokenLogin(refreshBase, usePaths);
  const signal = new AbortController().signal;
  assert.deepEqual(await refreshWrapped.refresh(BROWSER_CREDENTIAL as any, signal), REFRESHED_CREDENTIAL);
  assert.deepEqual(refreshBase.refreshCalls, [BROWSER_CREDENTIAL]);

  await assert.rejects(refreshWrapped.refresh(defaulted, signal), /mint another/);
  assert.equal(refreshBase.refreshCalls.length, 1, "a credential with no refresh token still reached pi");
});

test("everything else about the method stays pi's, and wrapping twice returns the wrapped method as-is", async () => {
  const passthroughBase = fakeBase();
  const passthrough = withTokenLogin(passthroughBase, usePaths);
  assert.equal(passthrough.name, passthroughBase.name);
  assert.equal(passthrough.isSubscription, true);
  assert.deepEqual(await passthrough.toAuth(defaulted), { apiKey: RIDECELL_TOKEN });
  assert.equal(withTokenLogin(passthrough, usePaths), passthrough, "a second wrap stacked a second selector");
});

test("/reload against a registry already holding the wrapped provider registers nothing twice", () => {
  assert.equal(registrationsFor(fakeBase()).length, 1);
  assert.equal(registrationsFor(withTokenLogin(fakeBase(), usePaths)).length, 0);
});

test("a provider without OAuth is left alone rather than registered back half-built", () => {
  assert.equal(registrationsFor(undefined).length, 0);
});
