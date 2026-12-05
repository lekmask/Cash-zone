# Console OWNER interactive

## Accès

- Route dédiée : `/owner-studio`
- Alternative : `/?owner=1`
- La route est rendue par `src/main.jsx` et protégée côté interface par la vérification du profil Supabase.
- Les lectures/écritures sur `owner_agent_tasks` restent protégées par la politique RLS existante ; l'Edge Function vérifie aussi le rôle OWNER côté serveur.

## Fonctions réellement interactives

- Tableau de bord alimenté par les tâches OWNER enregistrées dans Supabase.
- Création d'une tâche avec titre, catégorie et consigne ; elle est persistée dans `public.owner_agent_tasks` au statut `REQUESTED`.
- Consultation de la file, filtrage par état, annulation d'une tâche en attente et remise en attente d'une tâche en échec.
- Chat du contremaître via le point d'entrée existant `owner-control-agent`.
- Vue hiérarchique des cinq équipes et registre dynamique des métiers spécialisés.
- Liens directs vers GitHub, Supabase, Cloudflare, Vercel et Google Cloud.
- Tableau de constats de sécurité datés, avec limites explicites.

## Limites fonctionnelles affichées

- Le worker de traitement est codé dans cette PR, mais il n'est pas encore déployé. Le traitement est déclenché manuellement depuis la console ; aucun traitement planifié automatique n'est actif. Le worker appelle le contremaître avec la session OWNER, puis enregistre le rapport via les RPC service-role.
- Les RPC atomiques et verrous de ressources sont proposés dans la PR #67 ; ils ne sont pas appliqués à la base connectée. Le worker dépend de cette migration.
- Les fonctions de modification de secrets, IAM, migrations, portefeuille, paiements et production ne sont pas exposées dans l'interface.
- Les liens vers les consoles externes n'accordent aucun privilège et ne remplacent pas leur authentification.
- Le chat et les agents métiers sont consultatifs ; les modèles n'ont pas d'outils d'écriture.
- L'agent `owner-architecture-inspector` inspecte les métadonnées des schémas, contraintes, index, RLS, fonctions SECURITY DEFINER et files, puis conserve un instantané serveur.
- Le registre `owner_agent_specialists` est synchronisé depuis `owner-agent-domains.json` ; les métiers retirés sont archivés, pas supprimés.

## Recette à effectuer

1. Ouvrir `/owner-studio` avec un compte OWNER.
2. Vérifier le refus d'accès avec un compte USER.
3. Créer une tâche de test non sensible, vérifier qu'elle apparaît dans la file et qu'elle est isolée au compte OWNER.
4. Annuler la tâche de test depuis la console.
5. Tester le chat après activation de la fonction OWNER côté serveur.
6. Vérifier la navigation sur iPhone, Android et desktop.

Aucune tâche de test n'a été créée sur la base connectée pendant le développement de cette console.


## Onglet unifié « Tableaux de bord »

Depuis le 5 décembre 2026, l'espace OWNER contient un onglet dédié **Tableaux de bord**. Il centralise les liens profonds vers les consoles existantes : console métier, Manager avancé, équipes IA, contremaître, file de tâches, services, sécurité, Assistant OWNER, chaque vue du AI Command Center, clés et accès, messagerie et pronostics.

Cette centralisation est une navigation commune : elle ne copie pas les données et ne fusionne pas les permissions des modules. Chaque destination conserve son composant, son authentification et ses contrôles OWNER/AAL2. Les fonctions qui dépendent d'un partenaire ou d'une configuration externe conservent leur état réel.


## Pages individuelles des tableaux de bord

Chaque carte du hub ouvre désormais une destination dédiée dans CASH ZONE. Les sections Manager utilisent la route OWNER Studio avec `ownerSection`; les vues du centre IA utilisent chacune une valeur `ownerPage` distincte et ouvrent l'onglet métier correspondant. Cela conserve les composants, les données et les contrôles d'accès d'origine sans recopier ni mélanger les modules.

| Page | Destination |
|---|---|
| Console métier | Espace OWNER |
| Manager avancé | OWNER Studio — Vue générale |
| Équipes IA | OWNER Studio — Équipes IA |
| Contremaître | OWNER Studio — Contremaître |
| File de tâches OWNER | OWNER Studio — Tâches |
| Services & environnements | OWNER Studio — Services |
| Sécurité du Manager | OWNER Studio — Sécurité |
| Assistant OWNER | OWNER Studio — Assistant OWNER |
| Vue générale IA | Centre IA — overview |
| Diagnostic live | Centre IA — operations |
| Agents & métiers | Centre IA — bots |
| Laboratoire IA | Centre IA — studio |
| Automatisations IA | Centre IA — workflows |
| Architecture IA | Centre IA — architecture |
| Mémoire IA | Centre IA — ai-memory |
| Mémoire Cloud | Module Memory Cloud indépendant, si activé |
| Connexions IA | Centre IA — integrations |
| Sécurité IA | Centre IA — security |
| Réglages IA | Centre IA — settings |
| Journaux système | Centre IA — logs |
| Clés & accès | Gestionnaire sécurisé des intégrations |
| CASH ZONE MAIL | Messagerie |
| Pronostics IA | Pronostics |

Les vues du centre IA ont chacune une URL profonde distincte, mais réutilisent le même composant et les mêmes contrôles OWNER. Les accès restent protégés par le profil OWNER et les exigences MFA existantes. Aucune permission serveur, donnée financière, clé, migration ou déploiement n'est modifié par cette séparation de navigation.
