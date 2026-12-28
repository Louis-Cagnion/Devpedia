---
order: 4
---

# FTP et FTPS

**FTP** (*File Transfer Protocol*) est l'ancien protocole de transfert de fichiers d'Internet, défini par la [RFC 959](https://www.rfc-editor.org/rfc/rfc959) (une RFC est un document qui fixe une règle d'Internet). Il n'est pas chiffré. **FTPS** est FTP protégé par **TLS** (*Transport Layer Security*), le chiffrement utilisé par [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats).

Pour un nouveau besoin, préférer [SFTP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp).

## Deux connexions

FTP ouvre **deux** [connexions TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) :

```text
 client                                               serveur
   |====== contrôle (port 21) : commandes, réponses ======|   toute la session
   |------ données : un fichier ou une liste -------------|   une par transfert
```

| Connexion | Contenu | Durée |
|---|---|---|
| Contrôle | Commandes en texte et réponses à trois chiffres | Toute la session |
| Données | Le fichier ou la liste du dossier | Le temps d'un transfert |

Voici un exemple de dialogue sur la connexion de contrôle (`C` : client, `S` : serveur), avec les libellés de la RFC :

```text
S: 220 Service ready for new user.
C: USER alice
S: 331 User name okay, need password.
C: PASS motdepasse-exemple
S: 230 User logged in, proceed.
C: PASV
S: 227 Entering Passive Mode (203,0,113,10,195,80).
C: RETR rapport.txt
S: 150 File status okay; about to open data connection.
      (le fichier arrive par la connexion de données)
S: 226 Closing data connection.
C: QUIT
```

| Commande | Rôle |
|---|---|
| `USER`, `PASS` | Nom du compte et mot de passe |
| `LIST` | Lister un dossier |
| `RETR` | Récupérer un fichier |
| `STOR` | Déposer un fichier |
| `TYPE A` / `TYPE I` | Transfert en texte (ASCII) ou octet pour octet (binaire) |
| `QUIT` | Terminer |

Le type par défaut du protocole est ASCII, qui peut adapter les fins de ligne : un fichier qui n'est pas du texte doit passer en binaire.

## Actif et passif

Reste à savoir **qui** ouvre la connexion de données.

```text
 mode actif                               mode passif
 client            serveur                client            serveur
   |-- PORT ------->|                       |-- PASV ------->|
   |                |                       |<- 227 + port --|
   |<== données ====| depuis le port 20     |== données ====>| vers ce port
   le SERVEUR appelle le client             le CLIENT appelle le serveur
```

| | Actif | Passif |
|---|---|---|
| Commande | `PORT` : le client annonce son adresse et son port | `PASV` : le serveur annonce les siens |
| Qui ouvre les données | Le serveur | Le client |
| Client derrière une box | Échoue souvent | Fonctionne |
| Côté serveur | Sortie depuis le port 20 | Plage de ports à ouvrir dans son [pare-feu](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |

Une [box qui traduit les adresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) n'accepte pas spontanément une connexion venue de l'extérieur, et le client annonce son adresse privée (`192.168.1.10`), injoignable depuis Internet. D'où l'usage courant du passif.

Les six nombres de la réponse `227` donnent l'adresse (quatre premiers) et le port (deux derniers) :

```text
227 Entering Passive Mode (203,0,113,10,195,80)
adresse : 203.0.113.10
port    : 195 x 256 + 80 = 50000
```

En [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), les commandes `EPRT` et `EPSV` remplacent `PORT` et `PASV` ([RFC 2428](https://www.rfc-editor.org/rfc/rfc2428)).

## En clair

Sur FTP, le nom, le mot de passe et les fichiers circulent **lisibles** : toute machine placée sur le trajet peut les capter. Un compte FTP ne doit donc jamais partager le mot de passe d'un autre service.

## TLS : FTPS

FTPS chiffre ces échanges et permet au client de vérifier l'identité du serveur par son [certificat](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats). Il existe deux façons de démarrer.

| | Explicite | Implicite |
|---|---|---|
| Port de contrôle | 21 | 990 |
| Début | En clair, puis `AUTH TLS` | TLS dès le premier octet |
| Référence | [RFC 4217](https://www.rfc-editor.org/rfc/rfc4217) | Usage hors RFC 4217 |

```text
C: AUTH TLS          demander le chiffrement de la connexion de contrôle
S: 234               accepté : la négociation TLS commence
C: PBSZ 0            préalable exigé avant PROT (0 avec TLS)
C: PROT P            P (private) : chiffrer AUSSI la connexion de données
C: USER alice        la suite circule chiffrée
```

`PROT C` (*clear*) laisse les données en clair, et c'est l'état de départ de la connexion de données : sans `PROT P`, seul le contrôle est protégé.

Le contrôle étant chiffré, un pare-feu ne peut plus y lire le port annoncé par `PASV` pour l'ouvrir au passage : la plage de ports passifs doit être ouverte d'avance.

## En pratique

[`curl`](https://curl.se/docs/manpage.html) est un programme en ligne de commande qui transfère des données par adresse. Il utilise le mode passif par défaut.

```bash
# liste le dossier ; -u : compte (le mot de passe est demandé)
# --ssl-reqd : FTPS explicite, abandonne si le serveur refuse le chiffrement
curl --ssl-reqd -u alice ftp://www.exemple.test/
# récupère rapport.txt ; -O : garde le même nom en local
curl --ssl-reqd -u alice -O ftp://www.exemple.test/rapport.txt
# envoie un fichier ; -T : fichier à déposer (le / final désigne un dossier)
curl --ssl-reqd -u alice -T rapport.txt ftp://www.exemple.test/depot/
# ftps:// : mode implicite
curl -u alice ftps://www.exemple.test/
# -P - : mode actif, avec l'adresse de la connexion de contrôle
curl --ssl-reqd -u alice -P - ftp://www.exemple.test/
```

> **Piège :** sans `--ssl-reqd`, une adresse `ftp://` envoie le mot de passe en clair.

## Comparer FTP, FTPS, SFTP et SCP

| | FTP | FTPS | SFTP | SCP (commande `scp`) |
|---|---|---|---|---|
| Repose sur | TCP | FTP et TLS | SSH | SSH |
| Chiffrement | Aucun | TLS | SSH | SSH |
| Connexions | Deux | Deux | Une | Une |
| Ports | 21 et données | 21 ou 990, et données | 22 | 22 |
| Identité du serveur | Non vérifiée | Certificat | Clé d'hôte | Clé d'hôte |
| Parcourir les dossiers | Oui | Oui | Oui | Non |
| Pare-feu et NAT | Délicat | Plus délicat | Simple | Simple |
| Usage | Fichiers publics anciens | Partenaires qui l'imposent | Choix par défaut | Copie rapide |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| FTP sur Internet | Mot de passe lisible | SFTP, ou FTPS |
| Confondre FTPS et SFTP | Ni le même protocole ni le même port | Demander lequel le serveur propose |
| TLS sur le contrôle seul | Fichiers lisibles | `PROT P` |
| Désactiver la vérification du certificat | Un imposteur est accepté ([voir pourquoi](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls)) | Corriger le certificat |
| Image ou archive en ASCII | Fichier altéré | Transfert binaire |
| Connexion établie mais liste bloquée | La connexion de données ne passe pas | Essayer le passif, vérifier la plage de ports |

## Bonnes pratiques

- Choisir SFTP quand le serveur le permet.
- Sinon, exiger FTPS avec `PROT P` côté serveur et `--ssl-reqd` côté client.
- Restreindre la plage des ports passifs et l'ouvrir dans le pare-feu.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Deux connexions | Contrôle (21) et données |
| Passif | Le client ouvre les deux : passe mieux les box |
| FTP | Tout en clair |
| FTPS | FTP et TLS ; explicite (21) ou implicite (990) |
