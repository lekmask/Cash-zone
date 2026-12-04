/**
 * CASH ZONE AI provider cost guard.
 *
 * Paid model calls are opt-in only. Until the free Cloudflare adapter is
 * deployed and validated for each endpoint, every AI function fails closed
 * unless an operator explicitly sets AI_ALLOW_PAID_PROVIDER=true.
 *
 * This flag is a server-side Supabase Edge Function secret only. Never expose
 * it through Vite, client code, logs, or request payloads.
 */
export function paidAiProviderAllowed(): boolean {
  return Deno.env.get("AI_ALLOW_PAID_PROVIDER") === "true";
}
