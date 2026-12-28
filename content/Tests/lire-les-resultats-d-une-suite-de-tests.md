---
order: 14
---

# Lire les résultats d'une grosse suite de tests

Une **suite de tests** est un ensemble de petits programmes qui vérifient qu'un logiciel fait ce qu'il doit (voir les [tests unitaires](/?c=tests&p=tests-unitaires) pour la forme la plus simple). Sur un projet ancien, elle compte des milliers, voire des centaines de milliers de vérifications, et elle ne finit presque jamais sans un échec. La question n'est plus « est-ce que tout passe ? », mais « les échecs que je vois sont-ils inquiétants ? ».

Les exemples viennent de deux logiciels construits depuis leurs sources en suivant [Linux From Scratch](https://www.linuxfromscratch.org/) (LFS, un livre qui fait fabriquer un système Linux pièce par pièce) :

| Logiciel | Rôle | Lancement de sa suite |
|---|---|---|
| **Glibc** | la [bibliothèque C](/?c=infrastructure-devops&s=systemes-d-exploitation&p=chaine-d-outils-et-paquets), les fonctions de base qu'utilisent presque tous les programmes | `make check` |
| **GCC** | un [compilateur](/?c=langages&s=c&p=compilation), qui traduit du code source en programme | `make -k check` |

[`make`](/?c=langages&s=c&p=makefiles) exécute les commandes décrites par le projet, et `check` est le nom donné ici à la tâche « tester ». L'option `-k` (*keep going*) lui demande de continuer après une erreur au lieu de s'arrêter à la première. Ces commandes se lancent dans le **dossier de construction**, celui où le logiciel a été compilé.

## Les statuts d'un test

Chaque vérification reçoit un **statut**, un mot en majuscules.

| Statut | Signification | Inquiétant ? |
|---|---|---|
| `PASS` | réussi | non |
| `FAIL` | échoué alors qu'il devait réussir | à examiner |
| `XFAIL` | échec **attendu** : un défaut déjà connu, annoncé par les auteurs | non |
| `XPASS` | réussi alors qu'un échec était attendu | non, mais surprenant |
| `UNSUPPORTED` | test non applicable à cette machine (matériel absent, mémoire insuffisante...) | en général non |
| `UNRESOLVED` | impossible de conclure, un humain doit regarder | à examiner |
| `ERROR` | le banc de tests lui-même a rencontré une erreur | à examiner |

Un **banc de tests** est le programme qui lance les tests un par un, attribue les statuts et les compte.

### `FAIL` contre `ERROR`

| | `FAIL` | `ERROR` |
|---|---|---|
| Qu'est-ce qui a échoué ? | le logiciel testé donne un mauvais résultat | le banc n'a pas pu lire ou lancer un test |
| Compté dans le résumé ? | oui (`unexpected failures` chez GCC) | non |
| Qui est en cause ? | le logiciel, le test ou la machine | le fichier de test ou le banc |

Le point à retenir : un résumé sans aucun échec peut cacher des `ERROR`. Il faut les chercher à part.

## DejaGnu, le banc de tests de GCC

La suite de GCC est écrite avec [DejaGnu](https://www.gnu.org/software/dejagnu/), un banc de tests piloté par des fichiers écrits en [Tcl](https://www.tcl-lang.org/) (un langage de script). Un petit essai suffit à voir apparaître tous les statuts.

```text
demo/                        le dossier d'essai
└── testsuite/               les tests
    └── demo.test/           le nom avant le point est celui de l'outil testé (demo)
        └── exemple.exp      un fichier de test (extension .exp)
```

```tcl
pass "addition"                        ;# le test a réussi
fail "soustraction"                    ;# le test a échoué
setup_xfail "*-*-*"                    ;# le prochain test doit échouer, sur toute machine
fail "division par zéro"               ;# il échoue : c'est prévu
setup_xfail "*-*-*"                    ;# même annonce pour le test suivant
pass "ancien bogue"                    ;# il réussit alors qu'on attendait un échec
unsupported "carte graphique absente"  ;# rien à tester sur cette machine
unresolved "réponse illisible"         ;# impossible de conclure
error "directive illisible"            ;# erreur dans le fichier de test lui-même
```

`runtest` est la commande de DejaGnu. `--tool demo` désigne ce qu'on teste.

```bash
cd demo                # se placer dans le dossier d'essai
runtest --tool demo    # lance les tests ; écrit demo.sum et demo.log
```

Le fichier `demo.sum` (*summary*, résumé) donne une ligne par résultat. Voici ses lignes de statut, sans le détail de l'erreur Tcl ni les lignes `ERROR` répétées en fin de fichier :

```text
PASS: addition
FAIL: soustraction
XFAIL: division par zéro
XPASS: ancien bogue
UNSUPPORTED: carte graphique absente
UNRESOLVED: réponse illisible
ERROR: tcl error sourcing ./testsuite/demo.test/exemple.exp.
ERROR: tcl error code NONE
ERROR: directive illisible
UNRESOLVED: testcase './testsuite/demo.test/exemple.exp' aborted due to Tcl error

		=== demo Summary ===

# of expected passes		1
# of unexpected failures	1
# of unexpected successes	1
# of expected failures		1
# of unresolved testcases	2
# of unsupported tests		1
```

| Compteur du résumé | Statut compté |
|---|---|
| `expected passes` | `PASS` |
| `unexpected failures` | `FAIL` |
| `unexpected successes` | `XPASS` |
| `expected failures` | `XFAIL` |
| `unresolved testcases` | `UNRESOLVED` |
| `unsupported tests` | `UNSUPPORTED` |
| aucun | `ERROR` |

L'erreur a aussi arrêté la lecture du fichier, d'où le second `UNRESOLVED`.

### Les directives dans les fichiers de GCC

Dans GCC, un fichier de test est souvent un programme C dont les commentaires contiennent des **directives**, des consignes lues par le banc.

```c
/* { dg-do compile } */                        // consigne : compiler sans exécuter
/* { dg-options "-O2" } */                     // avec l'optimisation -O2
int doubler(int x) { return x * 2; }           // la fonction à compiler
/* { dg-final { scan-assembler-not "imul" } } */  // réussi si « imul » est absent
```

L'**assembleur** est la forme lisible des instructions du processeur, que le compilateur produit avant le programme final. `imul` est une instruction de multiplication : ce test vérifie que le compilateur a trouvé plus simple pour doubler un nombre.

| Directive | Rôle |
|---|---|
| `dg-do` | dit jusqu'où aller : `preprocess`, `compile`, `run`... |
| `dg-options` | ajoute des options au compilateur |
| `dg-final` | vérifie quelque chose une fois la compilation faite |
| `scan-assembler` | (dans `dg-final`) l'assembleur produit doit contenir ce motif |

La [liste des directives](https://gcc.gnu.org/onlinedocs/gccint/Directives.html) est dans la documentation interne de GCC. Une directive que le banc ne sait pas évaluer donne un `ERROR`. Exemple réel, raccourci par les points de suspension : `syntax error for " dg-do-if ... sse2_runtime ... sse4_runtime "`.

## Lire un résumé

Le **résumé** est le bloc de compteurs affiché à la fin.

### Glibc

```text
=== Summary of results ===
   4 FAIL
6452 PASS
 632 UNSUPPORTED
  16 XFAIL
   4 XPASS
```

`make check` se termine en erreur dès qu'un test a un autre statut que `PASS`, `XPASS`, `XFAIL` ou `UNSUPPORTED` : ici, les 4 `FAIL` suffisent. Une erreur en fin de commande (un [code de sortie](/?c=langages&s=c&p=exit-et-codes-de-retour) différent de 0) ne dit donc pas si le problème est grave.

Juste avant les compteurs, la Glibc affiche les lignes qui ne sont ni `PASS` ni `XFAIL`, mais les quelques `FAIL` y sont noyés parmi les centaines d'`UNSUPPORTED`. La liste complète est dans le fichier `tests.sum` du dossier de construction. La commande [`grep`](/?c=langages&s=bash&p=traitement-de-texte) n'affiche que les lignes qui correspondent à un **motif** (un modèle de texte recherché).

```bash
# ^ = début de ligne, (a|b) = a ou b : garde les seuls statuts à examiner
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED)" tests.sum
```

La sortie de chaque test, ce qu'il a écrit pendant qu'il tournait, est conservée dans un fichier `.out` à son nom, par exemple `io/tst-lchmod.out`.

### GCC

GCC teste plusieurs **composants** (le compilateur C, le C++, des bibliothèques...) et affiche un résumé pour chacun. Le script `test_summary`, fourni avec les sources, les rassemble. Le signe `|` envoie la sortie d'une commande à la suivante (voir les [redirections et pipes](/?c=langages&s=bash&p=redirections-et-pipes)).

```bash
# -A7 : affiche chaque ligne contenant « Summ » et les 7 lignes qui suivent
../contrib/test_summary | grep -A7 Summ

# la liste détaillée d'un composant, ici le compilateur C
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED)" gcc/testsuite/gcc/gcc.sum
```

## Un test qui dépasse son délai

Un test bloqué ne doit pas bloquer toute la suite : le banc l'arrête au bout d'un **délai**. Dans la Glibc, il est de 20 secondes par défaut (certains tests fixent le leur), multiplié par la [variable d'environnement](/?c=langages&s=bash&p=variables-denvironnement) `TIMEOUTFACTOR` (un réglage nommé, transmis au programme lancé). La valeur est un nombre entier.

Le fichier `.out` du test contient alors :

```text
Timed out: killed the child process
```

Il est suivi de deux **horodatages** (des dates à la seconde près ou mieux) :

| Ligne du `.out` | Ce qu'elle date |
|---|---|
| `Termination time` | le moment où le banc a arrêté le test |
| `Last write to standard output` | la dernière fois que le test a écrit quelque chose |

Si le test n'a rien écrit depuis son démarrage, l'écart entre les deux vaut à peu près le délai. Exemple observé : 14:27:58 puis 14:28:18, soit 20 secondes.

Une machine lente, chargée ou [virtuelle](/?c=infrastructure-devops&s=administration-systeme&p=virtualisation-et-choix-dos) (un ordinateur simulé par un autre) peut dépasser le délai sans que le logiciel ait le moindre défaut. On relance le seul test avec un délai plus long.

```bash
# depuis le dossier de construction
# $(...) est remplacé par la sortie de find : tous les fichiers .out sous ce dossier
# \* transmet l'étoile à find sans que le shell (le programme qui lit les commandes) la remplace
grep "Timed out" $(find -name \*.out)

# relance un seul test, avec un délai dix fois plus long
TIMEOUTFACTOR=10 make test t=stdlib/test-bz22786
```

```text
un test est en FAIL
  │
  v
lire son fichier .out : contient-il « Timed out » ?
  │
  ├── non ──> chercher la cause (message d'erreur du .out)
  │
  └── oui ──> relancer avec un TIMEOUTFACTOR plus grand
                │
                ├── PASS ──> machine trop lente pour le délai
                │
                └── FAIL ──> chercher la cause
```

Le test `stdlib/test-bz22786`, qui construit un chemin de plus de 2 Gio (environ 2 milliards d'octets), est un exemple de test long.

## Comparer à des journaux de référence

Un nombre d'échecs ne veut rien dire tout seul. Il faut un point de comparaison : un **journal de référence**, l'enregistrement de la même suite lancée par quelqu'un dont la construction est réputée bonne.

| Source | Contenu |
|---|---|
| Le livre LFS | les [journaux de ses propres constructions](https://www.linuxfromscratch.org/lfs/build-logs/12.4/), sur deux machines nommées d'après leur processeur (Ultra5-125H et i7-14700K), dans un sous-dossier `test-logs/` |
| Le projet GCC | les résultats envoyés à la liste de diffusion [gcc-testresults](https://gcc.gnu.org/ml/gcc-testresults/) (des courriels publics, reçus par tous les abonnés), comme le conseille sa [page sur les tests](https://gcc.gnu.org/install/test.html) |

### Glibc : les totaux

Ces chiffres viennent de la Glibc 2.42, construite d'après le livre LFS 12.4 : une construction dans une machine virtuelle, et les deux journaux du livre.

| Statut | Machine virtuelle | i7-14700K | Ultra5-125H |
|---|---|---|---|
| `PASS` | 6452 | 6563 | 6564 |
| `UNSUPPORTED` | 632 | 521 | 521 |
| `XFAIL` | 16 | 16 | 16 |
| `XPASS` | 4 | 4 | 4 |
| `FAIL` | 4 | 4 | 3 |
| **Total** | 7108 | 7108 | 7108 |

Le total est le même partout. La machine virtuelle compte une centaine de `PASS` de moins et autant d'`UNSUPPORTED` de plus. Les journaux de référence contiennent eux aussi des `FAIL` : le livre juge normaux quelques échecs qui dépendent de la machine et [cite les plus courants](https://www.linuxfromscratch.org/lfs/view/12.4/chapter08/glibc.html).

### GCC : les listes, pas seulement les totaux

Pour GCC 15.2.0, le bloc du compilateur C donne ceci.

| Compteur | Machine virtuelle | Les deux références |
|---|---|---|
| `expected passes` | 211 195 | 211 470 |
| `unexpected failures` | 6 | 4 |
| `expected failures` | 1476 | 1476 |

Six contre quatre : seuls les noms permettent de savoir lesquels sont nouveaux.

| Ce qu'on trouve | Machine virtuelle | Références | Conclusion |
|---|---|---|---|
| 4 échecs dans `pr90579.c` | oui | oui | connus, annoncés par le livre |
| 2 échecs dans `vect-pr114375.c` | oui | non | propres à cette machine |
| 16 lignes `ERROR`, sur 4 fichiers | oui | non | propres à cette machine |

La [règle du livre](https://www.linuxfromscratch.org/lfs/view/12.4/chapter08/gcc.html) : quelques échecs inattendus sont parfois inévitables, certains dépendent du matériel, et tant que les résultats ne sont pas très différents de ceux des journaux, on peut continuer.

### Comparer les listes automatiquement

| Commande | Rôle ici |
|---|---|
| [`curl`](https://curl.se/docs/manpage.html) | télécharge un fichier depuis une adresse web |
| `tr -d '\\'` | supprime toutes les barres obliques inverses `\` |
| `sort -u` | trie les lignes et supprime les doublons |
| `comm -23 a b` | affiche les lignes présentes dans `a` mais pas dans `b` (fichiers triés) |

Le `tr` évite un piège : un journal peut écrire le même test deux fois, avec un nombre différent de barres `\` (dans les deux références, 8 lignes `FAIL` pour 4 échecs). Sans ce nettoyage, `sort -u` les compte comme des lignes différentes.

```bash
# adresse du journal de GCC d'une des deux machines du livre
base=https://www.linuxfromscratch.org/lfs/build-logs/12.4/i7-14700K/test-logs
# télécharge ce journal sous le nom reference.log
# -f : échoue si le serveur répond par une erreur ; -sS : n'affiche que les erreurs
# -L : suit les redirections vers une autre adresse ; -o : nom du fichier écrit
curl -fsSL -o reference.log "$base/827-gcc-15.2.0"

# les statuts à examiner chez soi, sans \ et sans doublons
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED):" gcc/testsuite/gcc/gcc.sum |
  tr -d '\\' | sort -u > mes-echecs.txt
# les mêmes dans la référence (-a : traite le journal comme du texte)
grep -aE "^(FAIL|XPASS|ERROR|UNRESOLVED):" reference.log |
  tr -d '\\' | sort -u > echecs-reference.txt

# ce qui n'arrive que chez moi
comm -23 mes-echecs.txt echecs-reference.txt
```

Une liste vide signifie que tous vos échecs existent aussi dans la référence. Chaque ligne affichée est un test à examiner.

## Les pièges

| Piège | Conséquence | Alternative |
|---|---|---|
| Juger sur le code de sortie de `make check` | on bloque sur des échecs que la référence a aussi | lire le résumé, puis la liste |
| Ne lire que le résumé | on ignore quels tests ont échoué, et les `ERROR` de DejaGnu | chercher dans les fichiers `.sum` |
| Comparer seulement les totaux | un nouvel échec peut compenser un échec disparu | comparer les noms des tests |
| Ignorer un `FAIL` « parce qu'il y en a toujours » | un vrai défaut passe inaperçu | lire sa sortie et chercher sa cause |
| Conclure à un bogue sur un « Timed out » | du temps perdu sur une machine simplement lente | relancer avec un délai plus long |
| Compter les lignes d'un journal | un même test peut y figurer deux fois | dédoublonner, ou lire le résumé |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| Enregistrer toute la sortie dans un fichier (`make -k check 2>&1 \| tee journal.log` : [`2>&1`](/?c=langages&s=bash&p=redirections-et-pipes) garde aussi les erreurs, `tee` affiche et écrit) | la suite peut être longue, on ne la relance pas pour relire une ligne |
| Lister les `FAIL`, `XPASS`, `ERROR` et `UNRESOLVED` | ce sont les seuls à examiner |
| Comparer à une référence de la **même version** du logiciel | les tests changent d'une version à l'autre |
| Relancer un seul test, pas toute la suite | plus rapide et plus lisible |
| Noter la cause de chaque échec accepté | la prochaine construction se compare en quelques minutes |

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Statuts | `FAIL`, `UNRESOLVED` et `ERROR` sont à examiner ; `XFAIL` est prévu, `UNSUPPORTED` non applicable |
| Résumé | il compte, les fichiers `.sum` nomment les tests, les `.out` (Glibc) donnent leur sortie |
| Délai dépassé | relancer avec `TIMEOUTFACTOR` avant de soupçonner le logiciel |
| Référence | comparer les listes de tests, pas seulement les totaux |
| Décision | des échecs connus et peu nombreux ne bloquent pas ; un écart important ou inexpliqué, si |
