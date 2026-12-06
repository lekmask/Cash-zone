import { createClient } from "@supabase/supabase-js";

const ALLOWED_HOSTS = new Set(["127.0.0.1", "localhost"]);
const ALLOWED_PORT = "54321";

export function assertLocalAuthTarget(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new Error("CASH_ZONE_LOCAL_AUTH_URL is required.");
  }
  let url;
  try { url = new URL(rawUrl); } catch { throw new Error("Local Auth URL is invalid."); }
  if (
    url.protocol !== "http:" ||
    !ALLOWED_HOSTS.has(url.hostname) ||
    url.port !== ALLOWED_PORT ||
    url.username || url.password ||
    url.search || url.hash ||
    (url.pathname !== "" && url.pathname !== "/")
  ) {
    throw new Error("Blocked: Auth target must be exactly http://127.0.0.1:54321 or http://localhost:54321.");
  }
  return url.origin;
}

export function assertPublicLocalKey(key) {
  if (typeof key !== "string" || !key.trim()) throw new Error("CASH_ZONE_LOCAL_AUTH_ANON_KEY is required.");
  const value = key.trim();
  if (/service_role|sb_secret_|secret|placeholder|your_/i.test(value)) {
    throw new Error("Blocked: secret or placeholder key is not permitted.");
  }
  const parts = value.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
      if (payload.role !== "anon") throw new Error("Blocked: JWT key must have role anon.");
    } catch (error) {
      if (String(error?.message).includes("Blocked:")) throw error;
      throw new Error("Blocked: key is not a valid local anon JWT.");
    }
  } else if (!value.startsWith("sb_publishable_")) {
    throw new Error("Blocked: expected a local anon JWT or publishable key.");
  }
  return value;
}

export function createLocalAuthClient(env = process.env) {
  if (env.CASH_ZONE_ENABLE_LOCAL_AUTH_CLIENT !== "true") {
    throw new Error("Local Auth client is disabled. Set CASH_ZONE_ENABLE_LOCAL_AUTH_CLIENT=true only for the isolated local recipe.");
  }
  const url = assertLocalAuthTarget(env.CASH_ZONE_LOCAL_AUTH_URL);
  const key = assertPublicLocalKey(env.CASH_ZONE_LOCAL_AUTH_ANON_KEY);
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
  });
}
