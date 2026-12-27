---
order: 24
---

# La lecture formatée : `scanf` et `sscanf`

Le chapitre sur les [fonctions variadiques](/?c=langages-de-programmation&s=c&p=fonctions-variadiques) couvre `printf` : convertir des valeurs typées en une chaîne de caractères formatée. `scanf` (et sa variante `sscanf`) fait l'opération **inverse** : extraire des valeurs typées à partir d'une chaîne, en suivant un format donné.

## `sscanf` : extraire des valeurs d'une chaîne

```c
#include <stdio.h>

int jour, mois, annee;
int trouves = sscanf("25/12/2026", "%d/%d/%d", &jour, &mois, &annee);

// trouves vaut 3 : jour=25, mois=12, annee=2026
```

`sscanf` lit la chaîne source en la comparant au format donné : chaque `%d`/`%s`/`%f`... consomme la partie correspondante de la chaîne et écrit la valeur convertie à l'adresse fournie (d'où le `&` devant chaque variable, comme pour tout pointeur de sortie en C). Les caractères du format qui ne sont **pas** un spécificateur (le `/` ici) doivent apparaître **tels quels** dans la chaîne source pour que le parsing continue.

| Spécificateur | Type attendu | Exemple de chaîne source |
|---|---|---|
| `%d` | `int` | `"42"` |
| `%f` | `float` | `"3.14"` |
| `%c` | `char` (un seul caractère) | `"a"` |
| `%s` | Chaîne de caractères (`char*`), s'arrête au premier espace | `"bonjour"` |

## La valeur de retour : le nombre de champs réellement lus

`sscanf` renvoie le **nombre de conversions réussies**, pas un simple succès/échec binaire : une information indispensable, parce que le parsing peut s'arrêter en plein milieu du format sans provoquer d'erreur visible :

```c
int jour, mois, annee;
int trouves = sscanf("25-12", "%d/%d/%d", &jour, &mois, &annee);

// trouves vaut 1 : jour=25 est lu, puis le "/" attendu ne correspond pas au "-" :
// la lecture s'arrête, mois et annee restent NON INITIALISÉS
```

> **Piège :** ignorer la valeur de retour de `sscanf` et utiliser directement les variables censées être remplies. Si le format ne correspond pas entièrement à la chaîne source, certaines variables ne sont **jamais écrites** : les lire ensuite lit une valeur non initialisée, un comportement indéfini qui peut fonctionner "par chance" en test et échouer silencieusement ailleurs.
>
> **Bonne pratique :** toujours comparer la valeur de retour de `sscanf` au nombre de champs attendus avant d'utiliser les variables remplies, exactement comme on vérifierait le code de retour de tout appel système (voir [Les appels système](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs)).

## `fscanf` : lire un fichier selon un format

`fscanf` fait le même travail que `sscanf`, mais lit les caractères dans un **fichier** ouvert. Son premier argument est un `FILE *`, obtenu avec `fopen` (voir [la lecture de fichiers](/?c=langages&s=c&p=lecture-de-fichiers)). Prenons ce fichier `stock.txt`, dont la troisième ligne est fautive.

```text
pomme 3
poire 12
kiwi beaucoup
figue 5
```

Le programme lit un nom puis une quantité, tant que les **deux** conversions réussissent.

```c
#include <stdio.h>                        // fopen, fscanf, printf, fclose

int main(void)
{
    FILE *f = fopen("stock.txt", "r");    // "r" : ouverture en lecture
    char nom[16];                         // 15 caractères au plus, et le '\0'
    int quantite;
    int lus;                              // nombre de conversions réussies

    if (!f)                               // ouverture impossible
        return 1;
    while ((lus = fscanf(f, "%15s %d", nom, &quantite)) == 2)
        printf("%s : %d\n", nom, quantite);
    printf("arret : lus=%d nom=%s quantite=%d\n", lus, nom, quantite);
    lus = fscanf(f, "%15s", nom);         // le mot refusé est toujours à lire
    printf("reste : %d %s\n", lus, nom);
    fclose(f);                            // referme le fichier
    return 0;
}
```

La sortie montre ce qui se passe à l'arrêt.

```text
pomme : 3
poire : 12
arret : lus=1 nom=kiwi quantite=12
reste : 1 beaucoup
```

Sur la ligne fautive, `nom` est rempli mais `quantite` **n'est pas touchée** : elle garde le `12` de la poire. Le mot `beaucoup`, non converti, reste dans le fichier pour la lecture suivante.

| Valeur renvoyée | Signification |
|---|---|
| `2` (ici) | Les deux conversions ont réussi |
| `1` | Seule la première a réussi |
| `0` | Aucune : le texte ne correspond pas au format |
| `EOF` (constante négative) | Fin du fichier (ou erreur de lecture) avant toute conversion |

`%s` et `%d` sautent les espaces **et les retours à la ligne** : `fscanf` ne voit pas les lignes. Pour un fichier organisé par lignes, lire une ligne avec `fgets` puis l'analyser avec `sscanf` isole les erreurs.

## `%s` sans limite : un risque de dépassement de tampon

Contrairement à `%d`/`%f` qui écrivent toujours une taille fixe, `%s` recopie une chaîne de **longueur variable** dans le tampon fourni, sans jamais vérifier sa taille :

```c
char nom[16];
// si entree_utilisateur fait plus de 15 caracteres : depassement de tampon
sscanf(entree_utilisateur, "%s", nom);
```

> **Piège :** la même classe de vulnérabilité que celle déjà rencontrée avec les chaînes de format de `printf` (voir le chapitre sur les [fonctions variadiques](/?c=langages-de-programmation&s=c&p=fonctions-variadiques)) : une entrée non contrôlée qui dépasse la taille du tampon écrit en dehors de la mémoire qui lui est allouée.
>
> **Bonne pratique :** toujours borner `%s` avec une largeur maximale explicite, `%15s` pour un tampon de 16 octets (15 caractères + le `\0` final), jamais un `%s` nu sur une entrée dont la taille n'est pas garantie.

## Réimplémenter `sscanf` : un exercice classique

Écrire sa propre version simplifiée de `sscanf` (souvent nommée `ft_sscanf` dans les exercices qui le demandent) est un exercice courant pour comprendre ce mécanisme de l'intérieur : la fonction doit elle-même être [variadique](/?c=langages-de-programmation&s=c&p=fonctions-variadiques) (elle reçoit un nombre variable de pointeurs de sortie, guidée comme `printf` par les `%` de la chaîne de format), et parcourir simultanément la chaîne source et la chaîne de format caractère par caractère, en avançant dans l'une seulement quand un spécificateur du format y correspond.

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Utiliser une variable sans vérifier qu'elle a été remplie | Valeur non initialisée ou périmée | Tester la valeur de retour |
| `%s` sans largeur sur une entrée non contrôlée | Dépassement de tampon | Écrire `%15s` pour 16 octets |
| Boucler tant que `fscanf` diffère de `EOF` | Un texte non converti reste à lire : boucle sans fin avec `%d` | Boucler tant que le compte attendu est atteint |
| Croire que `fscanf` respecte les lignes | Une ligne incomplète prend des mots de la suivante | `fgets` puis `sscanf` |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Comparer la valeur de retour au nombre de champs attendus | Seule preuve que les variables sont remplies |
| Borner tout `%s` avec une largeur maximale | Le tampon ne déborde pas |

## Ce qu'il faut retenir

| Sujet | À savoir |
|---|---|
| Principe | Extraire des valeurs typées selon un format, l'inverse de `printf` |
| `sscanf(source, format, ...)` | Lit dans une chaîne |
| `fscanf(f, format, ...)` | Lit dans un fichier ouvert |
| Valeur de retour | Nombre de champs réellement lus, pas un simple succès ou échec ; `EOF` en fin d'entrée |
| Chaîne bornée | Une largeur explicite, `%15s` |
