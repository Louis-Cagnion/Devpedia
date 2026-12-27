---
order: 11
---

# Binaire et hexadécimal

Un ordinateur range tout sous forme de **bits** : des cases qui valent `0` ou `1`. Écrits tels quels, ces bits sont longs à lire. L'hexadécimal est une écriture courte des mêmes bits : `0011 1100` devient `3C`. Ce chapitre apprend à passer de l'une à l'autre.

## Trois façons d'écrire un nombre

La **base** d'une écriture est le nombre de symboles dont elle dispose. Le nombre ne change pas, seule sa façon d'être écrit change.

| Écriture | Base | Symboles | Soixante s'écrit |
|---|---|---|---|
| **Décimale** (celle de tous les jours) | 10 | `0` à `9` | `60` |
| **Binaire** (celle des bits) | 2 | `0` et `1` | `0011 1100` |
| **Hexadécimale** | 16 | `0` à `9`, puis `A` à `F` | `0x3C` |

Le préfixe `0x` ne compte pas dans la valeur : il annonce que ce qui suit est en hexadécimal. Sans lui, `10` pourrait se lire dix ou seize. L'espace au milieu de `0011 1100` sert seulement à la lecture.

## Les 16 symboles

Un groupe de 4 bits peut prendre 16 combinaisons différentes. Il faut donc 16 symboles pour les nommer : les dix chiffres ne suffisent pas, on ajoute les lettres `A` à `F`. **Un symbole hexadécimal remplace exactement 4 bits.**

| Symbole | Valeur décimale | 4 bits | Symbole | Valeur décimale | 4 bits |
|---|---|---|---|---|---|
| `0` | 0 | `0000` | `8` | 8 | `1000` |
| `1` | 1 | `0001` | `9` | 9 | `1001` |
| `2` | 2 | `0010` | `A` | 10 | `1010` |
| `3` | 3 | `0011` | `B` | 11 | `1011` |
| `4` | 4 | `0100` | `C` | 12 | `1100` |
| `5` | 5 | `0101` | `D` | 13 | `1101` |
| `6` | 6 | `0110` | `E` | 14 | `1110` |
| `7` | 7 | `0111` | `F` | 15 | `1111` |

## Les poids 8, 4, 2 et 1

Inutile d'apprendre le tableau par cœur. Dans un groupe de 4 bits, chaque position a un **poids**, c'est-à-dire la valeur qu'elle ajoute quand son bit vaut `1`. De gauche à droite : 8, 4, 2 et 1.

Pour trouver la valeur d'un groupe, on additionne les poids des bits à `1`. Voici `1010` :

```text
poids     8   4   2   1      <- valeur de chaque position
bits      1   0   1   0      <- le groupe à lire
ajouté    8 + 0 + 2 + 0      <- total : 10, soit le symbole A
```

Dans l'autre sens, on décompose la valeur en partant du plus grand poids. Voici 11, le symbole `B` :

| Poids | Entre-t-il dans ce qui reste ? | Bit écrit | Reste ensuite |
|---|---|---|---|
| 8 | oui (11 contient 8) | `1` | 3 |
| 4 | non (3 est plus petit que 4) | `0` | 3 |
| 2 | oui | `1` | 1 |
| 1 | oui | `1` | 0 |

On lit la colonne des bits de haut en bas : 11 = 8 + 2 + 1 = `1011`.

## De l'hexadécimal au binaire

On remplace chaque symbole par ses 4 bits, sans jamais calculer le nombre entier.

```text
0x     5      A        <- les symboles, un par un
     0101   1010       <- 4 bits pour chacun : 0x5A donne 0101 1010
```

## Du binaire à l'hexadécimal

On découpe les bits en groupes de 4 **en partant de la droite**. S'il manque des bits au groupe le plus à gauche, on ajoute des `0` devant : la valeur ne change pas. Voici `101101` :

```text
101101           <- 6 bits au départ
  10  1101       <- groupes de 4 comptés depuis la droite
0010  1101       <- deux zéros ajoutés à gauche
   2     D       <- un symbole par groupe : 0x2D
```

## Octets et longueur des écritures

Un **octet** est un paquet de 8 bits, donc deux groupes de 4 : il s'écrit avec deux symboles, de `0x00` à `0xFF`, soit 256 valeurs.

| La plus grande valeur d'un octet | Écriture | Nombre de symboles |
|---|---|---|
| Binaire | `1111 1111` | 8 |
| Décimale | `255` | 3 |
| Hexadécimale | `FF` | 2 |

Le binaire est quatre fois plus long que l'hexadécimal, qui est la plus courte de ces trois écritures.

L'écriture seule ne dit ni la **taille** (sur combien de bits le nombre est rangé) ni le **signe** (s'il peut être négatif). C'est le type de la donnée qui le dit : voir [les entiers et les débordements](/?c=donnees&s=representation-des-donnees&p=entiers-et-debordements).

Pour agir sur des bits dans un programme, voir [les opérateurs binaires en C](/?c=langages&s=c&p=operateurs-binaires).

## Vérifier avec le shell

Le **shell** est le programme qui lit les commandes tapées dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). Les exemples ci-dessous utilisent le shell Bash. Dans chacun, `printf` affiche une valeur dans le format demandé : `%d` en décimal, `%x` en hexadécimal, `\n` pour passer à la ligne.

```bash
printf "%d\n" 0x3C        # de l'hexadécimal au décimal : affiche 60
printf "%x\n" 60          # du décimal à l'hexadécimal : affiche 3c (minuscule)
echo $((2#00111100))      # 2# annonce du binaire, $(( )) calcule : affiche 60
printf "%d\n" 0xG         # G n'existe pas : "nombre hexadécimal non valable"
```

La dernière commande affiche son message d'erreur (en français si le système est réglé en français), puis `0`. Les lettres s'écrivent indifféremment en majuscules ou en minuscules : `0x3C` et `0x3c` sont le même nombre.

## Les pièges

| Piège | Ce qui est vrai | À faire |
|---|---|---|
| Croire que `F` vaut 16 | `F` est le plus grand symbole : 15, `1111` | Seize s'écrit `0x10`, soit `0001 0000` |
| Compter `A` à `F` jusqu'à 16 | Elles valent 10 à 15 | Compter à partir de `A` = 10 |
| Confondre `1101` et `1011` | `1101` est `D` (13), `1011` est `B` (11) | Réécrire les poids 8, 4, 2, 1 au-dessus |
| Grouper les bits depuis la gauche | `101101` donnerait un résultat faux | Partir de la droite, compléter à gauche |
| Lire `0x10` comme dix | C'est seize | Regarder le préfixe `0x` |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Écrire les bits par groupes de 4 | Chaque groupe se traduit en un symbole |
| Toujours mettre `0x` devant l'hexadécimal | Le lecteur sait quelle base lire |
| Écrire un octet sur deux symboles (`0x05`) | On voit qu'il s'agit de 8 bits |
| Vérifier une conversion douteuse avec `printf` | L'erreur se voit tout de suite |

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Bit et octet | Un bit vaut `0` ou `1`, un octet en contient 8 |
| Hexadécimal | 16 symboles, `0` à `9` puis `A` à `F`, annoncés par `0x` |
| Correspondance | 1 symbole = 4 bits, 1 octet = 2 symboles |
| Valeur d'un groupe | Additionner les poids 8, 4, 2, 1 des bits à `1` |
| Vers le binaire | Remplacer chaque symbole par ses 4 bits |
| Vers l'hexadécimal | Grouper par 4 depuis la droite, compléter avec des `0` |
