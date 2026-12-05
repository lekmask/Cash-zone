import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { S3Client } from "npm:@aws-sdk/client-s3";
import {
  BLOMP_S3_ENDPOINT,
  BLOMP_S3_REGION,
  isValidBlompCredentials,
  type BlompNamespace
} from "./blomp-account-security.ts";

export type ResolvedBlompAccount = {
  id: string;
  bucket: string;
  endpoint: string;
  region: string;
  client: S3Client;
};

export async function resolveBlompStorageAccount(
  admin: SupabaseClient,
  ownerId: string,
  namespace: BlompNamespace,
  requestedAccountId?: string
): Promise<ResolvedBlompAccount> {
  let accountId = requestedAccountId || "";
  if (!accountId) {
    const { data: route, error: routeError } = await admin.from("memory_storage_routes")
      .select("storage_account_id")
      .eq("owner_id", ownerId)
      .eq("namespace", namespace)
      .eq("is_primary", true)
      .maybeSingle();
    if (routeError || !route?.storage_account_id) throw new Error("BLOMP_ROUTE_NOT_CONFIGURED");
    accountId = route.storage_account_id;
  }

  const { data: account, error: accountError } = await admin.from("memory_storage_accounts")
    .select("id,bucket,endpoint,region,vault_secret_id,status")
    .eq("id", accountId)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (accountError || !account || account.status !== "ACTIVE" || !account.vault_secret_id) {
    throw new Error("BLOMP_ACCOUNT_UNAVAILABLE");
  }

  const { data: rawCredentials, error: secretError } = await admin.rpc("owner_read_blomp_secret", {
    p_secret_id: account.vault_secret_id
  });
  if (secretError || typeof rawCredentials !== "string") throw new Error("BLOMP_SECRET_UNAVAILABLE");

  let credentials: unknown;
  try { credentials = JSON.parse(rawCredentials); } catch { throw new Error("BLOMP_SECRET_INVALID"); }
  if (!credentials || typeof credentials !== "object") throw new Error("BLOMP_SECRET_INVALID");
  const values = credentials as Record<string, unknown>;
  if (!isValidBlompCredentials(values.accessKeyId, values.secretAccessKey)) {
    throw new Error("BLOMP_SECRET_INVALID");
  }

  return {
    id: account.id,
    bucket: account.bucket,
    endpoint: account.endpoint || BLOMP_S3_ENDPOINT,
    region: account.region || BLOMP_S3_REGION,
    client: new S3Client({
      region: account.region || BLOMP_S3_REGION,
      endpoint: account.endpoint || BLOMP_S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: values.accessKeyId as string,
        secretAccessKey: values.secretAccessKey as string
      }
    })
  };
}
