---
order: 3
---

# SFTP et SCP

Une fois [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) en place, la même connexion chiffrée sert à copier des fichiers, avec deux commandes : `sftp`, une session où l'on parcourt les dossiers distants, et `scp`, une copie en une ligne.

```text
 votre poste (local)                          serveur (distant)
+---------------------+                      +----------------------+
| sftp ou scp         |   une connexion SSH  | sshd                 |
|  rapport.txt  ------|=====================>|  -> sous-système SFTP|
|  copie.log   <------|======================|     lit et écrit     |
+---------------------+   port 22            +----------------------+
```

**SFTP** (*SSH File Transfer Protocol*) est le protocole de fichiers que SSH transporte. Le serveur le propose comme **sous-système** : un service que `sshd` lance à la demande, à la place d'un shell. Il n'a pas de RFC ; il est décrit par un [brouillon de l'IETF](https://datatracker.ietf.org/doc/html/draft-ietf-secsh-filexfer) (l'organisme qui publie les RFC). Malgré son nom, il n'a rien de commun avec [FTP](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps).

Tout ce qui est dit de la [clé d'hôte, des clés et de `~/.ssh/config`](/?c=reseau&s=acces-distant-et-transferts&p=ssh) vaut ici.

## Se connecter

```bash
# ouvre une session SFTP avec le compte alice
sftp alice@www.exemple.test
# autre port : -P (majuscule), alors que ssh utilise -p
sftp -P 2222 alice@www.exemple.test
# avec un nom défini dans ~/.ssh/config
sftp serveur-web
```

L'invite `sftp>` attend alors des commandes. Il y a toujours deux dossiers courants : un distant, un local. Les commandes qui commencent par `l` agissent sur le local.

| Distant | Local | Rôle |
|---|---|---|
| `pwd` | `lpwd` | Afficher le dossier courant |
| `ls` | `lls` | Lister son contenu |
| `cd dossier` | `lcd dossier` | Changer de dossier |
| `mkdir nom` | `lmkdir nom` | Créer un dossier |
| `rm fichier`, `rmdir nom` | (aucune) | Supprimer |
| `rename ancien nouveau` | (aucune) | Renommer |

`help` affiche la liste, `bye` quitte. `!commande` exécute une commande sur votre poste.

## Envoyer et récupérer

`put` **envoie** (du poste vers le serveur), `get` **récupère** (du serveur vers le poste).

```text
sftp> lcd documents          # dossier local de travail
sftp> cd /srv/depot          # dossier distant de travail
sftp> put rapport.txt        # envoie documents/rapport.txt dans /srv/depot
sftp> get journal.log        # récupère /srv/depot/journal.log dans documents
sftp> put -R site            # envoie le dossier site et son contenu
sftp> reget archive.tar      # reprend une récupération interrompue
sftp> bye
```

Les annotations après `#` expliquent : ne pas les recopier.

| Option de `get` et `put` | Effet |
|---|---|
| `-R` | Copie un dossier et son contenu (les liens symboliques, des raccourcis vers un autre fichier, ne sont pas suivis) |
| `-a` | Reprend un fichier partiel ; `reget` et `reput` font de même |
| `-p` | Conserve les droits et les dates |

La reprise suppose que la partie déjà copiée est identique au début de l'original ; si le fichier a changé entre-temps, le résultat est corrompu.

### Sans taper les commandes

L'option `-b` lit les commandes dans un fichier. Aucune question ne pouvant être posée, il faut une [authentification par clé](/?c=reseau&s=acces-distant-et-transferts&p=ssh).

```text
# fichier envoi.txt, une commande par ligne
cd /srv/depot
put rapport.txt
# le tiret initial : si ce fichier n'existe pas, continuer quand même
-rm ancien.txt
```

```bash
# -b : exécute les commandes du fichier puis quitte
sftp -b envoi.txt alice@www.exemple.test
```

Sans le tiret, l'échec d'une commande comme `get`, `put` ou `rm` arrête tout le fichier.

## `scp`

`scp` copie sans session : **source**, puis **destination**. Un chemin distant s'écrit `compte@machine:chemin`. Les exemples de base (envoi, récupération, `-r` pour un dossier, `-P` pour le port) sont dans [copier un fichier avec `scp`](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2#copier-un-fichier-avec-scp).

```bash
# envoie un fichier dans le dossier distant /srv/depot
scp rapport.txt alice@www.exemple.test:/srv/depot/
# -J : passe par un bastion pour atteindre une machine interne
scp -J alice@www.exemple.test rapport.txt alice@10.0.0.5:
# -C : compresse les données pendant le transfert
scp -C journal.log alice@www.exemple.test:
```

`scp` utilise aujourd'hui le protocole SFTP pour déplacer les données. L'option `-O` force l'ancien protocole SCP, pour un serveur qui ne propose pas SFTP ([manuel de scp](https://man.openbsd.org/scp)).

> **Piège :** un nom de fichier contenant `:` est pris pour une machine distante : `scp a:b cible` cherche la machine `a`. Écrire `./a:b`.

## Choisir

| Besoin | Outil |
|---|---|
| Copier un fichier ou un dossier connu | `scp` |
| Explorer, renommer, supprimer à distance | `sftp` |
| Reprendre un transfert interrompu | `sftp` (`reget`, `reput`) |
| Enchaîner des transferts dans un script | `sftp -b` ou `scp` |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Confondre `get` et `put` | Le bon fichier est écrasé par l'ancien | `get` récupère, `put` envoie ; vérifier `pwd` et `lpwd` |
| `-p` à la place de `-P` | `-p` conserve les dates et les droits, ce n'est pas le port | Majuscule pour `scp` et `sftp` |
| Croire SFTP identique à FTPS | Protocoles différents, ports différents | Voir [le comparatif](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps#comparer-ftp-ftps-sftp-et-scp) |
| Reprendre un fichier modifié | Contenu mélangé | Retransférer en entier |

## Bonnes pratiques

- Définir les machines dans `~/.ssh/config`, utilisé par les deux commandes.
- Après un transfert important, [comparer les empreintes](/?c=securite&s=cybersecurite&p=verifier-l-integrite-d-un-fichier) des deux côtés.
- Donner à un compte de dépôt les seuls droits nécessaires.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| SFTP | Protocole de fichiers dans SSH, port 22 |
| `sftp` | Session : `get`, `put`, `ls`, `lls` |
| `scp` | Une ligne : source puis destination |
| Port | `-P` majuscule |
