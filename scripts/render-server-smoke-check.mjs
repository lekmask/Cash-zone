import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const reservation = createServer();
await new Promise((resolve, reject) => {
  reservation.once("error", reject);
  reservation.listen(0, "127.0.0.1", resolve);
});
const address = reservation.address();
const port = address.port;
await new Promise(resolve => reservation.close(resolve));

const child = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: String(port) },
  stdio: ["ignore", "pipe", "pipe"]
});
let output = "";
child.stdout.on("data", chunk => { output += chunk.toString(); });
child.stderr.on("data", chunk => { output += chunk.toString(); });

const base = `http://127.0.0.1:${port}`;
let ready = false;
try {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`Static server exited early: ${output}`);
    try {
      const response = await fetch(`${base}/healthz`);
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, `Static server did not become ready: ${output}`);

  const health = await fetch(`${base}/healthz`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok", service: "cash-zone" });

  const home = await fetch(base);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /id="root"/);
  assert.match(html, /CASH ZONE/);

  const route = await fetch(`${base}/profil`);
  assert.equal(route.status, 200);
  assert.match(await route.text(), /id="root"/);

  const missingAsset = await fetch(`${base}/assets/does-not-exist.js`);
  assert.equal(missingAsset.status, 404);

  const method = await fetch(base, { method: "POST" });
  assert.equal(method.status, 405);

  const distPath = fileURLToPath(new URL("../dist/", import.meta.url));
  const backupPath = `${distPath}.health-check-backup`;
  await rename(distPath, backupPath);
  try {
    const unavailableHealth = await fetch(`${base}/healthz`);
    assert.equal(unavailableHealth.status, 503);
    assert.deepEqual(await unavailableHealth.json(), {
      status: "unavailable", service: "cash-zone", reason: "build_missing"
    });
  } finally {
    await rename(backupPath, distPath);
  }

  console.log("Render static host smoke test passed.");
} finally {
  child.kill("SIGTERM");
  await new Promise(resolve => {
    if (child.exitCode !== null) return resolve();
    child.once("exit", resolve);
    setTimeout(resolve, 5500).unref();
  });
}
