# Hosted storybook drafting

Managed drafting lets a signed-in Asterweave account generate a Storybook draft using credits provisioned by the operator. It is disabled by default.

## Operator setup

Set these variables on the server. Use a durable database, and give every replica the same configuration and access to the same ledger. For multi-instance deployments, use the app's shared PostgreSQL database. SQLite is suitable for a single instance with a persistent database file.

| Variable | Value |
| --- | --- |
| `STARFALL_DRAFTS_ENABLED` | Set to `1` to enable managed drafting. |
| `STARFALL_DRAFTS_BASE_URL` | The provider's HTTPS API base, for example `https://provider.example/v1`. The server appends `/chat/completions`. |
| `STARFALL_DRAFTS_API_KEY` | The operator's provider key. Store it as a server-side secret. |
| `STARFALL_DRAFTS_MODEL` | A provider model that supports Chat Completions with JSON-object responses and a `max_tokens` limit. |
| `STARFALL_DRAFTS_CREDITS` | JSON object mapping authenticated `users.id` values to cumulative whole-credit allowances, for example `{"usr_example":5}`. Omit an account or set its allowance to zero to disable its access. |

The allowance is cumulative. If an account had five credits and spent three, raising the allowance to seven leaves four after any outstanding request settles. The balance deducts used credits and a current reservation. Disabling drafting does not reset usage. There is no checkout, automatic purchase or pricing integration.

## Protect the budget and the reader

The app creates the ledger, attempt history and recovery table during schema setup. Keep these tables together across backups, restores and deploys. The database role needs schema setup permissions. Restrict access to the database and backups. Store provider secrets outside the repository.

One account can have one request in flight. Each new request reserves a credit for up to 60 seconds. The server records the request ID before contacting the provider. A valid book and its credit charge commit together. Invalid output or a provider failure releases the reservation. Disconnecting after dispatch can still produce a charged, recoverable book.

Provider calls can cost money even when the output is unusable. Across the lifetime of an account the server permits at most **three dispatches per provisioned credit**. With five provisioned credits the limit is fifteen total attempts, including successes. A failed attempt consumes one slot even if the credit balance stays positive. If an account reaches that limit, investigate provider errors before expanding the allowance. Set a hard provider budget and apply rate limits at the hosting boundary.

The provider receives the writing prompt and the submitted learning goal. It receives no account ID, saved work, roster or campaign history from the game. Review provider retention, regional processing and school policies before enabling this option. Use HTTPS. Redirects are blocked, the provider deadline is 20 seconds and the output request is capped at 4,000 tokens. Validation covers the book format and known lesson IDs. Require an educator to review educational accuracy and suitability.

## API and recovery

- `GET /api/starfall/drafts` returns the credit balance. Disabled, signed-out and failed availability checks report zero. A stale viewer returns 412.
- `POST /api/starfall/drafts` accepts a plain-text `goal` of 1–140 characters and an optional UUID `requestId`. Generate one ID per intended draft and reuse it for a retry. The response contains `book` and `credits`. Only a signed-in first-party player can request generation. Visitor Passes and shared local play cannot spend credits.
- `GET /api/starfall/drafts?recovery=1` returns `latest` with the book and request ID, or null. Each success replaces the prior recovery copy. Replaying that ID while the draft is available and drafting is enabled returns the same book without spending another credit. Older, discarded and failed IDs cannot dispatch again. Retrying without an ID can create another paid draft.
- `POST /api/starfall/drafts` with `{"discard":"<request UUID>"}` removes only the matching recovery copy. Saving an edited story on the shelf is separate. Recovery and removal remain available after generation is switched off.
- A 409 can mean a busy account, expired reservation, duplicate ID, exhausted limit or stale copy. Check recovery first. A 502 means provider or content validation failure. A 503 indicates unavailable drafting. Body limits are 2 KiB for draft actions and 64 KiB for other game actions.

## Request logs

The game API returns an `x-request-id` response header. Use it to find the matching `starfall.request` event for a report. The server logs failures, story sharing and shelf changes, and draft submissions. Set `STARFALL_REQUEST_LOG=all` to include routine successes during diagnosis. Restore the default afterwards.

These events contain a server-generated request reference, game area, operation, HTTP status and duration. The reference is separate from the draft retry ID. The logger excludes request text, answers, account identifiers, cookies, invitation codes, provider output and error details. Configure proxy, hosting and monitoring logs separately. Restrict access, set a retention period and keep request and response body capture off.

See [Story studio](10-story-studio.md) for player instructions.
