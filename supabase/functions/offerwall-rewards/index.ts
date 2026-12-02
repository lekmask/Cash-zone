import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Content-Type": "text/plain; charset=utf-8",
};

function reply(body: string, status = 200) {
  return new Response(body, { status, headers });
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sign(secret: string, message: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function required(params: URLSearchParams, name: string) {
  const values = params.getAll(name);
  if (values.length !== 1) throw new Error("Missing or repeated field: " + name);
  return values[0];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply("OK");
  if (req.method !== "GET" && req.method !== "POST") return reply("Method not allowed", 405);
  try {
    const params = req.method === "GET"
      ? new URL(req.url).searchParams
      : new URLSearchParams(await req.text());

    const userId = required(params, "userId");
    const transactionId = required(params, "transactionId");
    const amountRaw = required(params, "currencyAmount");
    const status = required(params, "status");
    const signature = required(params, "signature").toLowerCase();
    const test = required(params, "test");
    const timestamp = required(params, "timestamp");
    const offerId = required(params, "offerId");
    const offerName = required(params, "offerName");
    const payoutRaw = required(params, "payoutUsd");

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) return reply("Invalid user", 400);
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(transactionId)) return reply("Invalid transaction", 400);
    if (!/^-?\d+(?:\.\d{1,4})?$/.test(amountRaw)) return reply("Invalid amount", 400);
    if (!/^-?\d+(?:\.\d{1,6})?$/.test(payoutRaw)) return reply("Invalid payout", 400);
    if (!/^[a-f0-9]{64}$/.test(signature)) return reply("Invalid signature", 403);
    if (!/^\d{10}$/.test(timestamp) || Number(timestamp) > Math.floor(Date.now() / 1000) + 300) return reply("Invalid timestamp", 400);
    if (status !== "credited" && status !== "reversed") return reply("Invalid status", 400);

    const amount = Number(amountRaw);
    const payoutUsd = Number(payoutRaw);
    if (!Number.isFinite(amount) || Math.abs(amount) > 1000000 || !Number.isFinite(payoutUsd)) return reply("Invalid amount", 400);
    if ((status === "credited" && amount <= 0) || (status === "reversed" && amount >= 0)) return reply("Invalid amount sign", 400);

    const secret = Deno.env.get("OFFERWALL_GG_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!secret || !supabaseUrl || !serviceRoleKey) return reply("Server configuration missing", 500);

    const expected = await sign(secret, userId + ":" + transactionId + ":" + amountRaw);
    if (!constantTimeEqual(expected, signature)) return reply("Invalid signature", 403);
    if (test === "1") return reply("OK");
    if (test !== "0") return reply("Invalid test flag", 400);

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await supabase.rpc("apply_offerwall_reward", {
      p_transaction_id: transactionId,
      p_status: status,
      p_user_id: userId,
      p_currency_amount: amount,
      p_payout_usd: payoutUsd,
      p_offer_id: offerId,
      p_offer_name: offerName,
      p_payload: { provider: "Offerwall.GG", timestamp: timestamp, currency_name: params.get("currencyName") },
    });
    if (error) {
      console.error("Offerwall reward RPC failed", error.message);
      return reply("Reward processing failed", 500);
    }
    return reply(data && data.ok ? "OK" : "Reward not processed", data && data.ok ? 200 : 500);
  } catch (error) {
    console.error("Offerwall callback rejected", error instanceof Error ? error.message : "Unknown error");
    return reply("Invalid callback", 400);
  }
});
