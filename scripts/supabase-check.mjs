import { readFile } from "node:fs/promises";

const env = {};
try {
  const text = await readFile(".env.local", "utf8");
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const separator = line.indexOf("=");
    env[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }
} catch {
  console.error("Missing .env.local");
  process.exit(1);
}

const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;
const isValidUrl = value => {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" &&
      parsed.hostname.endsWith(".supabase.co") &&
      !parsed.hostname.includes("your-project");
  } catch {
    return false;
  }
};
const isSafePublicKey = value => {
  if (typeof value !== "string" || !value.trim()) return false;
  const candidate = value.trim();
  if (/placeholder|your_|service_role|sb_secret_/i.test(candidate)) return false;
  if (candidate.split(".").length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(candidate.split(".")[1], "base64url").toString("utf8"));
      if (payload.role === "service_role") return false;
    } catch {
      return false;
    }
  }
  return true;
};

if (!isValidUrl(url) || !isSafePublicKey(key)) {
  console.error("Supabase public configuration is missing, invalid, or still uses placeholders.");
  process.exit(1);
}

const normalizedUrl = url.trim().replace(/\/+$/, "");
const normalizedKey = key.trim();
const projectRef = new URL(normalizedUrl).hostname.split(".")[0];
console.log(`Project ref: ${projectRef}`);

const tables = [
  "profiles",
  "wallets",
  "transactions",
  "missions",
  "mission_completions",
  "wheel_configurations",
  "wheel_rewards",
  "withdrawals",
  "owner_bonuses",
  "owner_agent_tasks",
  "gift_catalogs",
  "gift_cards",
  "gift_orders",
  "advertisements",
  "ad_views",
  "poker_tables",
  "compliance_settings",
  "notifications",
];

const results = await Promise.all(
  tables.map(async (table) => {
    const response = await fetch(`${normalizedUrl}/rest/v1/${table}?select=*&limit=0`, {
      headers: {
        apikey: normalizedKey,
        Authorization: `Bearer ${normalizedKey}`,
      },
    });
    return { table, response };
  })
);

let missingTable = false;
let missingPrivileges = false;
let requestFailed = false;

for (const { table, response } of results) {
  console.log(`${table}: HTTP ${response.status}`);
  if (response.status === 404) missingTable = true;
  else if (response.status === 401 || response.status === 403) {
    const body = await response.text();
    if (body.includes("permission denied for table")) missingPrivileges = true;
    else {
      console.error(body);
      requestFailed = true;
    }
  } else if (!response.ok) {
    console.error(await response.text());
    requestFailed = true;
  }
}

if (missingTable) {
  console.error("One or more app tables are missing; inspect the schema and migration history before proposing a change.");
  process.exit(2);
}
if (missingPrivileges) {
  console.error(
    "Supabase is reachable, but API table privileges are missing. Review the specific table grants, RLS policies, and reconciled migration history; do not apply or replay a migration automatically."
  );
  process.exit(3);
}
if (requestFailed) process.exit(1);
console.log("All app tables are reachable without fetching user records.");
