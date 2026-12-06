export const FOREMAN_FALLBACK_ACTIONS = [
  { label: "Continuer l’analyse", prompt: "Contremaître : poursuis l’analyse de la mission en cours, actualise les faits et les prédictions, puis propose la prochaine étape sûre." },
  { label: "Préparer les vérifications", prompt: "Contremaître : prépare les contrôles, critères d’acceptation et tests nécessaires pour valider la solution proposée, sans exécuter d’action de production." }
];

export function parseForemanMessage(value) {
  const actionsByNumber = new Map();
  const text = String(value || "").replace(/^\\[\\[ACTION_([12]):\\s*(.*?)\\s*::\\s*(.*?)\\]\\]\\s*$/gm, (_match, number, label, prompt) => {
    const actionNumber = Number(number);
    if (!actionsByNumber.has(actionNumber) && label.trim() && prompt.trim()) {
      actionsByNumber.set(actionNumber, { number: actionNumber, label: label.trim(), prompt: prompt.trim() });
    }
    return "";
  }).trim();

  const actions = [1, 2].map(number =>
    actionsByNumber.get(number) || { number, ...FOREMAN_FALLBACK_ACTIONS[number - 1] }
  );
  return { text, actions };
}
