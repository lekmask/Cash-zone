# CASH ZONE — audit global et plan de fiabilisation

Date de l'audit : 2 décembre 2026  
Branche auditée : `feat/google-cloud-autonomous-ops`  
Branche de correction : `fix/cash-zone-auth-and-stability`

## Périmètre et limites

Audit statique du dépôt, des workflows GitHub, de la configuration Cloudflare et du projet Supabase associé. Aucun solde, compte, enregistrement métier, secret, paramètre cloud ou déploiement n'a été modifié. Les tests de connexion en conditions réelles n'ont pas été exécutés faute de session de test dédiée.

## État technique constaté

| Domaine | État observé | Commentaire |
|---|---|---|
| Application React/Vite | Présente | Application web existante et compilable dans les contrôles CI précédents |
| Interface mobile | Présente | Styles responsive, zones tactiles et safe-area iOS |
| Gestion d'erreur React | Présente | Error boundary dans `src/main.jsx` |
| Authentification Supabase | Partielle | Flux e-mail, inscription, récupération et OAuth présents ; clic de connexion signalé comme inopérant par le propriétaire |
| Redirection Auth | À fiabiliser | Ancienne URL Workers fixe, incompatible avec un déploiement sur une autre origine |
| Supabase | Actif | Projet sain, région Paris, 33 tables publiques |
| RLS | Activée | 33/33 tables publiques protégées ; six tables sans politique client à confirmer comme backend-only |
| Edge Functions | Déployées | Six fonctions répertoriées ; leur présence ne prouve pas que toutes les intégrations partenaires sont configurées |
| OWNER | À contrôler | Deux profils portent actuellement le rôle OWNER alors que le modèle attendu est un propriétaire unique |
| Fonctions SQL privilégiées | À auditer | 27 fonctions SECURITY DEFINER signalées ; revue individuelle requise, pas de révocation en bloc |
| Missions / roue / cadeaux | Partiels | Interfaces et structures présentes ; données et configuration opérationnelles à vérifier |
| Revenus publicitaires | Inactifs | Aucun partenaire publicitaire confirmé comme opérationnel |
| Retraits | Désactivés | Prestataire de paiement et validation de conformité manquants |
| Poker réel | Désactivé | Prestataire non configuré et autorisations réglementaires requises |
| Poker démo / machine à sous | Simulation | Aucun argent réel ne doit être présenté comme disponible |
| Pronostics IA | Partiels | Interface et fonction serveur présentes ; sources, quotas et qualité à tester |
| Telegram | Partiel | Fonction d'authentification présente ; recette Mini App à exécuter |
| Applications natives | Non construites | Aucun paquet iOS/Android natif confirmé |
| Cloudflare | Déployé | Worker CASH ZONE présent ; domaine personnalisé non configuré lors du contrôle |
| CI GitHub | Active | Contrôles de build et smoke tests réussis sur la branche auditée |
| Google Cloud | En attente | PR d'automatisation séparée non fusionnée au moment du contrôle |

## Corrections appliquées dans cette branche

1. Le formulaire de connexion utilise une validation contrôlée par l'application (`noValidate`) afin d'afficher les erreurs dans la fenêtre, y compris sur les navigateurs mobiles.
2. Le formulaire vérifie explicitement l'adresse e-mail, la longueur minimale du mot de passe et le nom affiché lors d'une inscription.
3. Les redirections de récupération de mot de passe et d'authentification sociale reviennent vers l'URL courante de l'application au lieu d'une URL Workers codée en dur.
4. Le smoke test UX vérifie ces garde-fous pour empêcher leur régression.

Ces changements ne valident pas encore la connexion réelle : il faut exécuter le workflow CI puis effectuer un test avec un compte autorisé.

## Dette technique et améliorations à mener

### P0 — Bloquants avant tout lancement

- Tester la connexion, la déconnexion, l'inscription, la confirmation e-mail, la récupération et OAuth sur iPhone et navigateur desktop.
- Confirmer l'origine publique définitive et l'ajouter à la liste des redirections autorisées de Supabase Auth.
- Identifier pourquoi deux profils ont le rôle OWNER ; ne modifier aucun rôle avant validation explicite du propriétaire.
- Revoir chaque fonction SECURITY DEFINER et les six tables RLS sans politique ; vérifier les accès réels via les rôles anon/authenticated.
- Vérifier les journaux d'authentification et les erreurs réseau sans exporter de jetons ni de données personnelles.

### P1 — Fiabilité applicative

- Découper progressivement le fichier monolithique `src/App.jsx` en composants par domaine : auth, profil, portefeuille, missions, roue, cadeaux, OWNER et pronostics.
- Déplacer les accès Supabase dans des modules de données dédiés et factoriser les états de chargement/erreur.
- Ajouter des tests de composants et des tests de parcours (auth, portefeuille, mission, retrait bloqué, accès OWNER refusé).
- Ajouter une vérification d'environnement au démarrage et un écran explicite si la configuration Supabase est absente.
- Ajouter une gestion cohérente des délais, erreurs réseau, annulation de requêtes et états de soumission.

### P2 — Fonctionnalités et intégrations

- Configurer les missions et les récompenses depuis OWNER, avec journal d'audit.
- Intégrer un partenaire de vidéos/offres et confirmer les événements côté serveur avant attribution de points.
- Finaliser les deux catalogues de cartes cadeaux et la gestion de stock.
- Finaliser le parrainage et les règles de commission sur une base documentée.
- Garder les retraits et le poker réel verrouillés tant que les partenaires, la conformité, KYC/AML et les autorisations applicables ne sont pas validés.
- Tester le bot et la Mini App Telegram sur appareils réels.

### P3 — Livraison et exploitation

- Choisir une seule origine de production canonique, puis aligner Auth, OAuth, liens e-mail, CORS et Telegram.
- Clarifier la séparation Cloudflare / GitHub Pages pour éviter des déploiements concurrents.
- Ajouter des tests E2E, un suivi d'erreurs sans données sensibles, et une procédure de retour arrière.
- Préparer les builds iOS/Android seulement après stabilisation de l'application web.

## Règles de sécurité à conserver

- Ne jamais placer de clé Supabase service-role, PAT, jeton Telegram ou clé IA dans le bundle Vite.
- Ne jamais créditer de points sur la seule base d'un événement envoyé par le navigateur.
- Les rôles OWNER doivent être vérifiés côté serveur ; les métadonnées utilisateur modifiables ne doivent pas servir de preuve d'autorisation.
- Ne pas effectuer de mutation des soldes ou des rôles pour « tester » l'application.
- Ne pas activer les paiements ou jeux d'argent réels sans validation réglementaire et intégration agréée.

## Critères d'acceptation

- Connexion et récupération testées avec résultat visible et sans blocage silencieux.
- Tests CI verts sur la branche de correction.
- Aucun secret privé dans le dépôt ou le bundle public.
- Un seul propriétaire autorisé, confirmé par le propriétaire et les contrôles serveur.
- Les parcours simulés sont explicitement étiquetés comme tels.
- Chaque fonctionnalité est marquée active uniquement après un test de bout en bout.
