---
order: 6
---

# Les fonctions

Une fonction Python se déclare avec `def`. Les fonctions sont des **objets de première classe** : elles peuvent être stockées dans une variable, passées en argument à une autre fonction, ou renvoyées par une fonction, exactement comme n'importe quelle autre valeur.

## Déclarer et appeler une fonction

```python
def addition(a, b):
    return a + b

resultat = addition(2, 3)   # 5
```

## Paramètres par défaut

```python
def saluer(nom, message="Bonjour"):
    return f"{message} {nom}"

saluer("Jean")           # "Bonjour Jean"
saluer("Jean", "Salut")  # "Salut Jean"
```

> **Piège classique : ne jamais utiliser un objet mutable (liste, dict) comme valeur par défaut.** La valeur par défaut n'est évaluée **qu'une seule fois**, à la définition de la fonction, pas à chaque appel :

```python
# DANGER : cette liste est PARTAGÉE entre tous les appels
def ajouter_a_liste(element, liste=[]):
    liste.append(element)
    return liste

ajouter_a_liste(1)  # [1]
ajouter_a_liste(2)  # [1, 2] -> pas [2] ! la même liste par défaut a été réutilisée
```

La bonne pratique :

```python
def ajouter_a_liste(element, liste=None):
    if liste is None:
        liste = []   # une NOUVELLE liste, créée à chaque appel
    liste.append(element)
    return liste
```

## `*args` et `**kwargs` : un nombre variable d'arguments

```python
# *args : regroupe les arguments positionnels en excès dans un tuple
def somme(*nombres):
    return sum(nombres)

somme(1, 2, 3, 4)   # 10

# **kwargs : regroupe les arguments nommés en excès dans un dict
def afficher_infos(**options):
    for cle, valeur in options.items():
        print(f"{cle} : {valeur}")

afficher_infos(nom="Jean", age=25)
```

Un argument **positionnel** est reconnu à sa place (`somme(1, 2)`), un argument **nommé** à son nom (`age=25`). Le nom `args` ou `kwargs` n'est qu'une habitude : seules les étoiles comptent.

| Écriture dans la définition | Ce que la fonction reçoit | S'il n'y a rien en trop |
|---|---|---|
| `*args` | un [tuple](/?c=langages&s=python&p=listes-et-tuples#les-tuples-des-listes-immuables) (suite non modifiable) des arguments positionnels en trop | `()`, un tuple vide |
| `**kwargs` | un [dictionnaire](/?c=langages&s=python&p=dictionnaires-et-ensembles) (des paires nom et valeur) des arguments nommés en trop | `{}`, un dictionnaire vide |

À l'appel, `*` fait le chemin inverse sur une liste : chaque élément devient un argument positionnel.

```python
def volume(longueur, largeur, hauteur):
    # multiplie les trois dimensions reçues
    return longueur * largeur * hauteur

dimensions = [2, 3, 4]   # une liste de trois nombres
volume(*dimensions)      # 24 -> équivaut à volume(2, 3, 4)
```

### Quand les éviter

Si la fonction attend des arguments connus d'avance, écrivez leurs noms : Python signale alors un oubli.

```python
# l'âge est oublié à chacun des deux appels
def fiche(**infos):
    return infos                    # rend le dictionnaire reçu, quel qu'il soit

fiche(nom="Jean")                   # {'nom': 'Jean'} -> l'oubli passe inaperçu

def fiche_stricte(nom, age):
    return {"nom": nom, "age": age}  # les deux informations sont obligatoires

# TypeError : missing 1 required positional argument: 'age' (un argument obligatoire manque)
fiche_stricte(nom="Jean")
```

### Déballer un dict existant dans un appel

`**` fonctionne aussi dans l'autre sens : étaler les clés/valeurs d'un dict ORDINAIRE (pas forcément nommé `kwargs`, ni collecté via `**kwargs`) en arguments nommés d'un appel :

```python
def presenter(nom, age):
    return f"{nom} a {age} ans"

infos = {"nom": "Alice", "age": 30}
presenter(**infos)              # équivaut à presenter(nom="Alice", age=30)
```

À bien distinguer : `**kwargs` dans une **définition** de fonction COLLECTE les arguments nommés en excès dans un dict (vu ci-dessus) ; `**mon_dict` dans un **appel** fait l'inverse, il DÉBALLE un dict déjà existant pour l'étaler en arguments.

## Arguments uniquement par mot-clé

Un `*` seul dans la signature force tout ce qui suit à être passé par nom, jamais par position :

```python
def creer_utilisateur(nom, *, email, actif=True):
    return {"nom": nom, "email": email, "actif": actif}

creer_utilisateur("Jean", email="jean@exemple.com")  # OK
creer_utilisateur("Jean", "jean@exemple.com")        # TypeError : email doit être nommé
```

## Les fonctions lambda

Une fonction anonyme, limitée à une seule expression (pas de `return` explicite, pas de bloc multi-lignes) :

```python
double = lambda x: x * 2
double(5)   # 10

# usage typique : en argument d'une fonction qui attend un callback
nombres = [5, 2, 8, 1]
nombres_tries = sorted(nombres, key=lambda x: -x)  # tri décroissant
```

## La portée : où un nom existe

La **portée** d'un nom (d'une variable) est la partie du programme où ce nom désigne cette variable. Un nom affecté (avec `=`, `+=`...) dans une fonction est **local** : il n'existe que pendant l'appel, dans cette fonction. Un nom affecté en dehors de toute fonction est **global**.

```python
x = 1             # x global, créé en dehors de toute fonction

def essayer():
    x = 99        # crée un AUTRE x, local à essayer()

essayer()         # exécute la fonction
print(x)          # 1 -> le x de dehors n'a pas changé

def modifier():
    global x      # dans cette fonction, x désigne le x global
    x = 99        # modifie donc le x de dehors

modifier()        # exécute la fonction
print(x)          # 99
```

Python décide qu'un nom est local en lisant **toute** la fonction avant de l'exécuter. Le lire avant de l'affecter dans la même fonction lève donc une [exception](/?c=langages&s=python&p=gestion-des-erreurs) (une erreur qui interrompt le programme), `UnboundLocalError` (« variable locale sans valeur »), même si un nom identique existe dehors.

```python
total = 10             # total global

def ajouter():
    # UnboundLocalError : "+=" affecte total, donc total est local et n'a pas encore de valeur
    total += 1

ajouter()              # l'erreur se produit pendant cet appel
```

| Dans la fonction | Le nom désigne |
|---|---|
| seulement lu, jamais affecté | le nom trouvé dehors (fonction englobante, puis global) |
| affecté quelque part | un nom local, dans toute la fonction |
| déclaré `global x` | le nom global |
| déclaré `nonlocal x` | le nom d'une fonction englobante (voir ci-dessous) |

## Closures et `nonlocal`

Une fonction imbriquée peut lire les variables de la fonction englobante ; pour les **modifier**, `nonlocal` est nécessaire :

```python
def compteur():
    total = 0

    def incrementer():
        # sans ceci, "total += 1" créerait une nouvelle variable LOCALE à incrementer()
        nonlocal total
        total += 1
        return total

    return incrementer

compter = compteur()
compter()  # 1
compter()  # 2 -> "total" a bien été conservé entre les appels
```

Une **closure** est cette fonction imbriquée qui garde l'accès aux variables de la fonction englobante, même après la fin de celle-ci. Voir aussi [Les décorateurs](/?c=langages-de-programmation&s=python&p=decorateurs), qui s'appuie directement sur ce mécanisme.

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Un objet mutable (modifiable sur place : liste, dictionnaire) comme valeur par défaut | Il est partagé entre tous les appels, pas recréé à chaque fois | `None` par défaut, objet créé dans la fonction |
| Affecter un nom global dans une fonction sans `global` | Un nom local est créé, le global ne change pas | Renvoyer la valeur avec `return` |
| Lire un nom avant de l'affecter dans la même fonction | `UnboundLocalError` | Le passer en paramètre, ou le déclarer `global` ou `nonlocal` |
| `**kwargs` à la place d'arguments connus | Un oubli passe inaperçu | Nommer les paramètres |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| `None` comme valeur par défaut d'un paramètre mutable, puis créer l'objet dans la fonction | Chaque appel a son propre objet |
| Recevoir des valeurs en paramètres et les rendre avec `return`, plutôt que `global` | On voit à l'appel ce qui entre et ce qui sort |
| Réserver `*args` et `**kwargs` aux cas où le nombre d'arguments est réellement variable | Python signale un argument oublié |

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | Une fonction Python est un objet de première classe (stockable, passable en argument). `*args`/`**kwargs` gèrent un nombre variable d'arguments (tuple et dictionnaire) ; `*liste` et `**dictionnaire` les déballent à l'appel. Un nom affecté dans une fonction y est local, sauf `global` ou `nonlocal`. Une closure conserve l'accès aux variables de sa fonction englobante. |
| **Outils utilisables** | Paramètres par défaut, arguments uniquement par mot-clé (`*`), lambdas, `global`, `nonlocal`. |
