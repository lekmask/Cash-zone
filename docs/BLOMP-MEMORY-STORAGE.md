# Blomp — stockage distant CASH ZONE

Cette intégration ajoute une Edge Function réservée au rôle `OWNER`. Elle parle à l'API OpenStack Swift de Blomp côté serveur. Ce n'est pas une connexion FTP classique.

## Secrets à définir dans Supabase

Dans le projet `gsybqmxspsuvtypmhtwr`, ouvrir **Edge Functions → Secrets** et ajouter :

- `BLOMP_USERNAME` : identifiant Blomp/API fourni par Blomp
- `BLOMP_PASSWORD` : mot de passe/API password Blomp
- `BLOMP_CONTAINER` : facultatif, par défaut `cash-zone-memory`
- `BLOMP_AUTH_URL` : facultatif, URL d'authentification Swift confirmée par le support Blomp si différente de `https://authenticate.blomp.com`

Ne jamais placer ces valeurs dans le frontend, un fichier `.env` versionné, GitHub ou une conversation.

## Fonction disponible

Déployer `supabase/functions/blomp-memory/index.ts` comme fonction `blomp-memory`. Elle exige une session Supabase valide et le rôle OWNER.

Corps JSON POST :
- `{"action":"test"}` : authentifie et vérifie si le conteneur existe.
- `{"action":"list"}` : liste les objets sous `memory/`.
- `{"action":"upload","name":"memory/example.json","base64":"..."}` : envoie un fichier (4 Mio maximum par opération).
- `{"action":"download","name":"memory/example.json"}` : récupère un fichier (4 Mio maximum par opération).
- `{"action":"delete","name":"memory/example.json"}` : supprime un objet du préfixe mémoire.

Les noms d'objets sont limités au préfixe `memory/`. Les transferts utilisent HTTPS et le jeton Swift reste côté serveur.

## Mise en service prudente

1. Créer/activer le compte Blomp et récupérer les identifiants compatibles API depuis leur documentation ou support.
2. Ajouter les secrets ci-dessus dans Supabase.
3. Vérifier l'URL d'authentification et l'endpoint de stockage retourné par le catalogue Swift.
4. Déployer uniquement cette Edge Function, sans toucher aux migrations SQL existantes.
5. Tester d'abord `action=test`, puis un petit fichier fictif; vérifier ensuite lecture et suppression.

## Limites actuelles

- Cette première livraison est un connecteur serveur, pas encore un écran OWNER de gestion mémoire.
- Elle ne migre pas automatiquement l'historique de conversations ni les données SQL.
- La capacité annoncée par Blomp ne constitue pas une garantie de disponibilité ou de sauvegarde : conserver une copie indépendante des données importantes.
- Le connecteur refuse tout endpoint de stockage HTTP non chiffré.
- Le plafond de 4 Mio concerne cette première API par requête; il ne représente pas le plafond du compte Blomp.
