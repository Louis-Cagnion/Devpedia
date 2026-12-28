---
order: 1
---

# Les variables et types de données

Pour rappel, [une variable est une boîte étiquetée qui contient une valeur](/?c=bases-de-l-informatique&p=la-variable). En langage C, chaque variable possède en plus un type qui détermine :

- La quantité de mémoire allouée.
- Les valeurs qu'elle peut contenir.
- Les opérations qui peuvent être effectuées sur elle.

Comprendre les différents types de données est essentiel pour écrire des programmes efficaces et mieux appréhender la gestion de la mémoire.

## Les entiers (`int`)

Le type `int` permet de stocker des nombres entiers positifs ou négatifs.

```c
int age = 25;
int temperature = -5;
```

La taille d'un `int` dépend de l'architecture de la machine, mais elle est généralement de 4 octets (32 bits).

## Les caractères (`char`)

Le type `char` permet de stocker un caractère unique.

```c
char letter = 'A';
char digit = '5';
```

Un `char` occupe généralement 1 octet en mémoire et contient la valeur ASCII du caractère.

> **Piège :** confondre `'A'` (guillemets simples) et `"A"` (guillemets doubles). Le premier est un `char` unique (la valeur ASCII 65) ; le second est une **chaîne** de deux octets, `'A'` suivi du caractère nul `'\0'` (voir la section dédiée plus bas). Écrire `char lettre = "A";` est une erreur de type, pas juste une différence de style.
>
> **Bonne pratique :** réserver les guillemets simples à un caractère isolé, les guillemets doubles à une chaîne, même d'un seul caractère.
>
> **Note :** le standard C ne fixe pas si un `char` "nu" (sans `signed`/`unsigned` explicite) est signé ou non signé : ce choix dépend du compilateur et de l'architecture. Un code qui stocke autre chose que du texte dans un `char` (une petite valeur numérique, par exemple) devrait préciser `signed char` ou `unsigned char` plutôt que de supposer l'un des deux comportements.

## Les booléens (`bool`)

Depuis la norme [C99](https://en.wikipedia.org/wiki/C99), le langage fournit le type `bool` via la bibliothèque `stdbool.h`.

```c
#include <stdbool.h>

bool isConnected = true;
bool isAdmin = false;
```

Un booléen représente une valeur logique :

- `true`
- `false`

Avant C99, il était courant d'utiliser des entiers (`0` pour faux, valeur non nulle pour vrai).

> **Piège :** supposer qu'un `bool` stocke fidèlement n'importe quel entier assigné. `bool b = 5;` ne stocke pas `5` : toute valeur non nulle est ramenée à `1` (`true`) à l'assignation. Comparer ensuite `b == 5` est donc faux, un résultat qui surprend qui s'attendait à retrouver la valeur d'origine.
>
> **Bonne pratique :** ne jamais réutiliser un `bool` comme s'il pouvait encore contenir la valeur numérique d'origine ; s'en tenir à `true`/`false` une fois la variable déclarée `bool`.

> **Note :** du code C plus ancien (pré-C99, ou qui n'inclut pas `stdbool.h`) utilise encore un simple `int` pour représenter un booléen. Lire un tel code demande de garder en tête la même convention : `0` est faux, toute autre valeur est vraie, y compris les valeurs négatives.

## Les nombres à virgule flottante

Le C propose plusieurs types pour représenter des nombres décimaux :

```c
float price = 9.99f;
double pi = 3.1415926535;
```

- `float` : précision simple (32 bits)
- `double` : précision double (64 bits)

Ces types stockent une **approximation**, pas une valeur exacte : `0.1 + 0.2` ne vaut pas exactement `0.3`. Ce comportement n'est pas propre au C : il découle de la norme IEEE 754 imposée par le processeur, et se retrouve à l'identique en [Python](/?c=langages-de-programmation&s=python&p=python), [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) ou [PHP](/?c=langages-de-programmation&s=php&p=php) (voir le chapitre [Les nombres à virgule flottante](/?c=representation-des-donnees&p=nombres-flottants) pour l'explication de l'encodage).

> **Piège :** comparer deux flottants avec `==`, en s'attendant à ce que `0.1 + 0.2 == 0.3` soit vrai. À cause de l'approximation, ce test échoue silencieusement la plupart du temps : aucune erreur, juste un résultat inattendu.
>
> **Bonne pratique :** comparer deux flottants par leur écart (`fabs(a - b) < epsilon`, une tolérance choisie), jamais par égalité stricte ; voir la [façon correcte de comparer](/?c=representation-des-donnees&p=nombres-flottants) pour le détail.

De même, la plage de valeurs des entiers et leur comportement en cas de débordement découlent du nombre de bits alloués : voir [Les entiers, les bits et les débordements](/?c=representation-des-donnees&p=entiers-et-debordements).

## Les chaînes de caractères

Le langage C ne possède pas de type "string" natif. Une chaîne de caractères est représentée par un tableau de caractères terminé par le caractère nul (`\0`).

```c
char name[] = "Devpédia";
```

En mémoire :

```text
D e v p e d i a \0
```

Une chaîne est donc simplement une suite de caractères stockés de manière contiguë.

> **Piège :** confondre `sizeof(name)` et la longueur réelle du texte. Ici, `sizeof(name)` vaut `9` (8 caractères + le `\0`), calculé à la **compilation** à partir de la taille du tableau. Mais dès que ce même tableau est passé à une fonction, il se comporte comme un simple pointeur (voir le [piège équivalent avec les tableaux](/?c=langages-de-programmation&s=c&p=boucles)) : `sizeof` y renvoie alors la taille d'un pointeur (souvent `8`), pas celle de la chaîne.
>
> **Bonne pratique :** utiliser `sizeof` uniquement sur un tableau encore déclaré comme tel dans la portée courante ; utiliser `strlen()` (qui parcourt la chaîne jusqu'au `\0`) pour obtenir sa longueur réelle en tout autre contexte, notamment à l'intérieur d'une fonction qui la reçoit en paramètre.

Voir aussi [La gestion de la mémoire](/?c=langages-de-programmation&s=c&p=memoire) pour les fonctions à privilégier (`strncpy`, `snprintf`...) afin de ne jamais écrire au-delà de la taille réellement allouée d'une chaîne.

### Deux littéraux voisins sont collés

Un **littéral** de chaîne est un texte écrit directement dans le code, entre guillemets doubles. Deux littéraux qui se suivent, séparés seulement par des espaces ou des retours à la ligne, sont réunis en un seul à la compilation, ce qui permet de couper un long texte sur plusieurs lignes.

```c
#include <stdio.h>

int main(void)
{
    // une seule chaîne : "Bonjour le monde"
    const char *message = "Bonjour "
                          "le monde";

    printf("%s\n", message);
    return 0;
}
```

L'opérateur `+`, lui, ne **concatène** pas (ne met pas bout à bout) deux chaînes : `"Bon" + "jour"` est refusé par le compilateur (`invalid operands to binary +`), car chaque texte y vaut l'adresse de son premier caractère, et deux adresses ne s'additionnent pas. Pour réunir des chaînes pendant l'exécution, `snprintf` les écrit l'une après l'autre dans un tableau : `snprintf(tampon, sizeof(tampon), "%s%s", debut, fin);`.

### Chercher et comparer une chaîne : `strcmp`, `strchr`, `strrchr`, `strstr`

```c
#include <string.h>

int strcmp(const char *s1, const char *s2);
char *strchr(const char *s, int c);
char *strrchr(const char *s, int c);
char *strstr(const char *haystack, const char *needle);
```

| Fonction | Rôle | Renvoie |
|---|---|---|
| `strcmp(s1, s2)` | Compare deux chaînes caractère par caractère | `0` si égales ; une valeur négative ou positive sinon, selon laquelle précède l'autre dans l'ordre ASCII |
| `strchr(s, c)` | Cherche la **première** occurrence du caractère `c` dans `s` | Un pointeur vers cette occurrence, ou `NULL` si absent |
| `strrchr(s, c)` | Cherche la **dernière** occurrence du caractère `c` dans `s` | Un pointeur vers cette occurrence, ou `NULL` si absent |
| `strstr(haystack, needle)` | Cherche la première occurrence de la **sous-chaîne** `needle` dans `haystack` | Un pointeur vers le début de cette occurrence, ou `NULL` si absente |

```c
if (strcmp(name, "admin") == 0) {
    printf("Bienvenue, administrateur.\n");
}

char *at = strchr("user@example.com", '@');
if (at != NULL) {
    printf("Domaine : %s\n", at + 1);
}

char *slash = strrchr("/home/louis/photo.jpg", '/');
if (slash != NULL) {
    printf("Nom de fichier : %s\n", slash + 1);
}

if (strstr("Bonjour le monde", "le monde") != NULL) {
    printf("Sous-chaîne trouvée.\n");
}
```

> **Piège :** `strcmp()` ne renvoie pas un booléen. `if (strcmp(a, b))` est vrai quand les chaînes sont **différentes** (résultat non nul) -- l'inverse de ce que suggère intuitivement un nom qui commence par "str**cmp**are". Oublier le `== 0` est une source classique de logique inversée.
>
> **Piège :** confondre `strchr()` (première occurrence) et `strrchr()` (dernière). Pour extraire un nom de fichier depuis un chemin complet, seul `strrchr(chemin, '/')` donne le bon résultat : `strchr()` s'arrêterait au premier `/` rencontré, bien trop tôt dans un chemin à plusieurs niveaux.

### Convertir une chaîne en nombre : `atof`, `atoi`

```c
#include <stdlib.h>

double atof(const char *s);
int atoi(const char *s);
```

| Fonction | Convertit vers | Exemple |
|---|---|---|
| `atof(s)` | `double` | `atof("3.14")` -> `3.14` |
| `atoi(s)` | `int` | `atoi("42")` -> `42` |

> **Piège :** ni `atof()` ni `atoi()` ne signalent une chaîne invalide. `atoi("abc")` renvoie `0`, exactement comme `atoi("0")` : aucun moyen de distinguer une conversion réussie vers zéro d'un échec de conversion. Pour une entrée à valider (donnée utilisateur, argument de ligne de commande), préférer `strtol()`/`strtod()` : mêmes conversions, mais qui indiquent où la lecture s'est arrêtée, ce qui permet de détecter un échec.

## Les pointeurs

Les pointeurs sont l'une des caractéristiques les plus importantes du langage C.

Ils permettent de stocker l'adresse mémoire d'une variable.

```c
int age = 25;
int *ptr = &age;
```

Ici :

- `age` contient une valeur.
- `ptr` contient l'adresse mémoire de `age`.

Les pointeurs sont utilisés pour :

- Manipuler directement la mémoire.
- Passer des données aux fonctions.
- Construire des structures de données complexes.

Ce n'est qu'un aperçu : voir le chapitre dédié [Les pointeurs](/?c=langages-de-programmation&s=c&p=pointeurs) pour l'arithmétique de pointeurs, le passage par adresse, et les pièges associés (pointeur non initialisé, `NULL` non testé...).

## Les structures (`struct`)

Les structures permettent de regrouper plusieurs données dans un même objet.

```c
struct User
{
    int id;
    char name[50];
};
```

Elles sont souvent utilisées pour représenter des entités complexes.

> **Piège :** comparer deux structures avec `==`. Le C ne le permet pas pour une `struct` (erreur de compilation), et même une comparaison octet par octet (`memcmp`) peut se tromper : le compilateur insère souvent des octets de remplissage invisibles entre les champs pour respecter l'alignement mémoire de chaque type, et leur contenu n'est pas garanti identique entre deux instances par ailleurs égales.
>
> **Bonne pratique :** comparer une structure champ par champ explicitement (`a.id == b.id && strcmp(a.name, b.name) == 0`), jamais par égalité globale ni par `memcmp` sur la structure entière.

## Les unions (`union`)

Une `union` s'écrit comme une `struct`, mais ses champs (ses **membres**) ne sont pas rangés les uns à la suite des autres : ils partagent **le même emplacement mémoire**. Comme un casier unique où l'on range soit un livre, soit une paire de chaussures, jamais les deux.

```text
struct { int entier; float reel; }        union { int entier; float reel; }

| entier (4 octets) | reel (4 octets) |   | entier OU reel (4 octets) |
```

Le schéma montre la différence : deux emplacements pour la structure, un seul pour l'union.

```c
#include <stdio.h>                       // pour printf

union Valeur {
    int entier;                          // 4 octets
    float reel;                          // 4 octets
    char texte[8];                       // 8 octets : le plus gros membre
};

int main(void)
{
    union Valeur u;                      // une seule zone pour les trois membres

    printf("%zu\n", sizeof u);           // 8 : la taille du plus gros (%zu affiche un sizeof)
    u.reel = 1.0f;                       // écrit 4 octets avec le codage d'un float
    printf("%08X\n", (unsigned)u.entier); // 3F800000 : mêmes octets lus comme un int
    u.entier = 0x41424344;               // 0x : nombre écrit en hexadécimal (base 16)
    u.texte[0] = 'z';                    // recouvre le premier octet de entier
    printf("%08X\n", (unsigned)u.entier); // 4142437A : 44 est devenu 7A ('z')
    return 0;                            // succès
}
```

`%08X` affiche un entier en [hexadécimal](/?c=langages&s=c&p=operateurs-binaires#l-hexadecimal-un-chiffre-pour-4-bits) sur 8 chiffres. Le `'z'` a remplacé le dernier chiffre affiché parce que la machine d'essai range l'[octet de poids faible en premier](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire#l-ordre-des-octets-endianness).

| Action sur une union | Effet |
|---|---|
| `sizeof` de l'union | Au moins la taille du plus gros membre |
| Écrire un membre | Recouvre des octets des autres membres |
| Lire un autre membre que le dernier écrit | **Réinterprète** les mêmes octets avec un autre type : aucune conversion |

Une union ne retient pas quel membre a été écrit. Il faut donc un champ à côté d'elle, souvent un **`enum`** (une liste de noms représentant des entiers), qui dit lequel est valide.

```c
#include <stdio.h>                       // pour printf

enum Genre { ENTIER, REEL };             // deux noms : ENTIER vaut 0, REEL vaut 1

struct Nombre {
    enum Genre genre;                    // dit quel membre de v est valide
    union {
        int entier;                      // valide si genre vaut ENTIER
        float reel;                      // valide si genre vaut REEL
    } v;
};

static void afficher(struct Nombre n)    // static : fonction privée à ce fichier
{
    if (n.genre == ENTIER)               // on consulte l'étiquette avant de lire
        printf("entier %d\n", n.v.entier);
    else
        printf("reel %.1f\n", n.v.reel); // %.1f : un chiffre après la virgule
}

int main(void)
{
    struct Nombre a = { .genre = ENTIER, .v.entier = 42 };  // champs désignés par leur nom
    struct Nombre b = { .genre = REEL, .v.reel = 2.5f };

    afficher(a);                         // entier 42
    afficher(b);                         // reel 2.5
    return 0;                            // succès
}
```

## La portée d'un bloc et le masquage

Un **bloc** est le code placé entre deux accolades `{ }`. La **portée** d'une variable est la partie du code où son nom existe : de sa déclaration à l'accolade fermante de son bloc. Hors de là, le compilateur répond que le nom n'est pas déclaré (`undeclared`).

Un bloc intérieur peut déclarer une variable du même nom qu'une variable extérieure. La nouvelle **masque** l'ancienne jusqu'à la fin du bloc : c'est une seconde variable, pas une modification de la première.

```c
#include <stdio.h>                       // pour printf

int main(void)
{
    int total = 10;                      // variable extérieure

    if (total > 0) {                     // début d'un bloc intérieur
        int total = 99;                  // nouvelle variable : masque la première
        printf("%d\n", total);           // 99
    }                                    // la seconde variable disparaît ici
    printf("%d\n", total);               // 10 : la première n'a jamais changé
    return 0;                            // succès
}
```

`-Wall -Wextra` (les options qui demandent des [avertissements au compilateur](/?c=langages&s=c&p=compilation)) ne signalent pas ce masquage. L'option `-Wshadow` le fait :

```bash
gcc -Wall -Wextra -Wshadow portee.c
# warning: declaration of ‘total’ shadows a previous local
```

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Confondre `'A'` et `"A"` | Un caractère d'un côté, une chaîne de 2 octets de l'autre | Guillemets simples pour un caractère |
| Attendre d'un `bool` la valeur assignée | `bool b = 5;` contient `1` | S'en tenir à `true`/`false` |
| Comparer deux flottants avec `==` | Résultat faux sans message | Comparer leur écart |
| `sizeof` sur un tableau reçu par une fonction | Taille d'un pointeur, pas de la chaîne | `strlen()` |
| Comparer deux `struct` avec `==` ou `memcmp` | Erreur de compilation, ou octets de remplissage différents | Champ par champ |
| Tester `strcmp()` comme un booléen | Logique inversée | Écrire `== 0` |
| Confondre `strchr()` et `strrchr()` | Première occurrence au lieu de la dernière | Choisir selon le sens cherché |
| `atof()`/`atoi()` sur une entrée invalide | `0` silencieux | `strtod()`/`strtol()` |
| Lire un membre d'`union` qui n'est pas celui écrit | Les octets sont réinterprétés | Tenir un champ étiquette |
| Redéclarer un nom dans un bloc intérieur | La variable extérieure ne change pas | Compiler avec `-Wshadow` |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Choisir le type le plus étroit qui couvre les valeurs attendues | Plutôt qu'un `int`/`double` systématique |
| Comparer les flottants par écart, les chaînes avec `strcmp`, les structures champ par champ | L'égalité directe trompe ou ne compile pas |
| Préférer `strtol()`/`strtod()` pour une entrée à valider | Ils signalent l'échec, pas `atoi()`/`atof()` |
| Accompagner une `union` d'un `enum` | On sait quel membre lire |
| Ajouter `-Wshadow` à la compilation | Le masquage devient visible |

## Ce qu'il faut retenir

Chaque variable C a un type fixe qui détermine sa taille en mémoire, les valeurs possibles et les opérations autorisées.

| Type | Description |
|--------|-------------|
| `bool` | Valeur logique (C99, `stdbool.h`) |
| `char` | Caractère |
| `int` | Entier |
| `float` | Nombre décimal |
| `double` | Nombre décimal haute précision |
| `char[]` | Chaîne de caractères |
| `struct` | Ensemble de données personnalisées |
| `union` | Plusieurs membres sur le même emplacement |
| `pointer` | Adresse mémoire |

Les outils à connaître sont regroupés ici.

| Besoin | Outil |
|---|---|
| Vrai type booléen | `stdbool.h` |
| Taille d'un type, à la compilation | `sizeof` |
| Longueur d'une chaîne, à l'exécution | `strlen()` |
| Comparer ou chercher dans une chaîne | `strcmp()`, `strchr()`, `strrchr()`, `strstr()` |
| Convertir une chaîne en nombre | `atof()`, `atoi()` |

La maîtrise de ces types est indispensable avant d'aborder des concepts plus avancés comme les listes chaînées, les arbres binaires, les threads ou la gestion des processus (voir les chapitres dédiés à chacun de ces sujets).
