/**
 * @typedef {Object} SpecialistManifestEntry
 * @property {string} slug
 * @property {string|null} [assistant_of]
 * @property {string|null} [supervisor_key]
 *
 * @typedef {Object} SpecialistRegistryRole
 * @property {string} agent_key
 * @property {string|null} [assistant_of]
 * @property {boolean} [enabled]
 * @property {string} [runtime_status]
 *
 * @typedef {Object} SpecialistRosterEntry
 * @property {string} slug
 * @property {string} [name]
 * @property {string} [team_key]
 * @property {string} [instructions]
 * @property {string[]} [keywords]
 * @property {number} [version]
 * @property {boolean} [registered]
 * @property {boolean} [enabled]
 * @property {string|null} [runtime_status]
 * @property {string|null} [assistant_of]
 * @property {string|null} [supervisor_key]
 * @property {string|null} [registry_assistant_of]
 * @property {boolean} [hierarchy_match]
 */

/**
 * @param {Array<{slug:string,name?:string,team_key?:string,instructions?:string,keywords?:string[],version?:number}>} roster
 * @param {SpecialistRegistryRole[]} agentRoles
 * @param {SpecialistManifestEntry[]} manifestSpecialists
 * @returns {SpecialistRosterEntry[]}
 */
export function enrichSpecialistRoster(roster, agentRoles, manifestSpecialists) {
  const roleBySlug = new Map((agentRoles || []).map(role => [role.agent_key, role]));
  const manifestBySlug = new Map((manifestSpecialists || []).map(item => [item.slug, item]));
  return (roster || []).map(specialist => {
    const role = roleBySlug.get(specialist.slug);
    const manifestEntry = manifestBySlug.get(specialist.slug);
    const manifestParent = manifestEntry?.assistant_of ?? null;
    const registryParent = role?.assistant_of ?? null;
    return {
      ...specialist,
      registered: Boolean(role),
      enabled: role?.enabled === true,
      runtime_status: role?.runtime_status ?? null,
      assistant_of: manifestParent,
      supervisor_key: manifestEntry?.supervisor_key ?? null,
      registry_assistant_of: role ? registryParent : null,
      hierarchy_match: Boolean(role) && registryParent === manifestParent
    };
  });
}

/**
 * @template {SpecialistRosterEntry} T
 * @param {T[]} roster
 * @returns {T[]}
 */
export function eligibleSpecialists(roster) {
  return (roster || []).filter(specialist =>
    specialist.registered === true
    && specialist.enabled === true
    && specialist.runtime_status !== "DISABLED"
    && specialist.hierarchy_match === true
  );
}


/**
 * Select a bounded, permission-eligible consultative hierarchy.
 * The deputy reports to the foreman; métier assistants run only with a selected parent.
 */
export function selectSpecialistHierarchy(roster, prompt, options = {}) {
  const eligible = eligibleSpecialists(roster);
  const deputySlug = options.deputySlug || "deputy-foreman";
  const foremanSlug = options.foremanSlug || "owner-control-agent";
  const maxPrimary = Math.max(0, Number(options.maxPrimary ?? 3));
  const maxAssistants = Math.max(0, Number(options.maxAssistants ?? 2));
  const mandatory = new Set(options.mandatorySlugs || []);
  const keywordMap = options.keywordMap || {};
  const normalizedPrompt = String(prompt || "").trim().toLocaleLowerCase("fr");
  const deputy = eligible.find(item => item.slug === deputySlug && item.supervisor_key === foremanSlug) || null;
  const primaryCandidates = eligible.filter(item =>
    !item.assistant_of && item.slug !== deputySlug && item.supervisor_key === deputySlug
  );
  const mandatoryCandidates = primaryCandidates.filter(item => mandatory.has(item.slug));
  const topicalCandidates = primaryCandidates.filter(item => {
    if (mandatory.has(item.slug)) return false;
    const keywords = Array.isArray(item.keywords) && item.keywords.length
      ? item.keywords
      : (keywordMap[item.slug] || []);
    return keywords.some(keyword => normalizedPrompt.includes(String(keyword).toLocaleLowerCase("fr")));
  });
  const primary = [...new Map([...mandatoryCandidates, ...topicalCandidates]
    .map(item => [item.slug, item])).values()].slice(0, maxPrimary);
  const assistants = [];
  for (const parent of primary) {
    const child = eligible.find(item => item.assistant_of === parent.slug && item.supervisor_key === deputySlug);
    if (child && assistants.length < maxAssistants) assistants.push(child);
  }
  return { deputy, primary, assistants };
}
