# CASH ZONE — Centre OWNER : registre des blocages d'infrastructure

Date de contrôle : 2026-12-06. Portée : audit et préparation uniquement. Aucun changement de production.

## Circuit obligatoire
Centre OWNER central -> Centre de commande -> Centre de pilotage -> passerelle serveur sécurisée.
Les deux iPhone sont des consoles OWNER ; ils ne doivent pas écrire directement dans les tables de pilotage.

## Supabase staging
- Projet principal : `gsybqmxspsuvtypmhtwr`, état `ACTIVE_HEALTHY`.
- Coût de branche vérifié : 0,01344 USD/heure.
- La création de `cash-zone-owner-staging` a été tentée après confirmation explicite du coût.
- Résultat : refus Supabase, `Branching is supported only on the Pro plan or above`.
- Aucune branche distante créée et aucune migration de production exécutée.
- Alternative sûre : conserver le rejeu local jetable des migrations et obtenir un environnement Pro/staging autorisé avant tout test distant.

## Passerelle appareil
- La branche PR #375 contient le client `owner-device-command` et le code de l'Edge Function.
- L'inventaire Supabase de production ne contient pas `owner-device-command`.
- Déploiement interdit tant que revue OWNER, staging et tests physiques indépendants SE/13 ne sont pas terminés.
- Ne pas réintroduire l'ancienne fonction d'enrôlement concurrente.

## Orchestration IA
L'inventaire Supabase ne contient pas `owner-agent-runtime` ni `owner-agent-scheduler`.
Les migrations attendues pour les événements/runtime et transitions de tâches ne figurent pas dans l'historique live.
Les RPC attendues `owner_agent_owner_submit_task`, `owner_agent_owner_transition_task`, `owner_agent_bridge_messages`, `owner_agent_dispatch_messages` ne doivent pas être considérées comme disponibles.
Ne pas contourner ces absences par des écritures directes client ou par une exécution sans passerelle.

## Blomp Memory Cloud
Les fonctions de gestion Blomp et Memory Cloud sont présentes dans l'inventaire, mais cela ne prouve ni l'authentification FTP, ni la présence de fichiers, ni un transfert réussi. L'endpoint FTP/SFTP, les identifiants et une preuve de transfert restent à fournir/configurer via le parcours sécurisé. Ne jamais substituer MEGA ni un autre fournisseur.

## Protocole physique SE / iPhone 13
Effectuer les contrôles séparément sur chaque appareil et joindre des preuves distinctes :
1. noter modèle exact, version iOS, navigateur et réseau ;
2. charger la prévisualisation à froid et chronométrer jusqu'à l'interactivité ;
3. parcourir Accueil, Missions, Profil et Centre IA ;
4. vérifier l'absence de requêtes/animations inutiles après mise en arrière-plan pendant 60 secondes ;
5. enrôler l'appareil via la passerelle, signer une commande non destructive ;
6. demander l'approbation depuis l'autre appareil, puis tester rejet et révocation ;
7. répéter trois fois et enregistrer captures, horodatages et résultats.
Aucune validation d'appareil n'est acquise tant que l'utilisateur n'a pas effectué ces manipulations et transmis les observations. La clé WebCrypto non extractible ne prouve pas une attestation Secure Enclave.

## Décisions de sécurité
- Pas de migration distante, déploiement Edge Function, déploiement Worker, fusion ou publication.
- Toute correction doit passer par la branche de travail, CI verte, revue OWNER et validation séparée des deux iPhone.
- Les téléphones restent des consoles ; mutations de données sensibles uniquement par passerelle serveur avec AAL2, autorisation, journal append-only et anti-rejeu.
