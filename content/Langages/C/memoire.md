---
order: 9
---

# La gestion de la mémoire

Contrairement à des langages comme [PHP](/?c=langages-de-programmation&s=php&p=php) ou [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), qui gèrent automatiquement la mémoire via un ramasse-miettes (*garbage collector*), le C laisse au développeur la responsabilité complète d'allouer et de libérer la mémoire dont son programme a besoin. C'est ce qui permet des performances élevées et un contrôle fin des ressources, au prix d'une vigilance de tous les instants.

## Stack (pile) et Heap (tas)

Un programme C dispose de deux zones mémoire principales pour ses données :

| | Stack | Heap |
|---|---|---|
| Gestion | Automatique (variables locales) | Manuelle (`malloc`/`free`) |
| Durée de vie | Le temps du bloc/de la fonction courante | Jusqu'au `free()` explicite |
| Taille | Limitée, fixée au démarrage du programme | Limitée par la RAM/swap disponible |
| Vitesse | Très rapide (simple déplacement d'un pointeur) | Plus lente (recherche d'un emplacement libre) |

```c
void exemple(void)
{
    // sur la stack, libéré automatiquement à la fin de la fonction
    int x = 5;
    int *p = malloc(sizeof(int));  // sur le heap, reste alloué jusqu'à free(p)
    *p = 5;
    free(p);
}
```

## Les zones d'un processus

Un [processus](/?c=langages&s=c&p=processus) est un programme en cours d'exécution. Sa mémoire ne se limite pas à la pile et au tas : elle est découpée en **zones**, chacune avec des **droits** (ce que le processeur accepte d'y faire : lire, écrire, exécuter les octets comme des instructions).

| Zone | Ce qu'on y range | Durée de vie | Droits |
|---|---|---|---|
| Code (`.text`) | Les instructions compilées des fonctions | Tout le programme | Lire, exécuter |
| Lecture seule (`.rodata`) | Les textes littéraux (`"chat"`), les globales `const` | Tout le programme | Lire |
| `data` | Les globales et `static` avec une valeur de départ non nulle | Tout le programme | Lire, écrire |
| `bss` | Les globales et `static` sans valeur, ou valant 0 : mises à zéro au lancement | Tout le programme | Lire, écrire |
| Tas | Les blocs de `malloc` | De `malloc` à `free` | Lire, écrire |
| Pile | Les variables locales et les paramètres | Jusqu'à la fin du bloc ou de la fonction | Lire, écrire |

Une variable **globale** est déclarée hors de toute fonction. Une locale [`static`](/?c=langages&s=c&p=headers#static-sur-une-variable-locale-duree-de-vie-statique) garde sa valeur d'un appel à l'autre. Le programme suivant place un élément dans chaque zone.

```c
#include <stdio.h>                         // pour printf
#include <stdlib.h>                        // pour malloc et free

int compteur = 5;                          // globale avec valeur : data
int total;                                 // globale sans valeur : bss
const int maximum = 7;                     // globale constante : lecture seule

int main(void)                             // les instructions de main : code
{
    static int appels;                     // static sans valeur : bss
    static int depart = 9;                 // static avec valeur : data
    int locale = 3;                        // pile
    const char *texte = "chat";            // le pointeur : pile ; "chat" : lecture seule
    char copie[] = "chat";                 // pile : les 5 octets y sont recopiés
    int *bloc = malloc(sizeof *bloc);      // le pointeur : pile ; l'int visé : tas

    if (!bloc)                             // malloc a échoué
        return 1;
    *bloc = compteur + total + maximum + appels + depart + locale;
    printf("%s %s %d\n", texte, copie, *bloc);  // chat chat 24
    free(bloc);                            // fin de vie du bloc du tas
    return 0;                              // succès
}
```

Ce que le fichier compilé contient déjà, et ce qui n'est fabriqué qu'à l'exécution, est détaillé dans [quand une valeur existe](/?c=langages&s=c&p=api-abi-et-lecture-d-un-binaire#quand-une-valeur-existe).

### Modifier un texte littéral plante

`char copie[] = "chat"` crée un tableau à vous, sur la pile. `char *s = "chat"` ne copie rien : `s` désigne le texte rangé en zone de lecture seule.

```c
#include <stdio.h>                         // pour printf et fflush

int main(void)
{
    char *litteral = "chat";               // adresse du texte en lecture seule
    char copie[] = "chat";                 // copie modifiable sur la pile

    copie[0] = 'r';                        // autorisé
    printf("%s\n", copie);                 // rhat
    fflush(stdout);                        // affiche tout de suite, avant le plantage
    litteral[0] = 'r';                     // écriture interdite : le programme est arrêté
    printf("%s\n", litteral);              // jamais atteint
    return 0;                              // jamais atteint
}
```

`gcc -Wall -Wextra` ne dit rien, et l'exécution s'arrête avec une erreur `Segmentation fault` (accès à la mémoire refusé). Déclarer `const char *litteral` transforme ce plantage en erreur de compilation.

## Les tableaux à taille variable (VLA)

Un VLA (*Variable-Length Array*, tableau à taille variable, [C99](https://en.wikipedia.org/wiki/C99)) est un tableau déclaré comme une variable locale classique (`int tab[n];`), mais dont la taille `n` est une expression connue seulement à l'exécution, pas une constante fixée à la compilation. Contrairement à `malloc()` vu plus bas, il reste sur la stack : pas de `free()` à faire, sa mémoire est libérée automatiquement à la fin du bloc qui le contient.

```c
void exemple(int n)
{
    int tab[n]; // taille décidée au moment de l'appel, pas à la compilation

    for (int i = 0; i < n; i++)
        tab[i] = i;
} // tab disparaît ici, comme toute variable locale -- aucun free() nécessaire
```

### Piège n°1 : l'ordre des paramètres

Quand un VLA est un paramètre de fonction, sa taille (`n`) doit être déclarée **avant** lui dans la liste des paramètres :

```c
void construire(int n, int tab[n]); // correct : n existe déjà quand tab est déclaré
void construire(int tab[n], int n); // erreur de compilation : n inconnu à cet endroit
```

Le compilateur lit les paramètres de gauche à droite : au moment où il doit calculer la taille de `tab`, `n` doit déjà avoir été vu.

### Piège n°2 : `T (*)[n]` n'est pas `T **`

Un VLA à deux dimensions passé en paramètre, comme `uint16_t mask[n][n]`, ne se convertit **pas** en un simple pointeur vers un pointeur (`uint16_t **`). Il se convertit en pointeur vers un tableau de `n` éléments : `uint16_t (*)[n]`.

| | `T (*)[n]` (VLA en paramètre) | `T **` (tableau de pointeurs) |
|---|---|---|
| Mémoire | Un seul bloc contigu de `n * n` éléments | `n` blocs séparés, chacun alloué indépendamment |
| Déclaration | `void f(int n, T tab[n][n])` | `void f(T **tab)` |
| Accès `tab[i][j]` | Calcul d'offset dans le bloc unique | Déréférencement de `tab[i]`, puis accès dans son propre bloc |

Confondre les deux types donne une erreur de compilation explicite (`conflicting types`, ou `makes pointer from integer without a cast`) : le compilateur refuse de passer un `T **` là où un `T (*)[n]` est attendu, et inversement.

### Autres limites à connaître

| Limite | Détail |
|---|---|
| Pas de vérification d'échec | Contrairement à `malloc()` (voir plus bas), un VLA trop grand ne renvoie pas `NULL` : il provoque un débordement de pile, comportement indéfini, sans avertissement |
| Taille figée après déclaration | Contrairement à `realloc()` (voir plus bas), un VLA ne peut pas être agrandi une fois déclaré |
| Disponibilité | Rendue optionnelle par [C11](https://en.wikipedia.org/wiki/C11_(C_standard_revision)) : un compilateur strictement conforme peut refuser de les supporter (macro `__STDC_NO_VLA__` à vérifier) |

Voir aussi [Les pointeurs](/?c=langages-de-programmation&s=c&p=pointeurs), dont la compréhension est un prérequis à celui-ci.

## Allouer de la mémoire dynamiquement

`malloc()` réserve un bloc de mémoire brut sur le heap, dont la taille est exprimée en octets :

```c
int *tab = malloc(5 * sizeof(int)); // réserve la place pour 5 entiers

if (tab == NULL) {
    // malloc a échoué (mémoire insuffisante) -> tab vaut NULL, à toujours vérifier
    return;
}

for (int i = 0; i < 5; i++) {
    tab[i] = i * 10;
}
```

> **Note :** `malloc()` ne **réinitialise pas** la mémoire allouée : elle peut contenir n'importe quelle valeur résiduelle ("garbage"). `calloc(nombre, taille)` fait la même chose que `malloc(nombre * taille)`, mais met en plus tous les octets à zéro.

```c
int *tab = calloc(5, sizeof(int)); // 5 entiers, tous initialisés à 0
```

## Redimensionner un bloc : `realloc()`

```c
int *tab = malloc(3 * sizeof(int));
// ... on a besoin de plus de place ...
int *nouveauTab = realloc(tab, 6 * sizeof(int));

if (nouveauTab == NULL) {
    // realloc a échoué : l'ancien bloc "tab" est toujours valide, ne pas le perdre
    free(tab);
    return;
}
tab = nouveauTab; // le bloc a pu être déplacé ailleurs en mémoire
```

`realloc()` conserve le contenu existant (tronqué si la nouvelle taille est plus petite), mais peut déplacer le bloc en mémoire si besoin : c'est pour ça qu'on ne réassigne jamais `tab` directement avant d'avoir vérifié que `realloc()` n'a pas renvoyé `NULL`.

## Lire une quantité de données inconnue : le tampon à doublement

Un **tampon** (*buffer*) est une zone mémoire qui reçoit des données le temps de les traiter. Pour lire un fichier dont on ignore la taille, il faut l'agrandir au fil de la lecture. Deux stratégies s'opposent, et l'écart de temps est énorme (voir le chapitre sur [la complexité et la notation Big-O](/?c=fondamentaux&s=algorithmes&p=complexite-et-notation-big-o) pour la notation `O(n)`, `O(n²)` utilisée ci-dessous) :

| | Agrandir à chaque ligne lue | Doubler quand le tampon est plein |
|---|---|---|
| Principe | `realloc()` d'une ligne de plus à chaque tour | `realloc()` de **deux fois** la capacité, seulement quand elle est atteinte |
| Octets recopiés au total (n = taille du fichier) | 1 + 2 + 3 + … + n, soit environ n²/2 : **quadratique**, `O(n²)` | 1 + 2 + 4 + … + n, soit moins de 2n : **linéaire**, `O(n)` |
| Mesure sur un fichier de 2,8 Mo | 51 s | 0,06 s |

On dit que le doublement est **O(n) amorti** : un agrandissement isolé coûte cher, mais il est rare, et son coût réparti sur tous les octets lus reste constant par octet.

```c
#include <stdint.h>                          // SIZE_MAX : la plus grande valeur d'un size_t
#include <stdio.h>
#include <stdlib.h>

// Lit tout le flux f ; renvoie un texte terminé par '\0' (à libérer avec free), NULL si échec
char *lire_tout(FILE *f)
{
    size_t capacite = 4096;                  // octets réservés
    size_t taille = 0;                       // octets déjà lus
    char *tampon = malloc(capacite);
    if (!tampon)
        return NULL;
    for (;;) {
        if (taille + 1 == capacite) {        // plein (1 octet gardé pour le '\0') : doubler
            if (capacite > SIZE_MAX / 2) {   // capacite * 2 dépasserait un size_t
                free(tampon);
                return NULL;
            }
            char *nouveau = realloc(tampon, capacite * 2);
            if (!nouveau) {                  // échec : l'ancien bloc reste à libérer
                free(tampon);
                return NULL;
            }
            tampon = nouveau;
            capacite *= 2;
        }
        // fread lit jusqu'à N octets du flux et renvoie combien elle en a réellement lus
        size_t lus = fread(tampon + taille, 1, capacite - taille - 1, f);
        if (lus == 0)
            break;                           // fin du fichier ou erreur de lecture
        taille += lus;
    }
    if (ferror(f)) {                         // ferror : vrai si la lecture a échoué
        free(tampon);
        return NULL;
    }
    tampon[taille] = '\0';
    return tampon;
}
```

Pour lire ligne par ligne plutôt que par blocs, voir [la lecture de fichiers](/?c=langages-de-programmation&s=c&p=lecture-de-fichiers).

### Trois pièges de performance et de lecture de mémoire

| Piège | Pourquoi | Correction |
|---|---|---|
| `realloc()` ne met pas la zone neuve à zéro | Les octets ajoutés contiennent des restes de l'ancien usage de la mémoire, pas des zéros (comme `malloc()`) | `memset(nouveau + ancienne_taille, 0, ajout)` juste après un `realloc()` réussi, ou ne jamais lire ces octets avant de les avoir écrits |
| `strlen()` dans la condition d'une boucle | `strlen()` compte les caractères en parcourant le texte jusqu'au `'\0'` : appelée à chaque tour, elle fait n tours de n comparaisons, soit `O(n²)` caché | Calculer la longueur **une fois** avant la boucle |
| Copier « au plus n caractères » en parcourant tout le texte | Une fonction `strndup` qui commence par `strlen(s)` lit 2 Mo pour n'en copier que 10 ; répétée sur chaque ligne, elle redevient quadratique | `strnlen(s, n)` (POSIX, norme des systèmes de type Unix) s'arrête au bout de `n` octets |

```c
// Piège : strlen() relit tout le texte à chaque tour
for (size_t i = 0; i < strlen(s); i++)
    traiter(s[i]);

// Correct : longueur calculée une seule fois
size_t longueur = strlen(s);
for (size_t i = 0; i < longueur; i++)
    traiter(s[i]);

// Copie d'au plus n caractères, sans lire le reste du texte
char *dup_borne(const char *s, size_t n)
{
    size_t len = strnlen(s, n);              // s'arrête après n octets, même sans '\0'
    char *copie = malloc(len + 1);
    if (!copie)
        return NULL;
    memcpy(copie, s, len);
    copie[len] = '\0';
    return copie;
}
```

> **Mesurer plutôt que deviner :** pour savoir si un code est quadratique, doublez la taille de l'entrée. Si le temps est multiplié par 2, il est linéaire ; s'il est multiplié par 4, il est quadratique. Faites cette mesure sur la version compilée normalement avec les optimisations du compilateur (option `-O2`), jamais sur un exécutable instrumenté par un outil de détection d'erreurs mémoire, qui change les temps.

## Libérer la mémoire : `free()`

Chaque `malloc()`/`calloc()`/`realloc()` réussi doit correspondre à exactement un `free()`, quand le bloc n'est plus utile :

```c
int *p = malloc(sizeof(int));
*p = 42;
free(p);
// p contient toujours l'ancienne adresse ("dangling pointer") : il ne faut plus l'utiliser
p = NULL; // bonne pratique : empêche une utilisation accidentelle après libération
```

## Un tableau de chaînes : le terminer avant de le remplir

Un tableau de chaînes (`char **`) est un tableau de pointeurs, chacun désignant une chaîne allouée avec `malloc`. Par convention, il se termine par un pointeur `NULL`, comme le tableau `argv` de [`main`](/?c=langages&s=c&p=argc-et-argv) : une fonction `free_array` le libère en parcourant les cases **jusqu'au premier `NULL`**. L'exemple ci-dessous découpe un texte en mots (comme la fonction `split` d'un exercice classique) :

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

void	set_fail_at(long k);

/* Libère un tableau de chaînes terminé par NULL : chaque chaîne, puis le tableau. */
static void	free_array(char **tab)
{
	if (!tab)
		return ;
	for (size_t i = 0; tab[i]; i++)
		free(tab[i]);
	free(tab);
}

/* Nombre de mots (suites de caractères autres que l'espace) de s. */
static size_t	count_words(const char *s)
{
	size_t	n = 0;

	while (*s)
	{
		while (*s == ' ')
			s++;
		if (*s)
			n++;
		while (*s && *s != ' ')
			s++;
	}
	return (n);
}

/* Copie le prochain mot de *s dans un nouveau bloc et avance *s après lui. */
static char	*copy_word(const char **s)
{
	size_t	len;
	char	*word;

	while (**s == ' ')
		(*s)++;
	len = strcspn(*s, " ");
	word = malloc(len + 1);
	if (!word)
		return (NULL);
	memcpy(word, *s, len);
	word[len] = '\0';
	*s += len;
	return (word);
}

char	**split_words(const char *s)
{
	size_t	n = count_words(s);
#ifdef FIXED
	char	**tab = calloc(n + 1, sizeof *tab);     /* toutes les cases à NULL */
#else
	char	**tab = malloc((n + 1) * sizeof *tab);  /* cases non initialisées */
#endif

	if (!tab)
		return (NULL);
	for (size_t i = 0; i < n; i++)
	{
		char	*word = copy_word(&s);

		if (!word)
		{
			free_array(tab);                        /* parcourt jusqu'au premier NULL */
			return (NULL);
		}
		tab[i] = word;                              /* la case i n'est écrite qu'ici */
	}
#ifndef FIXED
	tab[n] = NULL;                                  /* terminaison posée seulement à la fin */
#endif
	return (tab);
}

int	main(void)
{
	char	**tab;
	long	k;

	setvbuf(stdout, NULL, _IONBF, 0);
	for (k = 1; k <= 10; k++)
	{
		set_fail_at(k);
		tab = split_words("un deux trois");
		if (tab)
			break ;
		printf("k=%ld : échec géré\n", k);
	}
	set_fail_at(-1);
	printf("k=%ld : %s %s %s\n", k, tab[0], tab[1], tab[2]);
	free_array(tab);
	return (0);
}
```

Le défaut est dans `split_words`. `malloc` ne met rien à zéro : les cases du tableau contiennent ce que la mémoire contenait avant. Quand la copie d'un mot échoue, la case `tab[i]` n'a pas encore été écrite (`tab[i] = word` vient après le test), et `free_array`, qui s'arrête au premier `NULL`, **lit cette case non initialisée** : si elle ne vaut pas par hasard `NULL`, `free` reçoit une adresse au hasard.

Pour exécuter ce chemin d'échec, on fait échouer la k-ième allocation avec `--wrap` (voir [Sanitizers et tests d'allocation](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=sanitizers-et-tests-d-allocation#injecter-des-echecs-d-allocation)). Ici `calloc` est aussi redirigé, car le correctif l'utilise :

```c
#include <stdlib.h>

void	*__real_malloc(size_t size);
void	*__real_calloc(size_t n, size_t size);

static long	g_calls;                            /* appels à malloc/calloc depuis le début */
static long	g_fail_at = -1;                     /* appel à faire échouer (-1 : aucun) */

void	set_fail_at(long k)
{
	g_calls = 0;
	g_fail_at = k;
}

void	*__wrap_malloc(size_t size)
{
	if (++g_calls == g_fail_at)
		return (NULL);
	return (__real_malloc(size));
}

void	*__wrap_calloc(size_t n, size_t size)
{
	if (++g_calls == g_fail_at)
		return (NULL);
	return (__real_calloc(n, size));
}
```

```bash
W="-Wl,--wrap=malloc -Wl,--wrap=calloc"   # variable : les deux options de redirection
# version fautive, avec puis sans ASan
gcc -g -fsanitize=address $W split.c wrap.c -o split_asan
gcc -g $W split.c wrap.c -o split_plain
# version corrigée
gcc -g -fsanitize=address $W -DFIXED split.c wrap.c -o fixed_asan
valgrind -q ./split_plain
```

Mesuré (`gcc` 12.4) :

| Exécution | Version fautive | Version corrigée (`-DFIXED`) |
|---|---|---|
| Sans outil | **aucun symptôme** : `k=1` à `k=4 : échec géré`, puis `k=5 : un deux trois`, code 0 | identique |
| ASan | `k=1 : échec géré`, puis `ERROR: AddressSanitizer: SEGV on unknown address` : `free_array` (ligne 13) appelée par `split_words` (ligne 69) lit une adresse élevée | `k=1` à `k=4 : échec géré`, `k=5 : un deux trois`, code 0 |
| valgrind | `Conditional jump or move depends on uninitialised value(s)` dans `free_array` (ligne 12) | aucun rapport |

Sans outil, la version fautive paraît correcte : le tas est neuf, donc à zéro ici, et la lecture non initialisée tombe sur `NULL` par chance. Sur un tas où de la mémoire a déjà servi, la case contient une ancienne adresse. ASan remplit la mémoire neuve avec un motif non nul, ce qui transforme la chance en plantage reproductible.

Deux correctifs, tous deux sans rapport avec la quantité de mémoire :

| Correctif | Principe | Mesuré |
|---|---|---|
| `calloc((n + 1), sizeof *tab)` à la place de `malloc` | Toutes les cases valent `NULL` au départ : `free_array` s'arrête sur la première case non remplie | Code 0 sous ASan, aucun rapport sous valgrind |
| Écrire la case avant de la tester : `tab[i] = copy_word(&s); if (!tab[i]) ...` | La case de l'échec vaut `NULL` (le résultat de `malloc`), celles d'avant sont des chaînes valides | Même banc : aucun rapport sous ASan, valgrind et sans outil |

Le principe général : **à chaque instant, toute case que le nettoyage peut lire doit être soit une chaîne valide, soit `NULL`**. Une autre façon de l'obtenir consiste à ne pas utiliser de sentinelle et à passer au nettoyage le nombre de cases déjà remplies (`free_n(tab, i)`), au prix d'un paramètre de plus.

> **Piège :** poser la terminaison `tab[n] = NULL` seulement **après** la boucle de remplissage : elle protège le parcours d'un tableau complet, pas celui d'un tableau interrompu.
>
> **Piège :** oublier le `+ 1` de la case du `NULL` final (`malloc(n * sizeof *tab)`) : la terminaison s'écrit une case après la fin du bloc, un [débordement de tampon](/?c=langages&s=c&p=memoire#les-quatre-bugs-memoire-classiques).
>
> **Bonne pratique :** allouer un tableau de pointeurs avec `calloc`, pour qu'un tableau interrompu reste libérable sans cas particulier.

## Beaucoup de petits objets : l'allocation en arène

Appeler `malloc()` pour chacun de millions de petits objets coûte cher : chaque appel prend du temps, et les objets finissent éparpillés en mémoire. Une **arène** range tous ces objets **à la suite dans un seul grand tableau**, agrandi par doublement avec `realloc()`, et chaque objet est désigné par sa **position** dans ce tableau.

```c
#include <stdlib.h>
#include <string.h>

typedef struct {
    int    *donnees;                         // un seul grand tableau pour tout
    size_t  taille;                          // cases utilisées
    size_t  capacite;                        // cases réservées
} t_arene;

// Range n entiers à la suite dans l'arène ; renvoie leur position, ou (size_t)-1 si échec
size_t arene_ajouter(t_arene *a, const int *valeurs, size_t n)
{
    size_t capacite = a->capacite ? a->capacite : 1024;
    while (a->taille + n > capacite)
        capacite *= 2;                       // doubler : peu de realloc au total
    if (capacite != a->capacite) {
        int *nouveau = realloc(a->donnees, capacite * sizeof(int));
        if (!nouveau)
            return (size_t)-1;               // échec : l'arène reste intacte
        a->donnees = nouveau;
        a->capacite = capacite;
    }
    memcpy(a->donnees + a->taille, valeurs, n * sizeof(int));
    a->taille += n;
    return a->taille - n;                    // une position, pas un pointeur
}
```

La fonction [`memcpy()`](#copier-et-remplir-des-octets-memcpy-et-memset) recopie les `n` entiers d'un seul bloc dans l'arène.

| | Un `malloc()` par objet | Arène |
|---|---|---|
| Nombre d'allocations | Une par objet | Une poignée (le tableau double de taille) |
| Emplacement en mémoire | Éparpillé | Contigu : le processeur lit les objets voisins d'un coup |
| Libération | Un `free()` par objet | Un seul `free()` pour tout |
| Supprimer un objet | `free()` | Laisse un trou : il faut **compacter** soi-même (tout décaler) |

> **Piège :** on garde une **position** et non un pointeur, parce que `realloc()` peut déplacer tout le tableau ailleurs en mémoire : un pointeur vers l'ancien emplacement deviendrait invalide (voir [Redimensionner un bloc](#redimensionner-un-bloc-realloc)), alors qu'une position reste juste.

## Les quatre bugs mémoire classiques

| Bug | Cause | Conséquence |
|---|---|---|
| **Fuite mémoire** (*memory leak*) | Un bloc `malloc`é n'est jamais `free()` | La mémoire utilisée par le programme augmente sans jamais redescendre |
| **Use-after-free** | Le programme déréférence un pointeur après son `free()` | Comportement indéfini : donnée corrompue, crash, ou pire, silencieusement "ça marche" |
| **Double free** | `free()` appelé deux fois sur le même pointeur | Corruption du gestionnaire de mémoire, crash souvent différé et difficile à tracer |
| **Débordement de tampon** (*buffer overflow*) | Écriture au-delà de la taille réellement allouée d'un buffer | Corruption de mémoire adjacente, et une porte ouverte à l'exécution de code arbitraire (voir plus bas) |

```c
int *p = malloc(sizeof(int));
free(p);
free(p); // double free : comportement indéfini
```

> **Note :** ces bugs ne provoquent pas toujours un crash immédiat et visible : c'est ce qui les rend difficiles à détecter. Un outil comme [**Valgrind**](https://valgrind.org) (`valgrind ./mon_programme`) exécute le programme et rapporte précisément les fuites mémoire et les accès invalides, avec la ligne de code responsable. Les *sanitizers* de compilation (`-fsanitize=address`) font de même : voir [Sanitizers et tests d'allocation](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=sanitizers-et-tests-d-allocation).

## Le débordement de tampon (*buffer overflow*), un bug avec des conséquences de sécurité

Contrairement aux trois bugs précédents (qui corrompent la mémoire du programme lui-même, sans intention extérieure), un débordement de tampon est souvent **le résultat d'une entrée contrôlée par un attaquant** : ce qui en fait historiquement l'une des failles de sécurité les plus exploitées en C/[C++](/?c=langages-de-programmation&s=cpp&p=cpp).

```c
char buffer[16];
strcpy(buffer, entree_utilisateur); // AUCUNE vérification de la taille de entree_utilisateur
```

Si `entree_utilisateur` dépasse 16 octets, `strcpy()` continue d'écrire au-delà des limites de `buffer`, dans la mémoire qui suit immédiatement sur la pile, qui peut contenir d'autres variables locales, ou l'**adresse de retour** de la fonction courante (l'endroit où le programme doit reprendre son exécution après le `return`). Un attaquant qui maîtrise précisément le contenu écrit peut, dans le pire cas, remplacer cette adresse de retour par l'adresse de son choix, détournant le flux d'exécution du programme vers du code qu'il contrôle (*stack smashing*).

> **Note :** c'est le même principe qu'une [injection SQL](/?c=langages-de-programmation&s=php&p=securite) ou une [injection de commande Bash](/?c=shells&s=bash&p=variables) : une entrée non contrôlée qui modifie la **structure** de ce qui va s'exécuter, au lieu de rester une donnée passive.

### S'en protéger

```c
strcpy(buffer, entree);                       // dangereux : aucune limite
strncpy(buffer, entree, sizeof(buffer) - 1);  // borné à la taille réelle du buffer
// strncpy ne garantit pas la terminaison si la source est trop longue
buffer[sizeof(buffer) - 1] = '\0';

// lecture bornée dès la saisie, plutôt que de corriger après coup
fgets(buffer, sizeof(buffer), stdin);
```

| Fonction risquée | Alternative bornée |
|---|---|
| `strcpy()` | `strncpy()` (attention à la terminaison, cf. ci-dessus) |
| `strcat()` | `strncat()` |
| `sprintf()` | `snprintf()` (tronque plutôt que déborder) |
| `gets()` | `fgets()` (`gets()` est d'ailleurs retiré du standard C depuis [C11](https://en.wikipedia.org/wiki/C11_(C_standard_revision)), précisément pour cette raison) |

> **Note :** borner la taille ne suffit qu'à moitié : il faut aussi vérifier que la donnée tronquée reste cohérente pour la suite du programme (un nom de fichier coupé à mi-chemin par `strncpy` reste un nom de fichier syntaxiquement valide, juste incorrect). Le bon réflexe reste de toujours connaître, à chaque écriture, la taille réelle du buffer de destination ; jamais de supposer qu'une entrée respectera une taille attendue sans le vérifier.

### La famille BSD `strlcpy`/`strlcat`

D'origine BSD (pas standard C, mais disponible sur macOS/\*BSD, et facilement réimplémentable soi-même, comme le fait la bibliothèque `libft` avec `ft_strlcpy`/`ft_strlcat`), ces fonctions corrigent le point faible de `strncpy`/`strcat` : détecter une troncature.

```c
// termine TOUJOURS par '\0', contrairement à strncpy
size_t taille_reelle = strlcpy(buffer, entree, sizeof(buffer));

if (taille_reelle >= sizeof(buffer))
{
    // entree a été tronquée : taille_reelle est la taille qu'aurait fait la copie complète
}
```

`strlcpy()`/`strlcat()` renvoient toujours la taille qu'aurait la chaîne source (ou concaténée) si le buffer avait été assez grand, jamais le nombre d'octets réellement écrits : comparer cette valeur à `sizeof(buffer)` détecte une troncature, ce que `strncpy()`/`strcat()` ne permettent pas directement.

## `sizeof`

`sizeof` n'est pas une fonction mais un opérateur évalué à la compilation : il renvoie la taille en octets d'un type ou d'une variable, indispensable pour calculer correctement la taille à allouer :

```c
sizeof(int);       // généralement 4
sizeof(char);      // toujours 1, par définition du standard C
sizeof(int) * 10;  // taille nécessaire pour 10 entiers -> à passer à malloc()
```

Voir aussi [Les pointeurs](/?c=langages-de-programmation&s=c&p=pointeurs), dont la compréhension est un prérequis à celui-ci.

## Copier et remplir des octets : `memcpy()` et `memset()`

Ces deux fonctions de `<string.h>` travaillent sur des **octets bruts**, sans connaître le type des données :

```c
#include <stdint.h>
#include <stdio.h>
#include <string.h>

int main(void)
{
    int tab[5];
    memset(tab, 0, sizeof tab);              // met les 20 octets à 0 : 5 entiers à 0
    int copie[5];
    memcpy(copie, tab, sizeof tab);          // copie les 20 octets de tab dans copie
    memset(tab, 1, sizeof tab);              // piège : chaque OCTET vaut 1
    printf("%d\n", tab[0]);                  // 16843009 (0x01010101), pas 1

    float f = 1.0f;
    uint32_t bits;
    memcpy(&bits, &f, sizeof bits);          // lit les 4 octets du float tels quels
    printf("%08X\n", bits);                  // 3F800000 : l'encodage de 1.0 en mémoire
    return 0;
}
```

| Fonction | Rôle | Piège |
|---|---|---|
| `memset(p, v, n)` | Met chacun des n octets à la valeur `v` | `v` remplit des **octets**, pas des entiers : seuls 0 (et -1) donnent la même valeur dans un `int` |
| `memcpy(dst, src, n)` | Copie n octets de `src` vers `dst` | Zones qui se chevauchent : comportement indéfini, utiliser `memmove()` |

Le dernier usage, lire les bits d'un `float` comme un entier (*type punning*), a une version tentante mais **interdite** : `*(uint32_t *)&f`. Accéder à un objet par un pointeur d'un autre type viole la règle d'**aliasing strict** du C (comportement indéfini, que l'optimiseur peut exploiter). `memcpy()` est la façon sûre, et le compilateur la remplace par un simple déplacement de 4 octets.

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Fuite mémoire (jamais de `free`) | La mémoire occupée ne fait que monter | Un `free` par allocation |
| *Use-after-free*, double `free` | Comportement indéfini | Mettre le pointeur à `NULL` après `free` |
| Débordement de tampon | Mémoire voisine écrasée, faille de sécurité | Fonctions bornées |
| VLA trop grand | Débordement de pile, sans aucun échec détectable (contrairement à `malloc`) | `malloc` pour une grande taille |
| Confondre `T (*)[n]` (VLA en paramètre) et `T **` | Erreur de compilation | Garder le même type des deux côtés |
| Agrandir un tampon d'un élément à la fois | Temps quadratique | Doubler la capacité |
| `strlen()` dans la condition d'une boucle | Temps quadratique | La calculer avant |
| Lire des octets de `realloc()` jamais écrits | Valeurs résiduelles | `memset` la zone neuve |
| Nettoyer un tableau de chaînes interrompu aux cases non initialisées | `free` d'une adresse au hasard | `calloc` |
| Écrire dans un texte littéral (`s[0] = 'x'`) | `Segmentation fault` | `const char *`, ou un tableau |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Toujours vérifier que `malloc`/`realloc` n'a pas renvoyé `NULL` | Ils peuvent échouer |
| Mettre un pointeur à `NULL` juste après son `free()` | Empêche une réutilisation accidentelle |
| Préférer `fgets`/`strncpy`/`snprintf` à `gets`/`strcpy`/`sprintf` | Les premières sont bornées |
| Utiliser `strlcpy`/`strlcat` | Leur valeur de retour révèle une troncature |
| Allouer un tableau de pointeurs avec `calloc` | Interrompu, il reste libérable |

## Ce qu'il faut retenir

| Sujet | À savoir |
|---|---|
| Responsabilité | Le développeur gère seul la mémoire dynamique (tas) |
| Allouer et libérer | `malloc`/`calloc`/`realloc`, puis `free` ; `sizeof` pour la taille |
| Pile | Variables locales, VLA compris : gérée automatiquement |
| VLA (`int tab[n]`) | Taille choisie à l'exécution, sans `free()` |
| Zones | Code, lecture seule, `data`, `bss`, tas, pile, chacune avec ses droits |
| Copier et remplir | `memcpy` et `memset`, sur des octets |
| Nombreux petits objets | Une arène |
| Détecter les erreurs | Valgrind, `-fsanitize=address` |
