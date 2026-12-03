import type { OAuthAuth, ProviderAuthInteraction } from "@earendil-works/pi-ai";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

import { addAccount, type Paths, PROVIDER, tokenCredential } from "./pool.ts";

const TOKEN_PREFIX = "sk-ant-oat01-";
const MIN_TOKEN_LENGTH = 80;
const DAY_MS = 24 * 60 * 60 * 1000;
const TOKEN_LIFETIME_DAYS = 365;
const ROTATION_MARGIN_DAYS = 7;
const TOKEN_METHOD = "long-lived-token";
const MINT_COMMAND = "npx -y @anthropic-ai/claude-code@latest setup-token";
const TOKEN_OPTION = { id: TOKEN_METHOD, label: "Long-lived token (1 year, headless)", description: MINT_COMMAND };
const NO_REFRESH_MESSAGE = `a long-lived token carries no refresh token: mint another with \`${MINT_COMMAND}\` and run /login again`;
const WRAPPED = Symbol.for("pi-wares.subscription-token-login");

class TokenChosen extends Error {}

export function installTokenLogin(pi: ExtensionAPI, ctx: ExtensionContext, paths: () => Paths): void {
  const provider = ctx.modelRegistry.getProvider(PROVIDER);
  const oauth = provider?.auth.oauth;
  if (!provider || !oauth || isWrapped(oauth)) return;
  pi.registerProvider({ ...provider, auth: { ...provider.auth, oauth: withTokenLogin(oauth, paths) } });
}

export function withTokenLogin(base: OAuthAuth, paths: () => Paths): OAuthAuth {
  if (isWrapped(base)) return base;
  const wrapped: OAuthAuth = {
    ...base,
    async login(interaction) {
      try {
        return await base.login(offeringToken(interaction));
      } catch (error) {
        if (!(error instanceof TokenChosen)) throw error;
      }
      return loginWithToken(interaction, paths(), Date.now());
    },
    refresh: (credential, signal) =>
      credential.refresh ? base.refresh(credential, signal) : Promise.reject(new Error(NO_REFRESH_MESSAGE)),
  };
  return Object.defineProperty(wrapped, WRAPPED, { value: true });
}

export function normalizeToken(pasted: string): string {
  return pasted.replaceAll(/\s+/g, "");
}

export function tokenRejection(token: string): string | undefined {
  if (!token) return "Required";
  if (!token.startsWith(TOKEN_PREFIX)) return `Expected a token starting with ${TOKEN_PREFIX}`;
  if (token.length < MIN_TOKEN_LENGTH) return "That token is too short to be whole, paste all of it";
  return undefined;
}

export function rotationMs(now: number): number {
  return now + (TOKEN_LIFETIME_DAYS - ROTATION_MARGIN_DAYS) * DAY_MS;
}

function offeringToken(interaction: ProviderAuthInteraction): ProviderAuthInteraction {
  let offered = false;
  return {
    ...interaction,
    async prompt(prompt) {
      if (offered || prompt.type !== "select") return interaction.prompt(prompt);
      offered = true;
      const choice = await interaction.prompt({ ...prompt, options: [...prompt.options, TOKEN_OPTION] });
      if (choice === TOKEN_METHOD) throw new TokenChosen();
      return choice;
    },
  } as ProviderAuthInteraction;
}

async function loginWithToken(interaction: ProviderAuthInteraction, paths: Paths, now: number) {
  const token = normalizeToken(await interaction.prompt({ type: "secret", message: `Paste the token from ${MINT_COMMAND}` }));
  const rejection = tokenRejection(token);
  if (rejection) throw new Error(rejection);

  const name = (await interaction.prompt({ type: "text", message: "Name this account", placeholder: "work" })).trim();
  if (!name) throw new Error("The account needs a name, for failover to say which one ran out");

  const credential = tokenCredential(token, rotationMs(now));
  await addAccount(paths, name, { access: credential.access, expires: credential.expires });
  return credential;
}

function isWrapped(oauth: OAuthAuth): boolean {
  return Reflect.get(oauth, WRAPPED) === true;
}
