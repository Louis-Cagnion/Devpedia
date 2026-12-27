---
order: 3
---

# Expansion et jokers avancés

Le [globbing](/?c=langages&s=bash&p=expansion-et-jokers), c'est le remplacement par le shell d'un motif comme `*.txt` par les noms de fichiers correspondants. Les motifs de base (`*`, `?`, `[abc]`) s'écrivent en zsh comme en [Bash](/?c=langages&s=bash&p=bash). Zsh va plus loin, avec des motifs qui filtrent par type, date ou taille.

## Activer le globbing étendu

```bash
setopt EXTENDED_GLOB   # active les opérateurs de motif supplémentaires, dont ^
```

Une **option** est un réglage du shell que `setopt` active (voir [Le système d'options](/?c=langages&s=zsh&p=options-du-shell)). Celle-ci n'est pas nécessaire pour tout ce chapitre :

| Motif | Demande `EXTENDED_GLOB` ? |
|---|---|
| `**/` (sous-dossiers) | Non |
| Qualificatifs entre parenthèses, `*(.)` | Non |
| Négation `^` | Oui |

Sans l'option, `^` est un caractère ordinaire : `ls ^*.txt` cherche des noms contenant un vrai `^`.

## `**/` : recherche récursive dans les sous-dossiers

Une recherche **récursive** descend dans les sous-dossiers, puis dans leurs sous-dossiers, et ainsi de suite.

```bash
ls **/*.txt
# tous les fichiers .txt, dans le dossier courant et à n'importe quelle profondeur
```

En [Bash](/?c=langages&s=bash&p=bash), il faut d'abord activer l'option avec `shopt -s globstar` ; sans elle, `**` s'y comporte comme `*`.

## Négation : exclure un motif

```bash
setopt EXTENDED_GLOB
ls ^*.txt   # tout ce qui ne se termine pas par .txt
ls *.^txt   # les noms avec un point dont la fin n'est pas txt
```

| Nom présent | `^*.txt` | `*.^txt` |
|---|---|---|
| `notes.md` | pris | pris |
| `Makefile` (sans point) | pris | ignoré |
| `a.txt` | ignoré | ignoré |

En [Bash](/?c=langages&s=bash&p=bash), l'équivalent de `^*.txt` est `!(*.txt)`, après `shopt -s extglob`.

## Les qualificatifs de glob : filtrer par type ou métadonnée

Entre parenthèses après un motif, un **qualificatif** filtre les résultats sans passer par une commande séparée comme [`find`](/?c=langages&s=bash&p=permissions-et-fichiers). Un **fichier régulier** est un fichier ordinaire (ni dossier ni lien) ; un **lien symbolique** est un raccourci qui pointe vers un autre chemin.

```bash
ls *(.)           # uniquement les fichiers réguliers
ls -d *(/)        # uniquement les dossiers (-d : leur nom, pas leur contenu)
ls *(*)           # uniquement les fichiers réguliers exécutables (des programmes)
ls *(.om[1])      # le fichier régulier modifié le plus récemment
ls *.log(.m+7)    # fichiers .log modifiés il y a plus de 7 jours
ls *.log(.Lk+100) # fichiers .log de plus de 100 kilo-octets
```

| Qualificatif | Filtre sur... |
|---|---|
| `.` | Fichiers réguliers uniquement |
| `/` | Dossiers uniquement |
| `*` | Fichiers réguliers exécutables |
| `@` | Liens symboliques |
| `m-N` / `m+N` | Modifié il y a moins de / plus de N jours |
| `L-N` / `L+N` | Taille inférieure / supérieure à N octets (`Lk` : en kilo-octets) |
| `om[N]` | Trie du plus récent au plus ancien, garde le N-ième |
| `D` | Inclut les fichiers cachés |
| `N` | Aucun résultat : le motif disparaît, sans erreur |

Ces qualificatifs remplacent `find` pour les cas simples : `find . -type f -mtime -7` s'écrit `**/*(.m-7)`. Différence : `find` parcourt aussi les fichiers cachés, le motif demande `D` en plus, `**/*(.Dm-7)`. Voir la [documentation officielle des motifs](https://zsh.sourceforge.io/Doc/Release/Expansion.html).

## Les fichiers cachés : `*` les laisse de côté

Comme en [Bash](/?c=langages&s=bash&p=expansion-et-jokers), `*` ne correspond jamais à un nom qui commence par un point (fichier caché).

| Écriture, pour un dossier `d` contenant `.gitconfig` et `notes` | Noms obtenus |
|---|---|
| `d/*` | `d/notes` |
| `d/.*` | `d/.gitconfig` |
| `d/*(D)` | `d/.gitconfig` et `d/notes` |
| `d/*` après `setopt GLOB_DOTS` (option valable pour tous les motifs) | `d/.gitconfig` et `d/notes` |

Aucun motif zsh ne désigne `.` (le dossier lui-même) ni `..` (le dossier parent).

## Quand aucun fichier ne correspond

Zsh signale une erreur au lieu de transmettre le motif tel quel, comme le fait [Bash](/?c=langages&s=bash&p=bash).

```bash
echo *.zzz      # zsh: no matches found: *.zzz (echo n'est pas lancé)
echo *.zzz(N)   # affiche une ligne vide : le motif a disparu
```

Dans un [script](/?c=langages&s=bash&p=scripts-et-shebang) zsh, l'erreur peut arrêter toute l'exécution : c'est le cas avec `echo` ou une boucle `for` sur ce motif. Avec un programme séparé comme `ls`, seule cette ligne échoue et le script continue.

## Combiner globbing étendu et guillemets

Comme en [Bash](/?c=langages&s=bash&p=bash), entourer un motif de guillemets désactive son interprétation (voir [Les variables](/?c=langages&s=bash&p=variables) pour la logique guillemets simples/doubles) :

```bash
echo *(.)    # liste réelle des fichiers réguliers
echo "*(.)"  # affiche littéralement *(.)
```

## Les pièges

| Piège | Conséquence |
|---|---|
| Utiliser `^` sans `setopt EXTENDED_GLOB` | Il est lu comme un caractère ordinaire : le motif ne trouve pas ce qu'on attend |
| Confondre `m` (date) et `L` (taille) | `*.log(.Lm-7)` filtre les fichiers de moins de 7 mégaoctets, pas de moins de 7 jours |
| Compter sur `*` pour les fichiers cachés | Ils restent de côté, sans message |
| Un motif sans aucun résultat dans un script | Erreur : la commande n'est pas lancée, et le script peut s'arrêter |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| Utiliser un qualificatif (`*(.m-7)`) plutôt qu'un `find` pour un filtre simple | Pas de commande externe à lancer |
| Écrire `setopt EXTENDED_GLOB` avant tout motif avec `^` | Le motif ne dépend plus du réglage de l'utilisateur |
| Ajouter `N` quand « aucun fichier » est un cas normal | Le script continue ; prévoir alors une liste vide |

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Globbing de base | Mêmes motifs qu'en [Bash](/?c=langages&s=bash&p=bash), mais un motif sans résultat est une erreur |
| `**/*.ext` | Recherche récursive, sans option à activer |
| `^motif` | Négation, avec `EXTENDED_GLOB` |
| `(.)`, `(/)`, `(*)`, `(m-N)` | Qualificatifs : filtrer par type, droit d'exécution, date |
| `*` et les fichiers cachés | Ignorés, sauf avec `(D)` ou `GLOB_DOTS` |
