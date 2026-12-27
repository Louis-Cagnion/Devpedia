---
order: 1
---

# Commandes de base

Ce chapitre suppose déjà acquis ce qu'est un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) et un [chemin de fichier](/?c=fondamentaux&s=bases-de-l-informatique&p=arborescence-et-chemins) : il couvre les toutes premières commandes Bash utilisées dans un terminal, avant même d'écrire le moindre script.

## Se déplacer : `cd` et `pwd`

```bash
pwd           # affiche le dossier courant (Print Working Directory)
cd Documents  # se déplace dans le sous-dossier "Documents"
cd ..         # remonte d'un niveau
cd -          # retourne au dossier précédent
```

> **Piège :** `cd` sans argument ne "ne fait rien" : il ramène directement au dossier personnel (`$HOME`), ce qui surprend qui s'attendait à rester sur place.
>
> **Bonne pratique :** vérifier sa position avec `pwd` après un `cd` sans argument, plutôt que de supposer être resté au même endroit.

## Lister un dossier : `ls`

Un **fichier caché** est un fichier ordinaire dont le nom commence par un point (`.env`, `.gitconfig`) : `ls` ne l'affiche pas sans qu'on le demande.

```bash
ls     # liste le contenu du dossier courant, sans les fichiers cachés
ls -a  # tout, y compris les cachés et les deux entrées "." et ".."
ls -A  # tous les cachés, mais sans "." ni ".."
ls -l  # affiche les détails (permissions, taille, date) plutôt que juste les noms
```

`.` désigne le dossier lui-même et `..` son dossier parent (celui qui le contient).

| Option | Effet |
|---|---|
| `-a` (*all*, tout) | Affiche aussi les fichiers/dossiers cachés, plus `.` et `..` |
| `-A` (*almost all*, presque tout) | Affiche les cachés sans `.` ni `..` : la liste la plus lisible au quotidien |
| `-l` (*long*) | Format détaillé (une ligne par fichier, avec [permissions](/?c=langages&s=bash&p=permissions-et-fichiers#lire-les-permissions-avec-ls-l) et taille) |
| `-la` | `-l` et `-a` combinées : l'ordre des lettres n'a pas d'importance |
| `-d` (*directory*, dossier) | Liste le dossier lui-même, sans entrer dedans |

`ls -la` garde l'intérêt de `.` et `..` : leur ligne donne les droits, le propriétaire et la date du dossier lui-même et de son parent.

Un fichier caché se désigne par son nom, sans aucune option. Le point n'est qu'une convention d'affichage, jamais une protection : ce sont les droits qui décident de l'accès.

```bash
ls -l .gitconfig  # affiche la ligne détaillée de ce fichier caché
```

### `-d` : le dossier et non son contenu

Donner un dossier à `ls` affiche ce qu'il **contient**. `-d` demande la ligne du dossier **lui-même**, par exemple pour lire ses droits.

```bash
ls -ld projet  # droits, propriétaire et date du dossier "projet"
ls -l projet   # à comparer : les lignes des fichiers rangés dans "projet"
ls -d gcc*     # les noms qui commencent par "gcc", sans lister l'intérieur des dossiers
```

L'étoile `*` remplace n'importe quelle suite de caractères (voir [les jokers](/?c=langages&s=bash&p=expansion-et-jokers)). Sans `-d`, `ls gcc*` afficherait le contenu de chaque dossier trouvé.

## Lire le contenu d'un fichier : `cat`

```bash
cat fichier.txt   # affiche tout le contenu du fichier dans le terminal
cat a.txt b.txt   # affiche a.txt puis b.txt à la suite
```

Ce second usage donne son nom à la commande : `cat` abrège *concatenate*, « mettre bout à bout ».

> **Note :** pour un fichier trop long pour tenir sur un écran, voir le chapitre sur le traitement de texte (`less`, `head`, `tail`) ; `cat` affiche tout d'un bloc, sans pagination.

> **Piège :** utiliser `cat` sur un fichier binaire (une image, un exécutable) plutôt qu'un fichier texte. Le terminal tente d'afficher des octets qui ne sont pas du texte valide, ce qui peut le rendre visuellement corrompu (caractères étranges, couleurs qui persistent), sans rien avoir cassé réellement.
>
> **Bonne pratique :** ne réserver `cat` qu'à des fichiers texte connus. Si le terminal reste affiché de façon incohérente après ce genre d'erreur, la commande `reset` (ou fermer/rouvrir le terminal) le remet dans un état propre.

## Écrire un petit fichier : `echo` et `>`

`echo` affiche le texte qu'on lui donne. Le signe `>` envoie cet affichage dans un fichier au lieu du terminal (c'est une [redirection](/?c=langages&s=bash&p=redirections-et-pipes#rediriger-la-sortie-vers-un-fichier)) : on crée ainsi un fichier sans ouvrir d'éditeur de texte.

```bash
echo 'Prix : $5 *' > note.txt  # écrit exactement ce texte dans note.txt
cat note.txt                   # affiche : Prix : $5 *
```

Le **shell** est le programme qui lit la ligne tapée (ici Bash). Entre guillemets simples `'...'`, il n'interprète rien : `$` et `*` restent de simples caractères. Si `note.txt` existait déjà, il est **vidé avant l'écriture** : son ancien contenu est perdu.

## Créer, copier, déplacer, supprimer

Ces commandes sont couvertes avec le système de permissions, dans le chapitre suivant : [Permissions et manipulation de fichiers](/?c=langages&s=bash&p=permissions-et-fichiers#commandes-de-base-sur-les-fichiers).

### `rmdir` : supprimer seulement un dossier vide

`rmdir` (*remove directory*) supprime un dossier vide et **refuse** un dossier qui contient quelque chose, même un fichier caché.

```bash
mkdir brouillon         # crée un dossier vide
rmdir brouillon         # le supprime, sans rien afficher
mkdir plein             # crée un second dossier
touch plein/notes.txt   # y crée un fichier vide
rmdir plein             # refusé : "Le dossier n'est pas vide", rien n'est supprimé
```

C'est plus sûr que `rm -rf`, qui supprime un dossier et tout son contenu sans confirmation. La différence compte surtout quand le nom vient d'une [variable](/?c=langages&s=bash&p=variables) (une valeur rangée sous un nom) : si elle désigne le mauvais dossier, `rmdir` ne détruit aucun fichier.

## Créer un raccourci : `ln -s`

Un **lien symbolique** est un petit fichier qui contient le chemin d'un autre fichier ou dossier, comme un raccourci. `ln` (*link*, lien) le crée avec l'option `-s`. La cible vient d'abord, le nom du lien ensuite.

```bash
mkdir -p backups/jan backups/feb  # crée deux dossiers (-p crée aussi "backups")
ln -s backups/jan latest          # crée le lien "latest", qui mène à backups/jan
ls -ld latest                     # la ligne se termine par : latest -> backups/jan
```

Sans `-s`, `ln` crée un **lien physique** : un second nom pour le même contenu, impossible pour un dossier.

### Changer la cible d'un lien vers un dossier

Si le nom demandé est déjà un lien vers un dossier, `ln` le suit et range le nouveau lien **dans** ce dossier, avec un succès apparent et sans message.

```bash
ln -s backups/feb latest    # aucun message, mais crée backups/jan/feb
readlink latest             # affiche la cible du lien : backups/jan, inchangée
rm backups/jan/feb          # supprime le lien créé par erreur
ln -sfn backups/feb latest  # remplace le lien lui-même
readlink latest             # affiche : backups/feb
```

| Option de `ln` | Sens | Effet |
|---|---|---|
| `-s` | *symbolic* | Crée un lien symbolique |
| `-f` | *force* | Remplace un nom qui existe déjà |
| `-n` | *no-dereference*, ne pas suivre | Traite un lien vers un dossier comme un fichier ordinaire, sans entrer dedans |

`-f` seul ne suffit pas : `ln -sf` écrit encore dans `backups/jan`. Et `-n` ne concerne que les liens : si `latest` est un vrai dossier, le lien est créé à l'intérieur.

## Vérifier que des fichiers sont intacts : `md5sum -c`

Une **empreinte** est une suite de caractères calculée à partir du contenu d'un fichier : si le contenu change, l'empreinte change. `md5sum` la calcule avec la méthode de calcul MD5 ; `md5sum -c` (*check*, vérifier) relit un fichier d'empreintes et contrôle chaque fichier listé.

```bash
md5sum a.txt b.txt > empreintes.md5  # note l'empreinte de chaque fichier
md5sum -c empreintes.md5             # a.txt: Réussi, puis b.txt: Réussi
echo 'ajout' >> b.txt                # ">>" ajoute une ligne à la fin de b.txt
md5sum -c empreintes.md5             # a.txt: Réussi, puis b.txt: Échec
```

| Situation | Ce qu'affiche `md5sum -c` (libellé selon la langue du système) |
|---|---|
| Contenu identique | `Réussi` (`OK` en anglais) |
| Contenu modifié | `Échec`, puis un avertissement final |
| Fichier listé mais absent | `Échec d'ouverture ou de lecture` |

MD5 détecte un téléchargement abîmé, pas une falsification volontaire : on peut fabriquer deux contenus différents de même empreinte. Quand l'auteur publie une empreinte SHA-256 (une méthode de calcul plus sûre), utiliser `sha256sum -c` (voir [télécharger et vérifier un fichier](/?c=infrastructure-devops&s=docker&p=dockerfile#telecharger-un-fichier-et-le-verifier)). Documentation : [`md5sum`](https://www.gnu.org/software/coreutils/manual/html_node/md5sum-invocation.html).

## Savoir quel programme répond : `command -v`

Pour lancer un programme, le shell le cherche dans les dossiers de [la variable `PATH`](/?c=langages&s=bash&p=variables-denvironnement#path-comment-le-shell-trouve-une-commande). `command -v NOM` affiche le chemin du premier trouvé.

```bash
command -v ls               # affiche par exemple : /usr/bin/ls
command -v commande-absente # n'affiche rien
command -v cd               # affiche : cd (commande interne à Bash, sans chemin)
```

Quand le nom n'existe pas, le [code de sortie](/?c=langages&s=bash&p=scripts-et-shebang#codes-de-sortie-exit) (le nombre qui signale succès ou échec) vaut 1. Pour un alias (un raccourci de commande), c'est sa définition qui s'affiche. Un usage dans un Makefile (le fichier qui décrit comment construire un programme) est montré dans [tester la présence d'un outil](/?c=langages&s=c&p=makefiles#tester-la-presence-d-un-outil-ou-d-une-bibliotheque).

## Connaître la place libre : `df -h`

`df` (*disk free*) affiche la place totale, utilisée et disponible sur le disque. `-h` (*human-readable*) écrit les tailles avec des unités lisibles (`G` pour gigaoctets, des milliards d'octets environ). On peut donner plusieurs chemins à la fois.

```bash
df -h / /dev/shm  # une ligne par chemin donné
```

```text
Sys. de fichiers Taille Utilisé Dispo Uti% Monté sur
/dev/nvme0n1p2     468G    344G  100G  78% /
tmpfs              7,5G    199M  7,3G   3% /dev/shm
```

Chaque ligne décrit le **système de fichiers** (un espace de stockage, par exemple une partie du disque) qui contient le chemin. La colonne « Monté sur » indique le dossier par lequel on y accède. Deux chemins situés sur le même espace donnent deux lignes identiques.

## Comprendre un échec de `configure` : `config.log`

Beaucoup de programmes livrés en code source contiennent un script (un fichier de commandes) nommé `configure`. Il vérifie que la machine a les outils nécessaires avant la [compilation](/?c=langages&s=c&p=compilation) (la transformation du code en programme). Il est produit par l'outil [Autoconf](https://www.gnu.org/software/autoconf/) et note le détail de ses essais dans le fichier `config.log`, créé dans le dossier courant.

```bash
./configure                  # lance les vérifications ; "./" : le script de ce dossier
grep -n 'PATH:' config.log   # les dossiers où les programmes sont cherchés
grep -n 'error' config.log   # les lignes d'erreur, avec leur numéro
```

`grep` affiche les lignes qui contiennent un texte (voir [traitement de texte](/?c=langages&s=bash&p=traitement-de-texte)), et `-n` ajoute leur numéro.

| Recherche | Ce qu'elle permet de voir |
|---|---|
| `PATH:` | Un outil pourtant installé reste introuvable si son dossier manque dans cette liste |
| `error` | Le message d'échec ; les lignes qui le précèdent montrent l'essai qui a raté |

## Obtenir de l'aide : `man` et `--help`

```bash
man ls     # ouvre le manuel complet de la commande ls (q pour quitter)
ls --help  # résumé plus court, directement dans le terminal
```

### Le manuel est découpé en plusieurs sections

`man` ne couvre pas que les commandes de terminal : c'est le manuel de tout le système, découpé en **sections numérotées**, chacune dédiée à une catégorie différente de sujet.

| Section | Contenu |
|---|---|
| 1 | Commandes utilisateur (celles tapées dans un terminal : `ls`, `cd`, `grep`...) |
| 2 | Appels système (fonctions fournies directement par le noyau Linux) |
| 3 | Fonctions de bibliothèque du langage C (`printf`, `malloc`...) |
| 5 | Formats de fichiers et conventions (ex. la structure de `/etc/passwd`) |
| 7 | Divers : conventions générales, protocoles |
| 8 | Commandes d'administration système (généralement réservées à root) |

Ça devient concret dès qu'un même nom existe dans **plusieurs** sections à la fois : `printf` est à la fois une commande de terminal (section 1) et une fonction du langage C (section 3, cf. [chapitre C dédié](/?c=langages&s=c&p=fonctions-variadiques)), et ce sont deux pages de manuel complètement différentes :

```bash
man printf    # sans précision, ouvre la section la plus basse trouvée : ici, la 1 (commande)
man 3 printf  # force l'ouverture de la section 3 : la fonction C, pas la commande
```

Pour savoir dans quelles sections un nom existe avant de choisir :

```bash
man -f printf  # liste toutes les sections où "printf" a une page de manuel
whatis printf  # équivalent, avec une description d'une ligne pour chacune
```

### Piège : `man cd` ne fonctionne pas comme attendu

```bash
man cd
# No manual entry for cd
```

`cd` n'est pas un programme séparé sur le disque : c'est une **commande interne** (*builtin*), exécutée directement par Bash lui-même plutôt que lancée comme un processus à part (voir [Exécuter une commande : builtin vs externe](/?c=langages&s=bash&p=architecture-dun-shell) pour pourquoi `cd` doit obligatoirement fonctionner ainsi). `man` cherche une page dédiée à un exécutable : il n'y en a pas pour un builtin. La bonne commande dans ce cas est `help` :

```bash
help cd   # documentation du builtin cd, fournie par Bash lui-même
# alternative : toutes les builtins y sont aussi documentées, dans la section "SHELL BUILTIN
# COMMANDS"
man bash
```

## Retenir le sens des noms

Les noms de commandes abrègent souvent un mot anglais : le connaître aide à les retenir.

| Commande | Mot d'origine | Sens |
|---|---|---|
| `cd` | *change directory* | Changer de dossier |
| `pwd` | *print working directory* | Afficher le dossier courant |
| `ls` | *list* | Lister |
| `cat` | *concatenate* | Mettre bout à bout |
| `echo` | *echo* | Écho : répéter le texte reçu |
| `rm` | *remove* | Supprimer |
| `rmdir` | *remove directory* | Supprimer un dossier |
| `ln` | *link* | Créer un lien |
| `find` | *find* | Trouver (voir [rechercher des fichiers](/?c=langages&s=bash&p=permissions-et-fichiers)) |
| `man` | *manual* | Manuel |
| `df` | *disk free* | Place libre sur le disque |

## Les pièges

| Piège | Conséquence |
|---|---|
| `cd` sans argument | Ramène au dossier personnel (`$HOME`) au lieu de ne rien faire |
| `ls` sans `-a` ni `-A` | Les fichiers cachés restent invisibles : le dossier semble vide |
| `cat` sur un fichier binaire | Terminal visuellement corrompu |
| `>` vers un fichier existant | Son contenu est remplacé sans avertissement |
| `ln -s` sur un lien vers un dossier, sans `-n` | Le nouveau lien est créé dans ce dossier, sans message |
| `man <nom>` sans section | Ouvre la première trouvée, pas forcément la bonne (`printf` : commande **et** fonction C) |
| `man cd` | Échoue : une commande interne n'a pas de page dédiée |
| Se fier à MD5 contre une falsification | Un fichier forgé peut avoir la même empreinte |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Vérifier sa position avec `pwd` avant d'agir sur un chemin relatif (partant du dossier courant) | La supposer mène à agir au mauvais endroit |
| Refaire un `ls` avec `-A` devant un dossier qui semble incomplet | Les fichiers cachés apparaissent |
| Réserver `cat` aux fichiers texte | Évite de dérégler l'affichage ; `reset` le remet en état |
| Préférer `rmdir` à `rm -rf` pour un dossier censé être vide | Aucun fichier ne peut être détruit |
| Remplacer un lien avec `ln -sfn`, puis contrôler avec `readlink` | La nouvelle cible est confirmée |
| Lire `config.log` après un échec de `configure` | Il contient le détail de l'essai raté |

## Ce qu'il faut retenir

| Besoin | Commande |
|---|---|
| Savoir où on est, changer de dossier | `pwd`, `cd` |
| Lister | `ls` ; `-l` détails, `-a` ou `-A` cachés, `-d` le dossier lui-même |
| Lire ou écrire un petit fichier | `cat fichier`, `echo 'texte' > fichier` |
| Supprimer un dossier vide | `rmdir` |
| Créer ou remplacer un raccourci | `ln -s`, `ln -sfn` |
| Vérifier des empreintes | `md5sum -c` |
| Trouver le programme lancé, la place libre | `command -v`, `df -h` |
| Obtenir de l'aide | `man`, `--help`, `man -f` ou `whatis`, `help` pour une commande interne |

Les options (`-l`, `-a`) modifient le comportement d'une commande sans en changer le nom.
