import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const dbUrl = process.env.SUPABASE_DB_URL;
assert.ok(dbUrl, "SUPABASE_DB_URL must point to the disposable local Supabase database");

const ownerId = "a4100000-0000-4000-8000-000000000001";
const accountId = "a4200000-0000-4000-8000-000000000001";
const objectKey = `owner/${ownerId}/concurrency-check.json`;
const holderA = "a4300000-0000-4000-8000-000000000001";
const holderB = "a4300000-0000-4000-8000-000000000002";

function psql(sql, onStdout) {
  return new Promise((resolve, reject) => {
    const child = spawn("psql", [dbUrl, "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", sql], {
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "", stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", chunk => {
      stdout += chunk;
      onStdout?.(stdout);
    });
    child.stderr.on("data", chunk => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", code => {
      if (code !== 0) reject(new Error(`psql exited ${code}: ${stderr}`));
      else resolve(stdout.trim());
    });
  });
}

const setup = `
insert into auth.users(id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values ('${ownerId}','authenticated','authenticated','blomp-lease-concurrency@example.invalid','','{}'::jsonb,'{}'::jsonb,now(),now())
on conflict (id) do nothing;
insert into public.memory_storage_accounts(id,owner_id,label,bucket,status)
values ('${accountId}','${ownerId}','Concurrent lease check','cash-zone-concurrency-test','PENDING')
on conflict (id) do nothing;
`;
await psql(setup);

// Session A obtains the lease and deliberately keeps its transaction open.
// The test starts session B only after psql has emitted A's successful result.
const sessionA = `
begin;
set request.jwt.claim.role = 'service_role';
select acquired from public.blomp_acquire_object_lease(
 '${ownerId}','${accountId}','${objectKey}','${holderA}',120
);
select pg_sleep(4) /*BLMP_LEASE_HOLDER_A*/;
commit;
`;
const first = psql(sessionA);

// Wait until PostgreSQL itself reports session A inside its protected section.
// This avoids relying on psql stdout flushing while the transaction is open.
let holderReady = false;
for (let i = 0; i < 40 && !holderReady; i++) {
  const active = await psql(`select exists (
    select 1 from pg_catalog.pg_stat_activity
    where pid <> pg_backend_pid()
      and state='active'
      and query like '%BLMP_LEASE_HOLDER_A%'
  )`);
  holderReady = active === "t";
  if (!holderReady) await new Promise(resolve => setTimeout(resolve, 100));
}
assert.ok(holderReady, "session A must enter its lease-held section before session B starts");

const sessionB = `
begin;
set request.jwt.claim.role = 'service_role';
select acquired from public.blomp_acquire_object_lease(
 '${ownerId}','${accountId}','${objectKey}','${holderB}',120
);
commit;
`;
const bOutput = await psql(sessionB);
const aFinal = await first;
assert.match(aFinal, /\\bt\\s*$/, "first independent PostgreSQL transaction must own the lease");
assert.match(bOutput, /\\bf\\s*$/, "second independent PostgreSQL transaction must be denied while lease is live");

await psql(`
delete from public.blomp_object_leases where storage_account_id='${accountId}' and object_key='${objectKey}';
delete from public.memory_storage_accounts where id='${accountId}';
delete from auth.users where id='${ownerId}';
`);
console.log("Blomp distributed lease concurrency passed: two independent PostgreSQL sessions, one live holder, one denied contender.");
