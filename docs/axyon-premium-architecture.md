# Axyon Premium — design and release gates

Price: EUR 2/month, VAT included under the existing Spanish catalog convention. One primary guild per subscription. The official application identity is shared; no per-customer token, global presence, avatar, application name or restart of the official gateway. Custom bot plans remain separate.

## Entitlement model
Use an explicit service/runtime discriminator (SHARED vs CUSTOM), not a mutable display name or amount. Bind a paid service to one verified guild and its account owner. A unique guild entitlement must be enforced transactionally across both modes, including extra guild slots. Never copy the official token into client configuration or API responses. Store official credentials only in deployment secrets. An authorized server-side credential resolver may use them for scoped Discord REST calls.

## Runtime
The official Gateway connection must use a fail-closed, dynamically refreshed map of licensed guilds and instance IDs. A guild absent from the map can only access public onboarding/status/help; no premium event, moderation action, scheduled job or background sync. Expire grants at their actual period end and invalidate on cancellation or failed payment; fail closed if refresh fails. Apply the same gate to all listeners, module manager, workers, integrations and OAuth callbacks. Resolve the instance ID by guild at execution time for reviews, backups, counters and translations. Do not start a hosted custom client for a shared service. Prevent custom credentials from impersonating the official bot.

## Billing
Use the existing order-based checkout, fixed 200 cents from server catalog, Stripe recurring monthly, authenticated purchaser and verified payment webhook. Provision atomically and idempotently; verify order/price/user/currency/subscription, never trust browser amount or payment-success page. Do not enable catalog until end-to-end payment, renewal, cancellation and authorization tests pass. PayPal recurring is not currently supported by the one-time PayPal path.

## Activation and dashboard
Require verified Discord identity, live guild owner verification, bot present and appropriate permissions. Claim guild transactionally. Show per-guild connection and license status, not fabricated process metrics. Hide and reject global identity, token, presence and restart controls. On expired entitlement preserve configuration without executing jobs. Transfer through the audited three-transfer flow only, after adapting it to shared credential resolution. Existing OAuth member recovery must require consent for target guild.

## Release checklist
- Schema migration in both repositories, safe defaults CUSTOM for existing rows.
- Shared license resolver and runtime gate, all module paths audited and tests for cross-guild isolation.
- Official bot secret configuration in both server environments; verify privileged intents.
- Dashboard activation, scoped REST adapter, public bot onboarding.
- Stripe test-mode purchase, duplicate webhook, renewal, failure, cancellation, concurrent guild claims.
- Verify shared worker concurrency, rate limits, translation quotas and memory load.
- Enable product and purchase UI only after all gates pass.
