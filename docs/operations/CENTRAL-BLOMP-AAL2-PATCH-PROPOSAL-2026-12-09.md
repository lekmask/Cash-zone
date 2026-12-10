# CENTRAL BLOMP — proposition AAL2 (réconciliée avec le correctif existant)

Date : 9 décembre 2026  
Statut : **la proposition est désormais couverte par une PR technique existante dans le dépôt CENTRAL-BLUMP. Ne pas créer de patch concurrent.**

## Correctif déjà préparé

- Dépôt : [lekmask/CENTRAL-BLUMP](https://github.com/lekmask/CENTRAL-BLUMP)
- PR #12 : [Require AAL2 for CENTRAL BLUMP assistant access](https://github.com/lekmask/CENTRAL-BLUMP/pull/12)
- Branche : `fix/central-assistant-aal2-rpc-guard-2026-12-05`
- Commit contrôlé : `7c36c24c3837b0710724ba7f393808a41236ba90`
- État : ouverte, brouillon, non fusionnée.
- CI sur ce commit : succès (tests Node, vérification de types Deno des Edge Functions et build web).
- Changements : contrôle AAL2 dans `central-assistant`, dans les trois RPC de conversation et dans `claim-owner-invite); SQL maintenu en document de revue, non appliqué.

## Revue indépendante effectuée

Points positifs :
- L'Edge Function valide d'abord le JWT avec `auth.getUser(token)`, puis vérifie le claim AAL2.
- Les RPC SQL vérifient indépendamment AAL2 et l'appartenance OWNER active.
- La réclamation de l'invitation vérifie AAL2 avant l'appel privilégié `service_role`.
- Les privilèges `public` et `anon` sont révoqués sur les trois RPC; `authenticated` conserve le droit d'appel sous réserve des contrôles dans le corps.
- Aucun fil de revue GitHub n'était présent lors du contrôle.

Limites non levées :
- Les tests ajoutés sont principalement des tests statiques de source et de structure SQL. Ils ne remplacent pas un replay PostgreSQL réel sur base jetable.
- La CI verte confirme les tests Node, le type-check Deno et le build, mais ne prouve pas le comportement runtime PostgreSQL ni la recette MFA réelle.
- Il faut vérifier que le claim `aal2` est toujours évalué sur un JWT validé et frais dans chaque chemin d'accès (c'est le cas dans l'Edge Function observée après `auth.getUser`; le contexte SQL dépend du JWT transmis par Supabase).
- La matrice AAL1/AAL2, membership active/révoquée, propriété de conversation, invitation et expiration de session doit être exécutée sur environnement isolé.

## Dépendance MFA — PR #22

- PR #22 : [secure OWNER TOTP MFA onboarding](https://github.com/lekmask/CENTRAL-BLUMP/pull/22)
- État : ouverte, brouillon, non fusionnée au dernier contrôle.
- CI sur le commit `5e1fa8d02dc9e864d0717ae24e7ab40328136f2c` : succès.
- La PR #22 indique explicitement qu'elle dépend de la protection serveur de la PR #12 et ne doit pas être fusionnée/activée avant validation et intégration de #12.
- Recette manuelle avec un vrai facteur TOTP et une invitation OWNER encore à effectuer.

## Matrice de tests avant fusion

| Scénario | Résultat attendu |
|---|---|
| Anonyme / JWT absent ou invalide | Refus |
| Authentifié AAL1, sans membership OWNER | Refus |
| AAL1 avec membership OWNER active | Refus |
| AAL2 sans membership OWNER | Refus |
| AAL2 avec membership OWNER active | Autorisé |
| Membership suspendue/révoquée | Refus |
| Conversation appartenant à un autre utilisateur | Refus |
| Invitation absente, expirée ou déjà réclamée | Refus |
| Invitation pending préexistante + compte confirmé + AAL2 | Réclamation unique autorisée |
| JWT expiré ou session repassée AAL1 | Refus jusqu'au renouvellement/challenge |
| Appel répété avec même request_id | Pas de doublon de messages |

## Séquence sûre restante

1. Ne pas dupliquer le correctif : poursuivre sur la PR #12 existante.
2. Ajouter/exécuter les tests d'intégration PostgreSQL sur une base jetable, avec JWT AAL1/AAL2 et utilisateurs OWNER de test.
3. Vérifier la migration SQL complète et les ACL après replay; contrôler les signatures réelles des fonctions et les dépendances.
4. Recetter le parcours MFA TOTP et la réclamation d'invitation avec un compte de test.
5. Faire une revue indépendante des PR #12 et #22, puis obtenir une approbation OWNER explicite.
6. Seulement après validation, envisager fusion et déploiement séparément; aucune application en production n'est autorisée par ce document.

## Limites de cette passe

Aucun code, migration, rôle, ACL, facteur MFA, invitation, secret ou donnée de production n'a été modifié. Les PR #12 et #22 restent des brouillons.
