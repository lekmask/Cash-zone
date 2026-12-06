import { createClient } from "npm:@supabase/supabase-js@2";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand
} from "npm:@aws-sdk/client-s3";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { sha256Hex, verifySha256 } from "../_shared/blomp-integrity.ts";
import { decryptBlompPayload, encryptBlompPayload, resolveBlompStorageAccount } from "../_shared/blomp-storage-runtime.ts";
import {
  BLOMP_NAMESPACES,
  BLOMP_S3_ENDPOINT,
  BLOMP_S3_REGION,
  isBlompNamespace,
  isValidBlompBucket,
  isValidBlompCredentials,
  isValidBlompLabel
} from "../_shared/blomp-account-security.ts";

const env = (name: string) => Deno.env.get(name) || "";
const ALLOWED_ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  "https://cash-zone-taupe.vercel.app",
  "https://cash-zone-krs93bangbang-8237.vercel.app",
  "https://web.telegram.org",
  "https://telegram.org"
]);
const cors = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const json = (body: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

async function audit(
  admin: any,
  ownerId: string,
  accountId: string | null,
  action: "ACCOUNT_ADD" | "ACCOUNT_TEST" | "ACCOUNT_DISABLE" | "ROUTE_SET" | "WRITE_POLICY",
  outcome: "SUCCESS" | "FAILURE",
  details: Record<string, string | number | boolean | null> = {}
) {
  const { error } = await admin.from("memory_storage_accounts_audit").insert({
    owner_id: ownerId, storage_account_id: accountId, action, outcome, details
  });
  if (error) console.error("Blomp account audit insert failed.");
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ error: "Origine non autorisée." }, 403, headers);
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, headers);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "Session requise." }, 401, headers);

  const url = env("SUPABASE_URL");
  const publishableKey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !serviceKey) return json({ error: "Configuration serveur incomplète." }, 503, headers);

  const authClient = createClient(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Session invalide." }, 401, headers);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const ownerId = authData.user.id;
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role").eq("id", ownerId).maybeSingle();
  if (profileError) return json({ error: "Vérification OWNER indisponible." }, 503, headers);
  if (profile?.role !== "OWNER") return json({ error: "Accès réservé au compte OWNER." }, 403, headers);
  if (!hasAal2(token)) return json({ code: "OWNER_MFA_REQUIRED", error: "Authentification AAL2 requise." }, 403, headers);

  try {
    const body = await request.json();
    const action = typeof body?.action === "string" ? body.action : "";

    if (action === "list") {
      const accounts: Record<string, unknown>[] = [];
      const pageSize = 500;
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await admin.from("memory_storage_accounts")
          .select("id,label,bucket,endpoint,region,status,last_verified_at,roundtrip_verified_at,created_at,updated_at")
          .eq("owner_id", ownerId).order("created_at", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (error) throw new Error("STORAGE_ACCOUNT_LIST_FAILED");
        accounts.push(...(data || []));
        if (!data || data.length < pageSize) break;
      }
      const routes: Record<string, unknown>[] = [];
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await admin.from("memory_storage_routes")
          .select("namespace,storage_account_id,is_primary,updated_at")
          .eq("owner_id", ownerId).order("namespace")
          .range(offset, offset + pageSize - 1);
        if (error) throw new Error("STORAGE_ROUTE_LIST_FAILED");
        routes.push(...(data || []));
        if (!data || data.length < pageSize) break;
      }
      const { data: settings } = await admin.from("memory_storage_settings")
        .select("writes_enabled,ai_memory_writes_enabled,roundtrip_verified_at")
        .eq("owner_id", ownerId).maybeSingle();
      return json({
        accounts, routes, namespaces: BLOMP_NAMESPACES,
        software_account_limit: null,
        settings: settings || { writes_enabled: false, ai_memory_writes_enabled: false, roundtrip_verified_at: null }
      }, 200, headers);
    }

    if (action === "add") {
      const label = typeof body?.label === "string" ? body.label.trim() : "";
      const bucket = typeof body?.bucket === "string" ? body.bucket.trim() : "";
      const accessKeyId = typeof body?.accessKeyId === "string" ? body.accessKeyId.trim() : "";
      const secretAccessKey = typeof body?.secretAccessKey === "string" ? body.secretAccessKey : "";
      if (!isValidBlompLabel(label) || !isValidBlompBucket(bucket) || !isValidBlompCredentials(accessKeyId, secretAccessKey)) {
        return json({ error: "Nom, bucket ou identifiants Blomp invalides." }, 400, headers);
      }

      const { data: pending, error: insertError } = await admin.from("memory_storage_accounts")
        .insert({ owner_id: ownerId, label, bucket, endpoint: BLOMP_S3_ENDPOINT, region: BLOMP_S3_REGION, status: "PENDING" })
        .select("id").single();
      if (insertError || !pending?.id) {
        return json({ error: "Impossible d'enregistrer ce compte. Vérifie que son nom n'existe pas déjà." }, 409, headers);
      }

      const encryptionKeyBytes = crypto.getRandomValues(new Uint8Array(32));
      const encryptionKey = btoa(String.fromCharCode(...encryptionKeyBytes));
      const secretPayload = JSON.stringify({ accessKeyId, secretAccessKey, encryptionKey });
      const { data: secretId, error: secretError } = await admin.rpc("owner_store_blomp_secret", {
        p_secret: secretPayload,
        p_name: `cash-zone-blomp-${ownerId}-${pending.id}`,
        p_description: `Identifiants chiffrés Blomp CASH ZONE : ${label}`
      });
      if (secretError || typeof secretId !== "string") {
        await admin.from("memory_storage_accounts").update({ status: "ERROR" }).eq("id", pending.id).eq("owner_id", ownerId);
        await audit(admin, ownerId, pending.id, "ACCOUNT_ADD", "FAILURE", { reason: "vault_store_failed" });
        return json({ error: "Le coffre chiffré n'a pas accepté les identifiants. Le compte reste désactivé." }, 503, headers);
      }

      const { data: account, error: activateError } = await admin.from("memory_storage_accounts")
        .update({ vault_secret_id: secretId, status: "PENDING", last_verified_at: null, roundtrip_verified_at: null })
        .eq("id", pending.id).eq("owner_id", ownerId)
        .select("id,label,bucket,endpoint,region,status,last_verified_at,roundtrip_verified_at,created_at").single();
      if (activateError || !account) {
        await admin.from("memory_storage_accounts").update({ status: "ERROR" }).eq("id", pending.id).eq("owner_id", ownerId);
        await audit(admin, ownerId, pending.id, "ACCOUNT_ADD", "FAILURE", { reason: "metadata_activation_failed" });
        return json({ error: "Compte vérifié mais activation des métadonnées incomplète. Réessaie depuis le gestionnaire." }, 503, headers);
      }
      await audit(admin, ownerId, pending.id, "ACCOUNT_ADD", "SUCCESS", { bucket });
      return json({ account, message: "Compte Blomp enregistré dans le coffre chiffré. Lance le test aller-retour avant de l'affecter à un espace." }, 201, headers);
    }

    if (action === "test" || action === "verify-roundtrip" || action === "disable") {
      const accountId = typeof body?.accountId === "string" ? body.accountId : "";
      if (!/^[0-9a-f-]{36}$/i.test(accountId)) return json({ error: "Identifiant de compte invalide." }, 400, headers);
      const { data: account, error: accountError } = await admin.from("memory_storage_accounts")
        .select("id,bucket,vault_secret_id,status").eq("id", accountId).eq("owner_id", ownerId).maybeSingle();
      if (accountError || !account) return json({ error: "Compte Blomp introuvable." }, 404, headers);

      if (action === "disable") {
        const { error: updateError } = await admin.from("memory_storage_accounts")
          .update({ status: "DISABLED", roundtrip_verified_at: null })
          .eq("id", accountId).eq("owner_id", ownerId);
        if (updateError) throw new Error("STORAGE_ACCOUNT_DISABLE_FAILED");
        await admin.from("memory_storage_routes").delete().eq("owner_id", ownerId).eq("storage_account_id", accountId);
        const { error: settingsError } = await admin.from("memory_storage_settings").update({
          writes_enabled: false, ai_memory_writes_enabled: false
        }).eq("owner_id", ownerId);
        if (settingsError) throw new Error("STORAGE_SETTINGS_DISABLE_FAILED");
        await audit(admin, ownerId, accountId, "ACCOUNT_DISABLE", "SUCCESS");
        return json({ ok: true, message: "Compte désactivé. Les fichiers et identifiants chiffrés sont conservés ; le compte devra réussir un nouveau test aller-retour avant réactivation des écritures." }, 200, headers);
      }

      let storageAccount: any = null;
      try {
        storageAccount = await resolveBlompStorageAccount(admin, ownerId, "OWNER", accountId, true);
        if (action === "test") {
          await storageAccount.client.send(new HeadBucketCommand({ Bucket: storageAccount.bucket }));
          const verifiedAt = new Date().toISOString();
          const { error: updateError } = await admin.from("memory_storage_accounts")
            .update({ status: "ACTIVE", last_verified_at: verifiedAt })
            .eq("id", accountId).eq("owner_id", ownerId);
          if (updateError) throw new Error("STORAGE_ACCOUNT_UPDATE_FAILED");
          await audit(admin, ownerId, accountId, "ACCOUNT_TEST", "SUCCESS", { bucket: account.bucket });
          return json({ ok: true, message: "Connexion au bucket Blomp vérifiée." }, 200, headers);
        }

        if (action === "verify-roundtrip") {
          const key = `owner/${ownerId}/health-checks/${crypto.randomUUID()}.txt`;
          const expected = new TextEncoder().encode(`CASH ZONE Blomp encrypted round-trip verification ${crypto.randomUUID()}`);
          const expectedChecksum = await sha256Hex(expected);
          let uploaded = false;
          try {
            const encrypted = await encryptBlompPayload(storageAccount, expected, key);
            await storageAccount.client.send(new PutObjectCommand({
              Bucket: storageAccount.bucket, Key: key, Body: encrypted,
              ContentType: "application/octet-stream", ContentLength: encrypted.byteLength
            }));
            uploaded = true;
            const downloaded = await storageAccount.client.send(new GetObjectCommand({
              Bucket: storageAccount.bucket, Key: key
            }));
            const stored = await downloaded.Body?.transformToByteArray();
            if (!stored) throw new Error("BLOMP_ROUNDTRIP_READ_FAILED");
            const decrypted = await decryptBlompPayload(storageAccount, new Uint8Array(stored), key);
            if (!(await verifySha256(decrypted, expectedChecksum))) {
              throw new Error("BLOMP_ROUNDTRIP_SHA256_MISMATCH");
            }
          } finally {
            if (uploaded) await storageAccount.client.send(new DeleteObjectCommand({
              Bucket: storageAccount.bucket, Key: key
            }));
          }

          const verifiedAt = new Date().toISOString();
          const { error: accountUpdateError } = await admin.from("memory_storage_accounts")
            .update({ status: "ACTIVE", last_verified_at: verifiedAt, roundtrip_verified_at: verifiedAt })
            .eq("id", accountId).eq("owner_id", ownerId);
          if (accountUpdateError) throw new Error("BLOMP_ROUNDTRIP_METADATA_FAILED");
          const { data: existingSettings, error: settingsLookupError } = await admin.from("memory_storage_settings")
            .select("owner_id").eq("owner_id", ownerId).maybeSingle();
          if (settingsLookupError) throw new Error("BLOMP_SETTINGS_LOOKUP_FAILED");
          const settingsWrite = existingSettings
            ? await admin.from("memory_storage_settings").update({ roundtrip_verified_at: verifiedAt, roundtrip_verified_by: ownerId }).eq("owner_id", ownerId)
            : await admin.from("memory_storage_settings").insert({ owner_id: ownerId, roundtrip_verified_at: verifiedAt, roundtrip_verified_by: ownerId });
          if (settingsWrite.error) throw new Error("BLOMP_ROUNDTRIP_SETTINGS_FAILED");
          await audit(admin, ownerId, accountId, "ACCOUNT_TEST", "SUCCESS", { encrypted_roundtrip: true });
          return json({ ok: true, roundtrip_verified_at: verifiedAt, message: "Chiffrement, écriture, lecture, déchiffrement et suppression du fichier témoin vérifiés." }, 200, headers);
        }

        const verifiedAt = new Date().toISOString();
        const { error: updateError } = await admin.from("memory_storage_accounts")
          .update({ status: "ACTIVE", last_verified_at: verifiedAt })
          .eq("id", accountId).eq("owner_id", ownerId);
        if (updateError) throw new Error("STORAGE_ACCOUNT_UPDATE_FAILED");
        await audit(admin, ownerId, accountId, "ACCOUNT_TEST", "SUCCESS", { bucket: account.bucket });
        return json({ ok: true, message: "Connexion Blomp vérifiée." }, 200, headers);
      } catch (testError) {
        await admin.from("memory_storage_accounts").update({
          status: "ERROR", roundtrip_verified_at: null
        }).eq("id", accountId).eq("owner_id", ownerId);
        await admin.from("memory_storage_settings").update({
          writes_enabled: false, ai_memory_writes_enabled: false
        }).eq("owner_id", ownerId);
        await audit(admin, ownerId, accountId, "ACCOUNT_TEST", "FAILURE", { reason: "storage_test_failed" });
        throw testError;
      } finally {
        storageAccount?.client.destroy();
      }
    }

    if (action === "set-route") {
      const accountId = typeof body?.accountId === "string" ? body.accountId : "";
      const namespace = body?.namespace;
      if (!/^[0-9a-f-]{36}$/i.test(accountId) || !isBlompNamespace(namespace)) {
        return json({ error: "Compte ou espace de stockage invalide." }, 400, headers);
      }
      const { error } = await admin.rpc("owner_set_blomp_storage_route", {
        p_owner_id: ownerId, p_namespace: namespace, p_storage_account_id: accountId
      });
      if (error) return json({ error: "Impossible d'affecter ce compte à cet espace. Vérifie qu'il est actif." }, 409, headers);
      await admin.from("memory_storage_settings").update({
        writes_enabled: false, ai_memory_writes_enabled: false
      }).eq("owner_id", ownerId);
      await audit(admin, ownerId, accountId, "ROUTE_SET", "SUCCESS", { namespace });
      return json({ ok: true, namespace, storage_account_id: accountId, writes_disabled_until_revalidation: true }, 200, headers);
    }

    if (action === "set-writes") {
      const writesEnabled = body?.writesEnabled === true;
      const aiMemoryWritesEnabled = body?.aiMemoryWritesEnabled === true;
      if (aiMemoryWritesEnabled && !writesEnabled) return json({ error: "Les écritures mémoire IA exigent les écritures de stockage." }, 400, headers);
      if (writesEnabled) {
        const { data: routes, error: routesError } = await admin.from("memory_storage_routes")
          .select("namespace,storage_account_id").eq("owner_id", ownerId).eq("is_primary", true);
        if (routesError) throw new Error("STORAGE_ROUTE_CHECK_FAILED");
        const routeMap = new Map((routes || []).map((route: { namespace: string; storage_account_id: string }) => [route.namespace, route.storage_account_id]));
        const missing = BLOMP_NAMESPACES.filter(namespace => !routeMap.has(namespace));
        if (missing.length) return json({ error: "Affecte un compte vérifié à chaque espace avant activation.", missing_namespaces: missing }, 409, headers);
        const accountIds = [...new Set((routes || []).map((route: { storage_account_id: string }) => route.storage_account_id))];
        const { data: accounts, error: accountsError } = await admin.from("memory_storage_accounts")
          .select("id,status,roundtrip_verified_at").eq("owner_id", ownerId).in("id", accountIds);
        if (accountsError) throw new Error("STORAGE_ACCOUNT_CHECK_FAILED");
        if ((accounts || []).length !== accountIds.length || (accounts || []).some((account: { status: string; roundtrip_verified_at: string | null }) => account.status !== "ACTIVE" || !account.roundtrip_verified_at)) {
          return json({ error: "Chaque compte affecté doit être actif et avoir réussi le test d'écriture/lecture/aller-retour." }, 409, headers);
        }
        if (aiMemoryWritesEnabled && !routeMap.has("IA_MEMORY")) return json({ error: "Aucun compte n'est affecté à la mémoire IA." }, 409, headers);
      }
      const { data: existingSettings, error: settingsLookupError } = await admin.from("memory_storage_settings")
        .select("owner_id").eq("owner_id", ownerId).maybeSingle();
      if (settingsLookupError) throw new Error("STORAGE_SETTINGS_LOOKUP_FAILED");
      const settingsWrite = existingSettings
        ? await admin.from("memory_storage_settings").update({
            writes_enabled: writesEnabled, ai_memory_writes_enabled: aiMemoryWritesEnabled
          }).eq("owner_id", ownerId)
        : await admin.from("memory_storage_settings").insert({
            owner_id: ownerId, writes_enabled: writesEnabled, ai_memory_writes_enabled: aiMemoryWritesEnabled
          });
      if (settingsWrite.error) throw new Error("STORAGE_SETTINGS_UPDATE_FAILED");
      await audit(admin, ownerId, null, "WRITE_POLICY", "SUCCESS", { writes_enabled: writesEnabled, ai_memory_writes_enabled: aiMemoryWritesEnabled });
      return json({ ok: true, writes_enabled: writesEnabled, ai_memory_writes_enabled: aiMemoryWritesEnabled }, 200, headers);
    }

    return json({ error: "Action inconnue." }, 400, headers);
  } catch (error) {
    console.error("Blomp account manager operation failed.", error instanceof Error ? error.message : "unknown");
    return json({ error: "Opération Blomp impossible. Vérifie la connexion, les droits et la configuration serveur." }, 500, headers);
  }
});
