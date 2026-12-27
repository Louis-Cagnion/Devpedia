---
order: 19
---

# Les opérateurs binaires

Les opérateurs binaires (ou "bit à bit") travaillent directement sur la représentation binaire des entiers, bit par bit. En C, ils servent tous les jours sans qu'on y pense : les drapeaux passés aux appels système, les permissions de fichiers, ou encore l'optimisation de calculs simples reposent dessus.

## L'hexadécimal : un chiffre pour 4 bits

Un **bit** vaut 0 ou 1. L'**hexadécimal** est l'écriture en base 16 : ses chiffres sont `0` à `9`, puis `A` à `F` pour les valeurs 10 à 15. Quatre bits ont exactement 16 combinaisons, donc **un chiffre hexadécimal remplace 4 bits**. En C, le préfixe `0x` annonce cette écriture.

| Hexa | Bits | Décimal | Hexa | Bits | Décimal |
|---|---|---|---|---|---|
| `0` | `0000` | 0 | `8` | `1000` | 8 |
| `1` | `0001` | 1 | `9` | `1001` | 9 |
| `2` | `0010` | 2 | `A` | `1010` | 10 |
| `3` | `0011` | 3 | `B` | `1011` | 11 |
| `4` | `0100` | 4 | `C` | `1100` | 12 |
| `5` | `0101` | 5 | `D` | `1101` | 13 |
| `6` | `0110` | 6 | `E` | `1110` | 14 |
| `7` | `0111` | 7 | `F` | `1111` | 15 |

Il suffit de traduire chiffre par chiffre.

```c
0xF     // 1111        = 15
0x3C    // 0011 1100   = 60
0x10    // 0001 0000   = 16
```

## Les six opérateurs

| Opérateur | Nom | Effet sur chaque bit |
|---|---|---|
| `&` | ET (AND) | 1 si les **deux** bits sont à 1 |
| `\|` | OU (OR) | 1 si **au moins un** bit est à 1 |
| `^` | OU exclusif (XOR) | 1 si les bits sont **différents** |
| `~` | NON (NOT) | inverse chaque bit |
| `<<` | décalage à gauche | décale les bits vers la gauche |
| `>>` | décalage à droite | décale les bits vers la droite |

```c
unsigned char a = 12;  // 0000 1100
unsigned char b = 10;  // 0000 1010

a & b  // 0000 1000 = 8   -> bits présents dans les deux
a | b  // 0000 1110 = 14  -> bits présents dans l'un ou l'autre
a ^ b  // 0000 0110 = 6   -> bits présents dans un seul des deux
~a     // -13 en int ; rangé dans un unsigned char : 1111 0011 = 243
```

> Ne pas confondre `&` avec `&&`, ni `|` avec `||`. Les versions doubles sont les opérateurs **logiques** : ils travaillent sur des valeurs vraies/fausses et renvoient 0 ou 1. `1 & 2` vaut `0` (aucun bit commun), alors que `1 && 2` vaut `1` (les deux valeurs sont vraies). Cette confusion est une source de bugs silencieux.

## `&`, `^` et `~` sur un `unsigned char`

Un [`unsigned char`](/?c=langages&s=c&p=variables#les-caracteres-char) est un entier non signé (sans valeurs négatives) d'un octet, soit 8 bits : de `0x00` à `0xFF`. Avant tout calcul, le C le convertit en `int` (32 bits sur la machine d'essai) : c'est la **promotion entière**.

```c
#include <stdio.h>                              // pour printf

int main(void)
{
    unsigned char a = 0x3C;                     // 0011 1100
    unsigned char b = 0x0F;                     // 0000 1111

    printf("%02X\n", a & b);                    // 0C : ne garde que les 4 bits de droite
    printf("%02X\n", a ^ b);                    // 33 : inverse ces 4 bits
    printf("%d\n", ~a);                         // -61 : les 32 bits du int sont inversés
    printf("%d\n", (unsigned char)~a);          // 195 (0xC3) : on ne garde que 8 bits
    printf("%zu %zu\n", sizeof a, sizeof ~a);   // 1 4 : ~a est un int
    return 0;                                   // succès
}
```

`%02X` affiche en hexadécimal sur 2 chiffres, et `(unsigned char)` est une **conversion explicite** (*cast*) qui ramène la valeur à un octet. Conséquence de la promotion : `~a == 0xC3` est **faux**, ce que `-Wextra` signale par un avertissement.

| Expression (`a = 0x3C`) | Effet du masque `0x0F` ou de l'opérateur | Résultat |
|---|---|---|
| `a & 0x0F` | Garde les 4 bits de droite | `0x0C` |
| `a ^ 0x0F` | Inverse les 4 bits de droite | `0x33` |
| `(unsigned char)~a` | Inverse les 8 bits | `0xC3` |

Pour un entier non signé `n`, `n & 0xF` donne le même résultat que `n % 16` (le reste de la division par 16) : `0x3C & 0xF` et `0x3C % 16` valent 12. Pour un négatif, ce n'est plus vrai : `-3 & 0xF` vaut 13 et `-3 % 16` vaut -3.

## Les décalages

Décaler à gauche de `n` positions revient à **multiplier par 2ⁿ**, décaler à droite à **diviser par 2ⁿ** (division entière) :

```c
unsigned char x = 5;    // 0000 0101

x << 1  // 0000 1010 = 10   (5 * 2)
x << 3  // 0010 1000 = 40   (5 * 8)
x >> 1  // 0000 0010 = 2    (5 / 2, arrondi vers le bas)
```

Les bits qui sortent de la largeur de la variable qui reçoit le résultat sont **perdus** ; avec `-Wall -Wextra`, ce n'est pas signalé :

```c
unsigned char y = 200;  // 1100 1000
y = y << 1;             // 1001 0000 = 144, et non 400 : un bit est tombé
```

**Deux pièges à connaître :**

- Décaler d'un nombre supérieur ou égal à la largeur du type est un **comportement indéfini** (`x << 32` sur un `int` 32 bits) : le résultat n'est pas garanti, même s'il "semble marcher".
- `>>` sur un entier **signé négatif** dépend de l'implémentation (le bit de signe peut être propagé ou non). Pour manipuler des bits, utilisez systématiquement des types **non signés** (`unsigned int`, `uint32_t`).

Décaler à droite sert aussi à **jeter** les bits de poids faible : c'est le principe d'une [division remplacée par une multiplication](/?c=qualite-performance-et-outils&s=performance&p=division-par-multiplication).

## Les masques : la vraie utilité au quotidien

Un **masque** est une valeur dont on se sert pour cibler des bits précis. Les quatre opérations de base :

```c
#define DRAPEAU_LECTURE   (1u << 0)  // 0000 0001
#define DRAPEAU_ECRITURE  (1u << 1)  // 0000 0010
#define DRAPEAU_AJOUT     (1u << 2)  // 0000 0100

unsigned int options = 0;

options |= DRAPEAU_LECTURE;                 // ACTIVER  un bit
options |= DRAPEAU_ECRITURE;

if (options & DRAPEAU_ECRITURE) { ... }     // TESTER   un bit

options &= ~DRAPEAU_ECRITURE;  // DÉSACTIVER un bit
options ^= DRAPEAU_AJOUT;      // BASCULER un bit
```

C'est exactement le mécanisme des appels système : `open("f.txt", O_WRONLY | O_CREAT)` combine des drapeaux avec `|`, et la fonction les teste ensuite avec `&`. Voir le chapitre [Appels système et descripteurs](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs).

Les permissions de fichiers Unix suivent la même logique en base 8 : `0644` code trois groupes de trois bits (lecture/écriture/exécution pour le propriétaire, le groupe, les autres). Voir aussi le chapitre [Permissions et fichiers](/?c=shells&s=bash&p=permissions-et-fichiers) de [Bash](/?c=shells&s=bash&p=bash).

**Pourquoi des drapeaux plutôt que des booléens séparés ?** Un seul `unsigned int` stocke 32 options indépendantes, se passe en un seul argument, et se teste en une instruction processeur.

## Idiomes courants

```c
// Parité : le bit de poids faible vaut 1 pour un nombre impair
if (n & 1) { /* n est impair */ }

// Puissance de 2 : une seule fois le bit à 1, donc n & (n-1) == 0
int est_puissance_de_2(unsigned int n) {
    return n != 0 && (n & (n - 1)) == 0;
}

// Compter les bits à 1 (algorithme de Kernighan)
int compter_bits(unsigned int n) {
    int total = 0;
    while (n) {
        n &= n - 1;      // efface le bit à 1 le plus à droite
        total++;
    }
    return total;
}

// Échanger deux entiers sans variable temporaire (curiosité, pas à utiliser)
a ^= b; b ^= a; a ^= b;
```

Les deux premiers sont utiles en pratique (le comptage de bits est l'[algorithme de Kernighan](https://en.wikipedia.org/wiki/Hamming_weight#Language_support)). Le dernier illustre une propriété du XOR (`x ^ x == 0`, `x ^ 0 == x`) mais est à éviter dans du vrai code : il est illisible, plus lent qu'une variable temporaire sur un processeur moderne, et **faux si les deux variables sont la même** (`a` et `a` deviendraient 0).

## Parcourir les bits à 1 : les fonctions intégrées du compilateur

GCC et Clang fournissent des **fonctions intégrées** (*builtins*) qui se traduisent souvent par une seule instruction du processeur :

| Fonction | Renvoie | Exemple avec `x = 0b101100` |
|---|---|---|
| `__builtin_popcount(x)` | Le nombre de bits à 1 | 3 |
| `__builtin_ctz(x)` | Le nombre de zéros à droite (*count trailing zeros*), donc la position du bit à 1 le plus à droite | 2 |
| `__builtin_clz(x)` | Le nombre de zéros à gauche (*count leading zeros*) sur 32 bits | 26 |

Idiome courant : un masque où chaque bit dit si une valeur est encore possible, et une boucle qui ne visite **que** les bits à 1 (son coût dépend du nombre de valeurs possibles, pas de la taille du mot) :

```c
#include <stdio.h>

int main(void)
{
    unsigned int possibles = 0x2C;           // 0b101100 : valeurs 2, 3 et 5 encore possibles
    printf("%d valeurs possibles\n", __builtin_popcount(possibles));  // 3
    unsigned int m = possibles;
    while (m) {
        int v = __builtin_ctz(m);            // position du bit à 1 le plus à droite
        printf("valeur %d\n", v);            // 2, puis 3, puis 5
        m &= m - 1;                          // efface ce bit (astuce de Kernighan)
    }
    return 0;
}
```

> **Piège :** `__builtin_ctz(0)` et `__builtin_clz(0)` ont un résultat **indéfini** : toujours vérifier que le masque n'est pas nul avant. Pour un `unsigned long long`, utiliser les variantes suffixées `ll` (`__builtin_ctzll`, `__builtin_popcountll`). Ces fonctions sont propres à GCC et Clang ; le C23 standardise les mêmes opérations dans `<stdbit.h>` (`stdc_count_ones`, `stdc_trailing_zeros`).

## `n & 1` plutôt que `n % 2` ?

Historiquement, `n & 1` était plus rapide que `n % 2`, et `n << 1` plus rapide que `n * 2`. **Ce n'est plus un argument valable** : tout compilateur moderne effectue ces substitutions lui-même quand elles sont correctes.

Écrivez donc ce qui exprime votre intention : `n % 2 == 0` si vous parlez de parité, `n & MASQUE` si vous parlez de bits. La lisibilité y gagne et la performance est identique.

> Attention tout de même : `n % 2` et `n & 1` ne sont **pas** équivalents pour un `n` négatif en C (`-3 % 2` vaut `-1`). C'est une raison de plus de réserver les opérations binaires aux types non signés.

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Confondre `&` avec `&&`, ou `\|` avec `\|\|` | Résultat faux sans message | Bit à bit ou logique : choisir |
| Comparer `~a` à un octet (`~a == 0xC3`) | Toujours faux : `~a` est un `int` | `(unsigned char)~a` |
| Décaler d'un nombre de bits supérieur ou égal à la largeur du type | Comportement indéfini | Vérifier la quantité décalée |
| Utiliser `>>` sur un signé négatif | Dépend de l'implémentation | Types non signés |
| `__builtin_ctz(0)` ou `__builtin_clz(0)` | Résultat indéfini | Tester que le masque n'est pas nul |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Réserver les opérations binaires aux types non signés | Pas de bit de signe à surveiller |
| Écrire les masques en hexadécimal | Les bits se lisent chiffre par chiffre |
| Écrire `n % 2` ou `n * 2` quand on parle d'arithmétique | Plus lisible, et le compilateur optimise |

## Ce qu'il faut retenir

Les opérateurs binaires (`&`, `\|`, `^`, `~`, `<<`, `>>`) travaillent bit à bit ; ils servent aux drapeaux, aux permissions et aux masques. Un chiffre hexadécimal vaut 4 bits.

| Objectif | Écriture |
|---|---|
| Activer un bit | `x \|= MASQUE` |
| Désactiver un bit | `x &= ~MASQUE` |
| Basculer un bit | `x ^= MASQUE` |
| Tester un bit | `if (x & MASQUE)` |
| Créer un masque pour le bit *n* | `1u << n` |
| Parcourir les bits à 1 | `__builtin_ctz`, puis `m &= m - 1` |
| Compter les bits à 1 | `__builtin_popcount` |
