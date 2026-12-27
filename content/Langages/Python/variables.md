---
order: 1
---

# Les variables et types de base

Pour rappel, [une variable est une boîte étiquetée qui contient une valeur](/?c=bases-de-l-informatique&p=la-variable). Python est **dynamiquement typé** : une variable n'a pas de type déclaré à l'avance, elle prend simplement le type de la valeur qui lui est assignée, et peut changer de type librement au cours du programme (contrairement à [PHP](/?c=langages-de-programmation&s=php&p=php) ou C où le type d'une propriété/variable typée reste fixe une fois déclaré).

## Déclarer une variable

```python
age = 25          # int
prix = 9.99       # float
nom = "Devpédia"  # str
actif = True      # bool
rien = None       # équivalent de null/NULL

age = "vingt-cinq"    # parfaitement valide : age devient un str, sans rien déclarer
```

> **Note :** contrairement à [PHP](/?c=langages-de-programmation&s=php&p=php) (`$variable`), Python n'utilise aucun symbole particulier pour désigner une variable : juste un nom, en minuscules avec des underscores par convention (`nom_utilisateur`, pas `nomUtilisateur`).

## Vérifier le type d'une variable

```python
type(age)             # <class 'int'>
isinstance(age, int)  # True -> préféré à type() == int dans une condition
```

## Les opérateurs

```python
a, b = 5, 3   # affectation multiple en une seule ligne

a + b   # 8
a - b   # 2
a * b   # 15
a / b   # 1.6666... -> division réelle, toujours un float
a // b  # 1 -> division entière (floor division)
a % b   # 2 -> modulo
a ** b  # 125 -> puissance

a == b   # False
a != b   # True
a and b  # ET logique (pas '&&')
a or b   # OU logique (pas '||')
not a    # NON logique (pas '!')
```

> **Note :** Python utilise les mots-clés `and`/`or`/`not` plutôt que les symboles `&&`/`||`/`!` retrouvés en [PHP](/?c=langages-de-programmation&s=php&p=php), [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) ou C.

## `==` et `is` : la valeur ou l'objet ?

Ces deux opérateurs sont souvent confondus alors qu'ils posent deux questions différentes :

| Opérateur | Compare | Question posée |
|---|---|---|
| `==` | la **valeur** | "leur contenu est-il identique ?" |
| `is` | l'**identité** | "est-ce le même objet en mémoire ?" |

```python
a = [1, 2, 3]
b = [1, 2, 3]
c = a

a == b  # True  -> meme contenu
a is b  # False -> deux listes distinctes en memoire
a is c  # True  -> c et a designent le meme objet
```

C'est exactement la distinction entre comparaison par **valeur** et comparaison par **référence** que l'on retrouve en [C](/?c=langages-de-programmation&s=c&p=c) avec les pointeurs : `*p1 == *p2` (les valeurs pointées) contre `p1 == p2` (les adresses). Voir le chapitre [Les pointeurs](/?c=langages-de-programmation&s=c&p=pointeurs) de C.

### Pourquoi `is None` et pas `== None`

Pour tester si une variable vaut `None`, la convention Python est `is None` :

```python
if valeur is None:  # recommande
if valeur == None:  # a eviter
```

Deux raisons :

- `None` est un **singleton** : il n'en existe qu'une seule instance dans tout le programme. Tester l'identité est donc exact par construction, et légèrement plus rapide.
- `==` peut être **redéfini** par une classe via `__eq__`. Un objet peut donc parfaitement répondre `True` à `== None` tout en n'étant pas `None`, ce qui rend le test peu fiable.

C'est ce qui explique le motif de la sentinelle `None` utilisé pour les arguments par défaut mutables (voir le chapitre [Les fonctions](/?c=langages-de-programmation&s=python&p=fonctions)).

> Le même raisonnement s'applique à `True`/`False`, qui sont aussi des singletons. En pratique on écrit rarement `is True` : on teste directement `if condition:`.

## Les f-strings : insérer des variables dans du texte

```python
nom = "Jean"
age = 25

print(f"{nom} a {age} ans")             # Jean a 25 ans
print(f"Dans 10 ans : {age + 10} ans")  # une vraie expression, pas juste une variable
```

Les f-strings (préfixe `f` avant les guillemets) sont la méthode moderne recommandée, remplaçant `"{} a {} ans".format(nom, age)` ou la concaténation avec `+`.

### Le drapeau de conversion `!r`

```python
texte = ""
# Reçu : '' -> repr() : montre les guillemets, donc la chaîne vide se voit
print(f"Reçu : {texte!r}")
# Reçu :    -> insertion normale : rien à voir, illisible dans un message de debug
print(f"Reçu : {texte}")
```

`!r` appelle `repr(x)` avant l'insertion (équivalent à `f"{repr(x)}"`) : utile dans un message d'erreur pour distinguer `""` (chaîne vide) de `" "` (espace), ou plus généralement pour voir la valeur exacte reçue plutôt que son affichage "propre". `!s` (`str(x)`, le comportement par défaut) et `!a` (`ascii(x)`, échappe les caractères non-ASCII) existent aussi, plus rarement utiles.

### Écrire une accolade : `{{` et `}}`

Dans une f-string, les accolades `{ }` entourent une expression à calculer. Pour afficher une accolade, on la **double**. Une chaîne ordinaire (sans `f`) garde au contraire les deux accolades telles quelles.

```python
age = 25

print(f"{{age}} vaut {age}")   # {age} vaut 25 -> "{{" et "}}" donnent une seule accolade
print(f"{{{age}}}")            # {25} -> une accolade écrite, puis la valeur, puis une autre
print("{{age}}")               # {{age}} -> pas de f : rien n'est transformé
```

Une accolade seule dans une f-string (`f"}"`) est refusée avant même l'exécution, avec une `SyntaxError` (erreur d'écriture). La méthode `.format()`, citée plus haut, lit elle aussi `{{` comme une seule accolade.

## Immutabilité des chaînes de caractères

Comme en [PHP](/?c=langages-de-programmation&s=php&p=php), une chaîne Python est **immuable** : toute "modification" crée en réalité une nouvelle chaîne, elle ne modifie jamais l'originale en mémoire.

```python
texte = "bonjour"
texte.upper()  # renvoie "BONJOUR", NE MODIFIE PAS texte
print(texte)   # toujours "bonjour"

texte = texte.upper()  # il faut réassigner pour "garder" le changement
```

## Assembler une liste en chaîne : `str.join()`

```python
mots = ["Python", "est", "lisible"]

" ".join(mots)   # "Python est lisible"
", ".join(mots)  # "Python, est, lisible"
"".join(mots)    # "Pythonestlisible" -> séparateur vide : rien entre les éléments
```

> **Piège :** l'ordre est inversé par rapport à l'intuition venue d'autres langages : c'est le SÉPARATEUR qui appelle `.join()`, jamais la liste (`", ".join(mots)`, pas `mots.join(", ")`). `.join()` exige aussi que tous les éléments soient déjà des chaînes ; assembler une liste de nombres lève une `TypeError` sans conversion préalable (`", ".join(str(n) for n in nombres)`).

## Découper un texte en lignes : `str.splitlines()`

```python
texte = "ligne1\nligne2\r\nligne3"

# ["ligne1", "ligne2", "ligne3"]     -> reconnaît \n ET \r\n, aucun \n dans le résultat
texte.splitlines()
texte.split("\n")   # ["ligne1", "ligne2", "ligne3\r"]   -> "\r" reste collé à "ligne3"
```

`.splitlines()` reconnaît aussi bien `\n` (fins de ligne Unix) que `\r\n` (Windows) comme séparateur, sans jamais laisser de caractère de saut de ligne dans le résultat : plus fiable que `.split("\n")` sur un texte dont l'origine (donc la convention de fin de ligne) n'est pas garantie, par exemple un fichier téléchargé ou généré sur une autre machine.

## Résumé des types de base

| Type | Exemple | Équivalent [PHP](/?c=langages-de-programmation&s=php&p=php) |
|---|---|---|
| `int` | `25` | `int` |
| `float` | `9.99` | `float` |
| `str` | `"texte"` | `string` |
| `bool` | `True` / `False` | `bool` |
| `None` | `None` | `null` |

Voir aussi les chapitres sur les listes/tuples et les dictionnaires/ensembles pour les structures de données composites.

## Les pièges

| Piège | Conséquence |
|---|---|
| Confondre `==` et `is` | Deux objets au contenu identique ne sont pas forcément le même objet en mémoire |
| Appeler `texte.upper()` sans réassigner | `texte` ne change pas : une chaîne est immuable |
| `mots.join(", ")` au lieu de `", ".join(mots)` | C'est le séparateur qui appelle `.join()` |
| `.split("\n")` sur un texte aux fins de ligne Windows | Un `\r` reste collé aux lignes |
| Une accolade non doublée pour l'afficher dans une f-string | Elle est lue comme le début ou la fin d'une expression |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| `is None` plutôt que `== None` | `==` peut être redéfini par une classe |
| Les f-strings plutôt que la concaténation pour insérer une variable | Plus lisible |
| `{valeur!r}` dans un message d'erreur | On voit la valeur exacte reçue |
| `.splitlines()` pour découper un texte en lignes | Fonctionne avec `\n` et `\r\n` |

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | Python est dynamiquement typé : une variable prend le type de sa valeur, sans déclaration préalable, et peut en changer. `==` compare la valeur, `is` compare l'identité (le même objet en mémoire). Dans une f-string, `{{` et `}}` affichent une accolade. |
| **Outils utilisables** | `type()`/`isinstance()`, f-strings pour l'interpolation, `is None` pour tester une absence de valeur. |
