# CASH ZONE — deux flux appareils pilotés par le contremaître OWNER

Statut : proposition isolée sur branche dédiée. Aucun appareil n'est connecté ni contrôlé à distance par cette modification.

## Règles déjà fixées

- Un seul agent OWNER central agit comme **contremaître** de CASH ZONE.
- Les tâches des deux téléphones sont dissociées et ne doivent pas être mélangées.
- Le contremaître distribue les tâches, planifie les dépendances, surveille les résultats, contrôle les preuves, arbitre les conflits et produit la synthèse.
- Les équipes spécialisées travaillent chacune dans leur périmètre. Elles ne discutent pas directement entre elles.
- Le contremaître est l'unique lien de coordination : il ne transmet que les consignes autorisées, les dépendances nécessaires et les livrables utiles.
- Les mémoires privées et historiques de travail des deux flux restent compartimentés. Seules les décisions validées et les connaissances explicitement communes rejoignent la mémoire projet partagée.
- Le deuxième téléphone reste hors intervention directe : l'inscription dans le tableau ne vaut ni connexion, ni autorisation de le piloter.

## Tableau OWNER

| Appareil / flux | Périmètre | Mémoire | Coordination | Liaison appareil |
|---|---|---|---|---|
| Téléphone 1 / Flux A | Travail principal CASH ZONE | Privée A + mémoire projet validée | Contremaître OWNER | Non connectée |
| Téléphone 2 / Flux B | Tâches séparées, périmètre à renseigner | Privée B + mémoire projet validée | Contremaître OWNER | Non connectée |

Les statuts « non connecté » sont intentionnels : l'interface ne prétend pas connaître l'état réel des appareils et ne donne pas de contrôle distant.

## Hiérarchie

1. OWNER : définit les objectifs et conserve l'approbation des opérations sensibles.
2. Contremaître OWNER : répartit, ordonne, surveille, arbitre et consolide.
3. Responsables d'équipes : ingénierie GitHub, Supabase/données, Cloud/DevOps, sécurité/conformité, architecture/QA.
4. Workers spécialisés : exécutent des sous-tâches bornées et renvoient des preuves.
5. Les deux flux appareils restent séparés à chaque niveau ; aucun worker ne peut lire la mémoire privée de l'autre flux.

## Contrat de transmission au contremaître

Chaque équipe retourne uniquement un livrable structuré : identifiant de tâche et de flux, objectif, résumé, fichiers/commits concernés, tests et preuves, risques, dépendances, prochaine action proposée et besoin éventuel d'approbation OWNER. Les secrets, jetons, données personnelles non nécessaires et données financières brutes sont exclus.

Le contremaître :
- vérifie que le livrable correspond au bon flux et à la bonne branche ;
- détecte doublons, conflits de fichiers et dépendances ;
- bloque toute action risquée ou hors périmètre ;
- valide, rejette ou renvoie une tâche avec une consigne précise ;
- publie une synthèse commune sans exposer les mémoires privées.

## Capacité et mémoire

- Réutiliser la file Postgres/Supabase déjà présente et le plafond de concurrence OWNER.
- Les spécialistes sont des rôles logiques ; leur nombre ne signifie pas autant de workers simultanés.
- La concurrence doit être plafonnée côté serveur, avec baux, verrous, retries bornés, idempotence, journal d'audit et arrêt d'urgence.
- La mémoire est hiérarchisée : mémoire projet validée, mémoire privée par flux, résumés de tâches et décisions du contremaître. Pas de copie aveugle de toutes les conversations.
- Ne pas augmenter la charge tant que les limites existantes (deux tâches actives par OWNER dans la migration et trois appels concurrents dans le contremaître) ne sont pas unifiées et testées.

## Limites et sécurité

- L'affichage des deux téléphones dans le tableau ne prouve pas leur connexion technique.
- Aucun accès au deuxième appareil, aucune commande distante, aucune lecture de données de l'appareil et aucun partage de session.
- Aucun déploiement production, changement de solde, transaction, retrait, secret ou migration Supabase dans cette branche.
- Les actions de production, paiements, retraits, secrets et migrations sensibles nécessitent une validation OWNER explicite après contrôles.

## Boîte à idées de rémunération 2026

La collaboration entre les flux A et B peut alimenter une boîte à idées commune, limitée aux pistes concrètes de rémunération encaissable avant le 31 décembre 2026. Les deux flux peuvent déposer des post-it et commenter ; le contremaître dédoublonne et fusionne sans effacer les sources. Chaque proposition doit identifier le payeur, les conditions vérifiables, l'économie nette, le délai, la conformité et la preuve de paiement. Voir [OWNER_REVENUE_IDEA_BOX_2026.md](OWNER_REVENUE_IDEA_BOX_2026.md). Les idées spéculatives, non vérifiées ou sans chemin réaliste vers un encaissement en 2026 sont exclues.
