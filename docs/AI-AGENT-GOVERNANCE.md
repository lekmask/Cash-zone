# CASH ZONE — Gouvernance et permissions des agents IA

## Architecture
- OWNER ROOT reste l'autorité finale.
- La direction IA distribue les tâches mais ne peut pas augmenter ses propres droits.
- Les pôles spécialisés ne reçoivent que les capacités nécessaires.
- Les permissions sont enregistrées dans Supabase, séparément des fichiers et mémoires Blomp.
- Les clients web n'ont aucun droit SQL direct sur le registre, le catalogue, les attributions ou l'audit.

## Mise en place serveur
Migration : `supabase/migrations/20261203050000_ai_agent_governance.sql`

Edge Function OWNER : `ai-permission-control`
- `status` : état et compteurs du registre.
- `list` : agents, attributions, catalogue et derniers événements d'audit.
- `sync` : synchronisation atomique du snapshot des agents et droits.
- Toutes les actions exigent une session Supabase valide, le rôle `profiles.role = OWNER`, un jeton AAL2 et une authentification récente (5 minutes).
- La clé service-role reste uniquement dans l'environnement serveur.

## Contrôle obligatoire des outils
Les fonctions SQL `owner_can_agent_perform` et le helper `supabase/functions/_shared/ai-permissions.ts` sont la barrière serveur de référence.
Chaque runtime d'agent doit appeler `requireAgentPermission(admin, ownerId, agentKey, permissionCode)` immédiatement avant chaque action. En cas d'erreur, d'indisponibilité ou de refus, l'action doit échouer fermée (fail closed).
Ne jamais se fier à un booléen, un rôle ou une liste de permissions envoyés par le navigateur ou par le modèle.

## Limites explicites de cette livraison
- Le registre, le catalogue, les attributions et l'audit sont préparés côté serveur.
- L'écran peut publier/recharger les droits après migration et déploiement de l'Edge Function.
- Les runtimes d'agents existants ne sont pas encore tous raccordés au helper : aucune action d'outil n'est déclarée protégée avant cet appel dans chaque fonction.
- Les migrations et Edge Functions ne sont pas déployées sur le projet Supabase distant par ce commit.
- Les opérations critiques doivent conserver une validation OWNER distincte au moment de leur exécution, même si le droit général existe.
