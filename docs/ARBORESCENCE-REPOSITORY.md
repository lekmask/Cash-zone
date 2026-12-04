# CASH ZONE — Arborescence et règles d'organisation

État vérifié : 4 décembre 2026  
Dépôt canonique : `lekmask/Cash-zone`  
Branche de référence : `main`

## 1. Principe

Une seule source de vérité : ce dépôt, son historique Git et ses migrations versionnées. Ne pas dupliquer le code ou le schéma dans des dépôts, projets Supabase ou hébergements parallèles.

L'arborescence ci-dessous distingue **l'organisation actuellement présente** de **la cible progressive**. La cible n'est pas présentée comme déjà implémentée.

## 2. Organisation actuelle vérifiée

```text
Cash-zone/
├── .github/
│   ├── workflows/             # CI, migrations locales, publication Pages, contrôles infra
│   └── copilot-instructions.md # règles de contribution et sécurité
├── .vscode/                   # tâches et configuration de développement
├── docs/                      # cahier des charges, audits, architecture, procédures
│   └── integrations/README.md # registre unique partenaires et prestataires
├── infra/
│   └── google-cloud/          # Terraform et bootstrap ; aucun provisionnement automatique
├── scripts/                   # contrôles CI, migrations, audit, UX
├── src/
│   ├── App.jsx                # shell et flux historiques (monolithe à découper par étapes)
│   ├── main.jsx               # entrée React, Error Boundary, sélection de route
│   ├── AICommandCenter.jsx    # centre de contrôle IA OWNER
│   ├── OwnerStudio.jsx        # studio OWNER
│   ├── MemoryCloud.jsx        # écran de stockage expérimental, désactivé
│   ├── OfferwallGG.jsx        # interface Offerwall.GG, en attente d'activation
│   ├── CashZoneMail.jsx       # messagerie interne
│   ├── pokerProvider.js       # adaptateur poker, fournisseur non configuré
│   └── compliance.js          # garde-fous de conformité
│   ├── supabase.js            # client Supabase navigateur
│   └── *.css                  # styles par écran et styles globaux
├── supabase/
│   ├── functions/
│   │   ├── _shared/           # helpers et manifestes serveur partagés
│   │   └── <domain>/index.ts  # une Edge Function par domaine
│   ├── migrations/            # migrations SQL append-only, ordonnées
│   ├── tests/                 # assertions pgTAP
│   ├── config.jsonc           # configuration Supabase locale active
│   └── setup.sql              # bootstrap d'un projet neuf uniquement
├── .env.example               # noms de variables publiques sans secret
├── index.html                 # document HTML Vite
├── package.json / lock        # dépendances et scripts reproductibles
├── vite.config.js             # configuration Vite
└── wrangler.jsonc             # Worker Cloudflare existant
```

## 3. Cible progressive du frontend

Ne pas déplacer les fichiers massivement en une seule PR. Extraire un domaine à la fois, sans modifier les contrats publics, les routes ni les flux de données.

```text
src/
├── app/
│   ├── AppShell.jsx
│   ├── routes/
│   └── navigation/
├── features/
│   ├── auth/
│   ├── missions/
│   ├── videos/
│   ├── wheel/
│   ├── referrals/
│   ├── wallet/
│   ├── gift-cards/
│   ├── integrations/\n│   │   ├── advertising/       # AYET / Offerwall et partenaires validés\n│   │   ├── payments/          # après choix et validation du prestataire\n│   │   ├── gift-card-providers/\n│   │   ├── poker-providers/\n│   │   ├── ai-providers/\n│   │   └── identity-providers/\n│   ├── owner/
│   ├── ai-command-center/
│   ├── memory-cloud/
│   └── poker/                 # désactivé tant que l'autorisation manque
├── shared/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   └── styles/
└── main.jsx
```

### Ordre de découpage recommandé

1. Créer des tests de caractérisation des parcours existants et un inventaire des états/props.
2. Extraire les constantes, schémas de validation et fonctions pures sans effet de bord.
3. Extraire les composants visuels indépendants avec leurs styles.
4. Isoler les appels Supabase dans des services de domaine, sans déplacer de règles d'autorisation du serveur vers le navigateur.
5. Extraire les pages et routes, puis brancher un routeur si cela réduit réellement la complexité.
6. Mesurer le bundle initial et les chunks avant/après ; conserver le lazy loading pour OWNER et les écrans rarement utilisés.
7. Supprimer un ancien module uniquement après preuve qu'il n'est plus importé et après validation des tests.

## 4. Contrats backend

- `supabase/migrations/` : migrations nouvelles uniquement ; ne pas réécrire une migration déjà publiée.
- `supabase/functions/<domain>/index.ts` : handlers autonomes par domaine.
- `supabase/functions/_shared/` : helpers courts, testés et sans état mutable partagé.
- `supabase/tests/` : tests de schéma, privilèges, RLS et règles de sécurité.
- Toute opération de solde, retrait, récompense ou parrainage doit rester atomique côté PostgreSQL.
- Les secrets et les clés `service_role` restent exclusivement côté serveur.
- Les contrôles de rôle dans React ne sont que de l'UX ; la décision d'autorisation est répétée dans la base et/ou l'Edge Function.

## 5. Règles de rangement

- Les fichiers de configuration du dépôt restent à la racine uniquement si l'outil les exige.
- Les scripts d'exploitation vont dans `scripts/`, les workflows dans `.github/workflows/`, les ressources Terraform dans `infra/`, les documents dans `docs/`.
- Les migrations SQL et les tests SQL restent séparés.
- Ne pas créer de dossiers vides, de dossiers génériques fourre-tout ou de copies `final-v2-new`.
- Les noms sont en kebab-case pour les documents et dossiers, et explicites pour les fonctions.
- Un seul propriétaire par fichier pendant un chantier ; les changements parallèles se font sur des branches dédiées.

## 6. Éléments racine à classer avec prudence

- Trois archives ZIP sont actuellement suivies à la racine : `cash-zone-complet.zip` (environ 35 Mo), `cash-zone-site.zip` et `cash-zone-source.zip`.
- La recherche de références de code n'a trouvé aucune dépendance d'exécution vers ces ZIP ; cela ne prouve pas que leur contenu est redondant.
- Elles ne doivent être ni supprimées ni déplacées avant inventaire des fichiers contenus, comparaison des sources, contrôle des éventuels secrets et confirmation de la meilleure archive de sauvegarde.
- `offerwall.txt` est un fichier de vérification Offerwall.GG ; le conserver à la racine si le fournisseur exige ce chemin. Son contenu n'est pas une clé d'administration, mais il ne faut pas le recopier dans le code client.
- `supabase/config.toml.legacy` est conservé comme référence historique ; seul `config.jsonc` est la configuration active documentée.

## 7. Portes de validation

Toute extraction ou réorganisation doit passer : format/lint s'il est configuré, TypeScript/Deno check, `npm run build`, smoke UX, tests pgTAP si le backend change, inspection du diff, vérification des imports et comparaison du bundle. Les changements de schéma doivent aussi passer le replay complet sur une stack Supabase jetable.

**État actuel :** arborescence fonctionnelle mais pas encore optimale. Le registre central des prestataires est dans `docs/integrations/README.md`. Le monolithe `src/App.jsx` et les trois archives racine sont des travaux de rationalisation ; leur nettoyage doit être incrémental et prouvé, jamais destructif.
