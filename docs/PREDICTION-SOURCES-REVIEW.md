# CASH ZONE — Revue des sources de pronostics

Date de revue : 2026-12-04.

## Décision de sécurité

La fonction `prediction-agent` reste désactivée et renvoie une réponse 503 contrôlée tant qu'une source officielle, un droit de réutilisation commerciale, les quotas, l'authentification et l'attribution ne sont pas validés. Elle ne doit pas revenir à OpenAI ni fabriquer des citations.

## Météo

### Candidat : API Bulletin Vigilance de Météo-France

- Source officielle : https://www.data.gouv.fr/dataservices/api-bulletin-vigilance
- Endpoint documenté : `https://public-api.meteofrance.fr/public/DPVigilance/v1/cartevigilance/encours`
- Accès : compte du portail API Météo-France et jeton OAuth Bearer.
- Limite indiquée sur la fiche du service : 60 requêtes/minute.
- Le jeu de données public peut relever de la Licence Ouverte Etalab lorsqu'il est explicitement indiqué comme gratuit. La page de l'API ne permet pas de confirmer ici que l'abonnement API précis est sans frais ni de confirmer les conditions contractuelles d'une intégration commerciale CASH ZONE.
- Décision : candidat non activé jusqu'à vérification dans le portail API et confirmation du prix, de la licence et des obligations d'attribution.

La Vigilance fournit des niveaux de risque et des bulletins départementaux ; elle ne fournit pas automatiquement une probabilité chiffrée de pluie ou un pronostic sportif. L'application doit présenter le niveau officiel, l'heure de mise à jour et le département, sans transformer un niveau de vigilance en probabilité inventée.

### Open-Meteo Free

- Conditions officielles : https://open-meteo.com/en/terms
- La version gratuite est réservée à un usage non commercial. Les exemples commerciaux incluent les sites avec publicité ou les produits commerciaux.
- Décision : exclue du runtime CASH ZONE sans licence commerciale.

## Sport, finance, culture et technologie

Aucune source gratuite avec droits commerciaux, quotas et qualité de données suffisamment vérifiés n'est actuellement approuvée. Ces domaines restent désactivés dans `prediction-agent`.

## Conditions minimales d'activation

1. Vérifier par écrit le prix de l'API et les droits de réutilisation commerciale.
2. Saisir le jeton fournisseur uniquement dans les secrets serveur.
3. Ajouter une limite d'appels et une stratégie de cache côté serveur.
4. Enregistrer source, date/heure, version et données d'entrée minimisées.
5. Afficher l'incertitude et ne jamais promettre de résultat.
6. Ajouter des tests de source manquante, de jeton expiré, de quota 429, de données périmées et d'absence de fallback payant.
