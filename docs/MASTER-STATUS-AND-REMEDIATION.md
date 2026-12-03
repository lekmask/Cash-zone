# CASH ZONE — état maître et portes de livraison

Dernière mise à jour : **3 décembre 2026**  
Dépôt : [lekmask/Cash-zone](https://github.com/lekmask/Cash-zone)  
Source opérationnelle canonique : [docs/PROJECT-MAP.md](./PROJECT-MAP.md)

Ce document est un résumé des portes de livraison. Les détails d'architecture, d'inventaire et de sécurité sont centralisés dans `PROJECT-MAP.md` afin d'éviter les sources de vérité contradictoires.

## État immédiat

| Domaine | État | Décision |
|---|---|---|
| Frontend GitHub Pages | CI et publication réussies sur `997ee206a177a90cff398283db6193c29f8051eb` (run `47017675195`) | Autorisé pour aperçu/publication web statique |
| Supabase | Free, `ACTIVE_HEALTHY`, 26 migrations appliquées, 4 en attente | Aucune migration distante sans revue et plan de sauvegarde |
| Edge Functions | 6 actives ; worker et inspecteur OWNER absents | Pas de redéploiement global |
| Sécurité Auth | Protection des mots de passe compromis désactivée | À activer et vérifier dans le Dashboard |
| SQL / RLS | 27 SECURITY DEFINER à revoir, 19 groupes de policies permissives, 6 tables backend-only sans policy | Revue fonction par fonction, aucune révocation globale |
| Performance SQL | 24 clés étrangères sans index couvrant | Migration additive prête, mais non appliquée |
| Mémoire IA | Stockage objet externe désactivé ; docs GitHub non sensibles comme mémoire projet | Aucun stockage payant ou fichier privé dans le dépôt public |
| Agents OWNER | Réglages UI locaux ; worker manquant ; plafond OWNER en PR brouillon | Pas de promesse d'agents autonomes actifs |
| Telegram / natif | Recette réelle incomplète ; Capacitor non finalisé | Pas de publication native avant tests |
| Paiements / poker réel | Non validés / désactivés | NO-GO |

## Conditions obligatoires avant lancement complet

1. Refaire le contrôle de parité entre les sources de `main` et les six Edge Functions actives.
2. Déployer l'architecture OWNER seulement après disponibilité coordonnée du worker et de l'inspecteur, tests USER/OWNER et vérification AAL2.
3. Réconcilier les quatre migrations en attente, rejouer la suite locale complète et faire un dry-run distant relu.
4. Établir une sauvegarde/export chiffré et prouver une restauration. Le plan Supabase Free n'inclut pas les sauvegardes automatiques ; ne pas lancer de flux financiers réels sans solution de reprise validée.
5. Activer la protection contre les mots de passe compromis et tester inscription, connexion, récupération et MFA.
6. Tester tous les parcours avec comptes synthétiques USER et OWNER, sans modifier les comptes ni soldes réels.
7. Vérifier Telegram dans le vrai client, puis Web iPhone/Android et les tailles desktop.
8. Valider chaque partenaire publicitaire, vidéo, carte cadeau et paiement, ses signatures, ses règles antifraude et sa conformité.
9. Garder le poker argent réel désactivé tant que la légalité française et l'autorisation du partenaire ne sont pas établies.
10. Confirmer que l'ensemble reste dans le budget de 0 € supplémentaire.

## Changements interdits sans approbation et plan de retour arrière

- Push de migrations vers Supabase production.
- Déploiement ou remplacement d'Edge Functions qui modifient les opérations OWNER, wallet ou paiements.
- Modification de rôles, soldes, transactions, retraits, historiques ou données KYC.
- Activation de fournisseurs externes, clés, API payantes, stockage objet ou ressources facturables.
- Suppression ou déplacement des archives ZIP avant comparaison de leur contenu.

## Journal de temps

Le suivi estimatif est tenu dans [JOURNAL-TRAVAIL-DEPLOIEMENT.md](./JOURNAL-TRAVAIL-DEPLOIEMENT.md). Il ne compte que les périodes de travail actif estimées, jamais l'attente CI ni les périodes hors conversation.
