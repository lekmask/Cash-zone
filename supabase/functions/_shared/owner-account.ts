type OwnerRpcClient = {
  rpc: (name: string) => PromiseLike<{ data: unknown; error: unknown }>;
};

/**
 * Resolve the authenticated member to the canonical CASH ZONE OWNER workspace.
 * The database function returns a UUID only for a mapped OWNER identity with AAL2.
 */
export async function resolveOwnerAccountId(client: OwnerRpcClient): Promise<string | null> {
  try {
    const { data, error } = await client.rpc("current_owner_account_id");
    if (error || typeof data !== "string" || !data) return null;
    return data;
  } catch {
    return null;
  }
}
