# CASH ZONE — sécurité des opérations distantes et commissions

## État de cette branche

Cette branche est destinée aux corrections et aux tests. Elle ne modifie pas Supabase en production, ne déploie aucune Edge Function et ne contient aucune valeur de secret.

## Opérations Supabase distantes

Les scripts `supabase:push` et `supabase:deploy` exigent maintenant :
- `SUPABASE_PROJECT_REF` explicite (pas de cible déduite automatiquement de `.env.local`) ;
- `SUPABASE_ALLOW_REMOTE_CHANGES=1` ;
- pour le projet de production `gsybqmxspsuvtypmhtwr`, une confirmation distincte `SUPABASE_ALLOW_PRODUCTION_CHANGES=I_UNDERSTAND_THIS_MODIFIES_PRODUCTION`.

Les tests de garde remplacent `npx` par un faux exécutable et vérifient que les cas non autorisés ne lancent aucune commande Supabase.

## Agent de pronostics

Le CORS n'utilise plus `*`. Les origines connues sont explicitement autorisées et les autres origines de navigateur sont refusées. Les clients natifs sans en-tête Origin restent possibles, mais doivent toujours présenter un jeton Supabase valide.

Pour ajouter une origine, configurer le secret serveur `PREDICTION_AGENT_ALLOWED_ORIGINS` comme une liste séparée par des virgules. Exemple de développement local : `http://localhost:5173`. Ne pas placer de secret dans Vite ou dans le dépôt.

L'agent vérifie maintenant la session avec `auth.getUser(token)` avant de consommer le quota, impose JSON, limite le corps à 4 Ko et désactive la mise en cache des réponses.

## Bonus OWNER et commissions de parrainage

Les fonctions historiques `record_owner_bonus` et `record_referral_commission` sont actuellement révoquées pour les rôles clients. Les constats d'audit ne prouvent pas qu'un pipeline automatique les appelle. Cette branche ne les réactive pas sans test de préproduction.

Architecture à valider avant implémentation :
1. Recevoir uniquement des événements serveur signés par le partenaire et vérifier la signature, le partenaire, la devise, le montant et le statut.
2. Enregistrer un événement de revenu brut vérifié avec une clé d'idempotence unique (partenaire + identifiant d'événement + type).
3. Dans une transaction SQL atomique, enregistrer le revenu, le bonus OWNER de 30 % sur la base brute approuvée, et la commission de parrainage sur le taux explicitement configuré.
4. Enregistrer les inversions/chargebacks comme événements compensatoires idempotents ; ne jamais supprimer l'événement initial.
5. Séparer strictement les revenus partenaire, le compte de bonus OWNER, les commissions de parrainage et les portefeuilles FREE / POKER / REWARD.
6. Ne créditer un portefeuille qu'après vérification serveur de l'événement admissible. Les clics non qualifiés, événements simulés et callbacks répétés ne créent aucun crédit.

**Taux de parrainage choisi par l'OWNER : 15 %** des revenus bruts admissibles effectivement générés par l'utilisateur parrainé, après validation serveur de l'événement. Ce taux est une règle métier à implémenter dans le futur pipeline, pas une activation en production. La définition comptable du « brut » (notamment taxes, remboursements, annulations et frais partenaires) doit être validée avec les contrats partenaires avant calcul. Une même base de revenu ne doit pas être commissionnée plusieurs fois. Le bonus OWNER de 30 % reste une écriture distincte et ne doit pas être confondu avec un crédit REWARD. Les commissions doivent être annulées/compensées proportionnellement lorsqu'un revenu admissible est remboursé ou rétrofacturé.

## AYET — tests requis avant toute migration

La migration `20261202070000_ayet_chargeback_idempotency.sql` reste non appliquée. Les tests de préproduction doivent couvrir :
- conversion acceptée ;
- répétition de la même conversion ;
- chargeback réutilisant le même identifiant de transaction ;
- répétition du même chargeback ;
- chargeback supérieur au solde (solde FREE jamais négatif) ;
- vérification du delta réellement appliqué et du journal de transaction.

Confirmer auprès d'AYET le signe, la devise et les règles de répétition des montants de chargeback avant toute activation.

## Contrôles Auth / clés

La protection contre les mots de passe compromis doit être activée dans les paramètres Auth Supabase après vérification de l'impact sur les inscriptions. Le gestionnaire de clés reste non déployé tant que sa migration, ses secrets serveur, l'enrôlement MFA AAL2 OWNER et ses tests positifs/négatifs ne sont pas validés. Les valeurs de secrets ne doivent jamais être copiées dans une conversation, un fichier frontend ou les logs.

## Validation

- `bash scripts/test-remote-mutation-guards.sh`
- `npm ci`
- `npm run build`
- smoke test des fichiers de `dist`
- Tests Edge : l'OWNER indique qu'ils sont terminés et réussis ; conserver les rapports CI/logs de tests comme preuve avant activation.
- Revue manuelle des migrations et tests Edge en environnement isolé

Aucun résultat de build ou test Edge ne doit être déclaré réussi avant exécution réelle.

## Assistant OWNER et gestionnaire de clés

- `owner-control-agent` reste un copilote en lecture seule : il analyse et prépare, mais ne dispose pas d'outils généraux d'exécution.
- `integration-control-agent` est un service distinct réservé à l'OWNER exact, avec session récente, MFA TOTP AAL2, liste blanche de secrets, approbation UUID à usage unique et journal d'audit.
- La migration `20261202060000_secure_integration_admin.sql` et la fonction `integration-control-agent` ne sont pas appliquées/déployées en production.
- Le fichier `supabase/config.toml` impose maintenant `verify_jwt = true` pour cette fonction lors d'un futur déploiement.
- Avant son activation, configurer directement dans Supabase (jamais dans le chat) les noms de variables requis par la fonction : `CASH_ZONE_PROJECT_REF`, `OWNER_USER_ID`, `CASH_ZONE_SUPABASE_PAT`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, une clé publique Supabase et `INTEGRATION_ADMIN_ALLOWED_ORIGINS`.
- Les assistants privés exigent également une authentification MFA récente AAL2. Le compte OWNER doit d'abord enrôler TOTP et obtenir une session AAL2. Aucun secret ne doit être transmis au modèle IA.

## Résultats de l'audit Supabase (lecture seule)

Le dernier contrôle a relevé :
- protection contre les mots de passe compromis désactivée ;
- 27 fonctions `SECURITY DEFINER` exécutables par `authenticated` ;
- 19 groupes de politiques RLS permissives multiples (optimisation/performance à revoir).

Ces alertes ne justifient pas une révocation globale : plusieurs RPC sont volontairement destinées aux utilisateurs connectés ou vérifient le rôle OWNER dans leur corps. Il faut examiner chaque fonction et tester un utilisateur normal et l'OWNER avant de changer les grants. La protection des mots de passe compromis se règle dans les paramètres Auth Supabase ; elle n'a pas été modifiée en production.
