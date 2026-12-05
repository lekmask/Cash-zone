import { fetchOwnerEnvironmentContext } from "./owner-environment-context.ts";

Deno.test("environment context returns bounded inspector evidence and snapshot metadata", async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requestUrl = String(input); requestInit = init;
    return Response.json({ report: 'Verified environment report', snapshot_id: 'snapshot-123', schema_fingerprint: 'sha256:abc', specialist_count: 7 });
  }) as typeof fetch;
  const result = await fetchOwnerEnvironmentContext('https://example.supabase.co/', 'test-ingest-key', mockFetch);
  if (requestUrl !== 'https://example.supabase.co/functions/v1/owner-architecture-inspector') throw new Error('incorrect inspector URL');
  if (requestInit?.method !== 'POST') throw new Error('inspector request must use POST');
  if (new Headers(requestInit?.headers).get('x-owner-inspector-key') !== 'test-ingest-key') throw new Error('ingest key header missing');
  if (result.report !== 'Verified environment report' || result.snapshot_id !== 'snapshot-123') throw new Error('context metadata was not preserved');
});

Deno.test("environment context fails closed when the ingest key is missing", async () => {
  try { await fetchOwnerEnvironmentContext('https://example.supabase.co', undefined, fetch); throw new Error('missing key accepted'); }
  catch (error) { if (!(error instanceof Error) || error.message !== 'RUNTIME_INSPECTOR_KEY_MISSING') throw error; }
});

Deno.test("environment context rejects incomplete inspector reports", async () => {
  const mockFetch = (async () => Response.json({ report: '  ' })) as typeof fetch;
  try { await fetchOwnerEnvironmentContext('https://example.supabase.co', 'test-key', mockFetch); throw new Error('empty report accepted'); }
  catch (error) { if (!(error instanceof Error) || error.message !== 'RUNTIME_INSPECTOR_REPORT_INVALID') throw error; }
});