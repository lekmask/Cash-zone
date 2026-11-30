export const pokerProviderConfig = Object.freeze({
  provider: "not_configured",
  realMoneyProviderCandidate: "WhiteCasino",
  realMoneyProviderStatus: "pending_validation",
  environment: "sandbox",
  mode: "FREE",
  features: [
    "Texas Hold’em",
    "Tournois",
    "Tables privées"
  ],
  realMoneyEnabled: false,
  kycEnabled: false,
  walletEnabled: false
});

export function createPokerSession(tableId, mode = "FREE") {
  if (!tableId) throw new Error("Identifiant de table requis.");
  if (mode !== "FREE") {
    throw new Error("Le poker réel reste désactivé jusqu’à autorisation réglementaire.");
  }
  if (pokerProviderConfig.provider === "not_configured") {
    return {
      status: "provider_not_configured",
      tableId,
      mode,
      message: "Sélectionnez et configurez un prestataire whitelabel."
    };
  }
  return {
    status: "ready",
    tableId,
    mode
  };
}
