import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
const directory = path.resolve("supabase/migrations");
const snapshot = JSON.parse(await readFile(path.join(directory, "remote-history.json"), "utf8"));
const files = (await readdir(directory)).filter((file) => file.endsWith(".sql")).sort();
const localByVersion = new Map();
const errors = [];
for (const file of files) {
  const match = file.match(/^(\d{14})_(.+)\.sql$/);
  if (!match) { errors.push(`Invalid migration filename: ${file}`); continue; }
  const [, version] = match;
  if (localByVersion.has(version)) errors.push(`Duplicate local version: ${version}`);
  localByVersion.set(version, file);
}
const remoteVersions = new Set();
const mappedLocalFiles = new Set();
const remoteOnly = [];
let aliases = 0;
for (const migration of snapshot.migrations ?? []) {
  const { version, name, local_file: localFile, source_missing: sourceMissing } = migration;
  if (!/^\d{14}$/.test(version) || !/^[a-z0-9_]+$/.test(name)) {
    errors.push(`Invalid snapshot entry: ${JSON.stringify(migration)}`);
    continue;
  }
  if (remoteVersions.has(version)) errors.push(`Duplicate snapshot version: ${version}`);
  remoteVersions.add(version);
  if (sourceMissing === true) {
    if (localFile) errors.push(`Remote-only migration ${version} must not declare local_file`);
    if (files.includes(`${version}_${name}.sql`)) errors.push(`Remote-only migration ${version} unexpectedly has a matching local SQL file`);
    remoteOnly.push({ version, name });
    continue;
  }
  const expected = localFile ?? `${version}_${name}.sql`;
  if (!/^[0-9]{14}_[a-z0-9_]+\.sql$/.test(expected)) {
    errors.push(`Invalid local_file mapping for ${version}: ${expected}`);
    continue;
  }
  if (!files.includes(expected)) {
    errors.push(`Expected local source ${expected} for remote migration ${version}_${name}`);
    continue;
  }
  if (!localFile && localByVersion.get(version) !== expected) {
    errors.push(`Expected ${expected}; found ${localByVersion.get(version) ?? "missing"}`);
    continue;
  }
  if (mappedLocalFiles.has(expected)) errors.push(`Local source mapped more than once: ${expected}`);
  mappedLocalFiles.add(expected);
  if (localFile) aliases += 1;
}
if (errors.length) { for (const error of errors) console.error(`ERROR: ${error}`); process.exit(1); }
const pending = files.filter((file) => !mappedLocalFiles.has(file));
console.log(`Verified ${remoteVersions.size} remote migrations for ${snapshot.project_ref}; ${aliases} explicit local filename aliases.`);
console.log(`Local SQL files: ${files.length}; pending local migrations: ${pending.length}.`);
if (pending.length) console.log(`Pending migrations: ${pending.join(", ")}`);
if (remoteOnly.length) console.warn(`Remote migrations without source SQL (${remoteOnly.length}); local replay will not reproduce them: ${remoteOnly.map(({ version, name }) => `${version}_${name}`).join(", ")}`);
console.log("This check verifies version/name-to-file mapping; it does not certify remote SQL checksums.");
