import { mkdirSync, rmdirSync } from "node:fs";
import type { OAuthCredential } from "@earendil-works/pi-ai";

import { readJson, writeJson } from "../../lib/files.ts";

export const PROVIDER = "anthropic";
const LOCK_ATTEMPTS = 25;
const LOCK_RETRY_MS = 20;

export interface Account {
  access: string;
  expires: number;
  limitedUntil?: number;
}

export type Pool = Record<string, Account>;
type Credentials = Record<string, Record<string, any>>;

export interface Paths {
  auth: string;
  pool: string;
}

export interface Failover {
  pool: Pool;
  target?: string;
}

export function tokenCredential(token: string, expires: number): OAuthCredential {
  return { type: "oauth", access: token, refresh: "", expires };
}

export function readPool(path: string): Pool {
  return readJson<Pool>(path) ?? {};
}

export function activeAccess(authPath: string): string | undefined {
  return readJson<Credentials>(authPath)?.[PROVIDER]?.access;
}

export function nameOf(pool: Pool, access: string): string | undefined {
  return Object.keys(pool).find((name) => pool[name].access === access);
}

export function withAccount(pool: Pool, name: string, account: Account): Pool {
  const others = Object.entries(pool).filter(([other, { access }]) => other !== name && access !== account.access);
  return { ...Object.fromEntries(others), [name]: account };
}

export function planFailover(pool: Pool, active: string | undefined, spent: string, until: number, now: number): Failover {
  const marked = Object.fromEntries(
    Object.entries(pool).map(([name, account]) => [name, account.access === spent ? { ...account, limitedUntil: until } : account]),
  );
  if (active !== spent) return { pool: marked };
  const target = Object.keys(marked).find((name) => isUsable(marked[name], spent, now));
  return { pool: marked, target };
}

export async function addAccount(paths: Paths, name: string, account: Account): Promise<void> {
  await withAuthLock(paths.auth, () => writeJson(paths.pool, withAccount(readPool(paths.pool), name, account)));
}

export async function failOver(paths: Paths, spent: string, until: number, now: number): Promise<Failover> {
  return withAuthLock(paths.auth, () => {
    const auth = readJson<Credentials>(paths.auth) ?? {};
    const plan = planFailover(readPool(paths.pool), auth[PROVIDER]?.access, spent, until, now);
    writeJson(paths.pool, plan.pool);
    if (plan.target) {
      const { access, expires } = plan.pool[plan.target];
      writeJson(paths.auth, { ...auth, [PROVIDER]: tokenCredential(access, expires) });
    }
    return plan;
  });
}

function isUsable(account: Account, spent: string, now: number): boolean {
  return account.access !== spent && account.expires > now && (account.limitedUntil ?? 0) <= now;
}

// INFO: fc 09mar26 pi locks auth.json with proper-lockfile, whose protocol is mkdir of <path>.lock (core/auth-storage.js)
async function withAuthLock<T>(path: string, write: () => T): Promise<T> {
  const lock = `${path}.lock`;
  for (let attempt = 1; ; attempt++) {
    try {
      mkdirSync(lock);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      if (attempt === LOCK_ATTEMPTS) throw new Error(`auth.json is locked by another process: ${lock}`);
      await sleep(LOCK_RETRY_MS);
    }
  }
  try {
    return write();
  } finally {
    rmdirSync(lock);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
