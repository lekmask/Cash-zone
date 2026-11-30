import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const directory = path.resolve("supabase/migrations");
const files = (await readdir(directory))
  .filter((file) => /^\d+_.+\.sql$/.test(file))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

const setupParts = [
  "-- Cash Zone initial database setup",
  "-- Run once in Supabase Dashboard > SQL Editor on an empty project schema.",
  "-- The transaction ensures a failed migration leaves no partial schema.",
  "begin;",
  "create schema if not exists supabase_migrations;",
  `create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);`,
  "",
];

const parts = [
  "-- Cash Zone migration bundle",
  "-- Run this entire file once in Supabase Dashboard > SQL Editor",
  "",
];

for (const file of files) {
  const sql = await readFile(path.join(directory, file), "utf8");
  const [, version, name] = file.match(/^(\d+)_(.+)\.sql$/);
  const header = `-- ===== ${file} =====`;
  parts.push(header);
  parts.push(sql);
  parts.push("");

  setupParts.push(header, sql);
  setupParts.push(
    `insert into supabase_migrations.schema_migrations (version, name)
values ('${version}', '${name}')`,
    "on conflict (version) do nothing;",
    "",
  );
}

await mkdir(path.resolve("supabase/.temp"), { recursive: true });
const output = path.resolve("supabase/.temp/all-migrations.sql");
const migrationSql = parts.join("\n");
await writeFile(output, migrationSql);

const repairOutput = path.resolve("supabase/.temp/reparation-supabase.sql");
await writeFile(repairOutput, [...setupParts, "commit;", ""].join("\n"));

const setupOutput = path.resolve("supabase/setup.sql");
await writeFile(setupOutput, [...setupParts, "commit;", ""].join("\n"));

console.log(output);
console.log(repairOutput);
console.log(setupOutput);
