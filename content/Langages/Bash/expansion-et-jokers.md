---
order: 8
---

# Expansion et jokers (globbing)

Avant d'exécuter une commande, Bash remplace certains motifs qu'elle contient par leur valeur réelle : [variables](/?c=langages&s=bash&p=variables) (`$nom`), mais aussi motifs de fichiers (*globbing*) et expansions d'accolades. Comprendre cette étape (invisible mais systématique) explique pourquoi certaines commandes se comportent différemment selon les guillemets utilisés.

## Le globbing : `*`, `?`, `[]`

```bash
ls *.txt             # tous les fichiers se terminant par .txt
# fichier1.txt, fichierA.txt... ('?' = exactement 1 caractère, n'importe lequel)
ls fichier?.txt
ls fichier[123].txt  # fichier1.txt, fichier2.txt ou fichier3.txt uniquement
ls fichier[a-z].txt  # une seule lettre minuscule à cette position
```

| Motif | Signifie |
|---|---|
| `*` | N'importe quelle suite de caractères (y compris vide) |
| `?` | Exactement un caractère, n'importe lequel |
| `[abc]` | Un seul caractère parmi `a`, `b` ou `c` |
| `[a-z]` | Un seul caractère dans cette plage |
| `[^abc]` | Un seul caractère qui n'est ni `a`, `b`, ni `c` |

> **Note :** ce n'est **pas** une [regex](/?c=domain-specific-languages-dsl&p=regex) : le globbing est plus simple, propre à l'interprétation des noms de fichiers par le shell lui-même, avant même que la commande ne soit lancée.

## Les fichiers cachés : `*` les laisse de côté

Un [fichier caché](/?c=langages&s=bash&p=commandes-de-base) a un nom qui commence par un point. Le joker `*` ne correspond **jamais** à un tel nom : il faut écrire le point dans le motif.

```bash
mkdir d                      # crée un dossier d'essai
touch d/.gitconfig d/notes   # y crée un fichier caché et un fichier visible
echo d/*                     # d/notes : le fichier caché manque
echo d/.*                    # d/.gitconfig : le point est écrit dans le motif
```

Une commande qui reçoit `dossier/*` (copie, suppression, envoi) oublie donc les fichiers cachés, sans erreur ni avertissement.

`.` désigne le dossier lui-même et `..` son dossier parent. `shopt` est la commande de Bash qui active (`-s`) ou désactive (`-u`) une option de son comportement ([The Shopt Builtin](https://www.gnu.org/software/bash/manual/html_node/The-Shopt-Builtin.html)).

| Option `shopt` | Effet |
|---|---|
| `dotglob` | `*` prend aussi les fichiers cachés (jamais `.` ni `..`) |
| `globskipdots` activée (réglage de départ) | `.*` ne désigne jamais `.` ni `..` |
| `globskipdots` désactivée, ou absente (Bash plus ancien) | `.*` désigne aussi `.` et `..` |

Dans le dernier cas, une commande qui descend dans les sous-dossiers et reçoit `.*` (`chmod -R`, qui change les permissions de tout un contenu) agit aussi sur le dossier parent.

## Attention : que se passe-t-il si aucun fichier ne correspond ?

```bash
echo *.xyz
# si aucun fichier .xyz n'existe, Bash affiche littéralement "*.xyz" (le motif n'est pas
# remplacé)
```

C'est une source classique de bugs : un script qui suppose que `*.xyz` désigne toujours une liste de fichiers réels peut recevoir le texte brut `*.xyz` comme unique "nom de fichier" si le dossier ne contient rien de tel.

## L'expansion d'accolades (*brace expansion*)

Génère plusieurs chaînes à partir d'un seul motif, **avant** toute recherche de fichiers réels sur le disque :

```bash
echo fichier{1,2,3}.txt
# fichier1.txt fichier2.txt fichier3.txt

mkdir -p projet/{src,tests,docs}
# crée les trois dossiers en une seule commande

echo {1..5}
# 1 2 3 4 5

echo {a..e}
# a b c d e
```

Le texte collé avant les accolades est répété devant chaque élément, et un élément peut être vide. Un long début de chemin ne s'écrit donc qu'une fois.

```bash
LFS=/mnt/lfs                    # variable qui contient un début de chemin
echo "$LFS"{,/boot,/usr/src}    # /mnt/lfs /mnt/lfs/boot /mnt/lfs/usr/src
```

Le premier élément, avant la première virgule, est vide : il donne `/mnt/lfs` seul. Les guillemets entourent la variable, pas les accolades : entre guillemets, elles ne sont plus développées.

> **Note :** contrairement au globbing, l'expansion d'accolades ne dépend d'aucun fichier existant : `fichier{1,2,3}.txt` génère toujours ces trois chaînes, que les fichiers correspondants existent ou non.

## L'expansion du tilde (`~`)

Le tilde désigne le **dossier personnel** de l'utilisateur, celui qui contient ses fichiers. Son chemin est aussi rangé dans la variable `HOME`.

```bash
cd ~          # équivalent à cd $HOME
cd ~/projets  # équivalent à cd $HOME/projets
```

## Empêcher l'expansion : les guillemets

```bash
echo *.txt    # remplacé par la liste réelle des fichiers .txt
echo "*.txt"  # affiche littéralement *.txt -> les guillemets doubles désactivent le globbing
# même résultat, guillemets simples encore plus stricts (désactivent aussi $variable)
echo '*.txt'
```

Voir aussi [Les variables](/?c=langages&s=bash&p=variables) pour la distinction guillemets simples/doubles vis-à-vis de l'interprétation de `$variable`.

## L'antislash `\` : un caractère d'échappement

Hors guillemets, l'antislash `\` retire son sens spécial au caractère qui le suit : `\*` désigne une vraie étoile, `\ ` un vrai espace dans un nom de fichier. Bash consomme alors l'antislash lui-même, qui disparaît de la commande ([Escape Character](https://www.gnu.org/software/bash/manual/html_node/Escape-Character.html)).

C'est un piège courant avec **Git Bash**, le Bash installé sous Windows avec [Git for Windows](https://gitforwindows.org/) : les chemins Windows utilisent justement `\` comme séparateur de dossiers.

```bash
# ouvre dans VS Code un dossier inexistant : Bash a reçu C:Userslouisprojet
code C:\Users\louis\projet
# guillemets doubles : les antislashs devant une lettre sont conservés
code "C:\Users\louis\projet"
# guillemets simples : tout est conservé tel quel
code 'C:\Users\louis\projet'
# barres obliques : acceptées par la plupart des programmes Windows
code C:/Users/louis/projet
```

La commande `code` ouvre l'éditeur VS Code depuis le terminal (voir [l'éditeur de code](/?c=fondamentaux&s=bases-de-l-informatique&p=editeur-de-code-et-ide)).

| Écriture | Ce que reçoit le programme |
|---|---|
| `C:\Users\louis\projet` (sans guillemets) | `C:Userslouisprojet` |
| `"C:\Users\louis\projet"` | `C:\Users\louis\projet` |
| `'C:\Users\louis\projet'` | `C:\Users\louis\projet` |
| `"\\serveur\partage"` (partage réseau) | `\serveur\partage` : un antislash perdu |
| `'\\serveur\partage'` | `\\serveur\partage` |

Entre guillemets doubles, l'antislash garde un sens spécial devant `\`, `$`, `` ` `` et `"` ([Double Quotes](https://www.gnu.org/software/bash/manual/html_node/Double-Quotes.html)) : c'est pourquoi le double antislash d'un partage réseau Windows (`\\serveur`) y perd un de ses deux caractères.

> **Piège :** copier-coller un chemin depuis l'explorateur Windows dans Git Bash sans guillemets : l'erreur ne signale pas les antislashs manquants, seulement un dossier introuvable ou, pire, un autre dossier que prévu.
>
> **Bonne pratique :** entourer un chemin Windows de guillemets simples, ou remplacer ses `\` par des `/`.

## `$HOME` sans guillemets : un argument de trop

Un **argument** est chacun des mots qu'une commande reçoit. Bash découpe aux espaces la valeur d'une variable écrite sans [guillemets](/?c=langages&s=bash&p=variables) : si `HOME` vaut `/tmp/mon dossier`, `$HOME` devient deux arguments.

La commande [`env`](/?c=langages&s=bash&p=environnement-propre-d-un-shell) lance un programme avec des variables en plus : elle lit les `NOM=valeur`, puis prend le premier mot restant pour le programme à lancer.

```bash
# printenv affiche la valeur d'une variable transmise à un programme
env HOME=$HOME printenv HOME     # erreur : env cherche un programme nommé « dossier »
env HOME="$HOME" printenv HOME   # /tmp/mon dossier
```

Pour essayer un script dans ce cas sans toucher à son vrai `HOME`, on place l'affectation devant la commande : elle vaut pour ce lancement seulement.

```bash
mkdir "/tmp/mon dossier"           # dossier d'essai dont le nom contient une espace
HOME="/tmp/mon dossier" ./script   # ./script (votre script) voit ce HOME, pas le vrai
echo "$HOME"                       # le HOME du terminal n'a pas changé
```

Quand la valeur vient de l'extérieur, ce découpage permet d'ajouter à la commande des arguments, voire des **options** (les mots commençant par `-` qui changent son comportement). Cette faille s'appelle l'**injection d'arguments**, référencée [CWE-88](https://cwe.mitre.org/data/definitions/88.html) dans le catalogue public des types de faiblesses logicielles. Elle est cousine des [injections de commandes](/?c=securite&s=cybersecurite&p=injections-au-dela-du-sql).

```bash
printf 'y\n' > z    # crée un fichier z qui contient la ligne « y »
donnee="z -n"       # valeur reçue de l'extérieur
cat $donnee         # cat reçoit z et l'option -n : la ligne sort numérotée
cat "$donnee"       # un seul argument : erreur, aucun fichier ne s'appelle « z -n »
```

Les guillemets ne suffisent pas si la valeur entière commence par `-` : le programme la lit comme une option. Le mot `--`, reconnu par la plupart des commandes, annonce la fin des options.

```bash
printf 'x\n' > ./-n   # crée un fichier nommé -n, qui contient « x »
fichier=-n
cat "$fichier"        # -n est lu comme une option : le fichier n'est pas affiché
cat -- "$fichier"     # x
```

## Les pièges

`sudo` lance une commande avec les droits d'administrateur ([documentation de `sudo`](https://www.sudo.ws/docs/man/sudo.man/)). Dans `sudo A || B`, il n'agit que sur `A` : Bash coupe la ligne au [`||`](/?c=langages&s=bash&p=redirections-et-pipes) avant de lancer quoi que ce soit. `B` ne s'exécute que si `A` échoue (ou si `sudo` lui-même échoue, par exemple sur un mot de passe refusé), et sans les droits d'administrateur.

L'essai suivant remplace `sudo` par `env`, découpé de la même façon et utilisable sans mot de passe.

```bash
# false échoue toujours ; QUI n'existe que pour ce que env lance
env QUI=admin false || printenv QUI           # n'affiche rien : le repli n'a pas QUI
env QUI=admin sh -c 'false || printenv QUI'   # admin : toute la liste est sous env
```

`sh -c '...'` lance un second [shell](/?c=langages&s=bash&p=architecture-dun-shell) qui exécute le texte entre guillemets : `sudo sh -c 'A || B'` donne les droits aux deux commandes.

| Piège | Conséquence |
|---|---|
| Un motif qui ne correspond à aucun fichier | Il est transmis tel quel à la commande, sans erreur ni avertissement |
| `dossier/*` pour copier, supprimer ou envoyer | Les fichiers cachés restent de côté, sans message |
| `.*` avec un Bash sans `globskipdots` | `.` et `..` sont désignés aussi |
| `{1..$n}` pour compter jusqu'à `n` | Les accolades sont traitées avant les variables : Bash produit `{1..3}` si `n` vaut 3 |
| Un chemin Windows sans guillemets | Tous ses `\` disparaissent |
| `$HOME` ou une autre variable sans guillemets | Une valeur avec espace devient plusieurs arguments (CWE-88 si elle vient de l'extérieur) |
| `sudo A \|\| B` | `B` s'exécute sans les droits d'administrateur |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| Entourer de guillemets doubles toute variable susceptible de contenir un espace ou un caractère spécial | Désactive le découpage en mots et le globbing non désirés |
| Placer `--` avant un argument reçu de l'extérieur | Il ne peut plus être lu comme une option |
| Penser aux fichiers cachés avant d'écrire `dossier/*` | `*` seul ne les prend pas |
| Entourer un chemin Windows de guillemets simples, ou utiliser des `/` | Les séparateurs sont conservés |

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Expansion | Avant d'exécuter une commande, Bash remplace variables, motifs de fichiers (globbing) et accolades : une étape invisible mais systématique |
| `*`, `?`, `[abc]` | Globbing : dépend des fichiers réellement présents ; `*` ignore les noms commençant par un point |
| `{1,2,3}`, `{1..5}` | Accolades : ne dépendent d'aucun fichier |
| `~` | Dossier personnel |
| Guillemets et `\` | Empêchent l'expansion |
