import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
const encoder = new TextEncoder();
const toHex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function hmacSha256(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

function safeEqual(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  const publisherKey = Deno.env.get("AYET_PUBLISHER_API_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!publisherKey || !supabaseUrl || !serviceKey) {
    return json({ error: "AYET_REWARDS_NOT_CONFIGURED" }, 503);
  }

  try {
    const url = new URL(req.url);
    const entries = [...url.searchParams.entries()];
    if (new Set(entries.map(([key]) => key)).size !== entries.length) {
      return json({ error: "DUPLICATE_PARAMETERS" }, 400);
    }

    // ayeT signs the alphabetically sorted request parameters, not the URL or headers.
    const canonical = new URLSearchParams(
      entries.sort(([a], [b]) => a.localeCompare(b)),
    ).toString();
    const received = req.headers.get("X-Ayetstudios-Security-Hash") || "";
    const expected = await hmacSha256(publisherKey, canonical);
    if (!safeEqual(received.toLowerCase(), expected.toLowerCase())) {
      return json({ error: "INVALID_SIGNATURE" }, 401);
    }

    const p = url.searchParams;
    const transactionId = p.get("transaction_id") || "";
    const externalIdentifier =
      p.get("external_identifier") || p.get("sub_id") || "";
    const adslotId = p.get("adslot_id") || "";
    const isChargeback = p.get("is_chargeback") === "1";
    const callbackType = isChargeback
      ? "chargeback"
      : p.get("callback_type") || "conversion";

    // ayeT can send optional/installation/IAP/IAA callbacks sharing the same
    // transaction_id as the paid conversion. Acknowledge them without inserting
    // them into ayet_reward_events, whose transaction_id is the idempotency key.
    // Otherwise an unpaid callback could consume the key and suppress the reward.
    if (callbackType !== "conversion" && callbackType !== "chargeback") {
      return json({ ok: true, ignored: true, callback_type: callbackType });
    }

    const videoSlot = Deno.env.get("AYET_VIDEO_ADSLOT_ID") || "";
    const offerwallSlot = Deno.env.get("AYET_OFFERWALL_ADSLOT_ID") || "";
    const source =
      adslotId && videoSlot && adslotId === videoSlot
        ? "rewarded_video"
        : adslotId && offerwallSlot && adslotId === offerwallSlot
          ? "offerwall"
          : null;

    if (!source) return json({ error: "UNKNOWN_ADSLOT" }, 403);
    if (
      !isUuid(externalIdentifier) ||
      transactionId.length < 8 ||
      transactionId.length > 200
    ) {
      return json({ error: "INVALID_CALLBACK_DATA" }, 400);
    }

    let amount = Number(p.get("currency_amount") || 0);
    const payoutUsd = p.has("payout_usd")
      ? Number(p.get("payout_usd"))
      : null;
    if (!Number.isFinite(amount) || Math.abs(amount) > 1_000_000) {
      return json({ error: "INVALID_AMOUNT" }, 400);
    }
    if (
      payoutUsd !== null &&
      (!Number.isFinite(payoutUsd) || Math.abs(payoutUsd) > 1_000_000)
    ) {
      return json({ error: "INVALID_PAYOUT" }, 400);
    }

    if (callbackType === "chargeback") amount = -Math.abs(amount);
    else if (amount < 0) return json({ error: "NEGATIVE_REWARD" }, 400);

    const service = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });
    const { data, error } = await service.rpc("apply_ayet_reward", {
      p_transaction_id: transactionId,
      p_user_id: externalIdentifier,
      p_source: source,
      p_callback_type: callbackType,
      p_amount: amount,
      p_payout_usd: payoutUsd,
      p_adslot_id: adslotId,
      p_offer_name: p.get("offer_name"),
      p_payload: Object.fromEntries(entries),
    });

    if (error) {
      console.error("apply_ayet_reward failed", error.message);
      return json({ error: "REWARD_PROCESSING_FAILED" }, 500);
    }
    return json({ ok: true, result: data });
  } catch (error) {
    console.error("ayeT postback error", error);
    return json({ error: "INVALID_CALLBACK" }, 400);
  }
});
