---
order: 7
---

# La gestion des erreurs

Python signale une erreur en levant une **exception**, qui interrompt l'exécution normale du programme sauf si elle est interceptée par un bloc `try`/`except`, un mécanisme similaire aux exceptions [PHP](/?c=langages-de-programmation&s=php&p=php) modernes (`throw`/`catch`).

## Lire une trace d'appels

Quand une exception n'est pas interceptée, Python s'arrête et affiche une **trace d'appels** (*traceback*) : la liste des appels de fonctions qui ont mené à l'erreur.

```python
def moyenne(notes):
    # divise la somme des notes par leur nombre
    return sum(notes) / len(notes)

def afficher(notes):
    print(moyenne(notes))    # appelle moyenne()

afficher([])                 # liste vide : len() vaut 0
```

Affichage obtenu (le chemin dépend de votre machine) :

```text
Traceback (most recent call last):          <- "appel le plus récent en dernier"
  File "/home/alice/moyennes.py", line 8, in <module>     <- 1er appel, hors de toute fonction
    afficher([])                 # liste vide : len() vaut 0
    ^^^^^^^^^^^^
  File "/home/alice/moyennes.py", line 6, in afficher     <- puis dans afficher()
    print(moyenne(notes))    # appelle moyenne()
          ^^^^^^^^^^^^^^                                  <- la partie en cause
  File "/home/alice/moyennes.py", line 3, in moyenne      <- appel le plus récent
    return sum(notes) / len(notes)                        <- la ligne qui a échoué
           ~~~~~~~~~~~^~~~~~~~~~~~
ZeroDivisionError: division by zero                       <- type et message de l'exception
```

Les flèches `<-` sont des annotations ajoutées ici, Python ne les affiche pas.

| À lire, dans cet ordre | Ce qu'on y trouve |
|---|---|
| La dernière ligne | Le type de l'exception et son message |
| Le bloc `File` juste au-dessus | Le fichier, le numéro et le texte de la ligne qui a échoué |
| Les blocs précédents, en remontant | Qui a appelé cette fonction, puis qui a appelé l'appelant |

## `try` / `except`

```python
try:
    resultat = 10 / 0
except ZeroDivisionError:
    print("Impossible de diviser par zéro")
```

## Intercepter plusieurs types d'exceptions

```python
try:
    nombre = int(input("Entrez un nombre : "))
    resultat = 10 / nombre
except ValueError:
    print("Ce n'est pas un nombre valide")
except ZeroDivisionError:
    print("Impossible de diviser par zéro")
except Exception as erreur:   # attrape tout le reste -> à placer en DERNIER
    print(f"Erreur inattendue : {erreur}")
```

> **Note :** intercepter `Exception` de façon trop large (ou pire, un `except:` nu, sans type) masque des erreurs de programmation qui devraient plutôt faire planter le programme pour être corrigées, à réserver aux cas où l'échec est vraiment attendu et déjà géré juste après.

## `else` et `finally`

```python
try:
    fichier = open("donnees.txt")
except FileNotFoundError:
    print("Fichier introuvable")
else:
    print("Fichier ouvert avec succès")    # exécuté SEULEMENT si aucune exception
    fichier.close()
finally:
    print("Tentative terminée")            # exécuté DANS TOUS LES CAS, exception ou pas
```

`finally` sert typiquement à libérer une ressource (fermer un fichier, une connexion...) qu'il y ait eu erreur ou non.

## Les modes de `open()`

`open(chemin)` (vu ci-dessus) ouvre par défaut en **lecture**. Un deuxième argument précise le mode d'ouverture :

| Mode | Signifie | Si le fichier existe déjà |
|---|---|---|
| `"r"` | Lecture (défaut) | Lit son contenu |
| `"w"` | Écriture | **ÉCRASE** tout le contenu existant |
| `"a"` | Ajout (*append*) | Écrit à la SUITE, sans rien effacer |
| `"x"` | Création exclusive | Échoue avec `FileExistsError` |

```python
with open("log.txt", "a", encoding="utf-8") as f:
    f.write("Nouvelle ligne\n")   # s'ajoute à la fin, le contenu précédent reste intact
```

> **Piège :** confondre `"w"` et `"a"` fait perdre silencieusement le contenu existant d'un fichier (`"w"` l'écrase dès l'ouverture, avant même d'écrire quoi que ce soit). Réserver `"w"` à un fichier qu'on veut délibérément remplacer.

> **Note :** un fichier ouvert avec `"a"` pour rester ouvert toute la durée d'un programme (ex. un fichier de log) se passe généralement de `with`, puisque la ressource ne doit PAS être libérée après un seul bloc : `with` reste préférable dans tous les autres cas.

## Lever ses propres exceptions

```python
def calculer_age(annee_naissance):
    if annee_naissance > 2026:
        raise ValueError("L'année de naissance ne peut pas être dans le futur")
    return 2026 - annee_naissance
```

## Créer une exception personnalisée

```python
class SoldeInsuffisantError(Exception):
    pass

def retirer(solde, montant):
    if montant > solde:
        message = f"Solde de {solde}€ insuffisant pour retirer {montant}€"
        raise SoldeInsuffisantError(message)
    return solde - montant

try:
    retirer(100, 150)
except SoldeInsuffisantError as erreur:
    print(erreur)
```

Une exception personnalisée hérite de `Exception` (ou d'une sous-classe plus précise), ce qui permet de la distinguer des autres dans un `except` ciblé, plutôt que de se reposer sur un message d'erreur générique.

## Chaîner une exception avec `raise ... from`

Quand une fonction intercepte une exception technique et en relance une autre plus parlante pour l'appelant (une erreur "métier"), `raise ... from` garde une trace de la cause d'origine :

```python
class ConfigurationError(Exception):
    pass

def charger_configuration(chemin):
    try:
        with open(chemin) as fichier:
            return fichier.read()
    except FileNotFoundError as erreur:
        raise ConfigurationError(f"Configuration introuvable : {chemin}") from erreur

try:
    charger_configuration("config.ini")
except ConfigurationError as erreur:
    print(erreur)             # message métier, lisible par l'appelant
    print(erreur.__cause__)   # FileNotFoundError d'origine, toujours accessible
```

L'appelant peut intercepter uniquement `ConfigurationError` (sans connaître `FileNotFoundError`), tout en gardant, via `__cause__`, l'exception technique complète pour le debug.

| Forme | Ce qui est gardé | Message affiché dans la trace |
|---|---|---|
| `raise Nouvelle(...)` (sans `from`, dans un `except`) | Chaînage implicite (`__context__`) | "During handling of the above exception, another exception occurred" |
| `raise Nouvelle(...) from erreur` | Chaînage explicite (`__cause__`) | "The above exception was the direct cause of the following exception" |
| `raise Nouvelle(...) from None` | Rien : la cause d'origine est effacée | Aucune trace de l'exception d'origine |

> **Piège :** `raise ... from None` fait disparaître l'exception d'origine de la trace, y compris dans les logs. À réserver aux cas où le détail technique n'apporte vraiment rien à l'appelant ; dans le doute, garder `from erreur` plutôt que de couper la trace.

## Vérifier une hypothèse avec `assert`

`assert condition, message` ne fait rien si la condition est vraie, et lève `AssertionError` avec le message si elle est fausse. Il sert à vérifier ce que le programme suppose toujours vrai (une **hypothèse interne**) et à écrire des [tests](/?c=tests&p=tests-unitaires).

```python
def moyenne(notes):
    # hypothèse : le code appelant ne fournit jamais de liste vide
    assert len(notes) > 0, "liste de notes vide"
    return sum(notes) / len(notes)

moyenne([])   # AssertionError: liste de notes vide
```

**Jamais pour contrôler une entrée extérieure** (saisie, fichier, réseau) : Python lancé avec l'option `-O` (« optimiser »), ou avec la [variable d'environnement](/?c=langages&s=python&p=modules-et-environnements) `PYTHONOPTIMIZE=1` (un réglage transmis au programme par le système), **supprime** tous les `assert`. La constante `__debug__` vaut alors `False`, contre `True` d'ordinaire.

```bash
python3 programme.py                   # les assert sont exécutés
python3 -O programme.py                # les assert sont supprimés
# même effet que -O, pour cette seule commande
PYTHONOPTIMIZE=1 python3 programme.py
```

Pour une entrée, on écrit un test qui reste toujours actif :

```python
def lire_age(texte):
    age = int(texte)          # ValueError si le texte n'est pas un nombre
    if age < 0:               # contrôle conservé même avec -O
        raise ValueError("l'âge ne peut pas être négatif")
    return age                # l'âge est valide
```

## Le gestionnaire de contexte `with`

`with` garantit qu'une ressource est correctement libérée, **même en cas d'exception** : un fichier ouvert avec `with` se ferme toujours automatiquement à la sortie du bloc :

```python
with open("donnees.txt") as fichier:
    contenu = fichier.read()
# fichier.close() est appelé automatiquement ici, que tout se soit bien passé ou non
```

> **Note :** ceci repose sur les méthodes spéciales `__enter__`/`__exit__` (voir [La programmation orientée objet](/?c=langages-de-programmation&s=python&p=poo)) ; n'importe quelle classe personnalisée peut définir ces deux méthodes pour devenir utilisable avec `with` (ex. gérer l'ouverture/fermeture d'une connexion réseau ou base de données).

## Les pièges

| Piège | Conséquence |
|---|---|
| Intercepter `Exception` (ou un `except:` nu) trop largement | Des erreurs de programmation sont masquées au lieu de faire planter le programme pour être corrigées |
| Ouvrir en `"w"` au lieu de `"a"` | Le contenu existant est perdu |
| `raise ... from None` | L'exception d'origine disparaît de la trace |
| Contrôler une entrée extérieure avec `assert` | Le contrôle disparaît avec `-O` ou `PYTHONOPTIMIZE=1` |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| Intercepter le type d'exception le plus précis possible | Les autres erreurs restent visibles |
| Utiliser `with` pour toute ressource à fermer ou libérer | Elle l'est même après une erreur |
| Chaîner avec `raise ... from erreur` pour convertir une erreur technique en erreur métier (parlante pour le domaine du programme) | La cause d'origine est conservée |
| Lire la trace en commençant par la dernière ligne | Elle nomme l'erreur |
| `assert` pour les hypothèses internes et les tests, `if ... raise ValueError(...)` pour les entrées | Le contrôle des entrées reste toujours actif |

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | `try`/`except`/`else`/`finally` structure la gestion d'erreurs. `with` garantit qu'une ressource est libérée même en cas d'exception, via `__enter__`/`__exit__`. Une trace d'appels va de l'appel le plus ancien au plus récent et finit par le type et le message de l'exception. `assert` peut être supprimé par `-O`. |
| **Outils utilisables** | Exceptions personnalisées (héritent de `Exception`), `with`, `raise`, `assert`. |
