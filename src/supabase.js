import { createClient } from "@supabase/supabase-js";

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const rawSupabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

function isValidSupabaseUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname.endsWith(".supabase.co") && !url.hostname.includes("your-project");
  } catch { return false; }
}

function isSafePublicKey(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  const key = value.trim();
  if (/placeholder|your_|service_role|sb_secret_/i.test(key)) return false;
  if (key.split(".").length === 3) {
    try {
      const payload = JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (payload.role === "service_role") return false;
    } catch { return false; }
  }
  return true;
}

const supabaseUrl = typeof rawSupabaseUrl === "string" ? rawSupabaseUrl.trim() : "";
const supabaseKey = typeof rawSupabaseKey === "string" ? rawSupabaseKey.trim() : "";
export const supabaseConfigured = isValidSupabaseUrl(supabaseUrl) && isSafePublicKey(supabaseKey);
export const supabase = supabaseConfigured ? createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    // Supabase Auth passkeys are experimental; keep password and TOTP fallback.
    experimental: { passkey: true }
  }
}) : null;
