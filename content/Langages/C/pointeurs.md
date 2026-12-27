---
order: 7
---

# Les pointeurs

Un pointeur est une variable qui ne stocke pas une valeur directement, mais l'**adresse mémoire** d'une autre variable. C'est le mécanisme central qui permet en C de manipuler la mémoire directement, de passer des données aux fonctions sans les copier, et de construire des structures de données dynamiques (listes chaînées, arbres...).

## Déclaration, adresse et déréférencement

```c
int age = 25;
int *ptr = &age;

printf("%d\n", age);   // 25          -> la valeur
printf("%p\n", &age);  // 0x7ffee...  -> l'adresse mémoire de age
printf("%p\n", ptr);   // 0x7ffee...  -> la même adresse, stockée dans ptr
printf("%d\n", *ptr);  // 25          -> la valeur pointée par ptr
```

- `&variable` : opérateur "adresse de", renvoie l'adresse mémoire d'une variable.
- `*ptr` (en déclaration) : indique que `ptr` est un pointeur.
- `*ptr` (en dehors d'une déclaration) : opérateur de **déréférencement**, accède à la valeur stockée à l'adresse contenue dans `ptr`.

Modifier `*ptr` modifie directement `age`, puisque les deux désignent le même emplacement mémoire :

```c
*ptr = 30;
printf("%d\n", age); // 30
```

## Arithmétique de pointeurs

Additionner 1 à un pointeur ne l'avance pas d'un octet, mais de `sizeof(type)` octets :

```c
int tab[3] = {10, 20, 30};
int *p = tab;

printf("%d\n", *p);        // 10
printf("%d\n", *(p + 1));  // 20 -> avance de sizeof(int) octets, pas de 1 octet
printf("%d\n", *(p + 2));  // 30
```

> **Note :** un tableau `tab` se comporte comme un pointeur vers son premier élément. `tab[i]` et `*(tab + i)` sont deux écritures strictement équivalentes en C : c'est pour ça que l'indexation de tableau (`[]`) fonctionne aussi sur un pointeur brut.

### `[]` n'est que du sucre syntaxique

L'équivalence ci-dessus est plus profonde qu'une simple commodité d'écriture : l'opérateur `[]` n'a en C **aucune notion** de "tableau" ni d'"index". Le compilateur le traduit mécaniquement, toujours, par :

```text
a[b]  ≡  *(a + b)
```

Comme l'addition est commutative (`tab + 2` et `2 + tab` désignent la même adresse), on obtient une conséquence surprenante mais parfaitement légale :

```c
int tab[5] = {1, 2, 3, 4, 5};

printf("%d\n", tab[2]);      // 3
printf("%d\n", *(tab + 2));  // 3
printf("%d\n", 2[tab]);      // 3 aussi !
```

> `2[tab]` ne sert à rien en pratique et n'a sa place que dans les questions pièges d'entretien. En revanche, comprendre *pourquoi* ça compile est utile : cela ancre le fait qu'en C, indexer un tableau **est** une arithmétique de pointeurs, et rien d'autre.

## Pointeur vers pointeur

Un pointeur peut lui-même être pointé, ce qui est utile pour modifier un pointeur depuis une fonction (cf. passage par adresse ci-dessous) :

```c
int age = 25;
int *ptr = &age;
int **ptrPtr = &ptr;

printf("%d\n", **ptrPtr); // 25 -> déréférence deux fois : ptrPtr -> ptr -> age
```

## Passer un pointeur à une fonction (passage par adresse)

En C, les arguments sont passés **par valeur** (une copie) par défaut : une fonction ne peut donc pas modifier la variable d'origine de l'appelant, sauf en lui passant directement l'adresse de cette variable :

```c
#include <stdio.h>                 // pour printf

void incrementer(int *nombre)
{
    (*nombre)++; // modifie la valeur à l'adresse pointée, donc la variable d'origine
}

int main(void)
{
    int x = 5;
    incrementer(&x);
    printf("%d\n", x); // 6
}
```

Sans le `*`, `incrementer(int nombre)` ne modifierait qu'une copie locale, sans effet sur `x`.

## Pointeurs de fonctions

Une fonction a elle aussi une adresse en mémoire, qu'on peut stocker dans un pointeur, utile pour choisir dynamiquement quelle fonction appeler (callbacks, tables de dispatch) :

```c
int addition(int a, int b) { return a + b; }
int soustraction(int a, int b) { return a - b; }

int (*operation)(int, int) = addition;

printf("%d\n", operation(4, 2)); // 6
operation = soustraction;
printf("%d\n", operation(4, 2)); // 2
```

## `NULL` et pointeurs invalides

Un pointeur non initialisé contient une adresse **aléatoire** ("wild pointer") : le déréférencer produit un comportement indéfini, souvent un crash (`segmentation fault`). Un pointeur qu'on n'utilise pas encore doit être explicitement mis à `NULL`, et testé avant déréférencement :

```c
int *ptr = NULL;

if (ptr != NULL) {
    printf("%d\n", *ptr);
} else {
    printf("ptr ne pointe vers rien.\n");
}
```

> **Note :** un pointeur qui pointait vers une zone mémoire libérée (`free()`, voir [La gestion de la mémoire](/?c=langages-de-programmation&s=c&p=memoire)) est appelé **dangling pointer**. Le déréférencer est un bug classique (*use-after-free*) : la mémoire peut sembler encore contenir la bonne valeur par coïncidence, jusqu'à ce qu'elle soit réutilisée ailleurs.

### Après `free` : une variable `static` garde l'ancienne adresse

[`free()`](/?c=langages&s=c&p=memoire#liberer-la-memoire-free) rend le bloc au système de mémoire, mais **ne modifie pas le pointeur** : il contient toujours la même adresse, et le test `if (!ptr)` la juge valide.

Le cas est traître avec une variable locale [`static`](/?c=langages&s=c&p=headers#static-sur-une-variable-locale-duree-de-vie-statique), qui garde sa valeur d'un appel à l'autre. Ici la fonction n'alloue qu'au premier appel.

```c
#include <stdio.h>                       // pour printf
#include <stdlib.h>                      // pour malloc et free
#include <string.h>                      // pour strcpy

// Renvoie toujours le même tampon, alloué au premier appel
static char *tampon_partage(void)
{
    static char *ptr;                    // vaut NULL au premier appel

    if (!ptr) {                          // vrai seulement si ptr vaut NULL
        ptr = malloc(16);                // réserve 16 octets
        if (!ptr)
            return NULL;                 // échec de malloc
        strcpy(ptr, "bonjour");          // remplit le tampon
    }
    return ptr;                          // la même adresse à chaque appel suivant
}

int main(void)
{
    char *a = tampon_partage();          // premier appel : allocation

    if (!a)
        return 1;
    printf("%s\n", a);                   // bonjour
    free(a);                             // bloc libéré, mais ptr garde son adresse
    char *b = tampon_partage();          // !ptr est faux : ancienne adresse renvoyée
    printf("%s\n", b);                   // lecture après libération
    return 0;
}
```

La dernière lecture est un *use-after-free* : sans outil, elle a affiché des caractères illisibles sur la machine d'essai, sans message d'erreur. Compilé avec `-fsanitize=address` (voir [les sanitizers](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=sanitizers-et-tests-d-allocation)), le programme s'arrête sur `heap-use-after-free`.

La correction : la libération passe par une fonction qui remet elle-même la variable à `NULL`. La variable sort pour cela de la fonction.

```c
#include <stdio.h>                       // pour printf
#include <stdlib.h>                      // pour malloc et free
#include <string.h>                      // pour strcpy

static char *g_tampon;                   // privée à ce fichier, NULL au départ

static char *tampon_partage(void)
{
    if (!g_tampon) {                     // pas de bloc en cours
        g_tampon = malloc(16);
        if (!g_tampon)
            return NULL;                 // échec de malloc
        strcpy(g_tampon, "bonjour");
    }
    return g_tampon;
}

static void tampon_liberer(void)
{
    free(g_tampon);                      // rend le bloc
    g_tampon = NULL;                     // le prochain appel réallouera
}

int main(void)
{
    char *a = tampon_partage();

    if (!a)
        return 1;
    printf("%s\n", a);                   // bonjour
    tampon_liberer();                    // a ne doit plus servir
    char *b = tampon_partage();          // nouveau bloc
    if (!b)
        return 1;
    printf("%s\n", b);                   // bonjour
    tampon_liberer();                    // dernier bloc libéré
    return 0;
}
```

## Comparer des pointeurs : l'adresse ou la valeur ?

Avec un pointeur, il y a deux choses distinctes à comparer, et confondre les deux est une source d'erreurs :

```c
int a = 5;  // stockee a l'adresse 0x1000
int b = 5;  // stockee a l'adresse 0x2000
int *p1 = &a;
int *p2 = &b;

p1 == p2    // faux : les adresses sont differentes
*p1 == *p2  // vrai : les valeurs pointees sont identiques
```

- `p1 == p2` compare les **adresses** : "ces deux pointeurs désignent-ils le même emplacement mémoire ?"
- `*p1 == *p2` compare les **valeurs pointées** : "le contenu est-il le même ?"

Deux pointeurs peuvent donc parfaitement contenir la même valeur sans être égaux, et inversement.

> Cette distinction (comparaison par **référence** ou par **valeur**) n'est pas propre au C, elle se retrouve dans la plupart des langages. En [Python](/?c=langages-de-programmation&s=python&p=python), `is` compare l'identité (l'équivalent de `p1 == p2`) et `==` compare la valeur (l'équivalent de `*p1 == *p2`) ; voir le chapitre [Variables](/?c=langages-de-programmation&s=python&p=variables) de [Python](/?c=langages-de-programmation&s=python&p=python). Comparer des chaînes en C illustre le même piège : `str1 == str2` compare deux adresses, pas deux textes : il faut `strcmp()`.

## `const` avec les pointeurs

Deux usages de `const` bien distincts, souvent confondus :

```c
const int *p1;       // p1 peut changer d'adresse, mais pas modifier la valeur pointée
int *const p2 = &x;  // p2 : adresse figée, valeur pointée modifiable
```

| Écriture | Ce qui est protégé |
|---|---|
| `const int *p` | La **valeur pointée** ne peut pas être modifiée via `p` |
| `int *const p` | Le **pointeur lui-même** ne peut plus être réassigné après initialisation |
| `const int *const p` | Ni l'un, ni l'autre |

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Déréférencer un pointeur non initialisé ou `NULL` | Comportement indéfini, souvent un plantage | Initialiser à `NULL` et tester |
| Confondre `p1 == p2` et `*p1 == *p2` | On compare des adresses au lieu des valeurs | Choisir ce qu'on veut comparer |
| Utiliser un pointeur après son `free()` (*dangling pointer*) | Lecture ou écriture dans un bloc rendu | Le remettre à `NULL` |
| Libérer l'adresse gardée par une variable `static` | L'appel suivant la croit valide | Libérer et remettre à `NULL` au même endroit |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Initialiser à `NULL` tout pointeur inutilisé et le tester avant déréférencement | Une adresse aléatoire ne se détecte pas |
| Ne passer l'adresse d'une variable à une fonction que si elle doit la modifier | La variable reste protégée sinon |
| Protéger avec `const` ce qui ne doit pas changer | Le compilateur refuse la modification |

## Ce qu'il faut retenir

Un pointeur stocke l'adresse mémoire d'une variable. `&` récupère une adresse, `*` déréférence (accède à la valeur pointée). Indexer un tableau (`tab[i]`) est strictement équivalent à `*(tab + i)`.

| Notation | Signification |
|---|---|
| `int *ptr` | Déclare un pointeur vers un `int` |
| `&variable` | Adresse mémoire de `variable` |
| `*ptr` | Valeur à l'adresse contenue dans `ptr` |
| `ptr + 1` | Adresse suivante, décalée de `sizeof(type)` octets |
| `NULL` | Pointeur qui ne pointe vers rien de valide |

Les pointeurs de pointeur, les pointeurs de fonction et `const` (sur la valeur pointée, sur le pointeur, ou les deux) complètent ces outils. Voir aussi [La gestion de la mémoire](/?c=langages&s=c&p=memoire) (`malloc`/`free`), qui s'appuie directement sur ces notions.
