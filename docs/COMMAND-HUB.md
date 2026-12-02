# CASH ZONE — Hub des environnements de commande

Le hub fournit un point de contrôle commun aux outils de développement et d'administration, depuis Google Cloud Shell ou un terminal de développement.

## Environnements contrôlés

| Environnement | Contrôle |
|---|---|
| Git / GitHub CLI | Dépôt, remote, branche, état local, session `gh` |
| Google Cloud | Session `gcloud`, accès au projet, Terraform |
| Supabase | CLI, session et configuration locale |
| Cloudflare | Wrangler et session |
| Application | Node.js, npm, dépendances et build Vite optionnel |

## Lancer

Depuis le dépôt :
```bash
bash scripts/cash-zone-command-hub.sh check
```

Pour lancer aussi le build local :
```bash
bash scripts/cash-zone-command-hub.sh build
```

Aide :
```bash
bash scripts/cash-zone-command-hub.sh help
```

## Connexion initiale des CLI

Si un contrôle indique qu'une session manque, exécuter uniquement la commande du fournisseur concerné :

- Google Cloud : `gcloud auth login`
- GitHub : `gh auth login`
- Supabase : `supabase login`
- Cloudflare : `wrangler login`

Les connexions doivent être effectuées dans le terminal avec le compte du propriétaire. Ne jamais coller de mot de passe, token, clé privée ou fichier JSON de compte de service dans le dépôt ou dans ChatGPT.

## Sécurité et limites

- Le hub ne lie pas les identifiants entre fournisseurs et ne contourne pas leurs autorisations.
- Le mode `check` est en lecture seule.
- Le mode `build` installe les dépendances depuis le lockfile et compile localement; il ne déploie pas.
- Aucun déploiement, changement IAM, migration SQL, modification de solde, suppression ou changement de rôle n'est effectué.
- Les déploiements et opérations privilégiées restent dans les workflows/scripts spécifiques avec contrôles et confirmations.

## Cibles CASH ZONE

- GitHub : `lekmask/Cash-zone`
- Google Cloud : `scenic-edition-516510-v4`
- Supabase : `gsybqmxspsuvtypmhtwr`
- Cloudflare Worker : `cash-zone`
