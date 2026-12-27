---
order: 32
---

# API contre ABI et lecture d'un binaire

Un programme compilé ne relit jamais le code source : il suit des choix écrits dans ses **octets** (un octet est un groupe de 8 bits, chacun valant 0 ou 1). Ce chapitre montre ce que ces choix imposent quand une [bibliothèque](/?c=langages&s=c&p=bibliotheques) change, puis comment les lire dans un fichier compilé (un **binaire**).

Les commandes se tapent dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) Linux. Les sorties viennent d'une machine x86-64 (le processeur courant des PC) avec [GCC](https://gcc.gnu.org) : les adresses et certaines instructions peuvent différer chez vous.

## Deux contrats : l'API et l'ABI

Le chapitre des bibliothèques [présente API et ABI](/?c=langages&s=c&p=bibliotheques#api-et-abi-ce-qui-peut-casser-a-la-mise-a-jour). L'**API** est le contrat du **texte** C, écrit dans le [fichier d'en-tête](/?c=langages&s=c&p=headers) (`.h`). L'**ABI** est le contrat des **octets**, entre deux morceaux déjà compilés.

Prenons `int triple(int n);`. Un **registre** est une case de stockage nommée, à l'intérieur du processeur.

| Question | Réponse de l'API (le `.h`) | Réponse de l'ABI (les octets) |
|---|---|---|
| Comment désigner la fonction ? | Le nom `triple` | Le **symbole** `triple`, le nom enregistré dans le fichier compilé |
| Où passer l'argument ? | Entre les parenthèses | Dans le registre `edi` |
| Où lire le résultat ? | La valeur de l'expression `triple(14)` | Dans le registre `eax` |
| Qu'est-ce qu'un `int` ? | Un nombre entier | 4 octets |
| Où est un champ d'une [`struct`](/?c=langages&s=c&p=variables) ? | À son nom : `p.x` | À un nombre d'octets fixe depuis le début de la structure |

Les registres et les tailles de la colonne de droite sont ceux de Linux sur x86-64, fixés par un document appelé [psABI](https://gitlab.com/x86-psABIs/x86-64-ABI). Un autre système ou processeur en choisit d'autres.

## Échanger deux champs : un résultat faux, sans message

Une petite bibliothèque lit le champ `x` d'un point. Elle est **dynamique** (`.so`) : son code reste dans un fichier à part, chargé au lancement du programme.

```c
/* point.h, version 1 */
struct Point {
    int x;                              /* premier champ : octets 0 à 3 */
    int y;                              /* second champ : octets 4 à 7 */
};
int lire_x(const struct Point *p);      /* renvoie le champ x */
```

```c
/* point.c : la bibliothèque */
#include "point.h"                      /* reprend la structure */

int lire_x(const struct Point *p) { return p->x; }   /* p->x : champ x du point visé */
```

Le `*` indique que `p` est un [pointeur](/?c=langages&s=c&p=pointeurs) : il contient l'adresse (le numéro de case mémoire) du point.

```c
/* main.c : le programme */
#include <stdio.h>                               /* pour printf */
#include "point.h"

int main(void)
{
    struct Point p = { .x = 10, .y = 20 };       /* champs remplis par leur nom */

    printf("x = %d\n", lire_x(&p));              /* &p : l'adresse de p */
    return 0;                                    /* succès */
}
```

On construit, on lance, puis on note l'[empreinte](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage) du programme (un résumé de son contenu, qui change si un seul octet change).

```bash
gcc -Wall -Wextra -fPIC -shared point.c -o libpoint.so   # la bibliothèque, version 1
gcc -Wall -Wextra main.c -L. -lpoint -o prog             # le programme
LD_LIBRARY_PATH=. ./prog                                 # affiche : x = 10
sha256sum prog > empreinte.txt                           # note l'empreinte
```

`-Wall -Wextra` demande les avertissements ; les autres options sont expliquées dans [les bibliothèques](/?c=langages&s=c&p=bibliotheques#bibliotheque-dynamique-so-sous-linux-dll-sous-windows). La version 2 échange seulement l'ordre des deux champs.

```c
/* point.h, version 2 */
struct Point {
    int y;                              /* désormais aux octets 0 à 3 */
    int x;                              /* désormais aux octets 4 à 7 */
};
int lire_x(const struct Point *p);      /* prototype identique */
```

On refait **la bibliothèque seule**, puis, dans un second temps, le programme.

```bash
gcc -Wall -Wextra -fPIC -shared point.c -o libpoint.so   # la bibliothèque, version 2
LD_LIBRARY_PATH=. ./prog                                 # affiche : x = 20 (faux)
sha256sum -c empreinte.txt                               # prog: Réussi (inchangé)

gcc -Wall -Wextra main.c -L. -lpoint -o prog             # même main.c, nouveau point.h
LD_LIBRARY_PATH=. ./prog                                 # affiche : x = 10
```

Aucune de ces commandes n'affiche d'erreur ni d'avertissement. Les octets expliquent pourquoi : [`objdump`](https://sourceware.org/binutils/docs/binutils/objdump.html) (détaillé plus bas) montre les instructions que le programme contient, et [`grep`](/?c=langages&s=bash&p=traitement-de-texte) filtre les lignes.

```bash
# instructions de main qui rangent les deux valeurs (DWORD = 4 octets)
# le signe | envoie la sortie à grep, qui ne garde que les lignes contenant DWORD
objdump -M intel --disassemble=main prog | grep DWORD
```

```text
# programme compilé avec point.h version 1
    11a4:  c7 45 f0 0a 00 00 00   mov    DWORD PTR [rbp-0x10],0xa
    11ab:  c7 45 f4 14 00 00 00   mov    DWORD PTR [rbp-0xc],0x14

# programme recompilé avec point.h version 2
    11a4:  c7 45 f0 14 00 00 00   mov    DWORD PTR [rbp-0x10],0x14
    11ab:  c7 45 f4 0a 00 00 00   mov    DWORD PTR [rbp-0xc],0xa
```

`0x` annonce un nombre **hexadécimal** (en base 16, avec les chiffres `0` à `9` puis `a` à `f`) : `0xa` vaut 10 et `0x14` vaut 20. `[rbp-0x10]` désigne la case mémoire située 16 octets sous un repère (`rbp`) de la fonction, c'est-à-dire le début de `p`.

| Version des octets | À l'octet 0 de `p` | À l'octet 4 de `p` | La bibliothèque lit `x` |
|---|---|---|---|
| Programme v1, bibliothèque v1 | 10 | 20 | à l'octet 0 : 10, juste |
| Programme v1, bibliothèque v2 | 10 | 20 | à l'octet 4 : **20**, faux |
| Programme recompilé, bibliothèque v2 | 20 | 10 | à l'octet 4 : 10, juste |

Le `.h` ne sert pas qu'à vérifier le texte : il **change les octets écrits**. Voir aussi [l'alignement et le remplissage des structures](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire), qui décident eux aussi de la position des champs.

## Mettre à jour : `.so`, `.a` et numéro de version

Remplacer un `.so` par une version au **même contrat** change le résultat du programme sans toucher à son fichier : [l'essai complet](/?c=langages&s=c&p=bibliotheques#mettre-a-jour-une-bibliotheque-sans-recompiler-le-programme) le prouve avec une empreinte. Une bibliothèque **statique** (`.a`), elle, est copiée dans le programme. Elle protège le programme déjà construit, pas la construction suivante.

On repart de `point.h` version 1, et cette fois on garde le fichier objet `main.o` (le code de `main.c` compilé mais pas encore relié, produit par `gcc -c`).

```bash
# avec point.h en version 1
gcc -c main.c -o main.o                    # main.o a été compilé avec la version 1
gcc -c point.c -o point.o                  # la bibliothèque
ar rcs libpoint.a point.o                  # rangée dans une archive statique
gcc main.o libpoint.a -o prog_statique     # édition de liens : le code est copié
./prog_statique                            # affiche : x = 10

# on passe point.h en version 2 et on refait seulement la bibliothèque
gcc -c point.c -o point.o
ar rcs libpoint.a point.o
./prog_statique                            # affiche : x = 10 (sa copie est intacte)

gcc main.o libpoint.a -o prog_statique     # relie l'ANCIEN main.o au NOUVEAU .a
./prog_statique                            # affiche : x = 20 (faux)

gcc -c main.c -o main.o                    # recompile avec le nouveau point.h
gcc main.o libpoint.a -o prog_statique
./prog_statique                            # affiche : x = 10
```

L'**édition de liens** (la dernière étape de [la compilation](/?c=langages&s=c&p=compilation)) assemble des symboles, sans vérifier la disposition des structures. Un [makefile](/?c=langages&s=c&p=makefiles) doit donc recompiler les `.o` quand un `.h` change.

### Le numéro de version : `libx.so.N`

Par convention, le `N` de `libpoint.so.N` est un **numéro de version d'ABI** : on l'augmente quand l'ABI casse. L'option [`-soname`](https://sourceware.org/binutils/docs/ld/Options.html) écrit ce nom **dans** la bibliothèque, et le programme le recopie.

```bash
# -Wl,a,b transmet "a b" à l'éditeur de liens ; soname : nom officiel de la bibliothèque
gcc -fPIC -shared point.c -Wl,-soname,libpoint.so.1 -o libpoint.so.1
ln -sf libpoint.so.1 libpoint.so           # raccourci (lien) que -lpoint trouvera
gcc main.c -L. -lpoint -o prog
readelf -d prog | grep NEEDED              # les bibliothèques que prog réclame
```

```text
 0x0000000000000001 (NEEDED)             Bibliothèque partagée : [libpoint.so.1]
 0x0000000000000001 (NEEDED)             Bibliothèque partagée : [libc.so.6]
```

Une version incompatible s'installe alors sous le nom `libpoint.so.2`. L'ancien programme réclame toujours `libpoint.so.1` : sans ce fichier il refuse de démarrer, au lieu de calculer faux.

| Mise à jour | Programme non recompilé |
|---|---|
| `.so`, même ABI | Profite du nouveau code |
| `.so`, ABI cassée sous le même nom | Peut donner un résultat faux ou planter |
| `.so`, ABI cassée et numéro augmenté (ancien `.so` conservé) | Continue avec l'ancienne version |
| `.a`, quelle que soit la version | Inchangé : il porte sa copie |

## La cinquième étape : le chargement

[La compilation](/?c=langages&s=c&p=compilation) compte quatre étapes. Un programme lié à un `.so` en subit une cinquième **à chaque lancement** : le **chargeur dynamique** (un petit programme du système, [`ld.so`](https://man7.org/linux/man-pages/man8/ld.so.8.html)) cherche les bibliothèques réclamées et les place en mémoire.

```text
compilation (une fois)                        lancement (à chaque fois)
gcc main.c -Llib -ltriple -o prog             ./prog
        │                                        │
        ▼                                        ▼
   ld lit lib/libtriple.so        ──>    le chargeur lit NEEDED : libtriple.so
   et note le NOM dans prog              et le cherche (sans connaître -Llib)
```

La bibliothèque d'exemple :

```c
/* triple.h */
int triple(int n);                  /* renvoie 3 fois n */
```

```c
/* triple.c : la bibliothèque */
#include "triple.h"

int triple(int n)
{
    return n * 3;                   /* le triple de n */
}
```

```c
/* main.c : le programme */
#include <stdio.h>                  /* pour printf */
#include "triple.h"

int main(void)
{
    printf("%d\n", triple(14));     /* affiche : 42 */
    return 0;                       /* succès */
}
```

`-Llib` ne sert qu'à l'éditeur de liens (`ld`), pendant la compilation. Le programme ne garde que le **nom** de la bibliothèque, sans le dossier. La commande [`readelf -d`](https://sourceware.org/binutils/docs/binutils/readelf.html) affiche les informations destinées au chargeur.

```bash
mkdir -p lib                                        # dossier de la bibliothèque
gcc -fPIC -shared triple.c -o lib/libtriple.so      # la bibliothèque
gcc main.c -Llib -ltriple -o prog                   # réussit : ld a trouvé le fichier
readelf -d prog | grep NEEDED                       # le nom noté, sans "lib/"
./prog                                              # échoue : le fichier existe, pourtant
echo $?                                             # code de sortie du lancement : 127
ldd prog                                            # libtriple.so => not found
LD_LIBRARY_PATH=lib ./prog                          # affiche : 42
```

```text
# readelf
 0x0000000000000001 (NEEDED)             Bibliothèque partagée : [libtriple.so]
 0x0000000000000001 (NEEDED)             Bibliothèque partagée : [libc.so.6]

# ./prog (une seule ligne, coupée ici)
./prog: error while loading shared libraries: libtriple.so:
cannot open shared object file: No such file or directory

# ldd (extrait)
	libtriple.so => not found
```

Le **code de sortie** est [le nombre qu'un programme rend en se terminant](/?c=langages&s=c&p=exit-et-codes-de-retour). `LD_LIBRARY_PATH` est une [variable d'environnement](/?c=langages&s=bash&p=variables-denvironnement) qui ajoute des dossiers à ceux du système (`/lib`, `/usr/lib` et ceux déclarés dans sa configuration). Voir aussi [`ldd`](/?c=langages&s=c&p=bibliotheques#voir-les-bibliotheques-d-un-programme-ldd).

On peut aussi écrire un dossier de recherche dans le programme, avec l'option `-rpath`. `$ORIGIN` y désigne le dossier du programme lui-même ; le [shell](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) est le programme qui lit les commandes tapées.

```bash
# les apostrophes empêchent le shell de remplacer $ORIGIN
gcc main.c -Llib -ltriple -Wl,-rpath,'$ORIGIN/lib' -o prog2
./prog2                                             # affiche : 42, sans LD_LIBRARY_PATH
```

### Le début du message dit l'étape

Ce tableau complète [celui des erreurs de compilation et d'édition de liens](/?c=langages&s=c&p=compilation#erreurs-de-compilation-vs-erreurs-d-edition-de-liens). Une partie des messages est traduite selon la langue du système.

| Le message commence par ou contient | Étape | Cause fréquente |
|---|---|---|
| `a.c:1:10: fatal error: absent.h: Aucun fichier ou dossier de ce nom` | 1, [préprocesseur](/?c=langages&s=c&p=compilation#1-le-preprocesseur) | `.h` introuvable |
| `b.c:1:26: error: expected ‘;’ before ‘}’ token` | 2, compilation | Faute dans le texte C |
| `référence indéfinie vers « triple »` puis `ld returned 1 exit status` | 4, édition de liens | Fonction jamais fournie |
| `/usr/bin/ld : ne peut pas trouver -ltriple` | 4, édition de liens | Dossier `-L` manquant |
| `./prog: error while loading shared libraries: ... cannot open shared object file` | 5, chargement | `.so` non trouvé au lancement, même s'il existe |

Un début `fichier.c:ligne:colonne` vient du compilateur ou du préprocesseur, `/usr/bin/ld` de l'éditeur de liens, et `./nom_du_programme:` du chargeur.

## Lire un binaire : `nm`

[`nm`](https://sourceware.org/binutils/docs/binutils/nm.html) liste les symboles (noms de fonctions et de variables) d'un fichier compilé. Il dit ce que le fichier **contient** et ce qui **reste à relier**. Ses deux premières lettres, `T` et `U`, sont [présentées avec les bibliothèques](/?c=langages&s=c&p=bibliotheques#lire-ce-qu-une-bibliotheque-fournit-nm).

```bash
gcc -c triple.c -o triple.o                    # le fichier objet de la fonction
gcc -c main.c -o main.o                        # le fichier objet de l'appelant
nm triple.o                                    # ce que contient triple.o
nm main.o                                      # ce que contient main.o
gcc main.o triple.o -o prog_statique           # code de triple copié dans le programme
gcc main.o -Llib -ltriple -o prog_dynamique    # code de triple laissé dans le .so
# garde seulement les trois symboles qui nous intéressent
nm prog_statique | grep -E ' (main|triple|printf.*)$'
nm prog_dynamique | grep -E ' (main|triple|printf.*)$'
```

```text
# nm triple.o
0000000000000000 T triple

# nm main.o
0000000000000000 T main
                 U printf
                 U triple

# prog_statique
0000000000001149 T main
                 U printf@GLIBC_2.2.5
0000000000001178 T triple

# prog_dynamique
0000000000001169 T main
                 U printf@GLIBC_2.2.5
                 U triple
```

`U triple` chez l'appelant et `T triple` dans la bibliothèque : l'éditeur de liens apparie les deux. Le suffixe `@GLIBC_2.2.5` indique la version demandée à la bibliothèque C du système (la **libc**), où se trouve `printf`.

| Lettre | Le symbole est | Détail |
|---|---|---|
| `T` | une fonction définie ici | Son code est dans le fichier (section `.text`) |
| `U` | utilisé mais défini ailleurs | Reste à relier ou à charger |
| `D` | une variable globale avec une valeur | Section `.data` |
| `B` | une variable globale sans valeur (ou valant 0) | Section `.bss` |
| `R` | une constante globale | Section `.rodata`, en lecture seule |
| `d` | comme `D`, mais privé au fichier | Par exemple une variable `static` |

Une **section** est une partie nommée d'un fichier compilé, qui regroupe des octets de même nature. Une majuscule signale un symbole visible des autres fichiers, une minuscule (`t`, `d`, `b`, `r`) un symbole privé à son fichier.

## Relire le code machine : `objdump`

| Terme | Ce que c'est | Exemple |
|---|---|---|
| **Code machine** | Les octets que le processeur exécute | `01 c0` |
| **Assembleur** | Le texte lisible qui correspond à ces octets, une ligne par instruction | `add eax,eax` |
| **Instruction** | Un ordre élémentaire du processeur | Copier, additionner |

**Désassembler** (*disassemble*), c'est retrouver l'assembleur à partir des octets : `objdump -d` le fait. L'option `-M intel` choisit l'écriture Intel, où la destination vient en premier.

```bash
objdump -d -M intel triple.o      # désassemble les instructions de triple.o
```

```text
0000000000000000 <triple>:
   0:	f3 0f 1e fa          	endbr64
   4:	55                   	push   rbp
   5:	48 89 e5             	mov    rbp,rsp
   8:	89 7d fc             	mov    DWORD PTR [rbp-0x4],edi
   b:	8b 55 fc             	mov    edx,DWORD PTR [rbp-0x4]
   e:	89 d0                	mov    eax,edx
  10:	01 c0                	add    eax,eax
  12:	01 d0                	add    eax,edx
  14:	5d                   	pop    rbp
  15:	c3                   	ret
```

Les trois colonnes sont la position dans le fichier, le code machine, puis l'assembleur. La commande `gcc -S -masm=intel triple.c` écrit aussi l'assembleur, directement depuis le C, avant qu'il devienne des octets.

### Registres et cases de mémoire

| | Registre | Case de mémoire |
|---|---|---|
| Où | Dans le processeur | Dans la mémoire vive |
| Désigné par | Un nom (`edi`, `eax`, `edx`) | Un numéro, son **adresse** |
| Nombre | Quelques dizaines | Des milliards |

`edi`, `eax` et `edx` contiennent 4 octets. `rbp` et `rsp` en contiennent 8 : ils repèrent la zone de la [pile](/?c=securite&s=securite-offensive&p=bas-niveau-execution-dun-programme) (la mémoire de travail des appels de fonction) utilisée par la fonction.

### Suivre `triple(14)` instruction par instruction

Dans `main`, l'appel s'écrit `mov edi,0xe` (range 14 dans `edi`) puis `call` (saute dans `triple` en notant où revenir). Ensuite :

| Instruction | Ce qu'elle fait | `edi` | `edx` | `eax` |
|---|---|---|---|---|
| `endbr64` | Marque de protection [ajoutée par GCC](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html), sans effet sur le calcul | 14 | ? | ? |
| `push rbp` | Sauvegarde le repère de `main` | 14 | ? | ? |
| `mov rbp,rsp` | Pose le repère de `triple` | 14 | ? | ? |
| `mov DWORD PTR [rbp-0x4],edi` | Copie `n` en mémoire | 14 | ? | ? |
| `mov edx,DWORD PTR [rbp-0x4]` | Relit `n` dans `edx` | 14 | 14 | ? |
| `mov eax,edx` | Copie `edx` dans `eax` | 14 | 14 | 14 |
| `add eax,eax` | `eax` = `eax` + `eax` | 14 | 14 | 28 |
| `add eax,edx` | `eax` = `eax` + `edx` | 14 | 14 | **42** |
| `pop rbp` | Remet le repère de `main` | 14 | 14 | 42 |
| `ret` | Revient dans `main`, qui lit le résultat dans `eax` | 14 | 14 | 42 |

`?` désigne une valeur quelconque, laissée par le code précédent. Sans option d'optimisation (`-O0`, le [réglage par défaut](/?c=langages&s=c&p=compilation#les-niveaux-d-optimisation-o0-a-o3-os)), le compilateur a écrit `n * 3` comme `n + n + n`. Avec `gcc -O2 -c triple.c`, les mêmes trois additions tiennent en une instruction.

```text
   4:	8d 04 7f             	lea    eax,[rdi+rdi*2]
   7:	c3                   	ret
```

`lea` calcule `rdi + rdi*2` et range le résultat dans `eax` (`rdi` est le registre de 8 octets dont `edi` est la moitié basse). Pour aller plus loin : [les bases de la rétro-ingénierie](/?c=securite&s=securite-offensive&p=bases-retro-ingenierie).

## Quand une valeur existe

La valeur d'une variable peut être écrite dans le fichier compilé, ou fabriquée pendant l'exécution. Le critère est **l'endroit où vit la variable**, pas le mot `static` ou `const`.

```c
/* valeurs.c */
#define SEUIL 100                 /* remplacé à l'étape 1, n'est pas une variable */

int compteur = 5;                 /* globale avec valeur */
const int maximum = 7;            /* globale constante */
int total;                        /* globale sans valeur */

int suivant(void)
{
    static int appels = 9;        /* locale static : vit autant que le programme */
    const int pas = 3;            /* locale ordinaire, même const */

    appels += pas;                /* ajoute pas à appels */
    return appels + SEUIL;        /* le préprocesseur écrit ici : appels + 100 */
}
```

Une variable **globale** est déclarée hors de toute fonction, une **locale** à l'intérieur. Le [`static` d'une variable locale](/?c=langages&s=c&p=headers#static-sur-une-variable-locale-duree-de-vie-statique) la fait durer d'un appel à l'autre.

```bash
gcc -c valeurs.c -o valeurs.o                      # compile sans relier
nm valeurs.o                                       # les symboles et leur section
objdump -s -j .data -j .rodata valeurs.o           # -s : les octets ; -j : quelle section
```

```text
# nm
0000000000000004 d appels.0
0000000000000000 D compteur
0000000000000000 R maximum
0000000000000000 T suivant
0000000000000000 B total

# objdump -s
Contenu de la section .data :
 0000 05000000 09000000                    ........        
Contenu de la section .rodata :
 0000 07000000                             ....            
```

`05000000` est le nombre 5 sur 4 octets, [octet de poids faible en premier](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire#l-ordre-des-octets-endianness) ; `09000000` est 9. Le suffixe de `appels.0` est ajouté par le compilateur. `pas` et `SEUIL` n'apparaissent dans aucune liste : on les retrouve dans les instructions.

```bash
# garde les lignes finissant ($) par les valeurs 3 (0x3) ou (|) 100 (0x64)
objdump -d -M intel valeurs.o | grep -E '0x3$|0x64$'
```

```text
   8:	c7 45 fc 03 00 00 00 	mov    DWORD PTR [rbp-0x4],0x3
  26:	83 c0 64             	add    eax,0x64
```

| Écriture | Où vit la valeur | Quand existe-t-elle ? | `nm` |
|---|---|---|---|
| Globale ou `static` avec valeur constante | `.data`, octets écrits dans le fichier | Dès la compilation | `D` ou `d` |
| `const` globale | `.rodata`, lecture seule | Dès la compilation | `R` |
| Globale ou `static` sans valeur | `.bss`, remise à zéro au lancement | Au lancement | `B` ou `b` |
| Locale, même `const` | Pile ou registre | Quand le programme exécute la ligne | absente |
| `#define` | Nulle part comme variable : texte remplacé | À l'étape 1 | absent |

Pour `.bss`, le fichier ne note que la **taille**. Un tableau d'un million d'`int` le montre.

```bash
printf 'int gros[1000000];\n' > a.c          # sans valeur : .bss
printf 'int gros[1000000] = {1};\n' > b.c    # avec valeur : .data
gcc -c a.c && gcc -c b.c                     # compile les deux (&& : si le premier réussit)
wc -c a.o b.o                                # taille de chaque fichier, en octets
```

```text
    960 a.o
4000960 b.o
4001920 total
```

### Pourquoi `static int s = atoi("5");` est refusé

[`atoi`](/?c=langages&s=c&p=variables#convertir-une-chaine-en-nombre-atof-atoi) convertit un texte en nombre, mais seulement quand le programme l'exécute. Or la valeur d'une `static` doit être écrite dans le fichier, donc connue à la compilation.

```c
/* refus.c */
#include <stdlib.h>              /* annonce atoi */

static int s = atoi("5");        /* refusé : appel de fonction */

int main(void)
{
    return s;
}
```

```text
$ gcc refus.c
refus.c:4:16: error: initializer element is not constant
    4 | static int s = atoi("5");        /* refusé : appel de fonction */
      |                ^~~~
```

Dans une fonction, `int s = atoi("5");` (sans `static`) est accepté : la locale est calculée à l'exécution.

### Le code d'une fonction de la libc n'est pas dans votre programme

L'étape 1 ne recopie de `stdlib.h` que le **prototype** d'`atoi` (la ligne qui annonce son nom et ses types). Son code est dans la bibliothèque C, `libc.so.6`.

```c
/* nombre.c */
#include <stdlib.h>                                  /* prototype d'atoi */

int main(int argc, char **argv)                      /* arguments de la ligne de commande */
{
    return argc > 1 ? atoi(argv[1]) : 0;             /* convertit l'argument s'il existe */
}
```

```bash
gcc -E nombre.c | grep 'int atoi'                    # ce que l'étape 1 a recopié
gcc nombre.c -o nombre                               # construit le programme
nm nombre | grep atoi                                # U : le code est ailleurs
nm -D /lib/x86_64-linux-gnu/libc.so.6 | grep ' atoi@'   # T : il est dans la libc
```

```text
extern int atoi (const char *__nptr)
                 U atoi@GLIBC_2.2.5
0000000000046690 T atoi@@GLIBC_2.2.5
```

`extern` signale un nom défini ailleurs. Voilà pourquoi la commande « aller à la définition » d'un éditeur de code s'arrête au prototype de `stdlib.h` quand seuls la bibliothèque compilée et ses `.h` sont installés.

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Croire qu'un programme qui se lance est compatible | Champs déplacés : résultat faux sans message | Recompiler, ou changer le numéro du `soname` |
| Relier un vieux `.o` à un `.a` plus récent | ABI cassée malgré le lien statique | Recompiler tous les `.o` après un changement de `.h` |
| Croire que `-L` vaut au lancement | `cannot open shared object file` | `LD_LIBRARY_PATH`, `-rpath` ou installation système |
| Mettre `LD_LIBRARY_PATH` en permanence | Une bibliothèque du même nom prend la place de la bonne dans tous les programmes | La limiter à une commande |
| Confondre `U` et « manquant » | Fausse alerte sur un programme dynamique | `U` se résout au chargement ; contrôler avec `ldd` |
| Initialiser une `static` par un appel de fonction | Erreur `initializer element is not constant` | Affecter dans une fonction |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Ajouter les nouveaux champs en fin de structure publique | Les anciens gardent leur position (la taille change tout de même) |
| Ne montrer que le type, sans les champs, dans le `.h` (type **opaque** : `struct Point;`) | Le programme ne dépend plus de la disposition |
| Augmenter le `N` de `libx.so.N` quand l'ABI casse | L'ancien programme ne charge pas la nouvelle version |
| Lire le début d'un message d'erreur avant de corriger | Il désigne l'étape fautive |
| Contrôler avec `nm` et `readelf -d` | Ils disent ce que le fichier contient et réclame |

## Ce qu'il faut retenir

| Notion | À savoir |
|---|---|
| API | Contrat du texte C : noms et types du `.h` |
| ABI | Contrat des octets : registres, tailles, positions des champs, symboles |
| Chargement | Le programme ne garde que le nom de la bibliothèque (`NEEDED`) ; le chargeur la cherche |
| `nm` | `T` défini, `U` ailleurs, `D` `.data`, `B` `.bss`, `R` `.rodata` |
| `objdump -d -M intel` | Relit le code machine en assembleur |
| `eax` et `edi` | Sur Linux x86-64 : résultat, et premier argument entier |
| Valeurs | Globales et `static` : préparées dans le fichier ; locales : calculées à l'exécution |
