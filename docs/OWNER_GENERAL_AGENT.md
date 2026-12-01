# Agent IA général CASH ZONE — architecture et règles d'exploitation

## Objectif
Créer un agent central accessible uniquement au compte OWNER, capable de surveiller CASH ZONE, diagnostiquer les incidents, proposer des réparations et, après validation explicite, exécuter des opérations autorisées via des intégrations serveur.

## Architecture cible
- **Agent central** : orchestre les demandes et délègue à des agents spécialisés.
- **Agent GitHub** : analyse les dépôts, workflows, commits et PR; propose des correctifs dans une branche dédiée.
- **Agent Vercel** : lit l'état des projets et déploiements, crée des previews, contrôle les logs et prépare une promotion.
- **Agent Supabase** : inspecte migrations, schéma, politiques RLS, fonctions et santé du projet; aucune modification de données sans sauvegarde et validation.
- **Agent applicatif** : vérifie authentification, navigation, missions, roue, portefeuille, parrainage et interface.
- **Agent sécurité** : vérifie permissions, secrets exposés, journaux et actions inhabituelles.
- **Agent métier** : contrôle partenaires, publicités, retraits, cadeaux et disponibilité réglementaire.

## Niveaux d'autonomie
1. **Lecture automatique** : diagnostics, état des services, erreurs de build, contrôles de configuration non secrets.
2. **Correction réversible** : branche Git dédiée, correctifs de code, tests, preview et retour arrière.
3. **Action sensible avec approbation OWNER** : fusion, déploiement Production, migration SQL, modification des rôles, suspension, mouvement de portefeuille, retrait, modification de paiements.
4. **Actions interdites à l'agent** : lire ou afficher les valeurs de secrets, demander un mot de passe, créer des tokens personnels au nom de l'utilisateur, contourner les permissions, modifier un solde sans motif/audit, activer le poker ou les paiements réels sans validation réglementaire et fournisseur.

## Gestion des accès et tokens
- Aucun token dans le navigateur, le dépôt Git, les prompts ou les journaux.
- Priorité aux connexions OAuth gérées (GitHub App / Vercel Connect) et aux identités de service.
- Tokens courts, scopes minimum, rotation/révocation et séparation Preview/Production.
- Les secrets restent dans le gestionnaire de secrets du fournisseur ou dans des secrets Edge Functions.
- L'agent ne peut pas s'octroyer lui-même de permissions; l'OWNER connecte chaque fournisseur une seule fois.
- L'interface ne montre que l'état (connecté, manquant, expirant), jamais la valeur.

## Contrôle et audit
Chaque action doit enregistrer : acteur OWNER, agent, cible, motif, proposition, approbation, horodatage, résultat et référence de déploiement/commit. Les actions irréversibles sont désactivées par défaut. Les opérations financières restent des décisions humaines.

## Déploiement progressif
- Phase 1 : assistant OWNER sécurisé, diagnostics en lecture seule.
- Phase 2 : connexions GitHub/Vercel/Supabase et tableau de santé.
- Phase 3 : corrections automatiques en branches, tests CI et previews.
- Phase 4 : file d'approbation et exécution des actions réversibles.
- Phase 5 : planification, alertes et surveillance continue.

## État initial connu
- Projet Supabase accessible et migrations existantes.
- Le compte propriétaire possède déjà un rôle OWNER.
- Le workflow de compilation et le smoke test ont réussi sur la branche de stabilisation.
- Le déploiement Vercel Production et la liaison Git doivent encore être confirmés.
- Les catalogues et missions ne doivent pas être remplis avec des montants ou offres inventés.
- Les paiements, publicités rémunérées et poker réel restent désactivés tant que fournisseurs et conformité ne sont pas validés.
