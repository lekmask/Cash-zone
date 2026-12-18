# CASH ZONE — Prévol de validation physique iPhone 13

**Commande :** `CASHZONE-20261206-IP13-342-362-03`  
**Instance propriétaire :** `iphone-13`  
**PR de référence :** [#362](https://github.com/lekmask/Cash-zone/pull/362)  
**HEAD initial contrôlé :** `c281785cf62ce031db185b0dac59d9624efe1759`  
**Statut :** PRÉPARÉ — aucun test physique exécuté depuis cet environnement.

## 1. Règle de preuve indépendante

Les preuves iPhone 13 sont exclusivement celles capturées sur l'iPhone 13. Ne pas copier une capture, un résultat ou un statut de l'iPhone SE. Pour chaque contrôle, conserver l'appareil, le build SHA, l'URL, la date/fuseau, le réseau et une preuve expurgée.

## 2. Préflight statique/mock sans backend

Tant qu'un projet Supabase staging n'est pas disponible et identifié, limiter la recette à une preview statique ou à un mock réseau contrôlé :

- vérifier chargement, navigation, responsive, clavier et safe-area;
- tester les interactions locales et états de chargement avec réponses mockées;
- contrôler liens, boutons, retours visuels et erreurs réseau simulées;
- ne pas saisir de compte réel et ne pas effectuer d'authentification;
- bloquer les appels vers les RPC, wallet, retraits, missions payées, OWNER, workers et mémoire;
- inspecter la configuration compilée et les requêtes réseau pour s'assurer qu'aucune URL/clé de production n'est embarquée ou appelée.

**Important :** le build PR standard ne peut pas être utilisé pour une recette authentifiée tant que la configuration du workflow peut pointer vers Supabase production. Le preview Cloudflare précédemment repéré n'est pas un staging backend et ne doit pas recevoir de session réelle.

## 3. Fiche à remplir sur l'iPhone 13 réel

- Appareil / modèle exact :
- Version iOS :
- Navigateur / version ou Telegram iOS / version :
- Build SHA :
- URL de preview :
- Référence du backend : `NONE — MOCK ONLY` jusqu'à validation d'un staging isolé
- Date et heure avec fuseau :
- Réseau (Wi-Fi / cellulaire / hors ligne) :
- Compte : `AUCUN — recette statique`
- Testeur :
- Capture / vidéo / trace expurgée :
- Résultat observé :
- État : `PRÉPARÉ / PASS / FAIL / BLOCKED / NOT APPLICABLE`

## 4. Parcours iPhone 13

| ID | Contrôle | Préparation / preuve requise | État |
|---|---|---|---|
| IP13-MOB-001 | Démarrage | Capture chargement + console expurgée | PRÉPARÉ |
| IP13-MOB-002 | Navigation | Capturer chaque entrée/menu/retour/lien | PRÉPARÉ |
| IP13-MOB-003 | Mise en page | Portrait, clavier ouvert/fermé, safe-area, absence de débordement | PRÉPARÉ |
| IP13-MOB-004 | Session | Hors périmètre en mock; à exécuter uniquement sur staging isolé avec compte de test | BLOCKED |
| IP13-MOB-005 | Réseau | Wi-Fi/cellulaire/hors-ligne avec requêtes mockées | PRÉPARÉ |
| IP13-MOB-006 | Double interaction | Double tap sur recherche/lecture mockée; vérifier une seule action logique | PRÉPARÉ |
| IP13-MOB-007 | Accessibilité | VoiceOver, focus, Dynamic Type, contraste | PRÉPARÉ |
| IP13-MOB-008 | Historique | Retour, rafraîchissement, fermeture/réouverture | PRÉPARÉ |
| IP13-MOB-009 | Anti-double-envoi retrait | RPC mockée/différée seulement; aucun retrait réel | PRÉPARÉ |
| IP13-MOB-010 à 013 | Tests backend | Déjà couverts par tests pgTAP locaux de PR #358; ne pas rejouer depuis l'appareil | BACKEND CI UNIQUEMENT |
| IP13-OWN-001 à 006 | Parcours OWNER | Lecture seule sur compte de test; bloque tant qu'un staging authentifié n'existe pas | BLOCKED |
| IP13-TMA-001 à 007 | Telegram iOS réel | Ouvrir depuis Telegram réel; vérifier initData côté serveur sur staging | BLOCKED |

Un contrôle ne passe à PASS qu'avec une preuve attachée, liée au SHA et à l'URL testés.

## 5. Staging — décision technique sans création

- Option gratuite vérifiée : stack Supabase locale jetable en CI, adaptée au replay migrations et pgTAP; non accessible comme backend distant depuis le téléphone.
- Option sans backend : preview statique/mock, adaptée à l'interface et aux interactions non authentifiées.
- Option staging distant : branche Supabase évaluée à `0.01344 par heure` selon le devis consulté. Aucune branche créée.
- Deux projets existants sont visibles dans l'organisation; aucun ne sera réaffecté à la recette sans vérification de son propriétaire, de son contenu, de ses paramètres et autorisation OWNER.
- La référence de projet de preview évoquée dans des documents antérieurs n'est pas confirmée comme environnement staging; ne pas l'utiliser ni la configurer par supposition.
- Un workflow de build authentifié doit échouer fermé si les variables de preview dédiées sont absentes ou si la référence/URL correspond à la production. Utiliser uniquement la publishable key de staging côté client; aucun service-role dans le bundle.

## 6. Gate avant tests Auth/RPC sur appareil

1. OWNER confirme le projet/branche staging et le coût éventuel.
2. Référence projet récupérée directement depuis le résultat de création/contrôle.
3. Variables de build dédiées au staging et validation fail-closed.
4. Migrations de la branche replayées sur ce staging, pgTAP vert, historique vérifié.
5. Compte de test distinct et données synthétiques.
6. Vérification du bundle et du réseau : aucune requête vers production.
7. Seulement ensuite, tests MOB-004, OWN-001 à OWN-006 et TMA-001 à TMA-007.

## 7. Événements de registre — instance iphone-13

| event_id | action | statut | preuve |
|---|---|---|---|
| `IP13-362-03-01` | Relecture HEAD PR #362 et CI initiale | RÉUSSI | HEAD `c281785cf62ce031db185b0dac59d9624efe1759`; runs 47609462550, 47609462654, 47609462528 |
| `IP13-362-03-02` | Relecture matrice physique et gates staging | RÉUSSI | Matrice mobile de la branche UX |
| `IP13-362-03-03` | Préparation recette statique/mock indépendante | RÉUSSI | Présent document |
| `IP13-362-03-04` | Validation physique iPhone 13 | EN ATTENTE APPAREIL | Aucun contrôle physique exécuté |
| `IP13-362-03-05` | Auth/RPC et parcours OWNER | BLOQUÉ | Aucun staging distant isolé confirmé |
| `IP13-362-03-06` | Création staging distant | EN ATTENTE OWNER | Devis horaire disponible; aucune ressource créée |
| `IP13-362-03-07` | Build et smoke tests du commit de préflight | RÉUSSI | Run 47610131625, job 145957670343; build, UX/wallet safety smoke et Offerwall checks SUCCESS |
| `IP13-362-03-08` | Publication GitHub Pages | IGNORÉ_DÉJÀ_PROUVÉ / SKIPPED | Job 145957737942 SKIPPED; aucun déploiement déclenché |
| `IP13-362-03-09` | Validation physique et authentifiée iPhone 13 | EN ATTENTE APPAREIL / BLOQUÉ | Aucune preuve physique; staging isolé non confirmé |

Les événements sont append-only. Chaque nouvel essai devra ajouter un event_id. Aucun PASS physique ne peut être déduit d'un workflow CI.

## Mise à jour — inventaire statique commun des interactions

La branche UX #332 ajoute scripts/ui-interaction-inventory.mjs, qui parcourt l'AST de tous les JSX/TSX de src, compte les contrôles/handlers et échoue sur les handlers vides ou non exécutables. Le script est exécuté par la Quality CI via npm run test:ui-interactions.

Cette preuve est une vérification statique du code partagé. Elle ne constitue pas un test physique iPhone 13, un test Safari/Telegram, une preuve de clic réel ou une validation réseau. Pour iPhone 13, MOB-001 à MOB-013 restent PRÉPARÉ / NON EXÉCUTÉ jusqu'à réception des captures/vidéos et traces expurgées propres à cet appareil.

## Dernière preuve commune du scanner (HEAD 3bbc9d9)

Quality CI push/PR et Secret scan réussis; Pages build réussi, publication ignorée. Scanner : 12 fichiers JSX/TSX, 358 contrôles natifs, 309 handlers, 0 handler vide et 0 avertissement. Cette preuve ne valide pas les clics sur l'iPhone 13 lui-même; MOB-001 à MOB-013 restent PRÉPARÉ / NON EXÉCUTÉ.

## Cartographie des actions partagée

La cartographie complète des 309 handlers (fichier, ligne, événement, type et expression d'action) est versionnée dans la PR #332 : https://github.com/lekmask/Cash-zone/blob/audit/ux-interactions-network-security-2026-12-06/docs/audit/2026-12-06-ui-interaction-inventory.json

Résumé : 91 références de fonction/prop et 218 callbacks inline; 0 handler vide et 0 avertissement statique. Les références fonction/prop restent à relier à leur implémentation ou au contrat de prop; la preuve ne remplace pas l'exécution iPhone 13.

Contrôle source des références : 91 occurrences sur 79 paires fichier/symbole sont reliées à une déclaration/import/prop du même fichier par heuristique; 0 non résolue. Ce résultat reste statique et ne prouve pas l'exécution sur iPhone 13.
