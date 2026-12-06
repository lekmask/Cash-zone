import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const [migration, runtime, worker, foreman, manifestText] = await Promise.all([
  readFile("supabase/migrations/20261206100000_agent_personal_runtime_capacity_observer.sql", "utf8"),
  readFile("supabase/functions/owner-agent-runtime/index.ts", "utf8"),
  readFile("supabase/functions/owner-agent-worker/index.ts", "utf8"),
  readFile("supabase/functions/owner-control-agent/index.ts", "utf8"),
  readFile("supabase/functions/_shared/owner-agent-domains.json", "utf8")
]);
const manifest = JSON.parse(manifestText);

assert.match(migration, /add column if not exists mission_id uuid/i);
assert.match(migration, /owner_agent_tasks_assign_mission_id/);
assert.match(migration, /owner_agent_task_events_correlate_mission/);
assert.match(migration, /create table if not exists public\.owner_agent_capacity_observations/i);
assert.match(migration, /check \(mode = 'OBSERVE_ONLY'\)/);
assert.match(migration, /revoke all on public\.owner_agent_capacity_observations from public, anon, authenticated/i);
assert.match(migration, /grant select, insert on public\.owner_agent_capacity_observations to service_role/i);
assert.doesNotMatch(migration, /grant (?:all|update|delete).*owner_agent_capacity_observations/i);
assert.match(migration, /agent-capacity-orchestrator/);
assert.match(migration, /assistant-agent-capacity-orchestrator/);
assert.ok(migration.includes("insert into public.owner_agent_specialists"));
assert.ok(migration.includes("'assistant-agent-capacity-orchestrator'") && migration.includes("'ACTIVE'"));

assert.match(worker, /mission_id: task\.mission_id \|\| task\.id/);
assert.match(worker, /const missionId = String\(task\.mission_id \|\| task\.id\)/);
assert.match(worker, /mission_id: missionId/);
assert.match(worker, /Mission ID : \$\{missionId\}/);

assert.match(runtime, /ai_agent_assistant_links/);
assert.match(runtime, /requireAgentPermission\(admin, ownerId, assistant\.agent_key, "models\.select"\)/);
assert.match(runtime, /mission_id: task\.mission_id \|\| task\.id/);
assert.match(runtime, /runCapacityOrchestrator/);
assert.match(runtime, /mode: "OBSERVE_ONLY"/);
assert.match(runtime, /"DISABLED", "PLANNED"/);

assert.match(foreman, /MISSION_ID_PATTERN/);
assert.match(foreman, /assistantReviewReports = await Promise\.all/);
assert.match(foreman, /MISSION_ID: \$\{missionId\}/);
assert.match(foreman, /owner_agent_capacity_observations/);
assert.match(foreman, /OBSERVE_ONLY/);
const primaryPermissionGate = foreman.indexOf("for (const specialist of selectedPrimary)");
const capacityObservationStart = foreman.indexOf("let capacityObservation: Json | null = null;");
assert.ok(primaryPermissionGate >= 0 && capacityObservationStart > primaryPermissionGate,
  "Capacity observations must only run after primary specialist permissions pass");

assert.match(foreman, /pairedAssistants\.map/);
assert.doesNotMatch(foreman, /const topicAssistants =/);
assert.match(foreman, /blockedAssistantReports/);
assert.match(foreman, /parent\.slug/);
assert.match(foreman, /ASSISTANT_MODEL_FAILED/);
assert.match(foreman, /ASSISTANT_PERMISSION_CHECK_FAILED/);
assert.match(foreman, /Le rapport principal est conservé/);
assert.doesNotMatch(foreman, /parent\?\.slug \|\| "parent non sélectionné"/);


const capacity = manifest.specialists.find(role => role.slug === "agent-capacity-orchestrator");
const capacityAssistant = manifest.specialists.find(role => role.slug === "assistant-agent-capacity-orchestrator");
assert.ok(capacity && capacity.runtime_status === "CONFIGURED");
assert.ok(capacityAssistant && capacityAssistant.runtime_status === "CONFIGURED");
assert.equal(capacityAssistant.assistant_of, capacity.slug);
assert.ok(manifest.specialists.filter(role => role.assistant_of).length >= 31);

assert.match(migration, /owner_agent_capacity_observations_immutable/);
assert.match(migration, /owner_agent_capacity_observation_immutable\(\)[\s\S]*?as \$\$/);
assert.match(migration, /revoke update, delete, truncate on public\.owner_agent_capacity_observations from service_role/i);

console.log("Personal assistant correlation and OBSERVE_ONLY capacity policy checks passed.");
