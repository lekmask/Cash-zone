# Agent IA général CASH ZONE
## Objectif
Assistant privé du compte OWNER pour diagnostiquer CASH ZONE et préparer des corrections. Version initiale strictement en lecture seule.
## Architecture cible
Agent central et agents spécialisés GitHub, Cloudflare, Supabase, applicatif et sécurité.
## Niveaux d'autonomie
1. Lecture automatique et diagnostics.
2. Corrections réversibles sur branche dédiée, tests et previews.
3. Approbation OWNER obligatoire pour fusion, Production, migrations, permissions et configuration sensible.
4. Aucune action financière : pas de mouvements de portefeuille, retraits ou modification de soldes.
## Secrets
Aucun token dans navigateur, dépôt, prompt ou journal. OAuth et privilèges minimaux. Secrets uniquement côté serveur. L'agent ne peut pas s'accorder de permissions.
## Audit
Tracer acteur, agent, cible, motif, proposition, approbation, horodatage et résultat.
## Limites actuelles
Endpoint désactivé tant que les secrets serveur ne sont pas configurés. L'agent n'exécute pas de modifications. Paiements, publicité rémunérée et poker réel restent inactifs jusqu'à validation des fournisseurs et de la conformité.
