/**
 * CASH ZONE provider/adapter registry.
 *
 * Metadata only: this module never stores credentials, performs network calls,
 * or claims a provider is connected. Runtime activation must be separately
 * approved and backed by server-side secrets and contract tests.
 */
export const ADMISSION_STATES = Object.freeze([
  "DISCOVERED", "REVIEWED", "CONNECTION_REQUESTED", "CONNECTED",
  "CONTRACT_TESTED", "OWNER_VALIDATED", "PUBLISHED", "BLOCKED", "SUSPENDED"
]);

export const PROVIDERS = Object.freeze({
  supabase: Object.freeze({ category: "database", storage: false, credentialLocation: "server_secret", admission: "DISCOVERED" }),
  blomp: Object.freeze({ category: "memory_storage", protocolRequired: "FTP_OR_SFTP", storage: true, credentialLocation: "server_secret", admission: "DISCOVERED" }),
  cloudflare: Object.freeze({ category: "compute_gateway", credentialLocation: "server_secret", admission: "DISCOVERED" }),
  github: Object.freeze({ category: "source_control", credentialLocation: "server_secret", admission: "DISCOVERED" }),
  telegram: Object.freeze({ category: "messaging", credentialLocation: "server_secret", admission: "DISCOVERED" }),
  groq: Object.freeze({ category: "ai", credentialLocation: "server_secret", admission: "DISCOVERED" }),
  openrouter: Object.freeze({ category: "ai", credentialLocation: "server_secret", admission: "DISCOVERED" }),
  openai: Object.freeze({ category: "ai", credentialLocation: "server_secret", admission: "DISCOVERED" }),
  anthropic: Object.freeze({ category: "ai", credentialLocation: "server_secret", admission: "DISCOVERED" }),
  stripe: Object.freeze({ category: "payments", credentialLocation: "server_secret", admission: "DISCOVERED" }),
  posthog: Object.freeze({ category: "analytics", credentialLocation: "server_secret", admission: "DISCOVERED" }),
  ollama: Object.freeze({ category: "ai_self_hosted", credentialLocation: "server_secret", admission: "DISCOVERED" })
});

const ADAPTERS = Object.freeze({
  "ai-provider-router": Object.freeze({
    providerIds: Object.freeze(["groq", "openrouter", "cloudflare", "ollama"]),
    operations: Object.freeze(["ai.generate"]),
    capabilities: Object.freeze(["read"]),
    implementation: "supabase/functions/_shared/ai-provider.js",
    admission: "REVIEWED"
  }),
  "github-readonly-runtime": Object.freeze({
    providerIds: Object.freeze(["github"]),
    operations: Object.freeze(["github.list_workflows", "github.list_pull_requests", "github.list_releases", "github.list_security_alerts", "github.list_migrations"]),
    capabilities: Object.freeze(["read"]),
    implementation: "supabase/functions/owner-agent-runtime/index.ts",
    admission: "REVIEWED"
  })
});

export function listProviders() {
  return Object.entries(PROVIDERS).map(([providerId, metadata]) => ({ providerId, ...metadata }));
}

export function listAdapters() {
  return Object.entries(ADAPTERS).map(([adapterId, metadata]) => ({ adapterId, ...metadata }));
}

export function resolveAdapterInvocation({ adapterId, providerId, operation, capability }) {
  const adapter = ADAPTERS[adapterId];
  if (!adapter) return { allowed: false, reason: "ADAPTER_NOT_REGISTERED" };
  if (!adapter.providerIds.includes(providerId)) return { allowed: false, reason: "PROVIDER_NOT_BOUND_TO_ADAPTER" };
  if (!adapter.operations.includes(operation)) return { allowed: false, reason: "OPERATION_NOT_ALLOWLISTED" };
  if (!adapter.capabilities.includes(capability)) return { allowed: false, reason: "CAPABILITY_NOT_GRANTED" };
  if (adapter.admission !== "REVIEWED" && adapter.admission !== "CONTRACT_TESTED" && adapter.admission !== "OWNER_VALIDATED" && adapter.admission !== "PUBLISHED") {
    return { allowed: false, reason: "ADAPTER_NOT_ADMITTED" };
  }
  return { allowed: true, implementation: adapter.implementation };
}
