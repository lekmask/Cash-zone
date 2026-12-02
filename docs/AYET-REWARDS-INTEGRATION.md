# ayeT-Studios rewards integration

## Current state

The Supabase project has an active Edge Function named `ayet-rewards` and a database RPC named `apply_ayet_reward`. The RPC credits the user's `FREE` wallet only after the Edge Function validates the ayeT HMAC signature. It records the provider transaction ID as an idempotency key and writes a matching wallet transaction.

The deployed function currently has the required server-side environment variable names:

- `AYET_PUBLISHER_API_KEY` — publisher API key used to verify the HMAC header
- `AYET_OFFERWALL_ADSLOT_ID` — approved offerwall adslot identifier
- `AYET_VIDEO_ADSLOT_ID` — approved rewarded-video adslot identifier

Supabase's built-in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are used server-side. Never expose or copy any of these values into React, `VITE_*`, Git, a public issue, or chat.

The production database already contains `ayet_reward_events` and `apply_ayet_reward`. Keep the database and migration history intact. Before any future schema change, reconcile the live migration named `add_ayet_rewards_integration` with the repository migration directory.

## Callback endpoint

The callback endpoint is:

`https://gsybqmxspsuvtypmhtwr.supabase.co/functions/v1/ayet-rewards`

Configure the main Conversion Callback URL in the ayeT publisher dashboard using the following parameters:

```text
https://gsybqmxspsuvtypmhtwr.supabase.co/functions/v1/ayet-rewards?transaction_id={transaction_id}&external_identifier={external_identifier}&adslot_id={adslot_id}&currency_amount={currency_amount}&payout_usd={payout_usd}&callback_type={callback_type}&is_chargeback={is_chargeback}&offer_name={offer_name}
```

The `external_identifier` must be the authenticated CASH ZONE user's Supabase Auth UUID. It must not be a username, Telegram handle, sequential ID, or email address.

The callback must include the provider's `X-Ayetstudios-Security-Hash` request header. The server verifies the SHA-256 HMAC over alphabetically sorted request parameters using `AYET_PUBLISHER_API_KEY`.

## Callback handling rules

- Only paid `conversion` and `chargeback` callbacks may affect the wallet.
- Optional, installation, IAP, and IAA callbacks are acknowledged with HTTP 200 and ignored.
- This is important because ayeT can send optional and conversion callbacks for the same event using the same `transaction_id`. Recording an unpaid optional callback first would otherwise consume the unique idempotency key and suppress the later paid conversion.
- Duplicate paid callbacks are safe: the database RPC uses the provider transaction ID as a unique key.
- Chargebacks use a separate provider transaction ID (ayeT prefixes it with `r-`) and are recorded as negative wallet adjustments, without allowing the FREE balance to become negative.
- A click, browser redirect, JavaScript event, or return-to-app URL must never credit a wallet.
- Provider errors that may be retried return a non-200 response; successfully handled and intentionally ignored callbacks return HTTP 200.

## Before activating a placement

1. Obtain publisher approval and the actual offerwall and rewarded-video adslot IDs from ayeT.
2. Add the three ayeT environment variables above as Supabase Edge Function secrets. Do not send their values through chat or commit them.
3. Configure the Conversion Callback URL above in the matching placement.
4. Do not configure Optional, Installation, IAP, or IAA callbacks as reward callbacks.
5. Confirm the provider's `external_identifier` mapping uses the user's Supabase UUID.
6. Run ayeT's test callback and verify: valid signature accepted, invalid signature rejected, duplicate conversion not credited twice, chargeback handled, and optional callback ignored.
7. Only then enable the placement in the CASH ZONE interface.

## Remaining integration work

The callback receiver is not the offerwall user interface or offer-feed API. CASH ZONE still needs an approved ayeT placement and its correct hosted/offer-feed launch method integrated into the frontend. The frontend must obtain the authenticated user's UUID from Supabase and pass it as `external_identifier` through the provider-approved launch flow. Do not expose the publisher API key to the browser.

The callback integration does not guarantee instant publisher payouts. Publisher payment terms and thresholds must be confirmed in the ayeT dashboard/contract before CASH ZONE promises withdrawal timing to users.
