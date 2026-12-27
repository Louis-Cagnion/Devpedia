---
order: 10
---

# Traitement de texte (grep, sed, awk...)

Une grande partie de la puissance du [terminal Unix](/?c=shells&s=bash&p=scripts-et-shebang) vient d'une poignée d'outils spécialisés dans le traitement de texte, conçus pour être combinés entre eux via des [pipes](/?c=shells&s=bash&p=redirections-et-pipes). Ce chapitre présente les plus utilisés au quotidien.

## `grep` : rechercher du texte

```bash
# affiche les lignes contenant "erreur"
grep "erreur" fichier.log
# insensible à la casse (-i) : majuscules et minuscules sont confondues
grep -i "erreur" fichier.log
# inverse : affiche les lignes qui NE contiennent PAS "erreur"
grep -v "erreur" fichier.log
# recherche récursive : le dossier « . » (l'actuel) et tous ses sous-dossiers
grep -r "TODO" .
# affiche aussi le numéro de ligne
grep -n "erreur" fichier.log
# compte le nombre de lignes correspondantes, sans les afficher
grep -c "erreur" fichier.log
# -E active les regex étendues (voir plus bas)
grep -E "erreur|warning" fichier.log
# affiche seulement les NOMS des fichiers qui contiennent le motif
grep -l "TODO" *.md
# n'affiche rien : sert uniquement à tester la présence (voir plus bas)
grep -q "TODO" *.md
```

Comme beaucoup de commandes Unix, ces drapeaux sont des initiales de mots anglais plutôt que des lettres arbitraires : `-i` = *ignore case*, `-v` = *invert*, `-r` = *recursive*, `-n` = *line number*, `-c` = *count*, `-E` = *extended (regex)*, `-l` = *files with matches (list)*, `-q` = *quiet*. Une **regex** (*regular expression*, expression rationnelle) est un motif qui décrit une famille de textes (voir [La regex](/?c=langages&s=domain-specific-languages-dsl&p=regex)). Une fois ces mots connus, retenir le drapeau devient naturel : ce principe revient dans la plupart des commandes de ce chapitre et du suivant.

Les drapeaux se combinent, avec parfois des interactions à connaître : `grep -rln "motif" *.md` cumule récursif + liste de fichiers + numéro de ligne, mais `-l` **l'emporte sur `-n`** (on ne peut pas afficher un numéro de ligne quand on n'affiche que des noms de fichiers). Le drapeau ignoré ne provoque aucun avertissement.

### Chercher plusieurs motifs : `\|` ou `-E`

`grep` utilise par défaut les regex **basiques** (BRE, *Basic Regular Expressions*), dans lesquelles l'alternance (le « ou » entre deux motifs) doit être échappée, c'est-à-dire précédée d'un `\`. Avec `-E`, qui active les regex **étendues** (ERE, *Extended Regular Expressions*), elle s'écrit sans `\` :

```bash
grep "erreur\|warning" fichier.log    # BRE : l'alternance s'écrit \|
grep -E "erreur|warning" fichier.log  # ERE : plus lisible, à préférer
```

Un `|` non échappé sans `-E` est cherché **littéralement** : `grep "a|b"` cherche la chaîne `a|b`, et ne trouve donc rien la plupart du temps, sans erreur ni avertissement. C'est un piège classique.

### Le code de retour de `grep`

`grep` ne sert pas qu'à afficher : son **code de sortie** répond à la question « as-tu trouvé quelque chose ? ».

| Code | Signification |
|---|---|
| `0` | au moins une correspondance trouvée |
| `1` | aucune correspondance (ce n'est **pas** une erreur) |
| `2` | une vraie erreur (fichier illisible, motif invalide) |

Un script peut donc décider de la suite d'après ce résultat.

Ce code permet aussi d'enchaîner `grep` avec `&&` ou `||` (voir [Redirections et pipes](/?c=shells&s=bash&p=redirections-et-pipes)) :

```bash
grep -rl "motif" *.md || echo "absent"  # message de repli si rien n'est trouvé
grep -q "motif" f.txt && traiter f.txt  # ne traite le fichier que s'il contient le motif
```

Avec `-q`, `grep` s'arrête dès la première correspondance et n'affiche rien : c'est la forme à privilégier quand seul le résultat du test compte, notamment sur de gros fichiers.

> Ce code de retour `1` explique un comportement déroutant sous `set -e` (réglage qui arrête un script à la première commande en échec) : un `grep` qui ne trouve rien fait échouer un script entier. La parade habituelle est `grep motif fichier || true`.

> **`grep` vs `pgrep`** : malgré le nom similaire, ce sont deux commandes indépendantes qui ne cherchent pas dans la même chose. `grep` cherche un motif dans du **texte** (fichier, sortie d'une commande...). `pgrep` (*process grep*, voir [La gestion des processus](/?c=shells&s=bash&p=gestion-des-processus)) cherche un motif dans la **liste des processus en cours** et renvoie des PID (numéros qui identifient les processus), pas des lignes de texte : `ps aux | grep motif` et `pgrep motif` répondent d'ailleurs à peu près à la même question, en passant par deux chemins différents.

## `sed` : rechercher et remplacer

`sed` (*stream editor*, éditeur de flux) lit le texte **une ligne à la fois** et applique à chacune une ou plusieurs commandes d'édition, sans charger tout le fichier en mémoire. Par défaut, il ne modifie rien sur le disque : il affiche le résultat sur la [sortie standard](/?c=langages&s=bash&p=redirections-et-pipes) (l'écran, sauf redirection), ligne par ligne.

Une commande `sed` se décompose en deux parties : une **adresse** optionnelle (quelles lignes concerner) et une **commande** à leur appliquer.

```bash
# pas d'adresse -> la commande s'applique à TOUTES les lignes
sed 's/ancien/nouveau/' fichier.txt
# adresse "3" -> seulement la ligne 3
sed '3s/ancien/nouveau/' fichier.txt
# adresse "2,4" -> uniquement les lignes 2 à 4
sed '2,4s/ancien/nouveau/' fichier.txt
```

### Choisir les lignes par un motif

Une adresse peut aussi être un motif entre barres obliques : la commande s'applique à chaque ligne qui le contient. Les exemples suivants utilisent ce fichier d'essai.

```bash
# printf écrit le texte (\n : retour à la ligne), et > l'enregistre dans config.txt
printf 'port=80\n# réglages\nrapport=oui\nhost=web # serveur\nPort=9\n' > config.txt
```

La commande `p` (*print*) affiche une ligne et `d` (*delete*) la retire de la sortie ; `-n` supprime l'affichage automatique (détails plus bas).

```bash
sed -n '/port/p' config.txt   # port=80 et rapport=oui : « port » est dans « rapport »
sed '/#/d' config.txt         # retire « # réglages » et aussi « host=web # serveur »
sed '/^#/d' config.txt        # ^ = début de ligne : retire seulement « # réglages »
sed -n '/absent/p' config.txt # aucune sortie, aucune erreur, code de retour 0
```

| Adresse | Lignes concernées |
|---|---|
| (aucune) | toutes |
| `3` | la ligne 3 |
| `2,4` | les lignes 2 à 4 |
| `$` | la dernière ligne |
| `/port/` | celles qui contiennent `port`, n'importe où dans la ligne |
| `/^#/` | celles qui commencent par `#` |

Le motif est une [regex](/?c=langages&s=domain-specific-languages-dsl&p=regex) et `^` une [ancre](/?c=langages&s=domain-specific-languages-dsl&p=regex#les-ancres) (repère de position, ici le début de ligne). La casse compte : `/port/` ne prend pas `Port=9`. Un motif sans correspondance ne provoque ni message ni échec : `sed` rend le [code de retour](/?c=langages&s=bash&p=traitement-de-texte#le-code-de-retour-de-grep) `0`.

### Remplacer : la commande `s`

La commande la plus utilisée est `s/motif/remplacement/` (`s` pour *substitute*) : elle cherche `motif` et le remplace par `remplacement`. Par défaut, seule la **première** occurrence de chaque ligne change ; le drapeau `g` (*global*) traite aussi les suivantes.

```bash
# remplace la 1ère occurrence par ligne, affiche le résultat
sed 's/ancien/nouveau/' fichier.txt
# 'g' (global) : remplace TOUTES les occurrences de chaque ligne
sed 's/ancien/nouveau/g' fichier.txt
# -i : modifie le fichier directement (in place), sans rien afficher
sed -i 's/ancien/nouveau/g' fichier.txt
```

`-i` écrase le fichier sans retour possible. Collé à un suffixe, comme `-i.bak`, il garde d'abord une copie de l'original sous le nom du fichier suivi de ce suffixe (`.bak` pour *backup*, sauvegarde).

```bash
printf 'port=80\n' > serveur.conf     # fichier d'essai d'une ligne
sed -i.bak 's/80/8080/' serveur.conf  # serveur.conf est modifié
cat serveur.conf                      # port=8080
cat serveur.conf.bak                  # port=80 : l'original
```

| Écriture | Effet |
|---|---|
| `sed 's/a/b/' f` | affiche le résultat, `f` reste intact |
| `sed -i 's/a/b/' f` | modifie `f`, sans copie |
| `sed -i.bak 's/a/b/' f` | copie `f` en `f.bak`, puis modifie `f` |
| `sed -i .bak 's/a/b/' f` (avec une espace) | erreur avec GNU `sed` (le `sed` courant sous Linux) : `.bak` est lu comme la commande |

Une seconde exécution avec `-i.bak` remplace la copie : `serveur.conf.bak` contient alors la version déjà modifiée, et l'original est perdu.

### Un autre séparateur quand le texte contient des `/`

Le caractère placé après `s` sert de séparateur : `#` évite d'échapper chaque `/` d'un chemin par un `\` (antislash, qui retire au caractère suivant son rôle spécial).

```bash
# avec /, chaque barre du chemin doit être échappée
echo /usr/bin/env | sed 's/\/usr\/bin/\/bin/'   # /bin/env
# avec #, le chemin s'écrit tel quel
echo /usr/bin/env | sed 's#/usr/bin#/bin#'      # /bin/env
# dans une adresse, le premier séparateur s'annonce par \
echo /usr/bin/env | sed -n '\#/usr/#p'          # /usr/bin/env
```

Le séparateur choisi doit être absent du texte, ou échappé : pour un texte contenant `#`, prendre par exemple `,`.

### Afficher ou supprimer : `p` et `d`

`-n` et `p` fonctionnent en paire pour n'afficher que certaines lignes. `d` fait l'inverse : il retire des lignes de la sortie (le fichier reste intact sans `-i`).

```bash
printf 'un\ndeux\ntrois\n' > lignes.txt  # fichier d'essai de trois lignes
sed -n '2p' lignes.txt                   # deux
sed '2d' lignes.txt                      # un, trois
sed '2p' lignes.txt                      # un, deux, deux, trois
sed -n '2d' lignes.txt                   # rien
```

| Commande | Sans `-n` | Avec `-n` |
|---|---|---|
| `2p` | la ligne 2 sort deux fois | la ligne 2 seule |
| `2d` | tout sauf la ligne 2 | rien |

> **Note :** `sed '2,4p'` (sans `-n`) affiche chaque ligne une fois (comportement par défaut), et les lignes 2 à 4 une seconde fois à cause du `p`.

### Ajouter, insérer, remplacer une ligne : `a`, `i`, `c`

| Commande | Effet sur la ligne visée |
|---|---|
| `a` (*append*) | ajoute le texte **après** elle |
| `i` (*insert*) | insère le texte **avant** elle |
| `c` (*change*) | la **remplace** par le texte |

```bash
sed '2a texte' lignes.txt  # un, deux, texte, trois
sed '2i texte' lignes.txt  # un, texte, deux, trois
sed '2c texte' lignes.txt  # un, texte, trois
sed '1a texte' lignes.txt  # un, texte, deux, trois : même sortie que 2i
```

`1a` et `2i` donnent ici le même résultat, mais `a` ne peut rien placer avant la première ligne, ni `i` rien après la dernière. Sur une plage, `c` remplace l'ensemble par un seul texte : `sed '1,2c texte'` affiche `texte`, puis `trois`.

L'écriture sur une ligne est propre à GNU `sed`. La norme [POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/sed.html), commune aux systèmes de type Unix, demande `a\`, un retour à la ligne, puis le texte (de même pour `i` et `c`).

```bash
# a\ puis le texte sur la ligne suivante, à l'intérieur des mêmes guillemets
sed '2a\
texte' lignes.txt
```

### Réutiliser le texte trouvé et les groupes

Dans le remplacement, `&` désigne tout le texte trouvé par le motif ; `\&` écrit le caractère `&` lui-même.

```bash
sed 's/port/[&]/' config.txt   # port=80 devient [port]=80
sed 's/port/[\&]/' config.txt  # port=80 devient [&]=80
```

Un [groupe](/?c=langages&s=domain-specific-languages-dsl&p=regex#les-groupes) est une partie du motif entre parenthèses, que le remplacement rappelle par son numéro : `\1` pour la première, `\2` pour la deuxième.

```bash
# fichier d'essai : un nom de fruit, deux-points, une quantité
printf 'pommes:3 poires:5\npommes:12\n' > fruits.txt
# [0-9]* : une suite de chiffres ; -E : les parenthèses forment des groupes
sed -E 's/(pommes):([0-9]*)/\2 \1/' fruits.txt
# 3 pommes poires:5
# 12 pommes
```

Le `:` fait partie du motif mais pas du remplacement : il disparaît. Sans `g`, `poires:5` ne change pas, et ce motif ne vise que `pommes`.

| Écriture | Résultat |
|---|---|
| `sed -E 's/(pommes):([0-9]*)/\2 \1/'` | groupes notés `( )` |
| `sed 's/\(pommes\):\([0-9]*\)/\2 \1/'` | sans `-E`, groupes notés `\( \)` : même résultat |
| `sed 's/(pommes):([0-9]*)/\2 \1/'` | `(` est un caractère ordinaire, aucun groupe : erreur `référence \2 invalide`, code 1 |
| `sed -E 's/(pommes)/\U\1/'` | `\U` (GNU `sed`) met en majuscules ce qui suit : `POMMES:3 poires:5` |

### Protéger le motif du shell

Le [shell](/?c=langages&s=bash&p=architecture-dun-shell) (le programme qui lit la ligne de commande) traite celle-ci avant de lancer `sed`. Sans guillemets, un `*` peut être pris pour un [joker](/?c=langages&s=bash&p=expansion-et-jokers) de noms de fichiers : [Zsh](/?c=langages&s=zsh&p=zsh), un autre shell, refuse alors `sed s/a*b/x/ fichier.txt` avec `no matches found`.

Des guillemets **simples** conviennent à un motif fixe. Des guillemets **doubles** permettent d'y insérer une [variable](/?c=langages&s=bash&p=variables), dont la valeur est alors lue comme un morceau de la commande `sed`.

```bash
x=port                     # variable qui contient le motif cherché
sed -n "/$x/p" config.txt  # guillemets doubles : cherche port
sed -n '/$x/p' config.txt  # guillemets simples : cherche les deux caractères $x
```

Dans une regex basique, `$` n'est l'ancre de fin de ligne qu'à la fin du motif : placé au début, comme dans `$x`, c'est un caractère ordinaire.

| Valeur de `x` | Commande | Résultat |
|---|---|---|
| vide | `sed "s/$x/N/"` | erreur `pas d'expression régulière précédente` |
| `/tmp` | `sed "s/$x/N/"` | erreur `option inconnue pour « s »` : les `/` cassent la commande |
| `1.5` | `sed -n "/$x/p"` | trouve aussi `105` : `.` vaut n'importe quel caractère |

Changer de séparateur règle le cas des `/` (`s#$x#N#`), pas celui des autres caractères spéciaux. Une valeur fixe se protège en l'échappant (`1\.5`).

### `sed` ou `grep` ?

`sed -n '/motif/p'` affiche les mêmes lignes que `grep 'motif'`, en plus long.

| Besoin | Outil |
|---|---|
| Trouver les lignes qui contiennent un motif | `grep` |
| Savoir par le code de retour si un motif est présent | `grep -q` (`sed` rend 0 même sans correspondance) |
| Désigner une ligne par son numéro | `sed` |
| Transformer le texte | `sed` |

## `awk` : traiter du texte en colonnes

`awk` découpe automatiquement chaque ligne en champs (`$1`, `$2`...), séparés par défaut par des espaces ou des tabulations (le caractère de la touche Tab) :

```bash
echo "Jean Dupont 25" | awk '{ print $1 }'      # Jean -> premier champ
echo "Jean Dupont 25" | awk '{ print $3, $1 }'  # 25 Jean

# -F ',' : sépare les champs aux virgules (CSV : un tableau écrit en texte)
awk -F ',' '{ print $2 }' donnees.csv
```

`$0` désigne la ligne entière, `$NF` le **dernier** champ de la ligne (`NF` = *Number of Fields*) :

```bash
awk '{ print $NF }' fichier.txt   # affiche le dernier mot de chaque ligne
```

## `cut` : extraire des colonnes simplement

Plus limité qu'`awk`, mais suffisant pour des cas simples :

```bash
cut -d ',' -f 2 donnees.csv  # -d : séparateur, -f : numéro du champ à extraire
cut -c 1-5 fichier.txt       # extrait les caractères 1 à 5 de chaque ligne
```

## `sort` et `uniq` : trier et dédupliquer

```bash
sort fichier.txt            # tri alphabétique
# tri numérique (indispensable pour des nombres, sinon tri par chaîne)
sort -n nombres.txt
sort -r fichier.txt         # tri décroissant
sort fichier.txt | uniq     # supprime les lignes en double CONSÉCUTIVES seulement
sort fichier.txt | uniq -c  # compte les occurrences de chaque ligne
```

> **Note :** `uniq` ne détecte que des doublons **adjacents** : c'est pour ça qu'on le combine presque toujours avec `sort` avant, qui regroupe les lignes identiques ensemble.

## `wc` : compter

```bash
wc -l fichier.txt  # nombre de lignes
wc -w fichier.txt  # nombre de mots
wc -c fichier.txt  # nombre d'octets
```

## Nombres décimaux et locale : le piège de la virgule

La **locale** (*locale*) est le réglage de langue et de région de la session : la variable `LC_ALL` la fixe pour tout, `LC_NUMERIC` pour les seuls nombres (`LC_ALL`, si elle est définie, l'emporte sur `LC_NUMERIC`). Avec une locale française (`fr_FR.UTF-8`), le séparateur décimal est la **virgule**. Les outils qui respectent la locale écrivent alors `3,14` et n'acceptent plus `3.14` ; le même script donne un autre résultat selon la machine.

| Commande | `LC_ALL=C` | `LC_ALL=fr_FR.UTF-8` |
|---|---|---|
| `printf '%.2f\n' 3.14159` (`printf` de Bash) | `3.14` | erreur `invalid number`, puis affiche `3,00` |
| `printf '%.2f\n' 3,14159` | erreur `invalid number`, puis `3.00` | `3,14` |
| `awk --use-lc-numeric 'BEGIN{printf "%.2f\n", 3.14159}'` (`gawk`) | `3.14` | `3,14` |
| `awk --use-lc-numeric '{print $2 + 1}' <<< 'a 3.5'` | `4.5` | `4` (lit `3`, ignore `.5`, sans erreur) |

Mesuré avec Bash 5 et `gawk` 5.4. `gawk` (l'`awk` du projet GNU) ignore la locale par défaut (il écrit `3.14` même en `fr_FR`) : l'option `--use-lc-numeric` la lui fait respecter. D'autres versions d'`awk` la respectent sans option : à vérifier sur la vôtre.

Conséquence : une valeur écrite avec une virgule dans un fichier (`0,500`) est refusée ou tronquée par tout lecteur qui attend un point (JSON, un format texte d'échange de données ; CSV anglo-saxon ; `strtod`, la fonction C qui lit un nombre, dans la locale `C`, la locale neutre par défaut), et un calcul sur un nombre à point peut s'arrêter au point sans message.

```bash
# fixe la locale pour cette seule commande : nombres écrits et lus avec un point
LC_ALL=C awk '{ s += $2 } END { printf "%.2f\n", s }' mesures.txt
```

> **Piège :** exporter `LC_NUMERIC=C` ne sert à rien si `LC_ALL` est défini plus haut (mesuré : `LC_NUMERIC=C LC_ALL=fr_FR.UTF-8 printf '%.2f\n' 3.14159` échoue encore). **Bonne pratique :** dans tout script qui produit ou lit des nombres pour un autre programme, fixer `LC_ALL=C` devant la commande concernée plutôt que de dépendre de la locale de la machine.

## Combiner ces outils

`access.log` est ici le journal d'un serveur web : une ligne par demande reçue, avec en tête l'adresse IP (le numéro de la machine qui demande) ; `404` signale une page introuvable.

```bash
grep "404" access.log | awk '{ print $1 }' | sort | uniq -c | sort -rn
# 1) garde les lignes d'erreur 404
# 2) extrait l'adresse IP (1er champ)
# 3) trie pour regrouper les IP identiques
# 4) compte les occurrences de chaque IP
# 5) trie par nombre d'occurrences décroissant -> les IP les plus fréquentes en premier
```

## Les pièges

| Piège | Conséquence |
|---|---|
| Un `\|` sans antislash ni `-E` dans `grep` | Cherché littéralement, sans erreur ni avertissement |
| `uniq` sans `sort` préalable | Seuls les doublons adjacents sont détectés |
| `grep -rln` | `-l` l'emporte sur `-n`, sans avertissement |
| `grep` sans résultat sous `set -e` | Code 1 : le script s'arrête |
| Un nombre décimal avec une locale française | Valeur refusée ou tronquée (`awk`, `printf`) |
| `/port/` dans `sed` | Prend aussi `rapport` |
| `sed -i` avec une commande fausse | Le fichier est écrasé ; `sed -ni '2p' f` n'y laisse que la ligne 2 |
| `-i.bak` exécuté deux fois | La copie de l'original est remplacée |
| Une variable dans un motif `sed` | Vide ou avec `/` : erreur ; avec `.` : d'autres lignes sont prises |
| Un motif `sed` sans guillemets | Le shell peut l'interpréter avant `sed` |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| Combiner `sort` avant `uniq` | Les lignes identiques deviennent adjacentes |
| Utiliser `grep -q` quand seul le résultat du test compte (trouvé ou non) | Rien à afficher, arrêt à la première correspondance |
| Lancer `sed` sans `-i` d'abord, puis avec `-i.bak` | Le résultat est relu et l'original conservé |
| Entourer le motif de guillemets simples | Le shell ne le modifie pas |
| Fixer `LC_ALL=C` pour des nombres destinés à un programme | Le résultat ne dépend plus de la machine |

## Ce qu'il faut retenir

| Outil | À retenir |
|---|---|
| Ensemble | `grep` recherche, `sed` remplace, `awk` traite par colonnes : conçus pour se combiner via des pipes plutôt que d'être utilisés isolément |
| `grep` | `-i`, `-v`, `-r`, `-E` ; son code de retour dit s'il a trouvé |
| `sed` | Une adresse (numéro ou `/motif/`) puis une commande : `s/.../.../`, `p`, `d`, `a`, `i`, `c` |
| `awk` | `awk '{ print $1 }'` : un champ par `$1`, `$2`... |
| `cut` | Extrait des champs ou des caractères |
| `sort`, `uniq` | Trient et dédupliquent |
| `wc` | Compte lignes, mots et octets |
