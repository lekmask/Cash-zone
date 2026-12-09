# Correctif P0 — passerelle OWNER et dispatch

Date : 2026-12-09  
Branche de travail : `integration/p0-owner-dispatch-2026-12-09`  
Périmètre : code, tests et documentation uniquement.

## Défauts corrigés dans cette branche

1. **Messages OWNER en attente** : le pont sélectionne désormais les messages `TASK` et les messages `MESSAGE` uniquement lorsqu'ils sont déjà liés à une tâche par un UUID. Les messages conversationnels `MESSAGE` non liés ne sont pas convertis en tâches.
2. **Réconciliation sans doublon** : un message déjà lié réutilise la tâche existante. Le pont vérifie que cette tâche appartient au même OWNER et cible `owner-control-agent` avant de marquer le message `DELIVERED`.
3. **Provenance des appareils** : les identifiants iPhone fournis par le client restent non fiables et sont forcés à `unknown` tant qu'un enrôlement serveur vérifiable n'existe pas.
4. **MFA de dispatch** : le chemin de commande et le worker exigent AAL2 ainsi qu'une preuve MFA TOTP/OTP horodatée de moins de cinq minutes. Le contrôle AAL2 historique reste inchangé pour les autres flux OWNER.
5. **Bail du worker** : avant l'appel long à l'agent, le worker renouvelle le bail de 180 secondes. Si le renouvellement échoue, il refuse l'appel agent et renvoie un conflit récupérable. Le délai de l'appel agent (112 s) et l'écriture mémoire bornée (12 s) restent sous le bail renouvelé.

## Tests ajoutés ou renforcés

- Tests unitaires du parseur MFA : AAL2, AAL1, revendication absente, AMR absent/mal formé, preuve expirée, timestamp futur, refresh seul et JWT mal formé.
- Contrôle statique de la passerelle : types de messages autorisés, rejet des `MESSAGE` non liés, validation du propriétaire et de l'agent de la tâche liée.
- Contrôle statique du worker : renouvellement du bail avant l'appel à `owner-control-agent`.
- Les workflows GitHub doivent confirmer le type-check Deno, les tests MFA, le contrôle d'orchestration et les contrôles qualité globaux après ce commit.

## État production — prérequis non exécutés

L'audit du projet Supabase connecté a constaté que les deux messages historiques sont encore `QUEUED` et pointent vers une même tâche `REQUESTED`. Le code ci-dessus permet de réconcilier ce cas sans créer une deuxième tâche.

Les RPC et tables de journal requis par le flux complet ne sont pas tous présents dans l'historique de migrations du projet connecté. Le worker reste également bloqué tant que les agents Automation et Contremaître ne sont pas explicitement `ACTIVE` et autorisés. Ce correctif ne change aucun de ces états.

## Limites de cette livraison

- Aucun appel de la passerelle ou du worker de production n'a été exécuté.
- Aucune ligne Supabase n'a été modifiée.
- Une migration additive de lecture OWNER/Realtime est ajoutée à cette branche ; aucune migration n'a été appliquée à la production.
- Aucun secret n'a été lu ou modifié.
- Aucun worker n'a été activé ou déployé.
- Aucun merge, changement de `main`, publication ou déploiement n'a été effectué.
- Aucun test physique iPhone SE / iPhone 13 n'est revendiqué.

La livraison est considérée validée uniquement après réussite des workflows déclenchés sur cette branche. La mise en service reste soumise à une autorisation OWNER séparée.


## Coordination collective et mémoire partagée

- Le tableau de bord OWNER écoute les insertions du journal `owner_agent_task_events` via Supabase Realtime, recharge les tâches et actualise la mémoire partagée. Les deux téléphones restent des clients de commande ; ils n'exécutent pas les agents.
- Une migration additive autorise uniquement la lecture du journal à l'utilisateur OWNER propriétaire, via RLS. Les insertions restent réservées à `service_role`. La table est ajoutée à `supabase_realtime` si la publication existe.
- Le worker ajoute une contribution horodatée `AGENT_CONTRIBUTION` avec résumé expurgé des emails et secrets courants. Le résultat intégral reste dans le résultat de tâche privé.
- Les résumés de mission sont proposés à la mémoire Blomp en scope `SHARED`, avec validation OWNER et les permissions `memory.write.own` + `memory.write.shared`. La lecture partagée nécessite `memory.read.shared`; aucune permission n'est accordée automatiquement.
- La lecture collective de mémoire combine les souvenirs privés de l'agent appelant et les enregistrements `SHARED` accessibles par permission. L'interface n'affiche que les éléments `SHARED`.
- Si Blomp n'est pas configuré, si le round-trip n'a pas été vérifié ou si une permission manque, la mémoire partagée reste indisponible sans faux statut de succès.

## Statut de la prévisualisation Cloudflare

Le trigger Cloudflare identifié `e890f5c5-5a38-4a5e-8974-1ef75beffdba` a été configuré avec le motif sentinelle `__cash_zone_preview_paused__` et une commande `echo` sans publication. Toutefois, le push du commit de test a encore généré un build snapshot distinct (`bd8bac7c-c8ea-436d-b150-edd6f65ee252`) portant l'ancienne commande `npx wrangler preview`. Ce build a été annulé avant déploiement. La configuration du trigger identifié est bien en pause, mais la neutralisation de tous les événements de build n'est pas considérée vérifiée tant qu'un prochain push ne confirme pas l'absence de build résiduel. Aucun nouveau déploiement Worker n'apparaît dans l'historique consulté. Le build de production et les autres branches n'ont pas été modifiés.



## Vérifications CI

Le workflow qualité GitHub `5155` sur le commit `5eb28be288028cfbe23613b47a8dbbc48a66db70` est terminé avec succès : contrôles de politique OWNER, tests, type-check Deno, tests MFA, validation du manifeste, audit des dépendances, build Vite et contrôles UI. Cette réussite valide le code et les contrôles exécutés en CI ; elle ne valide ni l'application de la migration en production, ni le round-trip Blomp, ni le fonctionnement physique sur les deux iPhone.
