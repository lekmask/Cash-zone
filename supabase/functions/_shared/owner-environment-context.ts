export type OwnerEnvironmentContext = {
  report: string;
  snapshot_id: string | null;
  schema_fingerprint: string | null;
  specialist_count: number | null;
};

export async function fetchOwnerEnvironmentContext(supabaseUrl: string, ingestKey: string | undefined, fetchImpl: typeof fetch = fetch): Promise<OwnerEnvironmentContext> {
  if (!ingestKey?.trim()) throw new Error('RUNTIME_INSPECTOR_KEY_MISSING');
  const baseUrl = supabaseUrl.endsWith('/') ? supabaseUrl.slice(0, -1) : supabaseUrl;
  const response = await fetchImpl(`${baseUrl}/functions/v1/owner-architecture-inspector`, {
    method: 'POST',
    headers: { 'x-owner-inspector-key': ingestKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ trigger_source: 'queue_worker' }),
    signal: AbortSignal.timeout(35000),
  });
  if (!response.ok) throw new Error(`RUNTIME_INSPECTOR_FAILED_${response.status}`);
  const payload = await response.json();
  if (typeof payload?.report !== 'string' || !payload.report.trim()) throw new Error('RUNTIME_INSPECTOR_REPORT_INVALID');
  return {
    report: payload.report.slice(0, 16000),
    snapshot_id: typeof payload.snapshot_id === 'string' ? payload.snapshot_id : null,
    schema_fingerprint: typeof payload.schema_fingerprint === 'string' ? payload.schema_fingerprint : null,
    specialist_count: Number.isInteger(payload.specialist_count) ? payload.specialist_count : null,
  };
}