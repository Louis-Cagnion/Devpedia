---
order: 1
---

# SSH

**SSH** (*Secure Shell*) est un protocole, c'est-à-dire un ensemble de règles d'échange, qui sert à taper des commandes sur une machine distante à travers une connexion **chiffrée** (illisible pour qui la capte). Le programme qui demande la connexion, `ssh`, est le **client** ; celui qui l'attend sur la machine distante, `sshd`, est le **serveur**.

```text
 votre poste 192.168.1.10                       serveur www.exemple.test (203.0.113.10)
+------------------------+                     +-------------------------+
| terminal               |                     | sshd, à l'écoute        |
|  > ssh  (le client)    |====================>| sur le port 22          |
|                        |  canal chiffré      |  -> lance un shell      |
+------------------------+                     +-------------------------+
```

Le [terminal](/?c=langages&s=bash&p=bash) est la fenêtre où l'on tape des commandes, le **shell** le programme qui les exécute, et le [port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) le numéro qui désigne un programme sur une machine. SSH est décrit par les RFC (les documents qui fixent les règles d'Internet) [4251](https://www.rfc-editor.org/rfc/rfc4251) à [4254](https://www.rfc-editor.org/rfc/rfc4254). Le logiciel courant est OpenSSH ([manuel de ssh](https://man.openbsd.org/ssh)).

## Ouvrir une session

Il faut un serveur `sshd` en marche sur la machine visée et un **compte** (un nom d'utilisateur connu d'elle).

```bash
# ouvre un shell sur www.exemple.test avec le compte alice
ssh alice@www.exemple.test
# même chose sur un autre port que 22 : -p (minuscule)
ssh -p 2222 alice@www.exemple.test
# exécute une seule commande là-bas, affiche sa réponse ici, puis se déconnecte
ssh alice@www.exemple.test uname -a
# quitte une session ouverte (à taper dans le shell distant)
exit
```

| Partie | Signification |
|---|---|
| `alice` | Le compte sur la machine distante |
| `www.exemple.test` | La machine, par son nom (traduit par le [DNS](/?c=reseau&s=services-reseau&p=dns-resolution)) ou son adresse |
| `uname -a` | Commande de l'exemple : elle affiche le système de la machine |

Une session bloquée (réseau coupé) se ferme en tapant Entrée, puis `~` et `.` : c'est la **séquence d'échappement** `~.` du client.

Le code de retour de `ssh` (le nombre qu'un programme rend en finissant, `0` pour un succès) est celui de la commande distante, ou `255` si la connexion elle-même a échoué.

## Ce qui se passe à la connexion

```text
 client                                              serveur
   |---- connexion TCP, port 22 ------------------------>|
   |<--- accord sur les algorithmes, clé d'hôte ---------|
   |       le client vérifie l'identité du serveur       |
   |==== canal chiffré établi ===========================|
   |---- authentification de l'utilisateur ------------->|
   |<--- acceptée ---------------------------------------|
   |==== session : shell, commande, fichiers, tunnel ====|
```

| Étape | Question réglée |
|---|---|
| [Connexion TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) | Comment transporter les octets sans perte |
| Clé d'hôte | Est-ce bien le serveur voulu ? |
| Chiffrement | Personne ne peut-il lire ou modifier l'échange ? |
| Authentification | L'utilisateur est-il autorisé ? |

L'ordre compte : le mot de passe ne part qu'après la vérification du serveur et à l'intérieur du canal chiffré.

## Clé d'hôte et `known_hosts`

Chaque serveur possède une [paire de clés](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) (une clé privée gardée secrète, une clé publique que l'on peut montrer), la **clé d'hôte**. Il prouve qu'il détient la clé privée ; le client compare la clé publique à celle qu'il a mémorisée dans le fichier `~/.ssh/known_hosts` (`~` désigne votre dossier personnel).

À la **première** connexion, rien n'est mémorisé. `ssh` affiche l'[empreinte](/?c=securite&s=cybersecurite&p=verifier-l-integrite-d-un-fichier#l-empreinte-d-un-fichier) (un résumé court) de la clé et demande :

```text
The authenticity of host 'www.exemple.test (203.0.113.10)' can't be established.
ED25519 key fingerprint is SHA256:...
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

Répondre `yes` sans rien comparer revient à croire la première machine qui répond. La bonne méthode : obtenir l'empreinte par un autre chemin (console de la machine, administrateur, interface de l'hébergeur), puis la coller à la place de `yes`.

```bash
# sur le serveur, par un accès sûr : -l affiche l'empreinte, -f désigne le fichier
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
# sur votre poste : cherche la clé mémorisée pour ce nom et affiche son empreinte
ssh-keygen -l -F www.exemple.test
# oublie la clé mémorisée, après avoir VÉRIFIÉ que le changement est voulu
ssh-keygen -R www.exemple.test
```

Si la clé présentée diffère de la clé mémorisée, `ssh` affiche `REMOTE HOST IDENTIFICATION HAS CHANGED` et, avec ses réglages par défaut, refuse : soit le serveur a été réinstallé, soit une autre machine se fait passer pour lui. La démarche complète est dans [ce cas avec une machine virtuelle](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2#remote-host-identification-has-changed).

Le réglage `StrictHostKeyChecking` fixe la conduite du client :

| Valeur | Serveur inconnu | Clé changée |
|---|---|---|
| `ask` (par défaut) | Demande confirmation | Refusé |
| `accept-new` | Mémorisé sans demander | Refusé |
| `yes` | Refusé | Refusé |
| `no` | Mémorisé sans demander | Accepté, avec des restrictions : protection perdue |

## Les clés de l'utilisateur

Le serveur doit aussi savoir qui vous êtes. Deux méthodes courantes :

| Méthode | Ce qui est envoyé | Limite |
|---|---|---|
| Mot de passe | Le mot de passe, dans le canal chiffré | Se devine ou se réutilise ; un faux serveur accepté le reçoit |
| Clé publique | Une [signature](/?c=securite&s=cybersecurite&p=cryptographie-appliquee#la-signature-numerique-l-inverse-du-chiffrement-asymetrique) faite avec la clé privée, qui ne quitte pas le poste | Le fichier de clé privée est à protéger |

### Créer une paire de clés

```bash
# -t : type de clé ; -f : fichier à créer ; -C : commentaire pour la reconnaître
# une phrase secrète (mot de passe du fichier de clé) est demandée deux fois
ssh-keygen -t ed25519 -f ~/.ssh/id_exemple -C "poste-exemple"
# affiche l'empreinte de la clé publique
ssh-keygen -lf ~/.ssh/id_exemple.pub
# change la phrase secrète sans changer la clé
ssh-keygen -p -f ~/.ssh/id_exemple
```

La deuxième commande répond sur ce modèle :

```text
256 SHA256:9cWs6jgaY9/pfM9BF00FcJqgJJFy2gk41fD/3JkjVWE poste-exemple (ED25519)
```

| Fichier | Contenu | À partager ? |
|---|---|---|
| `id_exemple` | Clé privée, lisible par vous seul (droits `600`) | Jamais |
| `id_exemple.pub` | Clé publique, une ligne `ssh-ed25519 AAAA... poste-exemple` | Oui, sur les serveurs visés |

`ed25519` est un algorithme de signature récent, à clés courtes. Une phrase secrète oubliée ne se récupère pas : il faut créer une autre paire. `600` signifie que seul le propriétaire lit et écrit le fichier ([les droits](/?c=langages&s=bash&p=permissions-et-fichiers)). Une clé privée lisible par d'autres est ignorée, avec l'avertissement `UNPROTECTED PRIVATE KEY FILE!` ; `chmod 600 ~/.ssh/id_exemple` corrige.

### Déposer la clé publique

Le serveur lit les clés autorisées dans le fichier `~/.ssh/authorized_keys` du compte visé, une par ligne.

```bash
# ajoute la clé publique à ce fichier ; le mot de passe du compte est demandé cette fois
# -i : clé à déposer
ssh-copy-id -i ~/.ssh/id_exemple.pub alice@www.exemple.test
# connexion avec cette clé : -i désigne la clé privée
ssh -i ~/.ssh/id_exemple alice@www.exemple.test
```

Une fois la clé testée, l'administrateur peut refuser les mots de passe avec `PasswordAuthentication no` dans la [configuration de `sshd`](https://man.openbsd.org/sshd_config) ; voir [le durcissement de SSH](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe).

### L'agent : taper la phrase secrète une fois

`ssh-agent` est un programme qui garde en mémoire les clés déverrouillées et signe à la demande de `ssh` ([manuel](https://man.openbsd.org/ssh-agent)).

```bash
# démarre un agent ; il affiche des réglages de shell, que eval applique
eval "$(ssh-agent -s)"
# déverrouille la clé et la confie à l'agent
ssh-add ~/.ssh/id_exemple
# liste les empreintes des clés détenues
ssh-add -l
# retire toutes les clés de l'agent
ssh-add -D
```

**Transférer l'agent** (`ssh -A`) permet à la machine distante de demander des signatures à votre agent, pour rebondir vers une troisième. Quiconque contourne les droits sur cette machine distante (son administrateur, par exemple) peut alors se connecter en votre nom tant que la session dure, sans toutefois copier la clé. Préférer le rebond ci-dessous.

## Le fichier `~/.ssh/config`

Ce fichier de réglages du client évite de retaper les mêmes options. Un bloc `Host` commence par un nom court choisi librement.

```text
# nom court : on tapera « ssh serveur-web »
Host serveur-web
    # adresse réellement contactée
    HostName www.exemple.test
    # compte distant
    User alice
    # port du serveur
    Port 2222
    # clé à présenter
    IdentityFile ~/.ssh/id_exemple
    # ne présenter que la clé ci-dessus, pas toutes celles de l'agent
    IdentitiesOnly yes

# machine joignable seulement depuis serveur-web
Host interne
    HostName 10.0.0.5
    # rebond : ssh passe par serveur-web pour atteindre interne
    ProxyJump serveur-web

# réglages pour toutes les machines ; à placer en dernier
Host *
    # message de contrôle toutes les 30 secondes, pour détecter une coupure
    ServerAliveInterval 30
    # compte par défaut
    User bob
```

Pour chaque réglage, **la première valeur lue gagne** : les blocs précis se placent avant `Host *`. L'option `-G` affiche, sans se connecter, les réglages retenus :

```bash
# -G : affiche la configuration calculée ; grep -E garde les lignes dont le début est cité
ssh -G serveur-web | grep -E '^(user|hostname|port) '
# même chose pour interne
ssh -G interne | grep -E '^(user|hostname|port|proxyjump) '
```

La première commande donne `alice` (le bloc précis, lu avant `Host *`), la seconde `bob` :

```text
user alice
hostname www.exemple.test
port 2222

user bob
hostname 10.0.0.5
port 22
proxyjump serveur-web
```

Le **rebond** (option `-J` en ligne de commande) traverse une machine intermédiaire, souvent appelée **bastion** : `ssh -J alice@www.exemple.test alice@10.0.0.5`. La connexion finale est chiffrée de bout en bout entre votre poste et la machine visée. Les autres réglages sont dans le [manuel de ssh_config](https://man.openbsd.org/ssh_config).

SSH sait aussi faire passer d'autres connexions dans son canal : [les tunnels](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port). Pour copier des fichiers : [SFTP et SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp).

## Lire une erreur

| Message | Sens | Piste |
|---|---|---|
| `Could not resolve hostname` | Le nom ne se traduit pas en adresse | Orthographe, [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) |
| `Connection refused` | La machine répond, rien n'écoute sur ce port | `sshd` arrêté ou autre port |
| Attente puis `Connection timed out` | Aucune réponse | Machine éteinte, [pare-feu](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld) |
| `Permission denied (publickey,...)` | Authentification refusée ; la liste entre parenthèses donne les méthodes admises | Compte, clé déposée, droits des fichiers |

L'option `-v` (jusqu'à `-vvv`) détaille chaque étape, dont les clés proposées.

## Les pièges

| Piège | Conséquence | Bonne pratique |
|---|---|---|
| Accepter la clé d'hôte sans comparer | Un imposteur est mémorisé | Comparer l'empreinte par un autre chemin |
| Effacer `known_hosts` à la première alerte | La protection disparaît | Vérifier, puis `ssh-keygen -R` pour ce seul nom |
| `StrictHostKeyChecking no` dans un script | Accepte n'importe quel serveur | Pré-remplir `known_hosts` avec la clé vérifiée |
| Clé sans phrase secrète | Le fichier volé suffit | Phrase secrète et agent |
| `ssh -A` vers une machine peu sûre | Elle agit avec vos clés | `ProxyJump` |
| Envoyer la clé privée pour « la mettre sur le serveur » | Secret divulgué | N'envoyer que le `.pub` |

## Bonnes pratiques

- Une paire de clés par poste : on retire une ligne d'`authorized_keys` si ce poste est perdu.
- Tester la connexion par clé dans une seconde fenêtre avant de désactiver les mots de passe.
- Nommer les machines dans `~/.ssh/config`.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| SSH | Commandes à distance dans un canal chiffré, port 22 |
| Identité du serveur | Clé d'hôte, mémorisée dans `known_hosts` |
| Identité de l'utilisateur | Clé privée gardée chez soi, clé publique dans `authorized_keys` |
| Confort | `ssh-agent` et `~/.ssh/config` |
