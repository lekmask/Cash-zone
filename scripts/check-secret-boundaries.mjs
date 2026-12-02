import { execFileSync } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0").filter(Boolean);
const failures = [];
const forbiddenVite = /\bVITE_[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PRIVATE|SERVICE_ROLE|CLIENT_SECRET|WEBHOOK|OPENAI|TELEGRAM|AYET|STRIPE|PAYMENT|CLOUDFLARE_API)\b/g;

for (const file of files) {
  const name = basename(file);
  if (/^\.env(?:\.|$)/.test(name) && !/^\.env\.(?:example|template)$/.test(name)) {
    failures.push(file + ": fichier .env réel suivi par Git");
    continue;
  }
  if (name === ".dev.vars" || name.startsWith(".dev.vars." ) && !name.endsWith(".example")) {
    failures.push(file + ": fichier de secrets Worker suivi par Git");
    continue;
  }
  try {
    const info = await stat(file);
    if (!info.isFile() || info.size > 1024 * 1024) continue;
    const content = await readFile(file, "utf8");
    if (content.includes("\0")) continue;
    const matches = [...content.matchAll(forbiddenVite)].map(match => match[0]);
    for (const variable of [...new Set(matches)]) {
      failures.push(file + ": variable sensible exposée au bundle client (" + variable + ")");
    }
  } catch {
    // Ignore files that disappear between git ls-files and inspection.
  }
}

if (failures.length) {
  console.error("Contrôle des frontières de secrets échoué :");
  for (const failure of failures) console.error(" - " + failure);
  process.exitCode = 1;
} else {
  console.log("Contrôle des frontières de secrets réussi : aucun fichier de secrets suivi et aucune variable sensible VITE_* détectée.");
}
