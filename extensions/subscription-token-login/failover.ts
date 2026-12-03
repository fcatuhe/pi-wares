import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { activeAccess, failOver, nameOf, PROVIDER, type Paths } from "./pool.ts";

const UNKNOWN_RESET_MS = 60 * 60_000;

export function spentUntil(status: number, headers: Record<string, string>, now: number): number | undefined {
  if (status !== 429 || headers["anthropic-ratelimit-unified-status"] !== "rejected") return undefined;
  const reset = Number(headers["anthropic-ratelimit-unified-reset"]) * 1000;
  return reset > now ? reset : now + UNKNOWN_RESET_MS;
}

export function registerFailover(pi: ExtensionAPI, paths: () => Paths, onSwitched: (name: string) => void): void {
  let sentAccess: string | undefined;

  pi.on("before_provider_request", (_event, ctx) => {
    sentAccess = ctx.model?.provider === PROVIDER ? activeAccess(paths().auth) : undefined;
  });

  pi.on("after_provider_response", async (event, ctx) => {
    const now = Date.now();
    const until = spentUntil(event.status, event.headers, now);
    if (!until || !sentAccess || ctx.model?.provider !== PROVIDER) return;

    const spent = sentAccess;
    try {
      const plan = await failOver(paths(), spent, until, now);
      const name = nameOf(plan.pool, spent) ?? "The Anthropic account";
      if (plan.target) {
        onSwitched(plan.target);
        ctx.ui.notify(`${name} is out of quota until ${clock(until)}, switched to ${plan.target}`, "warning");
      } else if (activeAccess(paths().auth) === spent) {
        ctx.ui.notify(`${name} is out of quota until ${clock(until)}, and no other account has quota left`, "error");
      }
    } catch (error) {
      ctx.ui.notify(`Anthropic is out of quota, and the switch to another account failed: ${reason(error)}`, "error");
    }
  });
}

function clock(epochMs: number): string {
  return new Date(epochMs).toTimeString().slice(0, 5);
}

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
