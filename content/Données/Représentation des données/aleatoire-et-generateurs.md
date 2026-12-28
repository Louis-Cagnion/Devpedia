---
order: 5
---

# L'aléatoire et les générateurs

Un processeur est une machine déterministe : à entrées identiques, sorties identiques. Il ne peut donc pas produire de hasard. Ce que fournissent les fonctions `random()` n'est pas de l'aléatoire, mais une suite de nombres **calculés** qui ressemble statistiquement à de l'aléatoire. D'où leur nom exact : générateurs de nombres **pseudo**-aléatoires (PRNG).

Cette distinction n'est pas un détail théorique : confondre les deux catégories de générateurs est une faille de sécurité classique.

## Un PRNG est une suite déterministe

Un PRNG part d'un état initial, la **graine** (*seed*), et applique une formule pour produire chaque valeur suivante. Même graine, même suite, toujours, sur toutes les machines.

```python
import random

random.seed(42)
print(random.randint(1, 100))  # 82
print(random.randint(1, 100))  # 15

random.seed(42)                # on repart de la meme graine
print(random.randint(1, 100))  # 82 -> identique
```

En C, `rand()` sans `srand()` utilise implicitement la graine `1` : un programme relancé produit **exactement la même suite**. D'où l'habitude de semer avec l'heure courante :

```c
srand(time(NULL));   // graine differente a chaque seconde
int tirage = rand() % 100;
```

**Ce déterminisme est souvent une qualité**, pas un défaut :

- **reproductibilité scientifique** : fixer la graine permet de rejouer exactement un entraînement de modèle (voir [L'entraînement et la descente de gradient](/?c=ia&s=fondamentaux-du-deep-learning&p=entrainement-descente-de-gradient)) ;
- **tests** : un test qui utilise du hasard doit être reproductible pour être diagnosticable ;
- **génération procédurale** : un monde de jeu entier peut être régénéré à l'identique à partir d'une seule graine.

## Le piège de la graine prévisible

Semer avec `time(NULL)` a un revers : l'heure est **connue de tous**. Si un jeton de session est tiré d'un PRNG semé avec l'horodatage, un attaquant qui connaît approximativement l'heure de création n'a que quelques milliers de graines à essayer pour régénérer la suite complète.

Plus grave : un PRNG classique est conçu pour être **rapide et bien réparti**, pas imprévisible. Avec suffisamment de valeurs observées, on peut retrouver l'état interne et **prédire toutes les valeurs suivantes**. Ce n'est pas une faiblesse d'implémentation, c'est hors de son cahier des charges.

## Deux familles à ne pas confondre

| | PRNG classique | CSPRNG (cryptographique) |
|---|---|---|
| Objectif | Vitesse, bonne répartition | Imprévisibilité |
| Prévisible ? | Oui, à partir de l'état | Non, même en connaissant les sorties |
| Source de graine | Souvent l'horloge | Entropie du système |
| [C](/?c=langages-de-programmation&s=c&p=c) | `rand()` | `getrandom()`, `/dev/urandom` |
| [Python](/?c=langages-de-programmation&s=python&p=python) | `random` | `secrets` |
| [PHP](/?c=langages-de-programmation&s=php&p=php) | `rand()`, `mt_rand()` | `random_bytes()`, `random_int()` |
| [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) | `Math.random()` | `crypto.getRandomValues()` |

**La règle est simple et sans exception : dès que la valeur doit être imprévisible, utilisez un CSPRNG.** Cela concerne les jetons de session, les jetons CSRF, les codes de réinitialisation de mot de passe, les sels, les identifiants secrets, les clés.

```python
import secrets
jeton = secrets.token_hex(32)     # imprevisible
```

```php
$jeton = bin2hex(random_bytes(32));   // et non uniqid() ou mt_rand()
```

Voir le chapitre [Sécuriser vos données](/?c=langages-de-programmation&s=php&p=securite) de [PHP](/?c=langages-de-programmation&s=php&p=php), où les jetons CSRF reposent précisément sur `random_bytes()`.

> À l'inverse, n'utilisez pas un CSPRNG pour mélanger une liste d'affichage ou simuler un dé : c'est plus lent et consomme de l'entropie sans bénéfice.

## D'où vient la vraie entropie ?

Le système d'exploitation collecte des évènements physiques difficilement prévisibles : intervalles précis entre les frappes clavier et les interruptions matérielles, bruit thermique, et sur les processeurs récents une instruction dédiée ([`RDRAND`](https://en.wikipedia.org/wiki/RDRAND)). Il en alimente un réservoir d'entropie, exposé sous Linux via [`/dev/urandom`](https://man7.org/linux/man-pages/man4/urandom.4.html).

C'est là qu'un CSPRNG puise sa graine, et c'est ce qui le rend imprévisible : la graine elle-même ne dépend d'aucune formule.

## Le biais du modulo

Une erreur discrète mais réelle : ramener un tirage dans un intervalle avec `%` **déséquilibre** les probabilités quand la plage du générateur n'est pas un multiple de l'intervalle.

```c
// rand() renvoie 0..32767, soit 32768 valeurs
int tirage = rand() % 3;   // 0..2
```

32768 n'est pas divisible par 3 : les valeurs `0` et `1` sortent 10 923 fois, la valeur `2` seulement 10 922 fois. Le biais est ici négligeable, mais il devient significatif quand l'intervalle demandé approche la plage du générateur.

La parade est de **rejeter** les tirages qui tombent dans la zone excédentaire, ou plus simplement d'utiliser une fonction qui le fait pour vous :

```python
random.randint(0, 2)  # gere la repartition uniforme
secrets.randbelow(3)  # idem, en version cryptographique
```

Le même raisonnement s'applique à `Math.random()` en [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) ou `mt_rand()` en [PHP](/?c=langages-de-programmation&s=php&p=php) : préférez la fonction dédiée à un `%` improvisé.

## `Random.int` en OCaml : la borne est exclue

En [OCaml](/?c=langages&s=ocaml&p=ocaml), [`Random.int n`](https://ocaml.org/manual/api/Random.html) rend un entier de `0` à `n - 1` : la **borne** `n` n'est jamais tirée. `Random.int 100` a donc 100 valeurs possibles, de 0 à 99. `n` doit être plus grand que 0 (`Random.int 0` lève l'[exception](/?c=langages&s=ocaml&p=exceptions) `Invalid_argument "Random.int"`) et plus petit que 2³⁰.

Pour obtenir « vrai » dans un pourcentage des cas, il faut compter les valeurs qui passent le test :

| Test | Valeurs qui passent | Chance réelle |
|---|---|---|
| `Random.int 100 <= 2` | 0, 1, 2 | 3 % |
| `Random.int 100 < 2` | 0, 1 | 2 % |
| `Random.int 100 + 1 <= 2` (`+ 1` décale le tirage sur 1 à 100) | 1, 2 | 2 % |

Une **simulation** le vérifie : on répète le tirage un grand nombre de fois et on compte les réussites. Ce fichier se lance avec la commande [`ocaml`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative#lancer-un-fichier-ocaml) :

```ocaml
let () =                                          (* point de départ du programme *)
  Random.init 42;                                 (* 42 est la graine *)
  let passages = 100_000 in                       (* _ sépare les milliers : 100000 *)
  let larges = ref 0 and stricts = ref 0 in       (* deux compteurs modifiables (ref) à 0 *)
  for _ = 1 to passages do                        (* répète 100000 fois *)
    if Random.int 100 <= 2 then incr larges;      (* incr ajoute 1 au compteur *)
    if Random.int 100 < 2 then incr stricts       (* second test, sur un autre tirage *)
  done;                                           (* fin de la boucle *)
  (* %d reçoit un entier, \n passe à la ligne, ! lit la valeur d'un compteur *)
  Printf.printf "<= 2 : %d\n< 2  : %d\n" !larges !stricts
```

```text
<= 2 : 2925
< 2  : 2023
```

Sur 100 000 tirages, `<= 2` réussit environ 3 000 fois et `< 2` environ 2 000. Les comptes exacts changent avec la graine.

## Deux tirages à la suite : la seconde chance n'est pas celle qu'on écrit

Une **[probabilité](/?c=fondamentaux&s=mathematiques&p=les-probabilites-de-base)** est la chance qu'un événement se produise. Supposons deux résultats, A et B, qui doivent chacun sortir 10 % du temps. On tire pour A, puis, **seulement si A a échoué**, on tire pour B avec encore 10 %.

```text
100 essais
 |-- 10 : A réussit (on s'arrête)
 `-- 90 : A échoue, on tire pour B
         |-- 10 % de 90 =  9 : B réussit   (9 % du total, et non 10 %)
         `-- le reste   = 81 : rien
```

Le second tirage ne porte que sur les 90 % restants. Pour que B sorte 10 % **du total**, il doit prendre 10 chances sur 90 : `Random.int 90 + 1 <= 10`.

```ocaml
(* Compte combien de fois le SECOND tirage réussit, pour [passages] essais. *)
let seconds valeurs passages =
  let reussis = ref 0 in                                        (* compteur à 0 *)
  for _ = 1 to passages do                                      (* un tour par essai *)
    if Random.int 100 + 1 <= 10 then ()                         (* A réussit : rien à faire *)
    else if Random.int valeurs + 1 <= 10 then incr reussis      (* sinon on tire pour B *)
  done;
  !reussis                                                      (* valeur rendue *)

let () =
  Random.init 42;                                               (* graine fixe *)
  Printf.printf "100 valeurs : %d\n" (seconds 100 100_000);     (* B tire parmi 100 valeurs *)
  Printf.printf "90 valeurs  : %d\n" (seconds 90 100_000)       (* B tire parmi 90 valeurs *)
```

```text
100 valeurs : 9146
90 valeurs  : 9900
```

| Second tirage | Calcul | Attendu | Mesuré sur 100 000 essais |
|---|---|---|---|
| Parmi 100 valeurs | 90 % × 10/100 | 9 % | 9,1 % |
| Parmi 90 valeurs | 90 % × 10/90 | 10 % | 9,9 % |

> **Bonne pratique :** en cas de doute sur une probabilité, la mesurer avec un petit fichier lancé à part, hors du projet, plutôt que la calculer de tête.

## Une croissance plafonnée : `min` contre le pas de trop

Même famille d'erreur, sans hasard : une taille grandit de 10 % à chaque pas jusqu'à une limite. Tester la limite **avant** de multiplier laisse le dernier pas la dépasser. La fonction `min a b`, qui rend la plus petite des deux valeurs, la plafonne.

```ocaml
let limite = 200.0                                        (* 200 pixels, nombre à virgule *)

(* Grossit [taille] jusqu'à la limite ; rend la taille finale et le nombre de pas. *)
let rec grandir taille pas plafonne =
  if taille >= limite then (taille, pas)                  (* limite atteinte : on s'arrête *)
  else
    let suivante = taille *. 1.1 in                       (* *. multiplie des flottants *)
    grandir (if plafonne then min limite suivante else suivante) (pas + 1) plafonne

let () =
  let taille, pas = grandir 50.0 0 false in               (* départ à 50, sans plafond *)
  Printf.printf "sans min : %.1f px en %d pas\n" taille pas;  (* %.1f : une décimale *)
  let taille, pas = grandir 50.0 0 true in                (* même départ, avec plafond *)
  Printf.printf "avec min : %.1f px en %d pas\n" taille pas
```

```text
sans min : 208.9 px en 15 pas
avec min : 200.0 px en 15 pas
```

`let rec` déclare une fonction qui s'appelle elle-même ([récursion](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur)). Au quatorzième pas, la taille vaut environ 189,9 : elle est sous la limite, donc elle est encore multipliée, et arrive à 208,9. `min limite suivante` la ramène à 200.

---

## 📋 Récapitulatif

| | |
|---|---|
| **À retenir** | Un PRNG classique est une suite déterministe (même graine = même suite) : utile pour les tests et la reproductibilité, mais jamais pour une valeur qui doit rester secrète. Un CSPRNG puise sa graine dans l'entropie du système, ce qui le rend imprévisible. |
| **Outils utilisables** | `secrets`/`random_bytes()`/`crypto.getRandomValues()` (CSPRNG) vs `random`/`rand()`/`Math.random()` (PRNG classique). |
| **Pièges à éviter** | Utiliser un PRNG classique (ou une graine prévisible comme l'horloge) pour un jeton de session, un sel, ou toute valeur devant rester secrète. Écrire `Random.int 100 <= 2` pour 2 % (c'est 3 %). Croire qu'un second tirage fait seulement après l'échec du premier garde la même chance sur le total. Tester une limite avant de multiplier, sans `min`. |
| **Bonnes pratiques** | CSPRNG systématique dès qu'une valeur doit être imprévisible ; utiliser une fonction dédiée (`randint`, `randbelow`) plutôt qu'un `%` improvisé pour ramener un tirage dans un intervalle. Mesurer une probabilité douteuse par simulation. |
