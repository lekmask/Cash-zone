import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(path, "utf8");
const [app, studio, command, worker, inspector, control] = await Promise.all([
  read("src/App.jsx"),
  read("src/OwnerStudio.jsx"),
  read("supabase/functions/owner-agent-command/index.ts"),
  read("supabase/functions/owner-agent-worker/index.ts"),
  read("supabase/functions/owner-architecture-inspector/index.ts"),
  read("supabase/functions/owner-control-agent/index.ts")
]);

const serverRuntime = [worker, inspector, control].join("\n");
assert.doesNotMatch(serverRuntime, /iphone-se|iphone-13|iPhone|source_device|device_id|navigator\.userAgent|localStorage|sessionStorage|indexedDB/i,
  "workers, inspector and control agent must not depend on a phone or browser-local state");
assert.match(worker, /hasAal2\(token\)/, "worker must retain the AAL2 gate");
assert.match(worker, /lease|claim/i, "worker must retain server-side task leasing");
assert.match(command, /hasAal2\(token\)/, "command gateway must retain AAL2");
assert.match(command, /DEVICES = new Set\(\["iphone-se", "iphone-13", "unknown"\]\)/,
  "known phone names may remain as audit metadata values");
assert.match(command, /p_source_device: device/,
  "device identity may be passed to the audit/task record");
assert.doesNotMatch(command, /if\s*\([^)]*source_device|switch\s*\([^)]*source_device|\.eq\([^)]*source_device/i,
  "device metadata must not control authorization, filtering or worker dispatch");
assert.doesNotMatch(studio, /localStorage|sessionStorage|indexedDB/i,
  "OWNER conversation UI must not persist conversation state in browser storage");
const storageKeys = [...app.matchAll(/(?:localStorage|sessionStorage)\.(?:getItem|setItem)\(\s*["']([^"']+)/g)].map(match => match[1]);
assert.ok(storageKeys.every(key => key === "cash-zone-owner-assistant-position"),
  "the only app-local storage use may be the optional draggable UI position preference");
assert.match(app, /Position facultative/,
  "the local position preference must fall back safely when unavailable");
console.log("OWNER runtime detachment policy checks passed.");
