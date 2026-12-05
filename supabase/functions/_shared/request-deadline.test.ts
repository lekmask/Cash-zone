import { withRequestDeadline } from "./request-deadline.ts";

Deno.test("bounded fetch forwards a combined total and per-request deadline", async () => {
  let receivedSignal: AbortSignal | null = null;
  const mockFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    receivedSignal = init?.signal as AbortSignal;
    return new Response("ok");
  }) as typeof fetch;
  const total = AbortSignal.timeout(5000);
  const response = await withRequestDeadline(mockFetch, total, 4000)("https://unit.test");
  if (response.status !== 200 || !receivedSignal) throw new Error("bounded fetch did not complete");
  if (receivedSignal === total) throw new Error("total signal was not combined with a per-request signal");
});

Deno.test("bounded fetch preserves a caller cancellation signal", async () => {
  const caller = new AbortController();
  caller.abort();
  const mockFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (!init?.signal?.aborted) throw new Error("caller cancellation was lost");
    throw new DOMException("Aborted", "AbortError");
  }) as typeof fetch;
  try {
    await withRequestDeadline(mockFetch, AbortSignal.timeout(5000), 4000)("https://unit.test", { signal: caller.signal });
    throw new Error("expected cancellation");
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== "AbortError") throw error;
  }
});
