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
const response = await fetch(`${url}/rest/v1/missions?select=id&limit=1`, {
  headers: {
    apikey: key,
    Authorization: `Bearer ${key}`,
  },
});

console.log(`Project ref: ${projectRef}`);
console.log(`Supabase REST status: ${response.status}`);
if (response.status === 404) {
  console.error("The public schema is reachable, but migrations are not installed.");
  process.exit(2);
}
if (response.status === 401) {
  const body = await response.text();
  if (body.includes("permission denied for table")) {
    console.error(
      "Supabase is reachable, but API table privileges are missing. Apply migration 015_api_role_grants.sql."
    );
    process.exit(3);
  }
  console.error(body);
  process.exit(1);
}
if (!response.ok) {
  console.error(await response.text());
  process.exit(1);
}
console.log("The missions table is reachable.");
