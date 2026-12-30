---
order: 13
---

# Les bibliothèques

Une **bibliothèque** (*library*) regroupe des fonctions déjà compilées, réutilisables par n'importe quel programme sans en recompiler le code source : c'est ainsi que fonctionne par exemple la bibliothèque standard C (`printf`, `malloc`...). Il existe deux façons de lier une bibliothèque à un programme : statiquement, ou dynamiquement.

Les commandes de ce chapitre se tapent dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) Linux.

## Une bibliothèque de plusieurs fichiers source

Notre bibliothèque d'exemple, `calculs`, tient en deux fichiers source. Un [header](/?c=langages&s=c&p=headers) annonce ses fonctions, et un programme `main.c` les utilise.

```c
/* calculs.h : annonce les fonctions de la bibliothèque */
int doubler(int n);                 /* renvoie 2 fois n */
int tripler(int n);                 /* renvoie 3 fois n */
```

```c
/* double.c : premier fichier de la bibliothèque */
#include "calculs.h"                /* reprend les annonces */

int doubler(int n) { return 2 * n; }
```

```c
/* triple.c : second fichier de la bibliothèque */
#include "calculs.h"                /* reprend les annonces */

int tripler(int n) { return 3 * n; }
```

```c
/* main.c : le programme qui utilise la bibliothèque */
#include <stdio.h>                  /* pour printf */
#include "calculs.h"                /* annonces de la bibliothèque */

int main(void)
{
    printf("%d %d\n", doubler(7), tripler(7));   /* affiche : 14 21 */
    return 0;                                    /* succès */
}
```

La règle est la même pour les deux sortes de bibliothèques : chaque `.c` est [compilé](/?c=langages&s=c&p=compilation) en un **fichier objet** (`.o`, du code machine pas encore relié en programme), puis **tous** les `.o` sont donnés à l'outil qui fabrique la bibliothèque.

```text
double.c ──> double.o ──┐
                        ├──> bibliothèque (.a ou .so) ──┐
triple.c ──> triple.o ──┘                               ├──> programme
main.c ─────────────────────────────────────────────────┘
```

## Bibliothèque statique (`.a`)

Le code de la bibliothèque est **copié directement** dans l'**exécutable** final (le fichier du programme qu'on peut lancer), au moment de [l'édition de liens](/?c=langages&s=c&p=compilation).

```bash
mkdir -p obj lib                         # crée les dossiers des .o et des bibliothèques

# 1. compiler chaque fichier source en .o
gcc -c double.c -o obj/double.o          # -c : s'arrête au fichier objet
gcc -c triple.c -o obj/triple.o

# 2. regrouper tous les .o dans une archive statique
ar rcs lib/libcalculs.a obj/double.o obj/triple.o

# 3. lier le programme à cette bibliothèque
gcc main.c lib/libcalculs.a -o programme_statique

./programme_statique                     # affiche : 14 21
```

[`ar`](https://sourceware.org/binutils/docs/binutils/ar.html) (*archiver*) assemble un ou plusieurs fichiers `.o` en une seule **archive** `.a` (un fichier qui en contient d'autres). Les lettres `rcs` sont ses réglages :

| Lettre | Effet |
|---|---|
| `r` | Ajoute les `.o` à l'archive, ou remplace ceux qui portent déjà le même nom |
| `c` | Crée l'archive sans afficher le message `ar: creating ...` |
| `s` | Écrit l'**index des symboles** : la liste qui dit quel `.o` contient quelle fonction (un **symbole** est le nom d'une fonction ou d'une variable globale dans un fichier compilé). La version GNU d'`ar`, celle de Linux, l'écrit aussi sans cette lettre |

Un `.o` oublié dans la commande `ar` manque à la bibliothèque : le programme qui appelle ses fonctions ne peut pas être construit. Avec seulement `double.o` dans l'archive, `gcc` s'arrête sur ``undefined reference to `tripler'`` (référence à `tripler` non définie).

| Avantage | Inconvénient |
|---|---|
| Exécutable autonome : la bibliothèque n'a pas à être installée à côté | Taille de l'exécutable plus grande |
| Pas de risque qu'une version différente de la bibliothèque casse le programme plus tard | Une mise à jour de la bibliothèque impose de recompiler le programme |

## Bibliothèque dynamique (`.so` sous Linux, `.dll` sous Windows)

Le code de la bibliothèque reste dans un fichier **séparé**, chargé en mémoire au lancement du programme (ou même pendant son exécution). Plusieurs programmes peuvent alors partager une seule copie de la bibliothèque en mémoire. On l'appelle aussi **bibliothèque partagée** (*shared object*, d'où `.so`).

```bash
# 1. compiler chaque source en code déplaçable, sous un nom différent
gcc -fPIC -c double.c -o obj/double.pic.o
gcc -fPIC -c triple.c -o obj/triple.pic.o

# 2. regrouper tous les .o dans une bibliothèque partagée
gcc -shared obj/double.pic.o obj/triple.pic.o -o lib/libcalculs.so

# 3. lier le programme : -L dit où chercher, -l dit quoi chercher
gcc main.c -Llib -lcalculs -o programme_dynamique

# 4. au lancement, dire au système où trouver libcalculs.so
LD_LIBRARY_PATH=lib ./programme_dynamique    # affiche : 14 21
```

| Élément | Rôle |
|---|---|
| `-fPIC` (*Position Independent Code*) | Génère du code capable de fonctionner quelle que soit l'adresse mémoire où il est chargé : nécessaire pour une bibliothèque partagée, chargée à un endroit différent selon le programme |
| `-shared` | Demande à [`gcc`](https://gcc.gnu.org) une bibliothèque partagée au lieu d'un programme |
| `-Llib` | Cherche aussi les bibliothèques dans le dossier `lib` (`-L.` désigne le dossier courant) |
| `-lcalculs` | Lie la bibliothèque `calculs` : le préfixe `lib` et le suffixe (`.so` ou `.a`) sont sous-entendus |
| `LD_LIBRARY_PATH=lib` | [Variable d'environnement](/?c=langages&s=bash&p=variables-denvironnement) qui ajoute le dossier `lib` à ceux fouillés au lancement, ici pour cette seule commande |

Les `.o` de la version statique sont compilés sans `-fPIC`, ceux de la version partagée avec : ils portent des noms différents (`double.o` et `double.pic.o`). Avec le même nom, l'un écraserait l'autre. Dans un [makefile](/?c=langages&s=c&p=makefiles), deux règles écriraient alors le même fichier, et `make -j` (plusieurs commandes en parallèle) pourrait les lancer en même temps.

Sans `LD_LIBRARY_PATH` (ou une installation dans un répertoire système standard comme `/usr/lib`), le système ne sait pas où chercher `libcalculs.so` au lancement, et le programme refuse de démarrer :

```text
./programme_dynamique: error while loading shared libraries: libcalculs.so:
cannot open shared object file: No such file or directory
```

| Avantage | Inconvénient |
|---|---|
| Exécutable plus léger | Dépendance externe : la bibliothèque doit être présente sur la machine qui exécute le programme |
| Une bibliothèque partagée par plusieurs programmes économise de la mémoire | Une mise à jour incompatible de la bibliothèque peut casser un programme sans recompilation |

## `-l` quand le `.a` et le `.so` existent tous les deux

`-lcalculs` ne désigne pas forcément le `.a`. L'éditeur de liens parcourt les dossiers de `-L` dans l'ordre, et s'arrête au premier qui contient la bibliothèque : il y prend `libcalculs.so` s'il existe, sinon `libcalculs.a`.

| Commande (les deux fichiers sont dans `lib`) | Version liée |
|---|---|
| `gcc main.c -Llib -lcalculs -o programme` | La partagée (`.so`) : le programme dépend d'elle à chaque lancement |
| `gcc main.c lib/libcalculs.a -o programme` | La statique (`.a`) : pour l'obtenir, on donne le **chemin du fichier** à la place de `-l` |

## Voir les bibliothèques d'un programme : `ldd`

Au lancement, un petit programme du système, le **chargeur dynamique** (*dynamic loader*), cherche les bibliothèques partagées dont l'exécutable a besoin et les place en mémoire. La commande [`ldd`](https://man7.org/linux/man-pages/man1/ldd.1.html) affiche cette liste et le fichier trouvé pour chacune.

```bash
ldd programme_dynamique                     # sans indication de dossier
LD_LIBRARY_PATH=lib ldd programme_dynamique # avec le dossier lib
ldd programme_statique                      # la version liée au .a
```

```text
# 1re commande : la bibliothèque est introuvable
libcalculs.so => not found
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)

# 2e commande : elle est trouvée dans lib
libcalculs.so => lib/libcalculs.so (0x...)
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)

# 3e commande : libcalculs n'apparaît pas, son code est dans le programme
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)
```

Ce sont des extraits : `ldd` ajoute deux lignes (`linux-vdso`, fourni par le noyau, et `ld-linux`, le chargeur lui-même). `libc.so.6` est la bibliothèque standard C, et `0x...` remplace une adresse mémoire qui change d'un lancement à l'autre.

## Lire ce qu'une bibliothèque fournit : `nm`

[`nm`](https://sourceware.org/binutils/docs/binutils/nm.html) liste les symboles d'un fichier compilé. C'est un contrôle indépendant du programme qui utilise la bibliothèque.

```bash
nm lib/libcalculs.a        # symboles de chaque .o de l'archive
nm -D lib/libcalculs.so    # -D : symboles que la bibliothèque partagée met à disposition
```

```text
# nm lib/libcalculs.a
double.o:                  # un bloc par .o de l'archive
0000000000000000 T doubler

triple.o:
0000000000000000 T tripler

# nm -D lib/libcalculs.so (extrait)
00000000000010f9 T doubler
000000000000110b T tripler
```

| Élément | Signification |
|---|---|
| Première colonne | Position de la fonction dans le fichier (elle varie selon la machine) |
| `T` | Fonction **définie** ici : son code est dans le fichier |
| `U` (*undefined*) | Fonction utilisée mais définie ailleurs : `nm programme_dynamique` montre `U doubler`, `nm programme_statique` montre `T doubler` |
| `w` | Lignes ajoutées par `gcc` dans la sortie de `nm -D` : à ignorer ici |

## Mettre à jour une bibliothèque sans recompiler le programme

Essai : une fonction `version()` renvoie 1. On construit les deux bibliothèques et les deux programmes, puis on ne refait **que les bibliothèques** avec la version 2. Une **empreinte** (un résumé de taille fixe calculé à partir du contenu d'un fichier, voir [le hachage](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage)) prouve que les programmes n'ont pas changé.

```c
/* version.c : la bibliothèque, en version 1 */
int version(void) { return 1; }
```

```c
/* affiche.c : le programme qui interroge la bibliothèque */
#include <stdio.h>                              /* pour printf */

int version(void);                              /* annonce la fonction */

int main(void)
{
    printf("version %d\n", version());          /* affiche la version vue */
    return 0;                                   /* succès */
}
```

```bash
# construit les deux bibliothèques en version 1
gcc -c version.c -o version.o
ar rcs libversion.a version.o
gcc -fPIC -c version.c -o version.pic.o
gcc -shared version.pic.o -o libversion.so

# construit les deux programmes
gcc affiche.c libversion.a -o affiche_statique
gcc affiche.c -L. -lversion -o affiche_dynamique

# note l'empreinte des deux programmes
sha256sum affiche_statique affiche_dynamique > empreintes.txt

# passe la source en version 2 (sed remplace du texte dans le fichier)
sed -i 's/return 1/return 2/' version.c

# refait seulement les bibliothèques
gcc -c version.c -o version.o
ar rcs libversion.a version.o
gcc -fPIC -c version.c -o version.pic.o
gcc -shared version.pic.o -o libversion.so

sha256sum -c empreintes.txt                # OK pour les deux programmes
./affiche_statique                         # affiche : version 1
LD_LIBRARY_PATH=. ./affiche_dynamique      # affiche : version 2
```

[`sha256sum`](https://www.gnu.org/software/coreutils/manual/html_node/sha2-utilities.html) calcule l'empreinte, et `-c` la recompare ; [`sed`](/?c=langages&s=bash&p=traitement-de-texte) modifie la source. Les deux programmes sont restés identiques, octet pour octet. Le statique porte sa copie de l'ancienne fonction ; le dynamique lit la nouvelle dans le `.so`.

## API et ABI : ce qui peut casser à la mise à jour

| Sigle | Ce qu'il désigne | Exemples |
|---|---|---|
| **API** (*Application Programming Interface*, interface de programmation) | Ce que promet le **code source** | Noms des fonctions, types des paramètres, noms des champs |
| **ABI** (*Application Binary Interface*, interface binaire) | Ce que suppose le **binaire compilé** | Position de chaque champ d'une [structure](/?c=langages&s=c&p=variables) (en octets depuis son début), tailles des types, **convention d'appel** (la règle qui dit où placer les arguments et le résultat, notamment dans quels [registres](/?c=securite&s=securite-offensive&p=bas-niveau-execution-dun-programme) du processeur) |

Exemple : une bibliothèque `rectangle` renvoie la largeur d'un rectangle.

```c
/* rectangle.h, version 1 */
struct Rectangle {
    int largeur;                                /* au début de la structure */
    int hauteur;                                /* juste après */
};
int largeur_de(const struct Rectangle *r);      /* renvoie la largeur */
```

```c
/* rectangle.c : la bibliothèque */
#include "rectangle.h"

int largeur_de(const struct Rectangle *r) { return r->largeur; }
```

```c
/* plan.c : le programme */
#include <stdio.h>                              /* pour printf */
#include "rectangle.h"

int main(void)
{
    /* chaque champ est rempli par son nom : 7 en largeur, 3 en hauteur */
    struct Rectangle r = { .largeur = 7, .hauteur = 3 };

    printf("largeur : %d\n", largeur_de(&r));   /* demande à la bibliothèque */
    return 0;                                   /* succès */
}
```

La version 2 ajoute un champ `marge` avant `largeur` dans `rectangle.h`. On ne reconstruit que la bibliothèque :

```bash
gcc -shared -fPIC rectangle.c -o librectangle.so     # bibliothèque, version 1
# -Wall -Wextra : active les avertissements
gcc -Wall -Wextra plan.c -L. -lrectangle -o plan     # programme
LD_LIBRARY_PATH=. ./plan                             # affiche : largeur : 7

# ajoute "int marge;" sur une ligne avant "int largeur;" dans le header
sed -i 's/^    int largeur;/    int marge;\n    int largeur;/' rectangle.h

gcc -Wall -Wextra -shared -fPIC rectangle.c -o librectangle.so   # version 2
LD_LIBRARY_PATH=. ./plan                             # affiche : largeur : 3
```

Le programme a rangé la largeur au début de la structure ; la nouvelle bibliothèque la cherche 4 octets plus loin (la taille de `marge`), là où il a rangé la hauteur. L'API n'a pas cassé : `plan.c` recompilé affiche de nouveau 7. L'ABI a cassé : le programme non recompilé donne un résultat faux, **sans aucune erreur** ni avertissement.

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Oublier `LD_LIBRARY_PATH` (ou une installation système) | Le programme refuse de démarrer, ne trouvant pas la bibliothèque dynamique | Vérifier avec `ldd` |
| Croire que `-lcalculs` prend le `.a` | Le programme dépend du `.so` s'il est dans le même dossier | Donner le chemin du `.a` |
| Oublier un `.o` dans `ar` ou `gcc -shared` | Une fonction manque (`undefined reference`) | Donner tous les `.o`, contrôler avec `nm` |
| Même nom de `.o` avec et sans `-fPIC` | L'un écrase l'autre | `double.o` et `double.pic.o` |
| Ajouter un champ à une structure publique d'un `.so` | Résultats faux dans les programmes non recompilés, sans message | Recompiler les programmes qui l'utilisent |
| Lancer `ldd` sur un exécutable d'origine douteuse | Selon le [manuel de `ldd`](https://man7.org/linux/man-pages/man1/ldd.1.html), du code de ce fichier peut être exécuté | `objdump -p fichier \| grep NEEDED` ([`objdump`](https://sourceware.org/binutils/docs/binutils/objdump.html) affiche le contenu d'un binaire, [`grep`](/?c=langages&s=bash&p=traitement-de-texte) garde les lignes des bibliothèques demandées) |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Choisir statique pour un exécutable autonome sans dépendance à gérer | Rien à installer à côté du programme |
| Choisir dynamique quand plusieurs programmes partagent la même bibliothèque | Économise la mémoire et la taille des exécutables |
| Contrôler la bibliothèque avec `nm`, le programme avec `ldd` | On voit ce qui est fourni et ce qui est demandé |
| Après un changement de structure ou de signature (types des paramètres et du résultat), recompiler tout ce qui utilise la bibliothèque | L'ABI a pu changer sans que rien ne le signale |

## Ce qu'il faut retenir

| | Statique (`.a`) | Dynamique (`.so`) |
|---|---|---|
| Copiée dans l'exécutable ? | Oui | Non (chargée séparément, et partageable entre programmes) |
| Quand est-elle liée ? | À la compilation (édition de liens) | Au lancement du programme (ou pendant son exécution) |
| Mise à jour de la bibliothèque | Nécessite de recompiler le programme | Le programme profite de la mise à jour sans recompilation, si l'ABI ne change pas |
| Fabrication | `gcc -c`, puis `ar rcs` | `gcc -fPIC -c`, puis `gcc -shared` |

Pour lier : `-L` indique le dossier, `-l` le nom de la bibliothèque. `ldd` liste les bibliothèques partagées d'un programme, `nm` les symboles d'un fichier compilé. L'API est la promesse du code source, l'ABI celle du binaire.
