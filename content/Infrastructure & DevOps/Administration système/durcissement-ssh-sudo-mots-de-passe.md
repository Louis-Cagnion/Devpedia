---
order: 4
---

# Durcissement SSH, sudo et mots de passe

Un système installé avec ses réglages par défaut reste vulnérable à des attaques automatisées, qui balaient Internet en testant des ports et des identifiants standards. **Durcir** un système consiste à réduire cette surface d'attaque : ce chapitre couvre trois points d'entrée fréquemment ciblés.

## Durcir l'accès distant : SSH

[SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) (*Secure Shell*) est le protocole standard pour administrer un serveur à distance ; son fichier de configuration, `/etc/ssh/sshd_config`, contrôle son comportement :

| Réglage | Effet | Pourquoi |
|---|---|---|
| `Port 2222` (au lieu de `22`) | Change le [port](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#port-localhost-deux-notions-a-connaitre) d'écoute par défaut | Réduit le bruit des scans automatisés qui ciblent le port 22 par défaut (ne remplace pas une vraie sécurité, mais filtre les tentatives les plus basiques) |
| `PermitRootLogin no` | Interdit la connexion SSH directe avec le compte `root` | Force à se connecter avec un compte utilisateur nominatif, puis à élever ses privilèges via `sudo` (voir plus bas) : chaque action reste tracée à une personne précise |

> **Note :** changer le port SSH ne remplace pas les autres mesures (mot de passe fort, `PermitRootLogin no`) : un attaquant ciblé peut toujours scanner tous les ports. C'est une réduction de bruit, pas une protection à elle seule.

### Les valeurs de `PermitRootLogin`

| Valeur | Connexion SSH en `root` |
|---|---|
| `no` | Refusée |
| `prohibit-password` (valeur par défaut d'OpenSSH) | Jamais par mot de passe ; par clé, oui (voir plus bas) |
| `yes` | Autorisée, mot de passe compris |

`without-password` est l'ancien nom de `prohibit-password` : certaines versions l'affichent encore. Une quatrième valeur, `forced-commands-only`, est décrite dans le manuel [`sshd_config`](https://man.openbsd.org/sshd_config).

### Modifier la configuration de `sshd`

`sshd` est le programme serveur qui reçoit les connexions SSH. Pour chaque mot-clé de son fichier, **la première valeur lue gagne** : ajouter une ligne à la fin ne corrige pas une ligne déjà présente plus haut. Exception : les lignes placées sous un `Match` (un bloc qui ne s'applique qu'à certaines connexions, par exemple à un utilisateur précis) remplacent la valeur générale.

```bash
# cherche la ligne dans tous les fichiers du dossier (-r), avec leur nom et numéro (-n),
# sans tenir compte de la casse (-i) ; -E : ^\s* accepte des espaces en début de ligne
grep -rniE '^\s*PermitRootLogin' /etc/ssh/
# -t : vérifie le fichier sans rien appliquer
sudo sshd -t
# -T : affiche la configuration réellement retenue, dont on filtre la ligne voulue
sudo sshd -T | grep -i permitrootlogin
# demande à sshd de relire sa configuration, sans couper les sessions ouvertes
sudo kill -HUP "$(cat /run/sshd.pid)"
```

[`grep`](/?c=langages&s=bash&p=traitement-de-texte) cherche du texte. [`kill`](/?c=langages&s=bash&p=gestion-des-processus#terminer-un-processus-kill) envoie un signal à un processus : ici `HUP` (`SIGHUP`), que `sshd` comprend comme « relis ta configuration ». `/run/sshd.pid` contient le numéro (PID) du processus `sshd`. Sans `-C` (qui décrit une connexion à simuler), `sshd -T` n'applique pas les blocs `Match` ([manuel `sshd`](https://man.openbsd.org/sshd)).

### La clé de `root`

Une connexion par **clé** repose sur une [paire de clés](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) : la clé privée reste sur le poste qui se connecte, la clé publique est copiée sur le serveur, dans le fichier `authorized_keys` du compte visé.

```bash
# à lancer en root sur le serveur
# seul root peut lire, écrire et entrer dans le dossier
chmod 700 /root/.ssh
# seul root peut lire et écrire la liste des clés publiques
chmod 600 /root/.ssh/authorized_keys
```

Si ce fichier, le dossier `.ssh` ou le dossier personnel est modifiable par un autre utilisateur, `sshd` refuse le fichier de clés (sauf si son réglage `StrictModes` vaut `no`). `700` et `600` écartent ce cas ([notation des droits](/?c=langages&s=bash&p=permissions-et-fichiers)).

## Imposer une politique de mots de passe (PAM / `login.defs`)

**PAM** (*Pluggable Authentication Modules*) est le système Linux qui gère l'authentification (mots de passe compris) de façon modulaire ; `/etc/login.defs` et les modules PAM associés permettent d'imposer des règles :

| Règle | Où | Exemple de valeur |
|---|---|---|
| Expiration du mot de passe | `login.defs` (`PASS_MAX_DAYS`) | 30 jours |
| Délai minimum entre deux changements | `login.defs` (`PASS_MIN_DAYS`) | 2 jours (empêche de changer 2 fois de suite pour revenir à l'ancien mot de passe) |
| Alerte avant expiration | `login.defs` (`PASS_WARN_AGE`) | 7 jours avant |
| Complexité minimale | Module PAM (`pam_pwquality`) | Majuscule + minuscule + chiffre, au plus 3 caractères identiques consécutifs, différent du nom d'utilisateur, au moins 7 caractères différents du mot de passe précédent |

## Durcir `sudo`

`sudo` permet à un utilisateur autorisé d'exécuter une commande avec les privilèges de `root`, sans partager le mot de passe `root` lui-même. Son fichier de configuration (`/etc/sudoers`, à éditer via `visudo`) accepte plusieurs réglages de durcissement.

`visudo` est l'outil qui vérifie la syntaxe d'un fichier de `sudo` avant de l'enregistrer.

### Donner `sudo` à un groupe

Plutôt que d'autoriser les comptes un par un, on autorise un [groupe](/?c=infrastructure-devops&s=administration-systeme&p=utilisateurs-droits-et-liens), souvent nommé `wheel`. La règle se range dans un fichier à part du dossier `/etc/sudoers.d/`, que `/etc/sudoers` inclut par sa ligne `@includedir /etc/sudoers.d`.

```bash
# à lancer en root
# crée le groupe wheel
groupadd wheel
# -G : groupe supplémentaire ; -a : l'ajoute sans retirer alice de ses autres groupes
usermod -aG wheel alice
# crée ou modifie le fichier, syntaxe vérifiée à l'enregistrement ; y écrire la ligne
# %wheel ALL=(ALL) ALL
visudo -f /etc/sudoers.d/00-sudo
# lecture seule pour root et son groupe, rien pour les autres
chmod 0440 /etc/sudoers.d/00-sudo
# -c : vérifie toute la configuration, droits des fichiers compris
visudo -c
```

| Morceau de `%wheel ALL=(ALL) ALL` | Sens |
|---|---|
| `%wheel` | Le groupe `wheel` (`%` distingue un groupe d'un utilisateur) |
| Premier `ALL` | Sur toute machine |
| `(ALL)` | En prenant l'identité de n'importe quel utilisateur, `root` compris |
| Dernier `ALL` | Pour n'importe quelle commande |

Les fichiers de `sudoers.d` doivent avoir les droits `0440`. Un fichier créé autrement, par exemple avec [`cat >`](/?c=langages&s=bash&p=redirections-et-pipes), reçoit `0644` avec le masque habituel (`umask`, les droits retirés à tout nouveau fichier) : `visudo -c` répond alors `bad permissions, should be mode 0440`, et `chmod 0440` le corrige.

Un programme hérite des groupes de celui qui le lance : un terminal ouvert avant `usermod` garde l'ancienne liste. Après reconnexion, `sudo -l` (lancé par `alice`) affiche ce qu'elle a le droit de faire.

### Régler le comportement de `sudo`

Les lignes `Defaults` changent la façon dont `sudo` se comporte :

```text
# 3 tentatives de mot de passe maximum
Defaults passwd_tries=3
# message affiché après un mot de passe faux
Defaults badpass_message="Mot de passe incorrect, tentative refusée."
# journalise chaque commande sudo
Defaults logfile="/var/log/sudo/sudo.log"
# journalise aussi ce qui est tapé/affiché
Defaults log_input, log_output
# exécute la commande dans un pseudo-terminal dédié
Defaults use_pty
# dossiers où sudo cherche les commandes
Defaults secure_path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
```

| Réglage | Rôle |
|---|---|
| `passwd_tries` | Limite le nombre d'essais avant de bloquer la commande |
| `badpass_message` | Personnalise le message affiché en cas d'échec |
| `logfile` / `log_input` / `log_output` | Trace intégralement chaque commande exécutée via `sudo`, avec ce qui a été tapé et affiché |
| `use_pty` | Empêche certaines techniques de contournement de la journalisation en forçant un vrai pseudo-terminal (un terminal simulé par le système) |
| `secure_path` | Restreint les dossiers où `sudo` cherche les commandes exécutables, pour empêcher qu'un dossier ajouté au `PATH` personnel de l'utilisateur (voir [Les variables d'environnement](/?c=langages&s=bash&p=variables-denvironnement)) ne fasse exécuter un programme malveillant à la place du vrai |

## Les pièges

| Piège | Conséquence |
|---|---|
| Ajouter `PermitRootLogin no` à la fin alors qu'une ligne existe plus haut | La première gagne : `root` reste autorisé comme avant |
| `usermod -G` sans `-a` | L'utilisateur est retiré des groupes non cités |
| Nommer un fichier de `sudoers.d` avec un point (`regle.conf`) ou le finir par `~` | Il est ignoré |
| Compter sur l'ordre des règles | Quand plusieurs règles conviennent, la dernière lue gagne ; les fichiers de `sudoers.d` sont lus dans l'ordre alphabétique de leurs noms |
| Journaliser `sudo` (`logfile`) sans `use_pty` | Certaines commandes interactives peuvent échapper partiellement à la capture des entrées et sorties |
| Ne durcir qu'un des trois axes | Un SSH durci avec un mot de passe faible, ou l'inverse, laisse une porte ouverte |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Se connecter avec un compte nominatif, puis utiliser `sudo` | Chaque action reste attribuée à une personne |
| Lancer `sudo sshd -t` avant de faire relire la configuration | Une erreur est vue avant d'être appliquée |
| Garder une session ouverte et tester la connexion dans une seconde | On peut encore corriger si l'accès est cassé |
| Modifier les fichiers de `sudo` avec `visudo`, puis lancer `visudo -c` | Syntaxe et droits sont contrôlés |
| Restreindre `secure_path` | Un programme malveillant du `PATH` personnel n'est pas exécuté |

## Ce qu'il faut retenir

| Sujet | À retenir |
|---|---|
| Trois axes | SSH, politique de mots de passe, `sudo` : à combiner |
| `PermitRootLogin` | `no`, `prohibit-password` ou `yes` ; la première valeur lue gagne |
| Appliquer | `sshd -t` (vérifier), `kill -HUP` (relire), `sshd -T` (contrôler) |
| Mots de passe | `/etc/login.defs` et `pam_pwquality` |
| Droit `sudo` par groupe | `%wheel ALL=(ALL) ALL` dans `/etc/sudoers.d/`, fichier en `0440` |
