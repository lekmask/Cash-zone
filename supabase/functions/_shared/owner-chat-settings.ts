export type OwnerChatSettings = {
  responseStyle: "concise" | "balanced" | "detailed";
  promptMode: "general" | "audit" | "implementation";
  threadDepth: "recent" | "extended";
};

const DEFAULT_SETTINGS: OwnerChatSettings = {
  responseStyle: "balanced",
  promptMode: "general",
  threadDepth: "recent"
};

/** Accept only known presentation controls; never accept a client-supplied system prompt. */
export function normalizeOwnerChatSettings(value: unknown): OwnerChatSettings {
  if (!value || typeof value !== "object") return { ...DEFAULT_SETTINGS };
  const input = value as Record<string, unknown>;
  return {
    responseStyle: input.responseStyle === "concise" || input.responseStyle === "detailed"
      ? input.responseStyle : "balanced",
    promptMode: input.promptMode === "audit" || input.promptMode === "implementation"
      ? input.promptMode : "general",
    threadDepth: input.threadDepth === "extended" ? "extended" : "recent"
  };
}

export function ownerChatHistoryLimit(settings: OwnerChatSettings): number {
  return settings.threadDepth === "extended" ? 30 : 10;
}

export function ownerChatPromptGuidance(settings: OwnerChatSettings): string {
  const style = settings.responseStyle === "concise"
    ? "Réponse concise, sans répétition, mais conserve les preuves et risques bloquants."
    : settings.responseStyle === "detailed"
      ? "Réponse détaillée, structurée par étapes, preuves, dépendances, risques et critères d'acceptation."
      : "Réponse équilibrée, structurée et directement exploitable.";
  const mode = settings.promptMode === "audit"
    ? "Mode audit : sépare faits vérifiés, hypothèses, inconnues, risques et preuves requises. N'annonce jamais un test non exécuté."
    : settings.promptMode === "implementation"
      ? "Mode plan d'exécution : propose les changements minimaux, branche isolée, tests et critères de retour arrière. N'exécute aucune action de production."
      : "Mode général : réponds à la demande OWNER et identifie la prochaine action sûre.";
  return `${style} ${mode} Maintiens le contexte de ce fil sans inventer d'historique.`;
}
