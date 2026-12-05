/**
 * Reconcile the deployed specialist manifest with the OWNER permission registry.
 * A profile is eligible only when its registry row exists, is enabled, and its
 * persisted assistant relationship matches the reviewed manifest.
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

export function eligibleSpecialists(roster) {
  return (roster || []).filter(specialist =>
    specialist.registered === true
    && specialist.enabled === true
    && specialist.runtime_status !== "DISABLED"
    && specialist.hierarchy_match === true
  );
}
