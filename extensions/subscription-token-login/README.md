# subscription-token-login

Adds a long-lived token method to Anthropic's `/login`, for machines without a browser, and moves pi to another token when one runs out of quota.

```text
Select Anthropic login method:
  Browser login (default)
  Copy code login (headless)
  Long-lived token (1 year, headless)
```

The last line is added to pi's own menu. Paste the `sk-ant-oat01-...` token from `npx -y @anthropic-ai/claude-code@latest setup-token`, then name the account. pi stores the token as an OAuth credential, so it counts as a subscription. The same token in `ANTHROPIC_OAUTH_TOKEN` counts as a pay-per-token API key instead.

A paste that wrapped in the terminal arrives cut short, since pi's input submits on newline, so a token under the minimum length is refused.

The token expires in pi a year less 7 days after the login. Five minutes before that, pi fails with `OAuth refresh failed for anthropic: a long-lived token carries no refresh token...`. A revoked token shows as `401 OAuth access token is invalid`. Either way, mint another and log in again under the same name.

Browser login, copy code login and refreshable credentials still run through pi's own OAuth code.

## Accounts

Each token logged in this way is kept in `~/.pi/agent/subscription-token-login/accounts.json`, mode 0600, under its name:

```json
{
  "work": { "access": "sk-ant-oat01-...", "expires": 1819756800000 },
  "personal": { "access": "sk-ant-oat01-...", "expires": 1819756800000, "limitedUntil": 1791638120000 }
}
```

pi's `anthropic` credential in `~/.pi/agent/auth.json` is a copy of the account in use. Logging in under a known name replaces its token, and logging in a known token under a new name renames it. To forget an account, delete its key.

## Failover

A `429` from Anthropic whose `anthropic-ratelimit-unified-status` header is `rejected` means the account is out of quota. The account gets a `limitedUntil` from `anthropic-ratelimit-unified-reset`, or an hour from now when Anthropic sends no reset. pi copies the first account that is neither limited nor expired into `auth.json`, and says so. pi's own retry, 2 seconds later, sends the request again on that account. A plain `429` without the header is a burst limit, and pi's retry waits it out on the same account.

Every pi that Paseo runs sees the same `429`. Each pi remembers the token it sent and compares it with `auth.json` under pi's own lock, so only the first pi moves to another account. When no account is left, nothing moves and pi says so. A limited account comes back on the next failover after its reset, not on a timer.

A failover emits `subscription-token-login:switched` on the event bus. With retries off (`retry.enabled: false`), the failed request stays failed, and the next prompt goes to the new account.
