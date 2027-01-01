# CASH ZONE — Inventaire historique des prestataires et services
Date de consolidation : 10 décembre 2026
Dépôt de référence : lekmask/Cash-zone ; branche de référence : main.
Ce registre complète docs/integrations/README.md. Il conserve les outils historiques et les candidats évoqués sans les déclarer actifs sans preuve. Aucun secret ne doit être ajouté ici.

## Plateforme, code et hébergement
| Service | Rôle | État observé au 10-12-2026 |
|---|---|---|
| GitHub — lekmask/Cash-zone | Dépôt canonique | Confirmé, accès lecture/écriture |
| GitHub — lekmask/CENTRAL-BLUMP | Dépôt distinct | Visible dans le compte |
| GitHub Actions | CI, scans et workflows | Présents ; examiner chaque résultat/PR |
| GitHub Pages | Publication web de secours | URL https://lekmask.github.io/Cash-zone/ ; affichage utilisateur confirmé, mais ancienne interface signalée |
| GitHub Codespaces | Développement | Espace antérieur /workspaces/Cash-zone ; pas un hébergement de production |
| Bolt / Bolt.new | Ancien outil de prototypage et développement | URLs bolt.host historiques ; compte et connexion réels non confirmés |
| Blink | Outil évoqué pour audit/création | Statut de compte et connexion non confirmés |
| Replit | Alternative essayée | Essai antérieur ; demande de paiement rencontrée |
| GitLab | Plateforme envisagée avant GitHub | Aucun dépôt canonique CASH ZONE confirmé |
| Vercel | Hébergement | Projet cash-zone retrouvé ; live=false et dernier déploiement production en erreur ; domaines Vercel listés |
| Cloudflare Workers | Hébergement cible | Worker cash-zone présent, modifié le 9 décembre ; second Worker spring-forest-a369 à identifier ; aucun projet Cloudflare Pages dans le compte |
| Render | Ancien hébergement | Service Cash-zone présent, non suspendu, branche main et auto-deploy ; attention, il pointe vers krs93bangbang-lab/Cash-zone et non le dépôt canonique lekmask/Cash-zone |
| Railway | Hébergement alternatif | Aucun projet retourné dans l'espace connecté |
| Google Cloud | Infrastructure / Terraform | Code IaC présent ; ressources et IAM réels non confirmés |

## Bases, identité et stockage
| Service | Rôle | État observé |
|---|---|---|
| Supabase cash-zone | Auth, PostgreSQL, Edge Functions | Projet actif sain, eu-west-3, PostgreSQL 17 |
| Supabase central-blump | Backend CENTRAL BLUMP distinct | Projet actif sain, eu-west-3 ; identités, données et secrets à garder séparés |
| Blomp | Stockage extensible / mémoire multi-comptes | Schéma et fonctions présents ; comptes, secrets et tests externes non confirmés |
| S3 / stockage objet | Option Memory Cloud | Référence technique ; fournisseur/compte non confirmés |
| FTP / SFTP | Option concurrente Memory Cloud | Documentation contradictoire avec S3 ; décision finale et serveur non confirmés |

## Telegram, connexion et communication
| Service | Rôle | État observé |
|---|---|---|
| Telegram / @BotFather | Bot et Mini App | Intégration serveur présente ; configuration Main Mini App à confirmer |
| @Czfr65bot | Bot de référence dans le périmètre validé du dépôt | Fonctions présentes ; URL Mini App et association OWNER à confirmer |
| @Agent_cashbot | Ancien handle fourni dans le cadrage | À réconcilier avec @Czfr65bot ; ne pas remplacer silencieusement |
| Google OAuth / Apple OAuth | Connexion sociale | Boutons conditionnels ; identifiants et fournisseurs non confirmés |
| SMTP / e-mail transactionnel | Validation et notifications | Prestataire, domaine et délivrabilité non confirmés |
| CASH ZONE Mail | Messagerie interne | Ne prouve pas l'existence d'un SMTP externe |

## Récompenses, publicité et acquisition
| Partenaire | Usage | État observé |
|---|---|---|
| AYET Studios / AYET | Offerwall et vidéos récompensées | Edge Function présente ; compte éditeur, clé, adslots et callback non confirmés ; aucun événement observé |
| Offerwall.GG | Missions externes / récompenses FREE | Code frontend/backend et migration locale ; fonction distante et migration non confirmées ; non opérationnel |
| Monetag | Publicité | Candidat cité ; aucun compte, placement ou callback confirmé |
| AdsGram | Publicité Telegram | Candidat cité ; aucune intégration confirmée |
| Telegram Ads | Acquisition | Candidat cité ; aucun compte de campagne ni revenu confirmé |
| YouTube | Contenus éducatifs pour missions | Liens de contenu ; vues non rémunérées ni suivies par CASH ZONE en l'état |
| PPC / bannières | Revenus publicitaires | Emplacements de démonstration désactivés ; aucun partenaire actif confirmé |

## Paiements, retraits, cadeaux et jeux
| Service / option | Usage | État observé |
|---|---|---|
| Virement bancaire | Retraits | Option évoquée ; prestataire d'exécution non confirmé |
| PayPal | Paiements/retraits | Option à étudier ; aucun compte marchand/contrat confirmé |
| Wero | Paiements/retraits | Option à étudier ; aucune intégration confirmée |
| Paysafecard | Paiement évoqué | Aucune intégration confirmée |
| Fournisseur cartes cadeaux | Catalogues et livraison | Aucun fournisseur sélectionné ; les deux catalogues ont été retirés du périmètre produit actif le 5 décembre, mais tables, migrations et historiques restent préservés |
| WhiteCasino | Poker/casino white-label envisagé | Candidat uniquement ; non connecté, contrat et autorisations non confirmés |
| Adaptateur poker CASH ZONE | Interface fournisseur | provider not_configured ; sandbox |
| Poker gratuit multijoueur | Jetons fictifs | Objectif conservé ; recette complète à vérifier |
| Poker en argent réel / autres jeux casino | Objectif futur | Désactivé jusqu'aux validations fournisseur, légales, territoriales, KYC/AML et jeu responsable |

## Fournisseurs IA évoqués
OpenAI est référencé dans le code principal pour les fonctions IA côté serveur ; la présence des fonctions ne prouve pas que clé, modèle, quotas et facturation sont configurés.
Le PR historique #108 proposait un routeur multi-fournisseurs non fusionné dans main : OpenRouter, Groq, Cerebras, Google Gemini, Anthropic, Mistral, DeepSeek, Together AI et Cloudflare Workers AI. Aucun ne doit être déclaré connecté sur cette seule base.
Règle conservée : gratuit en priorité ; modèles payants désactivés par défaut, plafond de dépense et autorisation OWNER explicite requis.

## Contrôles prioritaires
1. Réconcilier le dépôt Render krs93bangbang-lab/Cash-zone avec le dépôt canonique lekmask/Cash-zone avant tout push.
2. Diagnostiquer le dernier déploiement Vercel en erreur sans relancer de production.
3. Vérifier bindings, versions et URL du Worker Cloudflare cash-zone ; identifier spring-forest-a369.
4. Comparer main avec l'interface servie par GitHub Pages : les nouveaux templates ne sont pas encore visibles selon le retour utilisateur.
5. Maintenir les verrous Supabase : aucune migration distante, suppression, réinitialisation ou modification de soldes sans sauvegarde restaurable, dry-run, revue SQL et autorisation spécifique.
6. Confirmer les comptes externes AYET, Offerwall.GG, Blomp, BotFather, OAuth, SMTP et fournisseurs de paiement via les parcours sécurisés ; ne jamais écrire de secrets dans ce document.
7. Examiner les PR ouvertes individuellement ; ne pas fusionner des branches anciennes en bloc.
8. Un fournisseur n'est actif qu'après compte/contrat, configuration vérifiée, test de bout en bout et rapprochement d'événements.

## Protection
Aucun prestataire historique, dépôt, branche, table, migration, compte, transaction, portefeuille ou journal ne doit être supprimé. Ne pas modifier les soldes. Ne pas exposer de secrets. Aucun déploiement de production ni migration Supabase n'est déclenché par cet inventaire.
Ce document est un inventaire de réconciliation, pas une preuve de conformité ni une déclaration que tous les services sont connectés.