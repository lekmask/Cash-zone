# CASH ZONE — NOTE DE MISSION
Date : 4 décembre 2026
Destinataire : assistant opérant depuis le deuxième téléphone

## Mission
Prendre en charge les vérifications Supabase et le runtime des agents IA, en coordination avec l'assistant qui suit la PR #163. L'objectif est de rendre l'exécution des agents vérifiable et de préparer une publication fiable, sans écraser les travaux en cours.

## Actions demandées
1. Vérifier l'état du projet Supabase, les migrations, les Edge Functions et la configuration du runtime.
2. Diagnostiquer l'échec du workflow local : le démarrage de la stack Supabase locale échoue avant le rejeu des migrations. Ne pas présenter cela comme un échec du rejeu.
3. Vérifier la présence des secrets nécessaires sans jamais afficher leurs valeurs.
4. Tester un scénario non sensible : le contremaître délègue une tâche à deux spécialistes, collecte leurs réponses et produit un compte rendu vérifiable.
5. Publier les résultats, logs pertinents, commits et preuves de tests dans la PR #163.

## Coordination
- Dépôt : https://github.com/lekmask/Cash-zone
- PR de coordination : https://github.com/lekmask/Cash-zone/pull/163
- Branche de travail suivie : audit/remediation-workplan-2026-12-04
- Signaler les fichiers touchés et les SHA de commits.
- Ne pas modifier ou écraser les changements de l'autre assistant sans coordination préalable.

## Garde-fous
- Aucun changement aux portefeuilles, paiements, retraits ou données financières en production.
- Ne pas exposer de clés, tokens, mots de passe ou valeurs de secrets.
- Ne pas désactiver les contrôles OWNER/AAL2/MFA ni élargir les permissions des agents.
- Aucune migration distante ou publication sensible sans sauvegarde restaurable, plan de rollback et validation OWNER/AAL2.
- Ne pas fusionner une branche dont les contrôles requis échouent.

## Compte rendu attendu dans la PR #163
- État Supabase et diagnostic précis.
- Migrations vérifiées et tests exécutés.
- État des Edge Functions et du runtime (sans secrets).
- Résultat du test contremaître + deux spécialistes.
- Liens des workflows, logs, commits et éventuels blocages.
- Actions restant à valider par OWNER.

Priorité : avancer sur les tâches indépendantes et sûres, puis coordonner toute modification partagée dans la PR #163.