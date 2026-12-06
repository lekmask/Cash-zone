# Audit global du système visuel CASH ZONE — 2026-12-06

**Périmètre observé :** branche `main`, commit `d272145dfb9609664d6c36158114d34105fdc888`.
**Nature :** audit statique du code et proposition d'architecture visuelle. Aucun CSS/JSX applicatif modifié, aucun test appareil exécuté, aucun déploiement.

## 1. Constat vérifié

### Surface UI
- 22 fichiers UI de premier niveau recensés sous `src/` et `public/` : 12 composants/entrées JSX et 10 feuilles CSS.
- Modules repérés : shell principal, AI Command Center, AI Architecture, Owner Studio, Owner Governor Dashboard, Infrastructure Live Editor, Memory Cloud, AIMemory, AIOperations, CashZoneMail et OfferwallGG.
- `src/App.jsx` concentre environ 4 012 lignes : navigation, authentification, pages et nombreux états d'interface sont regroupés dans un même module.
- L'inventaire statique déjà attaché à cette PR recense 358 éléments interactifs et 309 handlers. Il signale 91 références fonction/prop dont le contrat reste à vérifier. Ce relevé n'est pas une preuve de fonctionnement E2E.

### Fragmentation visuelle
- `src/main.jsx` charge quatre feuilles globales successives : `style.css`, `ux-polish.css`, `cash-zone-futuristic.css`, `cash-zone-experience-refresh.css`.
- `style.css` (environ 1 531 lignes) contient plusieurs blocs `:root` qui redéfinissent les mêmes tokens. Les premières valeurs sont bleu nuit/or, puis vert/or, puis un accent vert néon. La valeur réellement visible dépend de l'ordre de cascade et des règles locales.
- Les autres feuilles ajoutent leurs propres familles de variables (`--cz-*`, `--czr-*`, `--om-*`) et des sélecteurs transversaux. Des composants OWNER/IA importent aussi leurs propres feuilles, ce qui multiplie les couches de surcharge.
- Le résultat est difficile à faire évoluer : une correction globale peut être annulée par une feuille chargée plus tard ou par un style de composant plus spécifique.

### Responsive et interaction
- Des règles mobile existent déjà (navigation basse, navigation mobile du Centre IA, safe-area Telegram/iOS, cibles tactiles et réduction des animations).
- Ces règles sont réparties entre plusieurs feuilles et parfois se recouvrent. La présence d'une media query ne prouve pas l'absence de débordement ou de contrôle masqué sur iPhone SE, iPhone 13 ou Telegram WebView.
- L'audit statique des handlers ne remplace pas les essais tactiles, clavier ouvert, VoiceOver, réseau dégradé et transitions de navigation.

## 2. Diagnostic

**Priorité P1 — dette de cohérence et de maintenance, pas une panne métier démontrée.**

1. Source de vérité visuelle absente : plusieurs palettes globales coexistent.
2. Cascade opaque : l'ordre d'import détermine une partie du rendu final.
3. Architecture CSS hybride : styles globaux, styles de pages et styles de composants se chevauchent.
4. Couplage UI : le composant principal est volumineux et concentre trop de responsabilités.
5. Contrats d'interaction incomplets : l'inventaire compte les handlers, mais les 91 références indirectes demandent une vérification sémantique.
6. Validation réelle manquante : les vues iPhone SE, iPhone 13 et Telegram iOS restent à attester séparément.

## 3. Direction visuelle proposée

Conserver l'identité CASH ZONE : **fond graphite/vert très sombre, vert clair pour l'action positive, or doux pour les éléments premium/OWNER, rouge réservé aux erreurs et risques**. Supprimer les accents néon concurrents et les variantes décoratives qui n'ont pas de rôle fonctionnel.

### Tokens sémantiques uniques
Créer une seule source de vérité, par exemple `src/styles/tokens.css`, avec des tokens sémantiques :
- Couleurs : `--color-bg`, `--color-surface`, `--color-surface-raised`, `--color-border`, `--color-text`, `--color-muted`, `--color-primary`, `--color-premium`, `--color-success`, `--color-warning`, `--color-danger`, `--color-focus`.
- Espacement : échelle 4/8/12/16/24/32/48.
- Rayons : petit / contrôle / carte / panneau.
- Typographie : une famille UI cohérente, tailles fluides, poids et interlignages définis.
- Ombres, transitions, largeurs de contenu et hauteurs tactiles.
- Safe areas : tokens dédiés Telegram/iOS, sans dupliquer les calculs dans chaque page.

Les composants ne doivent plus coder des couleurs de marque en dur lorsqu'un token sémantique existe. Les exceptions doivent être documentées.

### Bibliothèque de composants
Unifier progressivement :
- boutons : primary, secondary, quiet, danger, icon ;
- champs : input, select, textarea, checkbox, switch ;
- cartes : metric, content, status, integration ;
- badges d'état : success, warning, blocked, neutral ;
- tableaux/listes : en-têtes, densité, lignes et actions ;
- feedback : toast, empty state, loading, error, confirmation ;
- navigation : sidebar desktop, bottom navigation mobile, navigation OWNER/IA ;
- modales et panneaux : focus, fermeture, scroll et safe-area.

Chaque composant doit définir ses états normal, hover, pressed, focus-visible, disabled, loading et error lorsque pertinents.

## 4. Architecture cible évolutive

1. `src/styles/tokens.css` — tokens et thèmes.
2. `src/styles/base.css` — reset, typographie, focus, accessibilité.
3. `src/styles/layout.css` — shell, grille, navigation, breakpoints.
4. `src/components/ui/` — composants partagés et variantes.
5. `src/features/<domaine>/` — vues et styles strictement locaux.
6. Un seul point d'entrée CSS dans `main.jsx`; supprimer les imports concurrents uniquement après comparaison visuelle et tests de non-régression.
7. Extraire progressivement les pages de `App.jsx` sans changer leurs contrats métier, routes, permissions ou appels backend.

Ne pas faire un remplacement massif de CSS. Migrer une famille de composants à la fois avec captures de référence et tests.

## 5. Ordre de réalisation proposé

| Étape | Travail | Critère de sortie |
|---|---|---|
| V0 | Captures de référence desktop, iPhone SE, iPhone 13 et Telegram | Références datées par SHA et route |
| V1 | Inventaire des tokens et règles réellement gagnantes | Palette, imports et collisions documentés |
| V2 | Tokens et fondations CSS centralisés | Aucun changement de parcours ni de permissions |
| V3 | Boutons, champs, badges, cartes et feedback | États clavier/tactile cohérents |
| V4 | Navigation et responsive global | Pas de débordement, safe-area et clavier testés |
| V5 | Pages utilisateur : accueil, wallet, missions, vidéos, profil, offerwall | Parité visuelle et actions inchangées |
| V6 | Espace OWNER et modules IA | AAL2 et visibilité OWNER inchangés |
| V7 | Nettoyage des anciens styles et découpage App | Suppression seulement après preuve d'absence d'usage |
| V8 | Recette statique, visuelle et physique | Build/CI + preuves indépendantes SE, 13 et Telegram |

## 6. Garde-fous et critères d'acceptation

- Aucun changement des RPC, tables, migrations, données, wallet, retraits, permissions, secrets, Blomp ou workflows métier dans le chantier visuel.
- Conserver les protections OWNER/AAL2, RLS et les règles de navigation.
- Aucun composant interactif ne doit devenir décoratif ou perdre son handler.
- Vérifier contraste, focus visible, VoiceOver, zoom/texte dynamique, cibles tactiles d'au moins 44 px, scroll et clavier.
- Tester les largeurs étroites, le mode portrait, les safe areas, le retour arrière, le chargement, l'erreur et l'état vide.
- Exécuter build et contrôles UI sur le SHA exact; joindre captures/vidéos expurgées.
- iPhone SE, iPhone 13 et Telegram iOS sont trois validations distinctes. Ne jamais les marquer PASS sans preuve réelle.
- Ne pas fusionner ni publier pendant le gel #268. Toute implémentation devra être autorisée après clôture du gel ou identifiée comme correction P0/P1 confirmée et isolée.

## 7. Statut

- Audit statique : **RÉALISÉ** sur les fichiers cités et le SHA indiqué.
- Proposition de design system : **DOCUMENTÉE**.
- CSS/JSX modifiés : **NON**.
- Build visuel / tests de régression : **NON EXÉCUTÉS** dans cette mise à jour.
- iPhone SE / iPhone 13 / Telegram iOS : **NON VALIDÉS**.
- Merge / publication : **NON EFFECTUÉS**.
- Production / Supabase / Blomp : **AUCUNE MODIFICATION**.
