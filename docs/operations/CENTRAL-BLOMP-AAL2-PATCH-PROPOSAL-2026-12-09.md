# CENTRAL BLOMP — proposition de correctif AAL2 (brouillon, non appliqué)

Date : 9 décembre 2026  
Projet Supabase : `mudinaanjnmzsnqeqfvo`  
Statut : proposition d'architecture et de tests uniquement. Aucun SQL, code déployé, rôle, ACL ou donnée n'a été modifié.

## 1. Constat vérifié en lecture seule

La fonction `public.is_blump_owner()` vérifie uniquement l'existence d'une appartenance active avec le rôle `owner` dans `blump_private.owner_memberships`. Elle ne vérifie pas le niveau AAL2.

Les fonctions SECURITY DEFINER suivantes sont accordées à `authenticated` et délèguent leur contrôle d'accès à `is_blump_owner()` :
- `append_blump_assistant_messages(uuid, uuid, text, text)` : écrit les messages de conversation.
- `get_blump_agent_prompt(text)` : lit les instructions système d'un agent depuis le schéma privé.
- `get_or_create_blump_assistant_conversation(text)` : crée ou retrouve une conversation OWNER.

La fonction `request_blump_owner_access()` peut créer une ligne `owner` avec le statut `invited`. Le code observé ne l'active pas directement. Il reste à vérifier le parcours de réclamation d'invitation et toutes les transitions de statut avant de conclure que ce flux est entièrement sûr.

## 2. Stratégie recommandée — correction la plus étroite

Ne pas modifier globalement `is_blump_owner()` : elle peut être utilisée par des écrans ou parcours de lecture qui ne doivent pas nécessairement exiger une authentification renforcée.

Préparer un contrôle dédié, par exemple `is_blump_owner_aal2()`, qui :
1. exige un utilisateur authentifié (`auth.uid() IS NOT NULL`) ;
2. exige un claim d'authentification AAL2 valide dans le JWT courant (même convention que le contrôle AAL2 déjà éprouvé dans CASH ZONE, à confirmer avec la version de Supabase et le flux de rafraîchissement de session CENTRAL BLOMP) ;
3. exige une appartenance OWNER active ;
4. retourne false ou lève une erreur contrôlée en l'absence de l'une de ces conditions.

Remplacer le contrôle dans les trois RPC listées ci-dessus par ce contrôle renforcé. Conserver les vérifications existantes de propriété de conversation, de validation des contenus, d'existence de l'agent et les limites de longueur.

Pour `central-assistant`, ajouter aussi une vérification AAL2 explicite côté Edge Function après validation du JWT, avant l'appel au fournisseur IA ou toute lecture/écriture de conversation. La vérification SQL reste obligatoire : le contrôle Edge seul ne doit pas devenir l'unique barrière.

Ne pas révoquer globalement les grants `authenticated` et ne pas changer les privilèges des autres fonctions. Confirmer les ACL de la nouvelle fonction et l'exposition effective avant toute proposition de migration.

## 3. Tests obligatoires en environnement isolé

| Scénario | Résultat attendu |
|---|---|
| Anonyme, sans JWT | Refus |
| Utilisateur authentifié AAL1, sans membership OWNER | Refus |
| Utilisateur AAL1 avec membership OWNER active | Refus |
| Utilisateur AAL2 sans membership OWNER | Refus |
| Utilisateur AAL2 avec membership OWNER active | Autorisé |
| Membership OWNER suspendue/révoquée | Refus, même avec AAL2 |
| Conversation appartenant à un autre utilisateur | Refus |
| Agent inexistant ou inactif | Refus |
| Répétition du même request_id | Pas de doublon de messages |
| JWT expiré ou AAL2 non rafraîchi | Refus jusqu'au renouvellement de session |

Ajouter des tests Edge Function : aucun appel fournisseur IA avant validation AAL2; réponses d'erreur sans fuite de prompt, e-mail, token ou contenu de conversation.

## 4. Régression et sécurité

- Tester les écrans OWNER, l'ouverture de conversation, le chargement du prompt, l'envoi/réception de messages et la reprise de session.
- Vérifier le comportement après expiration/rafraîchissement du JWT et après retrait de membership.
- Vérifier que les journaux ne contiennent ni secrets ni contenu sensible inutile.
- Exécuter les advisors Supabase et les tests d'intégration après implémentation.
- Examiner les dépendances de `is_blump_owner()` avant toute évolution de cette fonction.
- Vérifier la fonction de réclamation d'invitation : seule une invitation préexistante, émise par une voie OWNER autorisée, doit pouvoir devenir active; une simple demande ne doit jamais accorder de privilège.

## 5. Séquence proposée — aucune exécution automatique

1. Revoir la fonction de réclamation d'invitation et les transitions de `owner_memberships`.
2. Créer une branche de code isolée et une migration candidate, sans l'appliquer à la base distante.
3. Déployer sur un projet Supabase jetable avec comptes de test AAL1/AAL2.
4. Exécuter toute la matrice de tests et les tests de régression.
5. Faire relire le diff SQL, les ACL et le code Edge.
6. Soumettre une PR brouillon distincte; demander une approbation explicite avant toute application en production.

## 6. État

- [x] Définitions SQL et ACL des quatre fonctions principales relues en lecture seule.
- [x] Point AAL2 manquant confirmé sur le contrôle OWNER CENTRAL BLOMP.
- [x] Proposition de correction étroite et matrice de tests préparées.
- [ ] Parcours complet de réclamation d'invitation à vérifier.
- [ ] Patch code/migration candidate à écrire après revue du flux d'invitation.
- [ ] Tests sur projet isolé.
- [ ] Approbation explicite avant toute action en production.
