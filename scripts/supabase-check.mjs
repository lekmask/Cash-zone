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
const key = env.VITE_SUPABASE_ANON_KEY;
if (!url || !key || url.includes("your-project") || key.includes("your_")) {
  console.error("Supabase public configuration is missing or still uses placeholders.");
  process.exit(1);
}

const projectRef = new URL(url).hostname.split(".")[0];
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
    const response = await fetch(`${url}/rest/v1/${table}?select=*&limit=0`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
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
  else if (response.status === 401) {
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
  console.error("One or more app tables are missing; apply the Supabase migrations.");
  process.exit(2);
}
if (missingPrivileges) {
  console.error(
    "Supabase is reachable, but API table privileges are missing. Apply migration 015_api_role_grants.sql."
  );
  process.exit(3);
}
if (requestFailed) process.exit(1);
console.log("All app tables are reachable without fetching user records.");
