/**
 * Shared server-side permission gate for CASH ZONE agent runtimes.
 *
 * Call before EVERY tool, API, memory, file, message, deployment or billing action.
 * Pass only a service-role Supabase client created inside a trusted Edge Function.
 * Never import this helper into browser code or expose the service-role key.
 */
export async function requireAgentPermission(
  admin: { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message?: string } | null }> },
  ownerId: string,
  agentKey: string,
  permissionCode: string
): Promise<void> {
  const { data, error } = await admin.rpc("owner_can_agent_perform", {
    p_owner_id: ownerId,
    p_agent_key: agentKey,
    p_permission_code: permissionCode
  });
  if (error) {
    console.error("Agent permission lookup failed; action blocked.");
    throw new Error("AGENT_PERMISSION_CHECK_UNAVAILABLE");
  }
  if (data !== true) throw new Error("AGENT_PERMISSION_DENIED");
}
