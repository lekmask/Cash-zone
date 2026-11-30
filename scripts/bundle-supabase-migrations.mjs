import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const directory = path.resolve("supabase/migrations");
const files = (await readdir(directory))
  .filter((file) => /^\d+.*\.sql$/.test(file))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

const parts = [
  "-- Cash Zone migration bundle",
  "-- Run this entire file once in Supabase Dashboard > SQL Editor",
  "",
];

for (const file of files) {
  parts.push(`-- ===== ${file} =====`);
  parts.push(await readFile(path.join(directory, file), "utf8"));
  parts.push("");
}

await mkdir(path.resolve("supabase/.temp"), { recursive: true });
const output = path.resolve("supabase/.temp/all-migrations.sql");
await writeFile(output, parts.join("\n"));
console.log(output);
