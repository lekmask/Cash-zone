/**
 * @typedef {Object} SpecialistManifestEntry
 * @property {string} slug
 * @property {string|null} [assistant_of]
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
      registry_assistant_of: role ? registryParent : null,
      hierarchy_match: Boolean(role) && registryParent === manifestParent
    };
  });
}

/**
 * @param {SpecialistRosterEntry[]} roster
 * @returns {SpecialistRosterEntry[]}
 */
export function eligibleSpecialists(roster) {
  return (roster || []).filter(specialist =>
    specialist.registered === true
    && specialist.enabled === true
    && specialist.runtime_status !== "DISABLED"
    && specialist.hierarchy_match === true
  );
}
