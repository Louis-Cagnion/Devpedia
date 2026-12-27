---
order: 9
---

# Redirections et pipes

Chaque commande Unix communique par défaut via trois flux : l'**entrée standard** (`stdin`, ce qu'elle lit), la **sortie standard** (`stdout`, ce qu'elle affiche normalement) et la **sortie d'erreur** (`stderr`, où vont les messages d'erreur). Les redirections et les pipes permettent de rediriger ces flux vers un fichier ou vers une autre commande, plutôt que vers le terminal.

> **Note :** ces "flux" sont en réalité des **descripteurs de fichiers** numérotés (`0`, `1`, `2`) : voir [le chapitre sur les appels système et les descripteurs de fichiers](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs) (rubrique C) pour ce qui se passe réellement au niveau du système d'exploitation quand on les redirige.

## Rediriger la sortie vers un fichier

```bash
echo "Bonjour" > fichier.txt  # écrase fichier.txt (ou le crée) avec ce contenu
echo "Encore" >> fichier.txt  # ajoute à la fin de fichier.txt, sans écraser
```

> **Note :** `>` écrase silencieusement le contenu existant du fichier cible : une erreur classique est d'utiliser `>` là où `>>` était voulu, perdant le contenu précédent sans avertissement.

## Rediriger l'entrée depuis un fichier

```bash
# lit liste.txt comme entrée standard de "sort", plutôt que d'attendre une saisie clavier
sort < liste.txt
```

### Le piège : lire et écrire le même fichier

Avec `commande < f > f`, le shell (le programme qui lit et exécute les commandes) prépare les redirections **avant** de lancer la commande. `> f` vide donc `f`, et la commande lit un fichier vide : le contenu est perdu, sans message d'erreur.

```bash
sort < liste.txt > liste.txt  # liste.txt est vidé avant la lecture : il reste vide
sort < liste.txt > triee.txt  # correct : le résultat va dans un AUTRE fichier
mv triee.txt liste.txt        # puis "mv" (renommer) remplace l'original
```

`sort` trie des lignes (voir [le traitement de texte](/?c=langages&s=bash&p=traitement-de-texte)).

## Rediriger la sortie d'erreur

Les flux sont numérotés : `0` = entrée standard, `1` = sortie standard, `2` = sortie d'erreur.

```bash
commande_qui_echoue 2> erreurs.log     # seule la sortie d'erreur va dans erreurs.log
commande 1> sortie.log 2> erreurs.log  # sépare sortie normale et erreurs dans deux fichiers
# redirige stdout dans tout.log, PUIS stderr vers là où va stdout
commande > tout.log 2>&1
commande &> tout.log                   # raccourci Bash équivalent à "> tout.log 2>&1"
```

> **Note :** l'ordre compte pour `2>&1`. `2>&1 > fichier` ne fonctionne **pas** comme attendu : à ce moment-là, `2` est encore redirigé vers le terminal (la sortie standard d'alors), et seul `1` part ensuite vers `fichier`. Il faut écrire `> fichier 2>&1` : d'abord rediriger `1` vers `fichier`, puis faire pointer `2` vers la même cible que `1` **à cet instant précis**.

## `/dev/null` : ignorer une sortie

Un fichier spécial qui "avale" tout ce qu'on y écrit, sans jamais rien stocker : utile pour supprimer un flux dont on n'a pas besoin :

```bash
commande_bruyante > /dev/null 2>&1   # ignore toute sortie normale ET toute erreur
```

## Les pipes (`|`) : chaîner des commandes

Un pipe connecte la sortie standard d'une commande à l'entrée standard de la suivante :

```bash
ls -l | grep ".txt"               # ne garde que les lignes contenant ".txt"
grep "404" access.log | wc -l     # compte les lignes contenant "404" dans le fichier
ps aux | sort -k 3 -nr | head -5  # les 5 processus qui consomment le plus de CPU
```

Chaque commande d'un pipe s'exécute simultanément, la sortie de l'une alimentant l'entrée de la suivante au fur et à mesure : ce n'est pas une exécution séquentielle avec stockage intermédiaire.

### Un tube transmet ce qui est écrit, pas ce qui est lu

Un pipe (en français « tube ») transmet à la commande de droite le texte que celle de gauche a **écrit**, jamais les données qu'elle a **lues**. La redirection `<` se place donc sur la commande qui doit lire le fichier.

Le piège apparaît avec une **somme de contrôle** : une courte suite de caractères calculée à partir d'un contenu (une [empreinte par hachage](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage)), qui change si le contenu change. La commande [`sha1sum`](https://www.gnu.org/software/coreutils/manual/html_node/sha1sum-invocation.html) la calcule ; avec `-c` (*check*, vérifier), elle la recalcule et la compare à celle notée dans un fichier.

```bash
echo "contenu à protéger" > donnees.bin        # crée un petit fichier d'exemple
sha1sum < donnees.bin > somme.sha1             # note sa somme dans somme.sha1
sha1sum -c somme.sha1 < donnees.bin            # Réussi : sha1sum lit le fichier
sha1sum < donnees.bin | sha1sum -c somme.sha1  # Échec : il reçoit le texte de la somme
```

| Détail de `sha1sum -c` | Conséquence |
|---|---|
| Dans un fichier de sommes, le nom `-` désigne l'entrée standard | Sans redirection ni pipe, `sha1sum -c somme.sha1` attend une saisie au clavier |
| Chaque nom donné après `-c` est un fichier qui **liste des sommes** | `sha1sum -c donnees.bin` échoue : `donnees.bin` ne contient aucune somme à vérifier |

Sur un système en français, la troisième ligne affiche `-: Réussi` et la quatrième `-: Échec` (`OK` et `FAILED` en anglais). Dans la quatrième, le second `sha1sum` calcule la somme de la ligne écrite par le premier, et non celle du fichier.

## Enchaîner des commandes selon leur résultat : `;`, `&&`, `||`

Un pipe fait circuler des **données**. Ces trois opérateurs, eux, contrôlent l'**exécution** : ils décident si la commande suivante est lancée, en fonction du code de sortie de la précédente (`0` = succès, voir [Écrire et exécuter un script Bash](/?c=shells&s=bash&p=scripts-et-shebang)).

```bash
commande1 ; commande2   # lance commande2 dans tous les cas
commande1 && commande2  # lance commande2 SEULEMENT si commande1 a reussi
commande1 || commande2  # lance commande2 SEULEMENT si commande1 a echoue
```

En pratique :

```bash
mkdir -p build && cd build                # n'entre dans le dossier que s'il a bien ete cree
./configure && make && make install       # la chaine s'arrete des qu'une etape echoue
grep -q "TODO" *.md || echo "aucun TODO"  # message de repli si grep ne trouve rien
```

On parle d'évaluation **court-circuit** (*short-circuit*) : `&&` n'exécute la suite que si nécessaire, exactement comme les opérateurs logiques d'autres langages.

> Ne confondez pas ces `&&`/`||` avec ceux vus dans le chapitre sur les conditions. À l'intérieur de `[[ ... ]]`, ce sont des opérateurs **logiques** qui combinent deux tests. Entre deux commandes, ce sont des opérateurs de **contrôle de flux** basés sur les codes de sortie. La graphie est identique, le rôle est différent.

### Le piège du `&& ... || ...`

Écrire un « si/sinon » en une ligne est tentant, mais ne se comporte pas comme un `if/else` :

```bash
commande && echo "OK" || echo "ECHEC"
```

Si `commande` réussit mais que `echo "OK"` échoue (cas rare mais possible, par exemple si la sortie est fermée), alors le `||` se déclenche et `ECHEC` s'affiche **aussi**. Pour une logique conditionnelle réelle, un `if` explicite est plus sûr :

```bash
if commande; then echo "OK"; else echo "ECHEC"; fi
```

### Attention avec `set -e`

Une commande placée à gauche d'un `&&` ou d'un `||` est considérée comme « testée » : son échec **n'interrompt pas** le script même sous `set -e`. C'est ce qui permet d'écrire `grep motif fichier || true` pour neutraliser volontairement un échec attendu, mais c'est aussi une source de surprise si on croyait que `set -e` protégeait toute la ligne.

## Mélanger sortie et erreurs dans un tube : le tampon de 4 Ko

`2>&1` envoie les erreurs (stderr) au même endroit que la sortie normale (stdout). Vers un terminal, l'ordre d'affichage est celui du programme. Vers un tube (`|`) ou un fichier, ce n'est plus vrai : un programme C met sa sortie normale en mémoire dans un **tampon** (une zone d'attente) de 4096 octets, qu'il n'écrit que lorsqu'elle est pleine, alors qu'il écrit ses erreurs tout de suite.

```c
#include <stdio.h>

int main(void)
{
    for (int i = 1; i <= 300; i++) {
        printf("ligne %03d : une ligne de texte assez longue pour remplir le tampon\n", i);
        if (i == 150)
            fprintf(stderr, "ERREUR : problème à la ligne 150\n");
    }
    return 0;
}
```

```bash
./programme 2>&1 | grep -B1 -A1 ERREUR             # sortie normale tamponnée par blocs
stdbuf -oL ./programme 2>&1 | grep -B1 -A1 ERREUR  # tampon par ligne
```

Le programme écrit 300 lignes de 67 octets et une erreur après la ligne 150. Dans un tube, l'erreur arrive **en avance** (elle s'insère après les blocs de 4096 octets déjà écrits, avant les lignes encore dans le tampon) et **coupe une ligne en deux** :

```text
ligne 122 : une ligne de texte assez longue pour remplir le tampon
ligne 123 : une liERREUR : problème à la ligne 150
gne de texte assez longue pour remplir le tampon
```

Avec un tampon par ligne, l'ordre est celui du programme :

```text
ligne 150 : une ligne de texte assez longue pour remplir le tampon
ERREUR : problème à la ligne 150
ligne 151 : une ligne de texte assez longue pour remplir le tampon
```

| Sortie vers | Tampon de stdout | Erreur et sortie normale |
|---|---|---|
| Terminal | Par ligne | Dans l'ordre du programme |
| Tube ou fichier | Par blocs de 4096 octets | Erreur en avance, ligne coupée en deux |

| Remède | Effet |
|---|---|
| `stdbuf -oL commande` | Force le tampon par ligne, sans toucher au programme ; ne vaut que pour les programmes C liés dynamiquement à la bibliothèque standard ([manuel de `stdbuf`](https://www.gnu.org/software/coreutils/manual/html_node/stdbuf-invocation.html)) |
| `setvbuf(stdout, NULL, _IOLBF, 0)` au début du programme | Tampon par ligne (testé : sortie dans l'ordre) |
| `fflush(stdout)` avant d'écrire sur `stderr` | Vide le tampon d'abord |
| `python3 -u` | Python sans tampon |

> **Piège :** le défaut ne se voit pas à l'écran, seulement dans un fichier de journal, une sortie de pipeline ou un `| tee` : un diagnostic fait à la main dans un terminal ne le reproduit pas.
>
> **Piège :** un tampon non vidé est **perdu** si le programme plante. Testé : un programme qui écrit un message puis appelle `abort()` n'envoie **aucune ligne** dans un tube, alors que le même message s'affiche sur un terminal. Les derniers messages avant l'incident, les plus utiles, disparaissent.
>
> **Bonne pratique :** pour toute sortie lue en direct (journal, intégration continue), demander un tampon par ligne ; et vérifier l'ordre des erreurs dans un fichier, pas seulement sur l'écran.

## `tee` : rediriger tout en gardant un affichage

`tee` écrit sa sortie à la fois dans un fichier **et** vers la sortie standard (utile pour voir un résultat tout en le sauvegardant) :

```bash
ls -l | tee resultats.txt   # affiche le résultat à l'écran ET l'enregistre dans resultats.txt
```

## Résumé des symboles

| Symbole | Effet |
|---|---|
| `>` | Redirige la sortie standard, écrase le fichier |
| `>>` | Redirige la sortie standard, ajoute à la fin |
| `<` | Redirige l'entrée standard depuis un fichier |
| `2>` | Redirige la sortie d'erreur |
| `&>` | Redirige sortie standard ET erreur vers la même cible |
| `\|` | Connecte la sortie d'une commande à l'entrée de la suivante |
| `;` | Enchaîne deux commandes, sans condition |
| `&&` | Exécute la suivante seulement si la précédente a réussi |
| `\|\|` | Exécute la suivante seulement si la précédente a échoué |

## Les pièges

| Piège | Pourquoi c'est un problème |
|---|---|
| `>` à la place de `>>` | `>` écrase silencieusement le contenu d'un fichier existant |
| `commande < f > f` | `f` est vidé avant d'être lu : son contenu est perdu |
| `2>&1 > fichier` | La sortie d'erreur reste sur le terminal : l'ordre des redirections compte |
| `2>&1` vers un tube ou un fichier | Avec le tampon par blocs : erreur en avance, ligne coupée |
| Plantage avec un tampon non vidé | Les derniers messages sont perdus |
| `... \| sha1sum -c somme.sha1` | La somme porte sur le texte reçu, pas sur le fichier lu à gauche |
| `commande && ... \|\| ...` | Ce n'est pas un `if/else` : les deux messages peuvent s'afficher |
| `&&` ou `\|\|` sous `set -e` | L'échec de la commande de gauche n'interrompt pas le script |

## Bonnes pratiques

| Bonne pratique | Effet |
|---|---|
| Écrire `> fichier 2>&1`, jamais l'inverse | Sortie normale et erreurs vont toutes deux dans le fichier |
| Écrire le résultat dans un autre fichier que celui lu | L'original reste intact pendant la lecture |
| Placer `<` sur la commande qui doit lire le fichier | Elle reçoit les données, pas le texte d'une autre commande |
| Préférer un `if` explicite à `&& ... \|\| ...` | La logique importante se comporte comme prévu |
| Demander un tampon par ligne (`stdbuf -oL`, `setvbuf`) | Une sortie lue en direct reste dans l'ordre |

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| `>`, `>>`, `<`, `2>` | Relient les flux `stdin`, `stdout` et `stderr` à des fichiers |
| `\|` | Connecte la sortie d'une commande à l'entrée de la suivante |
| `;`, `&&`, `\|\|` | Enchaînent des commandes, sans condition ou selon le code de sortie |
| `2>&1` | Fusionne `stderr` dans `stdout` |
| `/dev/null` | Ignore une sortie |
| `tee` | Affiche et sauvegarde à la fois |
