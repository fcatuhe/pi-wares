import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { agentDir, wareDir } from "../../lib/paths.ts";
import { registerFailover } from "./failover.ts";
import type { Paths } from "./pool.ts";
import { installTokenLogin } from "./token-login.ts";

export const SWITCHED_EVENT = "subscription-token-login:switched";

function paths(): Paths {
  return { auth: join(agentDir(), "auth.json"), pool: join(wareDir("subscription-token-login"), "accounts.json") };
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", (_event, ctx) => installTokenLogin(pi, ctx, paths));
  registerFailover(pi, paths, (name) => pi.events.emit(SWITCHED_EVENT, { name }));
}
