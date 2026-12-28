---
order: 12
---

# Utilisateurs, droits et liens

Sous Linux, chaque action est faite au nom d'un utilisateur, et chaque fichier dit qui peut y toucher. Ce chapitre explique qui est concerné par ces droits, pourquoi un dossier ne se comporte pas comme un fichier, et comment un lien désigne un fichier sans le copier.

Il suppose connus le [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), les [chemins](/?c=fondamentaux&s=bases-de-l-informatique&p=arborescence-et-chemins), les [commandes de base](/?c=langages&s=bash&p=commandes-de-base) et la [lecture des permissions](/?c=langages&s=bash&p=permissions-et-fichiers) (`ls -l`, `chmod`).

## Utilisateurs, groupes et propriétaire

| Mot | Définition |
|---|---|
| **Utilisateur** | Un compte au nom duquel des programmes s'exécutent : une personne, ou un service |
| **UID** (*User ID*) | Le numéro qui identifie un utilisateur ; le système raisonne sur ce numéro, le nom sert aux humains |
| **Groupe** | Un ensemble d'utilisateurs, pour leur donner des droits d'un seul coup |
| **GID** (*Group ID*) | Le numéro qui identifie un groupe |
| **`root`** | L'administrateur, l'utilisateur d'UID 0 |

La commande `id` affiche qui l'on est. Exemple pour une utilisatrice nommée `alice` :

```bash
id  # affiche : uid=1000(alice) gid=1000(alice) groupes=1000(alice),27(sudo)
```

`uid` est son numéro, `gid` son groupe principal, et `groupes` la liste de tous les groupes dont elle fait partie.

Chaque fichier a **un propriétaire** (un utilisateur) et **un groupe**. `ls -l` les affiche :

```bash
ls -l rapport.txt  # -rw-r----- 1 alice projet 120 ... rapport.txt
```

Ici `alice` est la propriétaire et `projet` le groupe. Les droits se lisent par trois : `rw-` pour la propriétaire, `r--` pour le groupe, `---` pour les autres. Un seul de ces trois blocs s'applique à une personne donnée :

| Qui demande l'accès | Bloc appliqué |
|---|---|
| La propriétaire du fichier | Le premier |
| Sinon, un membre du groupe du fichier | Le deuxième |
| Sinon, tout le monde | Le troisième |

Le choix s'arrête au premier qui correspond : une propriétaire privée de lecture ne lit pas son fichier, même si le groupe et les autres le peuvent.

```bash
echo x > note.txt   # crée un fichier contenant "x"
chmod u= note.txt   # retire tous les droits au propriétaire
ls -l note.txt      # commence par ---- : le propriétaire n'a plus aucun droit
cat note.txt        # refusé : "Permission non accordée"
chmod u=rw note.txt # rend la lecture et l'écriture au propriétaire
```

## `r`, `w` et `x` : fichier contre dossier

Un dossier est une liste de noms, chacun désignant un fichier ou un autre dossier. Les mêmes lettres n'y ont donc pas le même sens.

| Droit | Sur un fichier | Sur un dossier |
|---|---|---|
| `r` (lecture) | Lire son contenu | Lire la liste des noms |
| `w` (écriture) | Modifier son contenu | Créer, renommer ou supprimer des éléments (avec `x`) |
| `x` (exécution) | Le lancer comme un programme | Le **traverser** : accéder à ce qu'il contient |

```bash
mkdir dossier               # crée un dossier
echo salut > dossier/note.txt  # y range un fichier contenant "salut"
chmod u=r dossier           # lecture seule pour le propriétaire
ls dossier                  # les noms s'affichent : note.txt
cat dossier/note.txt        # refusé : sans "x", on ne peut pas entrer
chmod u=x dossier           # traversée seule
ls dossier                  # refusé : la liste ne se lit pas
cat dossier/note.txt        # affiche : salut (le nom est connu)
chmod u=rx dossier          # lecture et traversée, sans écriture
touch dossier/neuf.txt      # refusé : on ne peut rien créer
rm dossier/note.txt         # refusé : on ne peut rien supprimer
chmod u=rwx dossier         # rend tous les droits
```

Conséquence peu intuitive : **supprimer un fichier dépend des droits du dossier**, pas de ceux du fichier. `rm` retire un nom de la liste.

```bash
chmod a-w dossier/note.txt  # le fichier devient non modifiable
rm -f dossier/note.txt      # il est pourtant supprimé : le dossier est modifiable
```

Sans `-f` (*force*), `rm` demande confirmation dans un terminal avant de supprimer un fichier protégé en écriture.

Une exception : le **bit collant** (*sticky bit*), noté `t` à la place du dernier `x`. Dans un tel dossier, seul le propriétaire du fichier ou du dossier (ou `root`) peut supprimer ou renommer un fichier. C'est le cas de `/tmp`, le dossier temporaire partagé :

```bash
ls -ld /tmp  # drwxrwxrwt ... root root ... /tmp
```

## `root` contourne les droits

`root` lit et modifie les fichiers et traverse les dossiers quels que soient leurs droits. Pour lancer un fichier, il faut tout de même qu'au moins un des trois `x` soit présent (manuel [`path_resolution`](https://man7.org/linux/man-pages/man7/path_resolution.7.html)).

| Action | Utilisateur ordinaire | `root` |
|---|---|---|
| Lire ou écrire un fichier sans droit | Refusé | Autorisé |
| Lancer un fichier sans aucun `x` | Refusé | Refusé |
| Changer le propriétaire d'un fichier | Refusé | Autorisé |

Une erreur commise en `root` n'est donc arrêtée par aucun droit : une commande mal ciblée peut écraser les fichiers du système. Pour construire un programme depuis son code, travailler avec un utilisateur ordinaire, et ne demander les droits d'administrateur que pour l'étape qui les exige, avec [`sudo`](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe). Voir [protéger l'hôte d'une construction](/?c=langages&s=bash&p=environnement-propre-d-un-shell#le-lien-avec-le-moindre-privilege).

## Changer le propriétaire : `chown`

La [syntaxe de `chown`](/?c=langages&s=bash&p=permissions-et-fichiers#chown-changer-le-proprietaire) est `chown utilisateur:groupe fichier`. Tout le monde ne peut pas s'en servir :

| Changement | Qui le peut |
|---|---|
| Le propriétaire d'un fichier | `root` seulement |
| Le groupe d'un fichier | `root`, ou le propriétaire vers un groupe dont il est membre |

```bash
chown nobody rapport.txt             # refusé : "Opération non permise"
sudo chown bob rapport.txt           # avec les droits de root : le propriétaire devient bob
```

`nobody` est un compte sans privilèges présent sur le système, ici utilisé comme exemple de « quelqu'un d'autre ». `chgrp groupe fichier` change seulement le groupe.

## Lien symbolique et lien physique

Un [lien symbolique](/?c=langages&s=bash&p=commandes-de-base#creer-un-raccourci-ln-s) est une entrée de dossier qui **stocke un chemin**. Un lien physique est un second nom pour le même contenu.

```bash
mkdir docs racc                       # deux dossiers
echo note > docs/note.txt             # un fichier
ln -s ../docs/note.txt racc/n         # lien symbolique "n" dans "racc"
ls -l racc                            # lrwxrwxrwx ... n -> ../docs/note.txt
readlink racc/n                       # affiche le chemin stocké : ../docs/note.txt
cat racc/n                            # affiche : note
rm docs/note.txt                      # supprime la cible
cat racc/n                            # erreur : le lien ne mène plus nulle part
```

`ls -l` signale un lien par la lettre `l` en tête et par la flèche `->`. Un chemin relatif stocké dans un lien se lit à partir du **dossier qui contient le lien**, pas du dossier où l'on se trouve : d'où le `..` (le dossier parent) dans l'exemple.

| Propriété | Lien symbolique | Lien physique |
|---|---|---|
| Ce qu'il contient | Un chemin écrit | Le même fichier, sous un autre nom |
| Numéro d'**inode** (identifiant du fichier sur le disque, `ls -i`) | Le sien | Le même que l'original |
| Le premier nom est supprimé | Le lien est cassé | Le contenu reste lisible |
| Vers un dossier | Possible | Refusé |
| Vers un autre système de fichiers (autre partition) | Possible | Refusé |

```bash
echo note > a      # un fichier "a"
ln a b             # lien physique "b" : un second nom
ln -s a c          # lien symbolique "c" : il contient le chemin "a"
ls -li a b c       # "a" et "b" ont le même numéro d'inode, "c" un autre
rm a               # retire le nom "a"
cat b              # affiche : note
cat c              # erreur : le chemin "a" n'existe plus
```

## L'ordre des arguments de `ln`

La cible (ce qui existe) vient **d'abord**, le nom du lien à créer **ensuite** : `ln -s CIBLE LIEN`.

L'inversion est dangereuse avec `-f` (*force*), qui remplace le fichier de destination. Cas réel : sur Ubuntu, `/bin/sh` mène à `dash`, un petit shell, et certaines constructions exigent qu'il mène à Bash. La bonne commande est `ln -sf /bin/bash /bin/sh`. Inversée, `ln -sf /bin/sh /bin/bash` remplace le programme Bash par un lien : Bash est perdu.

Le même accident, rejoué sans risque avec de faux fichiers dans un dossier d'essai :

```bash
echo 'programme bash' > bash  # faux fichier "bash"
echo 'programme dash' > dash  # faux fichier "dash"
ln -s dash sh                 # "sh" mène à "dash", comme sur Ubuntu
ln -sf sh bash                # ordre inversé : "bash" est écrasé par un lien vers "sh"
ls -l                         # bash -> sh, et sh -> dash
cat bash                      # affiche : programme dash (le contenu d'origine est perdu)
```

Sans `-f`, `ln` refuse d'écraser (« Le fichier existe »). Toujours vérifier avec `ls -l` après avoir créé un lien.

## `/bin` qui mène à `usr/bin`

Beaucoup de distributions Linux (des systèmes complets construits autour du noyau) récentes rangent les programmes sous `/usr`, et laissent à la racine des liens symboliques pour que les anciens chemins restent valables. Observé sur Ubuntu 24.04 :

```bash
ls -ld /bin /sbin /lib  # -d : la ligne de chaque entrée, pas son contenu
# /bin -> usr/bin
# /sbin -> usr/sbin
# /lib -> usr/lib
```

| Chemin demandé | Fichier réellement atteint |
|---|---|
| `/bin/ls` | `/usr/bin/ls` |
| `/sbin/...` | `/usr/sbin/...` |
| `/lib/...` | `/usr/lib/...` |

Le rôle habituel de chaque dossier est décrit dans le chapitre sur la [hiérarchie des fichiers](/?c=infrastructure-devops&s=systemes-d-exploitation&p=hierarchie-des-fichiers-linux-fhs).

## Les pièges

| Piège | Conséquence |
|---|---|
| Protéger un fichier en lecture seule pour l'empêcher d'être supprimé | Le dossier décide : un dossier modifiable permet de le supprimer |
| Donner `r` sans `x` sur un dossier | Les noms se voient, le contenu reste inaccessible |
| Tout faire en `root` | Une erreur n'est arrêtée par aucun droit |
| Déplacer un lien symbolique au chemin relatif | La cible est cherchée à partir du nouveau dossier |
| Inverser les arguments de `ln -sf` | La cible prévue est écrasée |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Travailler avec un utilisateur ordinaire | Les droits limitent les dégâts d'une erreur |
| Vérifier les droits du dossier (`ls -ld`) avant de chercher pourquoi un fichier résiste | La suppression et la création dépendent de lui |
| Créer un lien avec `ln -s` sans `-f`, puis contrôler avec `ls -l` | Un fichier existant n'est pas écrasé |
| Partager par un groupe plutôt qu'en ouvrant les droits « autres » | Seuls les membres du groupe gagnent l'accès |

## Ce qu'il faut retenir

| Sujet | À retenir |
|---|---|
| Qui | Un utilisateur (UID), des groupes (GID) ; chaque fichier a un propriétaire et un groupe |
| Quel bloc de droits | Propriétaire, sinon groupe, sinon autres : un seul s'applique |
| Dossier | `r` liste les noms, `x` traverse, `w` et `x` créent ou suppriment |
| `root` | Contourne les droits |
| Liens | Symbolique : un chemin stocké (`ln -s CIBLE LIEN`) ; physique : un second nom |
