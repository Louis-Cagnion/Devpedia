---
order: 3
---

# Le fichier .gitignore

`.gitignore` liste les fichiers et dossiers que Git doit **ignorer** : ne jamais proposer à l'ajout, ne jamais suivre, même avec un `git add .`. Indispensable pour ne pas polluer l'historique avec des fichiers générés, des dépendances, ou des secrets.

## Syntaxe de base

```text
# Commentaire
# ignore tous les fichiers se terminant par .log, où qu'ils soient
*.log
# ignore ce dossier entier, à la racine ou ailleurs
node_modules/
# le '/' en préfixe restreint à la racine du dépôt uniquement
/build
# ignore ce fichier précis
.env
# exception : NE PAS ignorer ce fichier précis, malgré la règle *.log au-dessus
!important.log
```

| Motif | Signification |
|---|---|
| `*.ext` | Tout fichier avec cette extension, à n'importe quel niveau |
| `dossier/` | Ce dossier et tout son contenu |
| `/chemin` | Uniquement à la racine du dépôt (pas dans un sous-dossier du même nom) |
| `!motif` | Exception à une règle précédente (voir aussi [la liste blanche](#la-liste-blanche-tout-ignorer-puis-reautoriser)) |

## Ce qu'il faut typiquement ignorer

- Les dépendances installées (`node_modules/`, `vendor/`), reconstructibles à partir d'un fichier de dépendances (`package.json`, `composer.json`...).
- Les fichiers de configuration contenant des secrets (`.env`, clés d'API...).
- Les fichiers générés par la compilation ou le build (`*.o`, `dist/`, `build/`).
- Les fichiers propres à un éditeur ou un système d'exploitation (`.DS_Store`, `.vscode/`, `*.swp`).

## `.gitignore` n'agit que sur les fichiers **jamais suivis**

```bash
git rm --cached fichier_deja_suivi.txt
```

> **Note :** ajouter un fichier à `.gitignore` n'a **aucun effet** s'il est déjà suivi par Git (déjà commité au moins une fois) : Git continue de suivre ses modifications comme avant. Il faut d'abord le retirer explicitement du suivi avec `git rm --cached` (qui le laisse intact sur le disque, mais arrête de le suivre), avant que la règle `.gitignore` ne prenne effet.

## Portée du `.gitignore`

Un dépôt peut contenir plusieurs fichiers `.gitignore`, chacun s'appliquant au dossier où il se trouve et à ses sous-dossiers, utile pour des règles spécifiques à un sous-projet, en plus des règles globales à la racine.

## La liste blanche : tout ignorer, puis réautoriser

Les règles vues jusqu'ici forment une **liste noire** : tout est suivi, sauf ce qui est nommé. Une **liste blanche** fait l'inverse : la première règle, `*` (n'importe quel nom), ignore tout, puis des règles `!` réautorisent un à un les fichiers voulus. Un fichier nouveau (un secret, une capture, un brouillon) reste ainsi ignoré tant que personne ne l'a autorisé.

Voici un petit projet et son `.gitignore` en liste blanche.

```text
.gitignore
README.md
notes.txt           brouillon personnel
pyproject.toml      description d'un projet Python
requirements.txt    liste des paquets Python nécessaires
src/main.c
src/calc.c
src/test.c          essai à ne pas publier
```

```text
# tout ignorer
*
# réautoriser le fichier .gitignore lui-même
!.gitignore
!README.md
!requirements.txt
!pyproject.toml
# réautoriser le dossier src, puis les fichiers .c qu'il contient
!src/
!src/*.c
# exclure les essais, où qu'ils soient : cette règle doit rester la dernière
test.*
```

[`git status`](/?c=qualite-performance-et-outils&s=git&p=concepts-de-base) avec `-uall` (lister chaque fichier non suivi, et pas seulement son dossier) montre ce que Git retient :

```bash
git status --short -uall      # --short : une ligne par fichier ; ?? signifie « non suivi »
```

```text
?? .gitignore
?? README.md
?? pyproject.toml
?? requirements.txt
?? src/calc.c
?? src/main.c
```

`notes.txt` et `src/test.c` n'apparaissent pas : ils sont ignorés.

### Trois règles à connaître

| Règle | Ce qui se passe si on l'oublie |
|---|---|
| Quand plusieurs règles correspondent à un fichier, **la dernière gagne** | Avec `test.*` placé **avant** `!src/*.c`, `src/test.c` est de nouveau suivi |
| Un fichier ne peut pas être réautorisé si **son dossier** est ignoré | Avec `*` puis `!src/main.c` sans `!src/`, `src/main.c` reste ignoré : `*` ignore aussi le dossier `src` |
| `*` ignore aussi le fichier `.gitignore` | Sans `!.gitignore`, il n'est pas suivi : les autres personnes qui clonent le dépôt ne reçoivent pas les règles |

> **Piège :** en liste blanche, `requirements.txt` et `pyproject.toml` (voir [les paquets Python](/?c=langages&s=python&p=modules-et-environnements)) sont ignorés comme le reste tant qu'aucune règle `!` ne les réautorise. Le projet s'envoie alors sans la liste de ses paquets, sans aucun message d'erreur.

### Savoir quelle règle s'applique : `git check-ignore`

`git check-ignore` répond à la question « pourquoi ce fichier est-il ignoré ? ». L'option `-v` (*verbose*, bavard) affiche le fichier de règles, le numéro de ligne et le motif.

```bash
git check-ignore -v notes.txt src/test.c src/main.c
```

```text
.gitignore:2:*	notes.txt
.gitignore:12:test.*	src/test.c
.gitignore:10:!src/*.c	src/main.c
```

| Ligne affichée | Lecture |
|---|---|
| `.gitignore:2:*` | `notes.txt` est ignoré par la règle `*`, ligne 2 |
| `.gitignore:12:test.*` | `src/test.c` est ignoré par `test.*`, ligne 12 |
| `.gitignore:10:!src/*.c` | La règle gagnante commence par `!` : `src/main.c` **n'est pas** ignoré |

> **Piège :** avec `-v`, une ligne affichée ne veut pas dire « ignoré » : il faut regarder si le motif commence par `!`. Sans `-v`, la commande n'affiche que les fichiers ignorés, et son [code de retour](/?c=langages&s=c&p=exit-et-codes-de-retour) vaut 1 si aucun ne l'est.

### `.gitignore` ne concerne que Git

Un fichier ignoré reste sur le disque, et les autres outils le voient toujours. Un [Makefile](/?c=langages&s=c&p=makefiles) qui compile `$(wildcard src/*.c)` (tous les fichiers `.c` de `src`) compile aussi `src/test.c`, même ignoré par Git. Pour l'exclure de la compilation, il faut le dire au Makefile, ou ranger l'essai hors de `src`.

## Des règles personnelles, hors du dépôt : `~/.gitignore_global`

Un `.gitignore` classique (vu plus haut) est un fichier du projet comme un autre : il est lui-même suivi et commité, donc partagé avec tous les contributeurs. Ça pose un problème pour des fichiers qui ne dépendent que de **votre propre machine** (les fichiers temporaires d'un éditeur que vous seul utilisez, par exemple) : les ajouter au `.gitignore` du projet imposerait cette règle à des collègues qui n'utilisent peut-être pas le même éditeur.

La solution est un second fichier, placé en dehors de tout dépôt, dans votre dossier personnel :

```bash
# 1. Créer le fichier, où vous voulez (ex. le dossier personnel)
echo ".idea/" > ~/.gitignore_global
echo "*.swp" >> ~/.gitignore_global

# 2. Dire à Git, une fois pour toutes, où le trouver
git config --global core.excludesfile ~/.gitignore_global
```

`git config --global` (voir aussi le chapitre [Les remotes](/?c=git&p=remotes) pour d'autres réglages `--global`) écrit ce réglage dans `~/.gitconfig`, un fichier de configuration propre à votre compte utilisateur sur cette machine, en dehors de tout dépôt Git : `core.excludesfile` y indique à Git l'emplacement d'un `.gitignore` supplémentaire à appliquer à **tous vos dépôts locaux**, en plus du `.gitignore` propre à chacun.

| | `.gitignore` (dans le dépôt) | `~/.gitignore_global` |
|---|---|---|
| Suivi par Git, commité | Oui | Non : il n'est jamais placé à l'intérieur d'un dépôt |
| Visible par les autres contributeurs | Oui, dès qu'ils clonent le projet | Non : le réglage vit dans `~/.gitconfig`, propre à votre machine |
| Portée | Un seul projet (et ses sous-dossiers) | Tous les dépôts Git de votre machine |
| Contenu typique | Dépendances, secrets, fichiers de build du projet | Fichiers propres à votre éditeur/OS (`.idea/`, `.DS_Store`, `*.swp`) |

C'est cette différence (fichier suivi et partagé vs réglage local à la machine) qui explique pourquoi une règle placée dans `~/.gitignore_global` n'apparaît jamais pour les autres contributeurs, même après un `git push` : elle n'a jamais été commitée, puisqu'elle ne vit pas dans le dépôt.

---

## 📋 Récapitulatif

| | |
|---|---|
| **À retenir** | `.gitignore` exclut des fichiers du suivi Git : ils ne sont jamais proposés à l'ajout, même avec `git add .`. Les règles s'appliquent par dossier, avec `!motif` pour créer des exceptions ; quand plusieurs correspondent, la dernière gagne. |
| **Outils utilisables** | Motifs `*.ext`, `dossier/`, `/chemin`, `!motif` ; `git rm --cached` pour retirer un fichier déjà suivi du suivi ; `git check-ignore -v` pour trouver la règle qui s'applique. |
| **Pièges à éviter** | Ajouter un fichier à `.gitignore` n'a **aucun effet** s'il est déjà suivi (déjà commité) : il faut d'abord `git rm --cached` avant que la règle ne prenne effet. En liste blanche : oublier `!.gitignore`, `!dossier/` ou un fichier de dépendances. Croire qu'un fichier ignoré est aussi ignoré par la compilation. |
| **Bonnes pratiques** | Exclure dépendances, secrets et fichiers générés dès la création du dépôt, avant le tout premier commit. |
