import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const directory = path.resolve("supabase/migrations");
const allSqlFiles = (await readdir(directory))
  .filter((file) => file.endsWith(".sql"))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

// Supabase migration versions must be 14-digit timestamps. Short legacy
// prefixes can be interpreted as new migrations and replay already-live DDL.
const invalidFiles = allSqlFiles.filter((file) => !/^\d{14}_[a-z0-9_]+\.sql$/i.test(file));
const versions = allSqlFiles.map((file) => file.match(/^(\d{14})_/i)?.[1]).filter(Boolean);
const duplicateVersions = versions.filter((version, index) => versions.indexOf(version) !== index);

if (invalidFiles.length || duplicateVersions.length) {
  console.error("BLOCKED: migration bundle was not generated.");
  if (invalidFiles.length) {
    console.error("Files without a 14-digit Supabase migration version:");
    for (const file of invalidFiles) console.error(` - ${file}`);
  }
  if (duplicateVersions.length) {
    console.error("Duplicate migration versions:");
    for (const version of [...new Set(duplicateVersions)]) console.error(` - ${version}`);
  }
  console.error("Reconcile local filenames against the live migration history before bundling.");
  process.exit(2);
}

const setupRequested = process.env.CASH_ZONE_ALLOW_EMPTY_PROJECT_SETUP === "true";
const parts = [
  "-- CASH ZONE migration source bundle (not an instruction to replay on production)",
  "",
];

for (const file of allSqlFiles) {
  const sql = await readFile(path.join(directory, file), "utf8");
  parts.push(`-- ===== ${file} =====`, sql, "");
}

await mkdir(path.resolve("supabase/.temp"), { recursive: true });
const output = path.resolve("supabase/.temp/all-migrations.sql");
await writeFile(output, parts.join("\n"));
console.log(`Migration source bundle: ${output}`);

if (!setupRequested) {
  console.log("Empty-project setup SQL was not generated. Set CASH_ZONE_ALLOW_EMPTY_PROJECT_SETUP=true only for a new, empty Supabase project.");
  process.exit(0);
}

const setupParts = [
  "-- CASH ZONE INITIAL SETUP — EMPTY SUPABASE PROJECT ONLY.",
  "-- This script intentionally aborts if migration history or public app tables exist.",
  "begin;",
  "create schema if not exists supabase_migrations;",
  `create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);`,
  "do $$",
  "begin",
  "  if exists (select 1 from supabase_migrations.schema_migrations) then",
  "    raise exception 'CASH ZONE setup blocked: migration history is not empty';",
  "  end if;",
  "  if exists (select 1 from pg_tables where schemaname = 'public' and tablename <> 'spatial_ref_sys') then",
  "    raise exception 'CASH ZONE setup blocked: public schema already contains tables';",
  "  end if;",
  "end;",
  "$$;",
  "",
];

for (const file of allSqlFiles) {
  const sql = await readFile(path.join(directory, file), "utf8");
  const [, version, name] = file.match(/^(\d{14})_(.+)\.sql$/i);
  setupParts.push(`-- ===== ${file} =====`, sql);
  setupParts.push(
    `insert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${name}');`,
    "",
  );
}

const setupSql = [...setupParts, "commit;", ""].join("\n");
const repairOutput = path.resolve("supabase/.temp/reparation-supabase.sql");
const setupOutput = path.resolve("supabase/setup.sql");
await writeFile(repairOutput, setupSql);
await writeFile(setupOutput, setupSql);
console.log(`EMPTY-PROJECT setup SQL: ${setupOutput}`);
console.log("Never run this setup bundle against an existing or production database.");
