import { fetchOwnerEnvironmentContext } from "./owner-environment-context.ts";
Deno.test("loads the global inspector report and metadata", async () => {
  let url = ''; let init: RequestInit | undefined;
  const mock = (async (input: RequestInfo | URL, options?: RequestInit) => { url=String(input); init=options; return Response.json({report:'Verified environment report',snapshot_id:'snapshot-123',schema_fingerprint:'sha256:abc',specialist_count:7}); }) as typeof fetch;
  const result = await fetchOwnerEnvironmentContext('https://example.supabase.co/','test-key',mock);
  if(url!=='https://example.supabase.co/functions/v1/owner-architecture-inspector') throw new Error('bad URL');
  if(init?.method!=='POST' || new Headers(init.headers).get('x-owner-inspector-key')!=='test-key') throw new Error('bad request contract');
  if(result.report!=='Verified environment report' || result.snapshot_id!=='snapshot-123') throw new Error('context metadata missing');
});
Deno.test("fails closed when the ingest key is missing", async () => {
  try { await fetchOwnerEnvironmentContext('https://example.supabase.co',undefined,fetch); throw new Error('missing key accepted'); }
  catch(error) { if(!(error instanceof Error)||error.message!=='RUNTIME_INSPECTOR_KEY_MISSING') throw error; }
});
Deno.test("rejects an empty inspector report", async () => {
  const mock=(async()=>Response.json({report:'  '})) as typeof fetch;
  try { await fetchOwnerEnvironmentContext('https://example.supabase.co','test-key',mock); throw new Error('empty report accepted'); }
  catch(error) { if(!(error instanceof Error)||error.message!=='RUNTIME_INSPECTOR_REPORT_INVALID') throw error; }
});