# Revue ciblée — assurance MFA des Edge Functions OWNER

Date : 2026-12-03  
Base auditée : `main` à `70b68c15889bdc3fe26ba1b51716dfe68cc32e89`  
Portée : lecture statique des sources locales GitHub uniquement. Aucun appel HTTP authentifié, aucune lecture de secret, aucun déploiement.

## Résumé

**Constat P1 à traiter avant activation de l'orchestration OWNER :** les trois points d'entrée OWNER examinés vérifient le jeton Supabase et le rôle `profiles.role = OWNER`, mais ne vérifient pas le niveau d'assurance MFA de la session.

- `supabase/functions/owner-control-agent/index.ts` : validation `auth.getUser(token)` puis lecture du rôle OWNER ; aucune vérification AAL/MFA.
- `supabase/functions/owner-agent-worker/index.ts` : validation du jeton et du rôle OWNER avant création d'un client `service_role` et appels RPC de réservation/finalisation ; aucune vérification AAL/MFA.
- `supabase/functions/owner-architecture-inspector/index.ts` : le chemin interactif valide jeton et rôle OWNER, puis utilise `service_role` pour l'inspection ; aucune vérification AAL/MFA. Le chemin CI sans session utilisateur est distinct et repose sur `OWNER_INSPECTOR_INGEST_KEY`.

À titre de comparaison, `supabase/functions/integration-control-agent/index.ts` contient déjà un contrôle d'assurance AAL2. Le dépôt possède donc un précédent d'implémentation, mais les fonctions OWNER n'appliquent pas actuellement la même barrière.

## Pourquoi c'est important

Un jeton valide et un rôle OWNER suffisent actuellement aux contrôles visibles dans ces handlers. Une session authentifiée au niveau AAL1 pourrait donc atteindre des opérations OWNER si les variables d'activation et les dépendances serveur sont configurées. Le worker et l'inspecteur utilisent ensuite des privilèges serveur élevés ; leur protection doit être explicite au point d'entrée.

Ce constat est une analyse du code. Il ne prouve pas que les fonctions sont activées en production, ni qu'une session AAL1 a été utilisée ou qu'une exploitation a eu lieu.

## Correctif recommandé — sans l'appliquer à l'aveugle

1. Créer un helper partagé côté serveur qui, pour une session utilisateur, appelle `auth.mfa.getAuthenticatorAssuranceLevel()` avec le client lié au jeton et exige `currentLevel === "aal2"`.
2. Appliquer ce contrôle après validation de l'identité et avant toute lecture/écriture privilégiée dans `owner-control-agent`, `owner-agent-worker` et le chemin interactif de `owner-architecture-inspector`.
3. Conserver un chemin CI séparé, uniquement avec la clé d'ingestion dédiée, à condition que son secret reste limité au push sur `main`, soit rotatable et ne soit jamais transmis aux builds de branches/PR.
4. Retourner une erreur explicite et non sensible (par exemple HTTP 403, code `OWNER_MFA_REQUIRED`) quand la session est AAL1 ; ne jamais demander ni journaliser un code TOTP.
5. Tester AAL1 refusé, AAL2 accepté, jeton invalide refusé, rôle non-OWNER refusé, chemin CI sans clé refusé et chemin CI avec clé valide accepté uniquement dans le contexte autorisé.
6. Ajouter des tests d'intégration isolés avec comptes synthétiques et MFA enrôlée. Ne pas utiliser le compte OWNER réel comme compte de test.

## Conditions préalables

- Vérifier les versions de `@supabase/supabase-js` et l'API MFA effectivement disponible dans la version Deno résolue.
- Vérifier si le worker doit fonctionner avec une session AAL2 persistante ou un jeton de tâche interne à durée courte ; dans ce dernier cas, définir un mécanisme serveur-à-serveur dédié plutôt que d'affaiblir le contrôle OWNER.
- Vérifier le comportement des appels imbriqués : owner-control-agent appelle l'inspecteur, et le worker appelle l'inspecteur puis owner-control-agent. La session AAL2 doit être propagée sans exposer de secret.
- Garder `OWNER_AGENT_ENABLED` désactivé tant que ces tests et la revue ne sont pas terminés, si cette fonction est actuellement inactive.

## Tests non exécutés

Aucun test HTTP avec AAL1/AAL2, aucun test de MFA réel, aucune lecture de valeur de secret et aucune vérification de configuration d'activation n'ont été exécutés dans cet audit. Les contrôles CI statiques ne remplacent pas ces tests.

## Décision

Ne pas déployer ni fusionner un correctif de MFA sans validation du contrat de session du worker et des appels CI. Ce rapport ouvre un lot isolé pour une correction minimale et testable.
