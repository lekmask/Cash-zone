# Matrice de recette physique — iPhone SE et iPhone 13

**Statut initial : PRÉPARÉE — NON EXÉCUTÉE.** Aucun appareil physique n'a été piloté depuis l'environnement de développement. Chaque ligne doit être remplie avec une preuve réelle avant de passer à VALIDÉ.

## Règles de recette

- Tester les deux appareils séparément; ne pas déduire le résultat de l'un à partir de l'autre.
- Relever le modèle exact, version iOS, version Safari/Telegram, build Git SHA, URL, date/heure et type de réseau.
- Utiliser des comptes de test distincts lorsque cela est possible; ne jamais partager les sessions ou les cookies entre appareils.
- Commencer par les parcours en lecture seule. Les mutations wallet/retrait/mission, commandes OWNER, mémoire Blomp, workers, scheduler, et toute opération financière restent désactivées ou sur projet isolé.
- Ne pas activer les écritures mémoire ou les flags Blomp pour la recette. Pas de transfert ou suppression d'objet réel.
- Pour chaque action cliquable, vérifier l'état avant/après, l'URL/route, le retour visuel, l'appel réseau attendu et l'absence d'appel non attendu.
- Toute preuve doit être expurgée des jetons, cookies, identifiants personnels, clés, données bancaires et secrets.

## États à utiliser

| État | Définition |
|---|---|
| PRÉPARÉ | Étape décrite, pas encore jouée |
| PASS | Résultat observé conforme avec preuve attachée |
| FAIL | Résultat observé non conforme; ticket/PR lié |
| BLOCKED | Prérequis absent ou action protégée |
| NOT APPLICABLE | Contrôle hors périmètre de l'appareil |

## Parcours communs — à répéter sur chaque téléphone

| ID | Parcours | Action sûre | Résultat attendu | Preuve |
|---|---|---|---|---|
| MOB-001 | Démarrage | Ouvrir l'URL de l'app | Chargement sans écran blanc ni erreur JS | Capture + console expurgée |
| MOB-002 | Navigation | Ouvrir chaque entrée du menu, retour, liens internes | Route et titre cohérents, aucun lien mort | Vidéo courte ou captures |
| MOB-003 | Mise en page | Tester largeur portrait, clavier ouvert/fermé, safe-area bas/haut | Aucun contrôle masqué, aucun débordement horizontal | Captures |
| MOB-004 | Session | Connexion e-mail sur compte de test, rechargement, déconnexion | État cohérent; session révoquée après déconnexion | Capture + trace auth expurgée |
| MOB-005 | Réseau | Passer Wi-Fi → cellulaire → hors-ligne → retour en ligne | Erreur explicite et reprise sans double action | Vidéo + requêtes expurgées |
| MOB-006 | Interaction | Double-taper un contrôle de lecture/recherche | Un seul résultat logique; boutons désactivés pendant chargement si nécessaire | Capture + journal réseau |
| MOB-007 | Accessibilité | VoiceOver, focus, ordre de tabulation, contraste, Dynamic Type | Contrôles nommés, focus visible, texte utilisable | Enregistrement + notes |
| MOB-008 | Historique | Retour navigateur, fermeture/réouverture, rafraîchissement | Pas de fuite d'une page protégée ni d'état incohérent | Captures |
| MOB-009 | Anti-double-envoi retrait (PR #355) | En environnement isolé avec RPC mockée/différée, double-taper Demander | Un seul appel RPC en vol, bouton désactivé et libellé Envoi… puis réactivation; aucun test de retrait réel | Capture + compteur d'appels réseau |
| MOB-010 | Idempotence serveur retrait | Sur base jetable, envoyer deux fois le même `request_id` et le même montant, y compris depuis deux sessions de test | Même ID de retrait retourné; un seul débit REWARD, une ligne withdrawal et une ligne ledger | pgTAP + comparaison des comptes avant/après |
| MOB-011 | Idempotence serveur achat cadeau | Sur base jetable, rejouer le même `purchase_id` pour la même carte | Même ID de commande; un seul débit, une seule commande, une seule décrémentation du stock et une ligne ledger | pgTAP + stock/wallet/ledger |
| MOB-012 | Validation preuves mission | Envoyer `{}`, un objet JSON valide, un tableau, un scalaire et un payload au-delà de la limite définie | Accepter le format vide actuel et les objets valides bornés; rejeter les formes et tailles non permises sans écrire | pgTAP + taille octets |
| MOB-013 | Juridiction ISO | En recette OWNER AAL2 isolée, tester code ISO valide normalisé, code inconnu et UUID profil absent | Pays normalisé en majuscules; code hors allowlist et profil absent refusés clairement | pgTAP + résultat RPC |


## Parcours OWNER — lecture seule uniquement

| ID | Parcours | Action sûre | Résultat attendu | Preuve |
|---|---|---|---|---|
| OWN-001 | Accès espace OWNER | Ouvrir l'entrée OWNER avec compte de test OWNER autorisé | L'espace est visible uniquement avec rôle OWNER et AAL2 | Capture des états autorisé/refusé |
| OWN-002 | Compte utilisateur | Ouvrir la session avec un compte USER de test | L'entrée OWNER est absente ou refusée côté serveur | Capture + réponse HTTP expurgée |
| OWN-003 | Contremaître | Lire l'état de la file et le journal | Aucune tâche n'est créée/claimée par simple ouverture | Capture + journal lecture seule |
| OWN-004 | Architecture Live | Ouvrir les panneaux, développer/réduire les sections | Les contrôles de lecture répondent sans mutation | Vidéo courte |
| OWN-005 | Mémoire IA | Lire le statut/configuration sans action remember/delete | Les flags restent inchangés; aucune requête PUT/DELETE Blomp | Trace réseau expurgée |
| OWN-006 | Commandes protégées | Vérifier seulement la présence de confirmation/disabled state; ne pas confirmer | Aucune commande ne part sans approbation explicite | Capture + réseau |

## Telegram Mini App

| ID | Contrôle | Résultat attendu | Preuve |
|---|---|---|---|
| TMA-001 | Ouvrir dans Telegram iOS réel | WebApp initialise sans dépendre d'un navigateur externe | Capture + version Telegram |
| TMA-002 | Vérifier initData côté serveur | Signature, auth_date et user contrôlés côté serveur; pas de confiance au client | Log serveur expurgé |
| TMA-003 | Fermer/réouvrir la Mini App | Session et retour Telegram cohérents | Vidéo courte |
| TMA-004 | Safe-area / clavier | Aucun champ ni bouton masqué par l'interface Telegram | Captures |
| TMA-005 | Reprise après réseau interrompu | Fermer le réseau pendant un appel non financier puis rétablir | État d'erreur clair, aucune action métier rejouée automatiquement deux fois | Vidéo + trace réseau |
| TMA-006 | Expiration/rejeu initData | Tester côté serveur une initData expirée puis une répétition de la même preuve | Rejet serveur des données expirées/rejouées selon la fenêtre configurée | Logs Edge expurgés + réponse |
| TMA-007 | Ouverture de liens / retour Mini App | Ouvrir un lien externe autorisé puis revenir dans Telegram | Pas de fuite de session; navigation et bouton retour cohérents | Vidéo courte |


## Fiche de preuve par appareil

Copier cette fiche pour iPhone SE puis iPhone 13.

- Appareil / modèle :
- Version iOS :
- Navigateur ou Telegram + version :
- CASH ZONE commit SHA / URL :
- Date et heure avec fuseau :
- Réseau :
- Compte de test / rôle (identifiant anonymisé) :
- ID de test :
- État : PRÉPARÉ / PASS / FAIL / BLOCKED / NOT APPLICABLE
- Résultat observé :
- Capture / vidéo / trace expurgée :
- Ticket ou PR si FAIL :
- Testeur :

## Critères de sortie

- Chaque contrôle MOB-001 à MOB-013 exécuté sur les deux appareils; les contrôles financiers et OWNER restent exclusivement sur environnement jetable avec comptes de test.
- Parcours OWNER exécutés uniquement avec comptes de test et sans mutation protégée.
- Telegram Mini App exécutée dans Telegram réel; Safari seul ne valide pas ce volet.
- Aucun test marqué PASS sans preuve attachée.
- Aucun déploiement, activation de worker, écriture Blomp ou mutation de production dans cette recette.
- Les différences entre appareils sont consignées séparément; aucune validation croisée implicite.


## Limite spécifique retrait — PR #355

La branche PR #355 ajoute un verrou client synchrone et un état de chargement pour empêcher les doubles taps pendant une requête en vol. La recette MOB-009 doit confirmer ce comportement sur iPhone SE et iPhone 13 avec un RPC mocké ou un projet jetable. Cette protection ne remplace pas l'idempotence serveur : rejeu réseau, second appareil ou nouvelle session peuvent encore soumettre une seconde demande tant que le RPC n'accepte pas une clé de requête unique. Ne jamais valider ce test en envoyant un retrait réel sur la production.


## État des tests backend MOB-010 à MOB-013 — PR #358

Les mécanismes serveur correspondants sont maintenant implémentés dans la branche isolée `fix/security-definer-idempotency-clean-20261206`, PR #358, HEAD `8fbb779bf0a6829d515c8a5edcc67dffe4d97e1c`. La recette Supabase locale jetable #47604554053 est SUCCESS : 16 fichiers pgTAP / 184 tests PASS, dont les 30 assertions du nouveau fichier `security_definer_idempotency.sql`. Cela valide le backend sur base jetable, pas l'interface mobile ni la production.

- MOB-010 à MOB-013 : backend développé et testé sur environnement local jetable.
- MOB-009 : critères préparés; interaction mobile différée/mockée non exécutée.
- iPhone SE : PRÉPARÉ / NON EXÉCUTÉ.
- iPhone 13 : PRÉPARÉ / NON EXÉCUTÉ.
- Telegram Mini App iOS réel : PRÉPARÉE / NON EXÉCUTÉE.

Ne jamais utiliser un retrait, un achat, un changement de juridiction ou une preuve de mission de production pour cette recette. Les clés d'idempotence doivent être générées une fois par intention et conservées lors des retries incertains; un rejeu avec le même identifiant mais des paramètres différents doit être refusé.

## Prévisualisation — blocage d'isolation backend

Le bot Cloudflare a annoncé un aperçu de branche pour le HEAD de PR #358 : https://2ac2afbd-cash-zone.krs93bangbang.workers.dev. Toutefois, le workflow `.github/workflows/deploy-pages.yml` injecte l'URL Supabase de production dans la configuration de build PR. Cet aperçu ne doit donc pas être traité comme un environnement de test isolé : aucune connexion de compte réel, aucun appel RPC authentifié et aucune mutation ne sont autorisés depuis cet aperçu.

La recette interactive exige un projet Supabase staging/preview distinct, identifié et confirmé par OWNER, puis une configuration de build explicitement liée à ce projet. Le dépôt signale déjà un écart entre la référence de production `gsybqmxspsuvtypmhtwr` et une référence de preview `fgcceegdnrtdgskvwjlr`; cette dernière n'est pas encore confirmée comme cible de recette. Ne pas modifier les variables de production pour contourner ce blocage.

## Règles de preuve

Les statuts backend pgTAP, CI, aperçu Cloudflare, tests physiques iOS et tests Telegram sont indépendants. Aucun ne vaut preuve pour un autre. Aucun test ne passe à PASS sans capture/trace réelle expurgée et associée au bon appareil, au bon SHA et à la bonne URL. Aucun db push, migration de production, déploiement, activation de worker, écriture Blomp ou action financière réelle n'est autorisé dans cette recette.


## Prévol contrôlé — staging Supabase et appareils (mise à jour 2026-12-06)

### Gate 0 — environnement isolé
- [ ] Branche Supabase de prévisualisation créée après accord OWNER sur le coût horaire.
- [ ] Référence Supabase de preview relevée depuis le résultat de création; ne pas réutiliser une référence supposée.
- [ ] Variables de build PR dédiées `VITE_PREVIEW_SUPABASE_URL` et `VITE_PREVIEW_SUPABASE_PUBLISHABLE_KEY` configurées; aucun secret/service-role dans le navigateur.
- [ ] Workflow PR échoue fermé si ces variables de preview sont absentes ou si l'URL ne correspond pas au projet preview.
- [ ] Vérifier que le build PR n'embarque jamais l'URL ni la clé publishable de production.
- [ ] Appliquer et rejouer les migrations de la branche PR uniquement sur la base preview; vérifier pgTAP et l'historique avant toute recette.
- [ ] Comptes et données de test dédiés; aucun compte réel, solde réel, retrait, achat ou donnée de production.

### Gate 1 — recette web contrôlée
- [ ] Confirmer dans l'application compilée l'URL Supabase preview et la référence de projet attendue.
- [ ] Connexion / déconnexion avec compte de test; vérifier les appels réseau et l'isolation des données.
- [ ] Tester le retrait uniquement avec RPC mockée ou fixtures de test; aucun paiement réel.
- [ ] Tester les missions et les parcours OWNER en lecture seule; aucune commande protégée.
- [ ] Capturer console, requêtes réseau et résultats expurgés avec SHA et URL de preview.

### Gate 2 — iPhone SE
- [ ] Relever modèle exact, iOS, navigateur, SHA, URL, date/heure et réseau.
- [ ] Exécuter MOB-001 à MOB-008 et MOB-009 sur mock; MOB-010 à MOB-013 restent sur base jetable.
- [ ] Captures/vidéo et traces expurgées attachées; PASS uniquement avec preuve.

### Gate 3 — iPhone 13
- [ ] Refaire indépendamment MOB-001 à MOB-009; ne pas réutiliser les preuves iPhone SE.
- [ ] Relever modèle exact, iOS, navigateur, SHA, URL, date/heure et réseau.
- [ ] Captures/vidéo et traces expurgées attachées; PASS uniquement avec preuve.

### Gate 4 — Telegram iOS réel
- [ ] Ouvrir depuis Telegram iOS réel; Safari seul ne valide pas TMA.
- [ ] Exécuter TMA-001 à TMA-007 avec compte de test et réseau contrôlé.
- [ ] Vérifier initData côté serveur et expurger les journaux; ne jamais joindre initData, jetons ou cookies bruts.

**Blocage actuel :** aucun environnement Supabase preview n'est disponible dans la liste des projets/branches. Le tarif retourné pour créer une branche de preview dans l'organisation choisie est de 0,01344 par heure. Aucune branche n'a été créée; l'accord OWNER sur ce coût est requis. Les recettes iPhone SE, iPhone 13 et Telegram restent PRÉPARÉES / NON EXÉCUTÉES.

## Contrôle statique automatisé des handlers (2026-12-06)

Le script scripts/ui-interaction-inventory.mjs analyse l'AST de tous les fichiers JSX/TSX dans src, inventorie les éléments interactifs et détecte les handlers vides/non exécutables. Il est lancé dans la Quality CI via npm run test:ui-interactions.

Cette vérification est commune au code, mais ne fusionne pas les preuves des appareils :
- iPhone SE : MOB-001 à MOB-013 PRÉPARÉ / NON EXÉCUTÉ tant qu'une capture/trace sur l'appareil n'est pas jointe.
- iPhone 13 : MOB-001 à MOB-013 PRÉPARÉ / NON EXÉCUTÉ tant qu'une capture/trace indépendante n'est pas jointe.
- Telegram iOS réel : TMA-001 à TMA-007 NON EXÉCUTÉ.
La CI statique ne passe jamais ces lignes à PASS.

## Preuve CI interaction source — HEAD 8f84c93

Le scanner commun a parcouru 12 fichiers JSX/TSX, recensé 358 éléments interactifs et 309 handlers; 0 handler vide et 0 avertissement après correction du faux positif sur le bouton submit natif du formulaire de retrait. Quality push/PR et Secret scan sont SUCCESS; Pages build SUCCESS, publication SKIPPED. Cette preuve est commune au dépôt, elle ne remplace aucune capture physique SE/13.

La cartographie complète des handlers (309 entrées, fichier/ligne/événement/expression d'action) est publiée dans docs/audit/2026-12-06-ui-interaction-inventory.json. Les 91 références fonction/prop restent à vérifier contre leurs implémentations/contrats; 218 callbacks inline sont recensés. La preuve reste statique et ne passe aucun test physique appareil à PASS.
