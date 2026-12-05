# CASH ZONE — réconciliation profils, avatars et Realtime

Date de l'audit : 2026-12-05  
Projet Supabase audité : `gsybqmxspsuvtypmhtwr` (`cash-zone`, eu-west-3)  
PR fonctionnelle concernée : [#241](https://github.com/lekmask/Cash-zone/pull/241)  
Protocole appareils existant : [#271](https://github.com/lekmask/Cash-zone/pull/271)

## Règles de sécurité

- Audit de production effectué en lecture seule.
- Aucune migration appliquée, aucune ligne modifiée, aucun objet Storage écrit/supprimé.
- Aucun déploiement, aucune fusion de PR.
- Les tests qui écrivent doivent être exécutés uniquement sur un projet Supabase de test isolé avec deux appareils de test.
- Ne pas modifier les portefeuilles, soldes, transactions, retraits, rôles ou liens Telegram réels.

## État réel observé (lecture seule)

### Historique et colonnes

La base contient la migration distante `20261205151628 / complete_user_profiles_022`. Les colonnes `profiles.username` et `profiles.avatar_path` existent déjà.

État constaté :
- 2 profils; 2 pseudos sont actuellement NULL.
- `username` est nullable, sans valeur par défaut.
- Contrainte existante `profiles_username_format`: `username IS NULL OR username ~ '^[a-z0-9_]{3,24}$'`.
- Index unique insensible à la casse déjà présent : `profiles_username_unique_ci` sur `lower(username)`, partiel lorsque le pseudo n'est pas NULL.
- RLS activé et politiques existantes : lecture de son propre profil (ou OWNER) et mise à jour de son propre profil.
- Les droits UPDATE observés pour `authenticated` sont limités à `display_name`, `username`, `avatar_path`.
- Aucun trigger utilisateur sur `profiles` n'a été trouvé au moment de l'audit.

La migration PR #241 est donc un complément, pas une création de colonnes. Sa version initiale ajoutait un second index équivalent, une contrainte de casse différente et réécrivait les métadonnées du bucket déjà provisionné. Ces opérations sont évitées dans cette branche. Le remplissage des seuls pseudos NULL, le défaut et NOT NULL restent proposés dans la migration PR, mais ne sont pas exécutés en production.

### Avatars

- Bucket `avatars`: privé.
- Limite : 5 242 880 octets (5 MiB).
- MIME : JPEG, PNG, WEBP.
- Quatre politiques `storage.objects` présentes : SELECT, INSERT, UPDATE, DELETE; chaque politique limite le chemin au premier segment égal à `auth.uid()`.
- Aucun objet avatar réel n'était présent lors du comptage.

L'interface crée une URL signée d'une heure et téléverse vers un chemin `<user_id>/<nonce>.<extension>`. Le test de téléversement/remplacement/suppression reste à exécuter sur un compte de test; ne pas utiliser de photo ni de compte réel pour ce test.

### Realtime

La publication `supabase_realtime` existe et publie INSERT, UPDATE, DELETE et TRUNCATE. Elle contient 11 tables :
`profiles`, `wallets`, `transactions`, `mission_completions`, `referrals`, `referral_commissions`, `withdrawals`, `gift_orders`, `owner_agent_tasks`, `owner_agent_messages`, `assistant_messages`.

L'identité de réplication de `profiles`, `wallets` et `transactions` est DEFAULT (clé primaire); `owner_agent_messages` est FULL. Les dix autres tables sauf cette dernière sont DEFAULT. Pour le flux UPDATE/DELETE, les tests doivent confirmer le comportement côté client avec RLS et le filtre utilisateur. L'appartenance à la publication ne prouve pas à elle seule qu'un abonnement client fonctionne.

## Correction de cohérence du pseudo

La contrainte réelle de la base n'accepte que les minuscules, alors que le formulaire initial acceptait aussi les majuscules et envoyait la valeur sans normalisation. Cela pouvait produire un refus SQL après validation du formulaire.

La branche normalise désormais le pseudo en minuscules avant validation et envoi. Les tests Node couvrent :
- conversion majuscules/espaces en minuscules;
- limites 3 et 24 caractères;
- refus des caractères interdits;
- refus des valeurs vides/nulles.

La migration de la PR réutilise l'index unique existant lorsqu'il est déjà présent et ne réécrit plus le bucket Storage ni ses politiques.

## Protocole de validation avant fusion

### A. Migration sur base isolée uniquement

1. Créer/restaurer une branche Supabase de test ou une base isolée sans données personnelles.
2. Rejouer l'ensemble des migrations dans l'ordre et vérifier que `20261205151628` précède la migration profil de cette PR.
3. Vérifier que les pseudos NULL reçoivent des identifiants déterministes en minuscules, uniques et conformes.
4. Vérifier `username NOT NULL`, défaut, index unique insensible à la casse, contrainte de format et contrainte de chemin avatar.
5. Vérifier que les seuls champs UPDATE accordés à `authenticated` sont les champs profil prévus et que la politique RLS reste limitée au propriétaire.
6. Rejouer la migration une seconde fois dans un scénario idempotent uniquement si le runner de test permet un replay contrôlé; aucune répétition sur production.

### B. Avatars sur base isolée

1. Un utilisateur A téléverse un JPG/PNG/WEBP inférieur à 5 MiB dans `A/<nonce>.<ext>`.
2. A peut créer une URL signée et lire son image.
3. Un utilisateur B ne peut ni lire, ni remplacer, ni supprimer l'objet de A.
4. Les chemins hors du dossier A, les formats non autorisés et les fichiers supérieurs à 5 MiB sont refusés.
5. Le remplacement ne supprime l'ancien objet qu'après confirmation de la mise à jour du profil; vérifier le nettoyage d'échec.
6. Vérifier l'expiration de l'URL signée et le renouvellement de l'aperçu.

### C. iPhone SE / iPhone 13 — même version et compte de test

Sur les deux appareils, relever iOS, navigateur, URL et commit/build; ouvrir la même version et le même compte de test. Garder les sessions et données locales intactes.

1. Les deux clients s'abonnent à `profiles` avec une session authentifiée; relever le statut `SUBSCRIBED`.
2. Sur un environnement de test uniquement, modifier un champ non financier du profil de test depuis l'appareil A.
3. Vérifier la réception d'un seul événement UPDATE sur B, l'identité de ligne attendue et le rendu actualisé.
4. Inverser A/B.
5. Mettre B hors ligne puis en ligne; vérifier reconnexion et réabonnement.
6. Faire un rafraîchissement complet : l'état relu depuis Postgres doit correspondre au dernier état de test.
7. Vérifier qu'un autre compte ne reçoit pas les données du profil de test.
8. Ne pas modifier `wallets`, `transactions`, `withdrawals` ni aucun solde pour provoquer un événement.
9. Si aucun environnement de test n'est disponible, marquer les tests d'écriture « bloqués »; ne pas les remplacer par une mutation de production.

## Critères de sortie

- Tests unitaires de normalisation réussis.
- Build et CI réussis.
- Migration rejouée sur base isolée sans doublon ni perte de données.
- Tests Storage A/B passés.
- Tests Realtime exécutés dans les deux sens sur iPhone SE et iPhone 13.
- Aucun déploiement ni changement de production dans cette PR.

Les tests physiques iPhone et les tests Storage/Realtime isolés restent en attente jusqu'à exécution réelle; ils ne sont pas déclarés réussis par ce document.
