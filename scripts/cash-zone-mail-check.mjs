import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const migration = await readFile(new URL("../supabase/migrations/20261203024013_cash_zone_mail.sql", import.meta.url), "utf8");
const component = await readFile(new URL("../src/CashZoneMail.jsx", import.meta.url), "utf8");
const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");

assert.match(migration, /enable row level security/gi, "Both mail tables must enable RLS");
assert.match(migration, /auth\\.uid\\(\\) = sender_id or auth\\.uid\\(\\) = recipient_id/, "Only message participants can read");
assert.match(migration, /using \\(auth\\.uid\\(\\) = user_id\\)/, "Mailbox handles must not be enumerable by other members");
assert.match(migration, /pg_advisory_xact_lock/, "Concurrent alias allocation must be serialized");
assert.match(migration, /char_length\\(v_base\\) < 3/, "Generated aliases must satisfy the minimum handle length");
assert.match(migration, /auth\\.uid\\(\\) = recipient_id/, "Only recipients can update their message flags");
assert.match(migration, /cashzone_send_message/, "Sending must use a server-side function");
assert.match(migration, /set search_path = ''/, "SECURITY DEFINER functions must pin an empty search_path");
assert.match(migration, /grant execute on function public\\.cashzone_send_message/, "Authenticated members can invoke the send RPC");
assert.match(component, /cashzone_ensure_mailbox/, "Mailbox aliases must be provisioned through the server");
assert.match(component, /cashzone_mark_message_read/, "Read receipts must be recipient-checked server-side");
assert.match(component, /EXTERNAL_MAIL_READY = false/, "External mail must remain disabled until a real provider is configured");
assert.match(app, /CashZoneMail/, "The mail page must be integrated into the application");
console.log("CASH ZONE MAIL security smoke checks passed.");
