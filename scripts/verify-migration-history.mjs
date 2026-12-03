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
for (const migration of snapshot.migrations ?? []) {
  const { version, name } = migration;
  if (!/^\d{14}$/.test(version) || !/^[a-z0-9_]+$/.test(name)) { errors.push(`Invalid snapshot entry: ${JSON.stringify(migration)}`); continue; }
  if (remoteVersions.has(version)) errors.push(`Duplicate snapshot version: ${version}`);
  remoteVersions.add(version);
  const expected = `${version}_${name}.sql`;
  const localFile = migration.local_file ?? expected;
  if (migration.local_file) {
    const aliasMatch = localFile.match(/^(\d{14})_(.+)\.sql$/);
    if (!aliasMatch || !files.includes(localFile)) {
      errors.push(`Invalid or missing explicit local_file alias for ${version}: ${localFile}`);
    } else if (!aliasMatch[2].endsWith(name)) {
      errors.push(`Local alias ${localFile} does not match remote migration name ${name}`);
    }
  } else if (localByVersion.get(version) !== expected) {
    errors.push(`Expected ${expected}; found ${localByVersion.get(version) ?? "missing"}`);
  }
  if (mappedLocalFiles.has(localFile)) errors.push(`Duplicate local file mapping: ${localFile}`);
  mappedLocalFiles.add(localFile);
}
if (errors.length) { for (const error of errors) console.error(`ERROR: ${error}`); process.exit(1); }
const pending = files.filter((file) => !mappedLocalFiles.has(file));
const aliases = (snapshot.migrations ?? []).filter((migration) => migration.local_file).length;
console.log(`Verified ${remoteVersions.size} remote version/name mappings for ${snapshot.project_ref} (${aliases} explicit local filename aliases).`);
console.log(`Local SQL files: ${files.length}; pending local migrations: ${pending.length}.`);
if (pending.length) console.log(`Pending migrations: ${pending.join(", ")}`);
console.log("This check verifies filenames only; it does not certify remote SQL checksums.");
