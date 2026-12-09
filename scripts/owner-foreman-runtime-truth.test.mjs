import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Contremaître reports consultative model analyses separately from autonomous subagents", async () => {
  const [foreman, ownerStudio] = await Promise.all([
    read("../supabase/functions/owner-control-agent/index.ts"),
    read("../src/OwnerStudio.jsx")
  ]);
  assert.match(foreman, /execution_mode: "independent_consultative_model_calls"/);
  assert.match(foreman, /selectedHierarchy\.primary\.map\(specialist => executeSpecialist/);
  assert.match(foreman, /selectedHierarchy\.assistants\.map\(specialist =>/);
  assert.match(foreman, /selectedHierarchy\.deputy/);
  assert.match(foreman, /execution_mode: "separate_model_call"/);
  assert.doesNotMatch(foreman, /Tu es un collège d'experts métiers CASH ZONE/);
  assert.match(foreman, /const teamReports = await Promise\.all\(teams\.map/);
  assert.match(foreman, /Tu es \$\{team\.role\}, responsable spécialisé CASH ZONE/);
  assert.match(foreman, /execution_mode: "separate_model_call"/);
  assert.match(foreman, /teamLeads: teamReports\.map/);
  assert.match(foreman, /specialists: specialistReports\.map/);
  assert.match(foreman, /completedSubagents: 0/);
  assert.match(foreman, /totalSubagents: 0/);
  assert.match(foreman, /completedConsultativeAnalyses/);
  assert.match(foreman, /specialistProfilesAnalysed: specialistReports\.map/);
  assert.match(foreman, /assistantLinks: specialistReports\.filter/);
  assert.match(ownerStudio, /appels consultatifs indépendants · 0 runtime autonome avec outils/);
  assert.match(ownerStudio, /Adjoint principal/);
  assert.match(ownerStudio, /Liens adjoint métier/);
  assert.match(ownerStudio, /5 responsables · spécialistes sélectionnés · appels séquencés/);
  assert.doesNotMatch(ownerStudio, /10 sous-agents|consultation parallèle/);
});

test("Blomp status distinguishes native S3/Swift from an unconfigured FTP/SFTP gateway", async () => {
  const [security, memoryCloud, architecture, decision] = await Promise.all([
    read("../supabase/functions/_shared/blomp-account-security.ts"),
    read("../supabase/functions/memory-cloud/index.ts"),
    read("../src/AIArchitecture.jsx"),
    read("../docs/architecture/blomp-protocol-decision.md")
  ]);
  assert.match(security, /BLOMP_NATIVE_PROTOCOLS = \["S3", "OpenStack Swift"\] as const/);
  assert.match(security, /provider: "SFTPGo"/);
  assert.match(memoryCloud, /native_protocols: BLOMP_NATIVE_PROTOCOLS/);
  assert.match(memoryCloud, /status: "NOT_CONFIGURED"/);
  assert.match(memoryCloud, /deployment_required: true/);
  assert.match(architecture, /passerelle distincte telle que SFTPGo/);
  assert.match(decision, /Blomp ne fournit pas lui-même le serveur FTP\/SFTP/i);
  assert.match(decision, /aucun VPS, abonnement, service payant ou upgrade/i);
});
