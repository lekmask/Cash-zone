// Bounds outbound Supabase client requests by both a per-request timeout and
// the total lifetime budget of the Edge Function invocation.
export function withRequestDeadline(
  fetchImpl: typeof fetch,
  totalSignal: AbortSignal,
  perRequestMs = 10000,
): typeof fetch {
  return (input: RequestInfo | URL, init?: RequestInit) => {
    const signals = [totalSignal, AbortSignal.timeout(perRequestMs)];
    if (init?.signal) signals.push(init.signal);
    return fetchImpl(input, {
      ...init,
      signal: AbortSignal.any(signals),
    });
  };
}
