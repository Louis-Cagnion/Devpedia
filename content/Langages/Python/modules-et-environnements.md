---
order: 13
---

# Modules, pip et environnements virtuels

Un projet Python dépasse rarement un seul fichier bien longtemps : ce chapitre couvre comment organiser du code en plusieurs fichiers (modules), installer des bibliothèques externes (`pip`), et isoler les dépendances d'un projet à l'autre (environnements virtuels).

## Importer un module

```python
# fichier calculs.py
def addition(a, b):
    return a + b
```

```python
# fichier main.py
import calculs

print(calculs.addition(2, 3))   # 5, accès via le nom du module

from calculs import addition     # importe directement la fonction, sans préfixe
print(addition(2, 3))

import calculs as c               # renomme le module importé
print(c.addition(2, 3))
```

### `from ... import` charge quand même tout le module

Un **module** est un fichier de code Python (ou un composant fourni avec Python, comme `math`, les fonctions mathématiques) dont on peut importer les noms. `from math import sqrt` exécute le module en entier ; seule change la liste des noms ajoutés au fichier. Le dictionnaire `sys.modules` (du module `sys`, qui donne accès aux réglages du Python en cours d'exécution) liste les modules déjà chargés :

```python
import sys

print("math" in sys.modules)   # False : math n'est pas encore chargé
from math import sqrt          # charge math, mais n'ajoute que le nom sqrt

print("math" in sys.modules)   # True : le module entier est en mémoire
print(math.floor(2.5))         # NameError : le nom math n'existe pas dans ce fichier
```

### Un nom importé puis redéfini

`from math import sqrt` et `def sqrt(...)` font la même chose : ils attachent une valeur au nom `sqrt` du fichier. Le fichier s'exécute de haut en bas et un nom ne désigne qu'une valeur à la fois : la dernière instruction exécutée l'emporte.

```python
from math import sqrt


def sqrt(x):                 # le nom sqrt désigne maintenant cette fonction
    return "ma fonction"


print(sqrt(16))              # ma fonction
print(sqrt)                  # <function sqrt at 0x...> : la fonction du fichier
```

Dans l'ordre inverse, c'est la fonction de `math` qui reste :

```python
def sqrt(x):
    return "ma fonction"


from math import sqrt        # l'import vient après : il remplace la fonction

print(sqrt(16))              # 4.0 : la racine carrée de math
print(sqrt)                  # <built-in function sqrt> : la fonction de math
```

`print(sqrt)` montre ce que le nom désigne : `built-in` signale une fonction intégrée à l'interpréteur (le programme qui exécute Python) ; `0x...` est son adresse en mémoire, qui peut changer d'un lancement à l'autre.

Python n'émet ni erreur ni avertissement, contrairement au [C compilé](/?c=langages&s=c&p=compilation), où deux définitions de `f` dans un même fichier donnent `error: redefinition of 'f'`. On peut donc remplacer une fonction importée sans le voir.

Un **outil de contrôle du code** (un programme qui relit le code sans l'exécuter) le repère. Avec `pyflakes` (à installer avec `pip`, présenté plus bas), sur le premier exemple enregistré dans `main.py` :

```bash
python -m pyflakes main.py   # main.py:4:1: redefinition of unused 'sqrt' from line 1
```

Il ne signale rien si le premier `sqrt` a été utilisé avant d'être remplacé.

### `from math import *`

L'étoile ajoute au fichier tous les noms publics du module (par défaut, ceux qui ne commencent pas par `_`), utilisables sans préfixe. Elle peut écraser un nom existant sans que la ligne d'import le montre :

```python
print(pow(2, 3))     # 8 : la fonction pow fournie par Python
from math import *   # ajoute sqrt, floor... et un autre pow

print(sqrt(16))      # 4.0
print(pow(2, 3))     # 8.0 : c'est désormais math.pow, qui renvoie un nombre à virgule
```

## Où `import` cherche un module : `sys.path`

`import` prend un **nom de module**, pas un chemin : `import outils/calculs` est une `SyntaxError`. Python cherche ce nom dans les dossiers de la liste `sys.path`, dans l'ordre (sauf module déjà chargé ou intégré à l'interpréteur, comme `sys`). Avec `python main.py`, le premier de ces dossiers est celui de `main.py`.

### Charger un module par le chemin de son fichier

Le module `importlib.util` charge un fichier situé hors de `sys.path`, ici `outils/calculs.py`, qui contient la fonction `addition` :

```python
import importlib.util
import sys

# décrit le module à charger : le nom à lui donner, puis son fichier
spec = importlib.util.spec_from_file_location("calculs", "outils/calculs.py")
calculs = importlib.util.module_from_spec(spec)   # crée le module, encore vide
sys.modules["calculs"] = calculs                  # l'enregistre parmi les modules chargés
spec.loader.exec_module(calculs)                  # exécute le fichier dans ce module

print(calculs.addition(2, 3))                     # 5
```

Le chemin `outils/calculs.py` est relatif : il part du dossier depuis lequel la commande est lancée.

## `if __name__ == "__main__":`

Chaque fichier Python possède une variable spéciale `__name__` : elle vaut `"__main__"` uniquement si le fichier est **exécuté directement**, et le nom du module s'il est **importé** depuis un autre fichier.

```python
# calculs.py
def addition(a, b):
    return a + b

if __name__ == "__main__":
    # ne s'exécute QUE si on lance "python calculs.py" directement
    print("Test rapide :", addition(2, 3))
```

> **Note :** ce garde-fou permet à un fichier de servir à la fois de module réutilisable (importé sans rien exécuter d'inattendu) et de script autonome (testable directement), sans que ces deux usages interfèrent.

## `pip` : installer des bibliothèques externes

```bash
pip install requests          # installe une bibliothèque
pip install requests==2.31.0  # installe une version précise
pip uninstall requests        # désinstalle
pip list                      # liste les bibliothèques installées
```

Un **paquet** est une bibliothèque telle que `pip` la télécharge et l'installe. `pip` la range dans le dossier `site-packages` du Python auquel il appartient, qui n'est pas forcément celui que lance la commande `python`. Pour le savoir :

```bash
python3 -m pip --version   # pip X from /chemin/.../site-packages/pip (python 3.x)
```

Écrire `python -m pip install requests` (ou `python3 -m pip`) garantit que le paquet va dans le Python nommé au début de la commande.

> **Piège :** `pip` installe le nom tapé, tel quel : une faute de frappe peut installer un paquet imitateur, au nom proche d'un paquet connu (voir [Le typosquatting de paquets](/?c=securite&s=cybersecurite&p=securite-des-dependances#le-typosquatting-de-paquets)).

## `requirements.txt` : figer les dépendances d'un projet

```text
requests==2.31.0
numpy==1.26.0
```

```bash
pip freeze > requirements.txt    # génère ce fichier depuis l'environnement actuel
pip install -r requirements.txt  # réinstalle exactement les mêmes versions ailleurs
```

## Les environnements virtuels

Sans isolation, `pip install` installe les bibliothèques **globalement** sur la machine : deux projets qui ont besoin de versions différentes d'une même bibliothèque entrent alors en conflit. Un **environnement virtuel** crée une installation Python isolée, propre à un projet :

```bash
python -m venv .venv             # crée un environnement virtuel dans le dossier .venv

source .venv/bin/activate        # active l'environnement (Linux/macOS)
# Windows, à la place de la ligne précédente : .venv\Scripts\activate

pip install requests             # installe UNIQUEMENT dans cet environnement

deactivate                       # quitte l'environnement virtuel
```

Sous Windows, dans [PowerShell](/?c=langages&s=powershell&p=variables-denvironnement) (un programme où l'on tape des commandes), le script d'activation s'écrit :

```powershell
.venv\Scripts\Activate.ps1   # active l'environnement
```

> **Note :** une fois activé, `pip install` et `python` pointent vers les exécutables **de l'environnement virtuel**, pas ceux installés globalement sur le système : c'est ce qui garantit l'isolation. Le dossier `.venv/` ne doit jamais être versionné avec [Git](/?c=git&p=git) (voir [Le fichier .gitignore](/?c=git&p=gitignore)) : il se régénère entièrement à partir de `requirements.txt`.

### Pourquoi un environnement par projet

Sans environnement virtuel, `pip install` range le paquet dans un `site-packages` de la machine (celui du Python ou celui de l'utilisateur), commun à tous les projets. Ce dossier ne garde qu'une version d'un paquet : si le projet A exige la version 1 et le projet B la version 2, installer l'une remplace l'autre. `pip list` montre la différence :

```bash
python3 -m pip list          # hors environnement : les paquets du Python de la machine
source .venv/bin/activate    # active un environnement tout juste créé
pip list                     # pip seulement
deactivate                   # quitte l'environnement
```

> **Note :** certaines distributions Linux (des versions de Linux, comme Ubuntu) refusent `pip install` hors environnement virtuel, avec l'erreur `externally-managed-environment` : le Python de la machine y est réservé au système.

### Ce que contient le dossier `.venv`

| Contenu | Windows | Linux |
|---|---|---|
| Les programmes de l'environnement (Python, `pip`, activation) | `Scripts` : `python.exe`, `pip.exe`, `Activate.ps1` | `bin` : `python`, `pip`, `activate` |
| Les paquets installés (`pip` seul au départ) | `Lib\site-packages` | `lib/pythonX.Y/site-packages` (`X.Y` : version de Python) |
| La configuration, dont la ligne `home` | `pyvenv.cfg` | `pyvenv.cfg` |

La ligne `home` de `pyvenv.cfg` indique le dossier du Python de la machine qui a servi à créer l'environnement. Sous Linux, `bin/python` est un lien symbolique (un fichier qui renvoie vers un autre) qui mène à ce Python.

### Ce que fait l'activation

[`PATH`](/?c=langages&s=bash&p=variables-denvironnement#path-comment-le-shell-trouve-une-commande) est la liste des dossiers où le shell (le programme qui lit les commandes tapées) cherche une commande. L'activation place `bin` (ou `Scripts`) **en tête** de `PATH` : le shell prend le premier `python` trouvé, donc celui de l'environnement. `deactivate` retire ce dossier. Pour le vérifier sous Linux (`command -v` affiche le chemin du programme qui serait lancé) :

```bash
command -v python          # avant : le Python de la machine, ex. /usr/bin/python
source .venv/bin/activate  # active l'environnement
command -v python          # après : .../.venv/bin/python
deactivate                 # quitte l'environnement
command -v python          # de nouveau celui de la machine
```

Sous Windows PowerShell, la même vérification s'écrit :

```powershell
(Get-Command python).Source   # chemin du python.exe qui serait lancé
```

### Pourquoi `.venv` ne se copie pas

Un environnement virtuel contient des chemins propres à la machine et à son emplacement :

- **Windows** : la ligne `home` de `pyvenv.cfg` désigne le Python de la machine. Un `.venv` copié dont ce chemin manque ne démarre pas : essayé avec Python 3.14.10, `did not find executable at '…\python.exe'`, code de sortie (le nombre qu'un programme renvoie en se terminant) 103.
- **Linux** : les scripts `activate` et `pip` contiennent le chemin complet du dossier d'origine. Activer une copie faite sur la même machine lance donc encore le Python de l'original.

On versionne `requirements.txt` à la place, puis on recrée l'environnement et on lance `pip install -r requirements.txt`. `pip freeze` n'y inscrit pas `pip` lui-même.

## `os.environ` : les variables d'environnement du processus

> **Note :** à ne pas confondre avec l'environnement virtuel vu juste au-dessus : celui-ci isole les **bibliothèques** installées, alors qu'`os.environ` donne accès aux **variables d'environnement** du système (des paires clé/valeur définies en dehors de Python, ex. `PATH`, une clé d'API secrète...) -- deux notions distinctes qui ne partagent que le mot "environnement".

`os.environ` se comporte comme un [dictionnaire](/?c=langages-de-programmation&s=python&p=dictionnaires-et-ensembles) : lecture, écriture, suppression suivent exactement les mêmes règles.

```python
import os

os.environ["CHEMIN_CONFIG"]                    # lève une KeyError si la variable n'existe pas
os.environ.get("CHEMIN_CONFIG")                # None si absente, pas d'erreur
os.environ.get("CHEMIN_CONFIG", "/etc/config") # valeur par défaut si absente

os.environ["NOUVELLE_VAR"] = "valeur"  # crée ou modifie une variable
# supprime sans erreur si déjà absente (contrairement à del)
os.environ.pop("NOUVELLE_VAR", None)
```

> **Piège :** modifier `os.environ` ne change QUE le processus Python courant, et les processus enfants lancés **après coup** (via [subprocess](/?c=langages-de-programmation&s=python&p=sous-processus-et-flux-standard)), qui héritent d'une copie de l'environnement au moment de leur création -- jamais le shell qui a lancé le script, ni le reste du système. Fermer le script et rouvrir un terminal ne montre donc jamais une variable ajoutée via `os.environ[...] = ...`.

> **Piège :** le défaut de `os.environ.get(cle, defaut)` ne s'applique QUE si la clé est absente, jamais si sa valeur est une chaîne vide. Une variable déclarée par erreur avec une valeur vide (ex. dans la configuration d'un outil externe, un secret manquant) reste bien présente pour `os.environ.get`, qui renvoie donc `""`, pas la valeur par défaut :
>
> ```python
> os.environ["SEUIL"] = ""
> os.environ.get("SEUIL", "50")  # -> "", PAS "50" : la cle existe, meme vide
> int(os.environ.get("SEUIL", "50"))  # ValueError: invalid literal for int() with base 10: ''
> ```
>
> **Bonne pratique :** face à une variable qui peut être déclarée vide plutôt qu'absente, utiliser `os.environ.get(cle) or defaut` (l'opérateur `or` retombe sur `defaut` pour toute valeur "fausse" en Python, y compris une chaîne vide), et non `os.environ.get(cle, defaut)` seul.

## Organiser un projet en package

```text
mon_projet/
├── mon_package/
│   ├── __init__.py     # rend le dossier importable comme un package
│   ├── calculs.py
│   └── utils.py
└── main.py
```

```python
from mon_package import calculs
from mon_package.utils import une_fonction
```

Un simple fichier `__init__.py` (même vide) suffit à faire d'un dossier un **package** importable, regroupant plusieurs modules sous un même espace de noms.

> **Note :** depuis Python 3.3, `__init__.py` n'est plus obligatoire pour qu'un dossier soit importable : sans lui, Python le traite comme un **namespace package** ([PEP 420](https://peps.python.org/pep-0420/)). La différence est visible en pratique : sur un package classique (avec `__init__.py`), `mon_package.__file__` pointe vers ce fichier ; sur un namespace package, `__file__` vaut `None` et `__path__` devient un objet spécial plutôt qu'une simple liste. Un dossier sans `__init__.py` reste donc importable, mais ne se comporte pas exactement comme un package classique pour tout le code qui inspecte ces attributs.

## `pyproject.toml` : le packaging moderne

`requirements.txt` fige des versions, mais ne décrit pas le projet lui-même (son nom, comment l'installer, ses métadonnées) : `pyproject.toml` centralise cette description dans un format standard, reconnu par les outils de packaging modernes (`setuptools`, `poetry`...) :

```toml
[project]
name = "mon-projet"
version = "0.1.0"
dependencies = ["requests==2.31.0"]

[tool.setuptools.packages.find]
where = ["."]
```

`[tool.setuptools.packages.find]` détecte par défaut les packages classiques (avec `__init__.py`) et aussi les namespace packages (dossiers sans `__init__.py`) ; la ligne `namespaces = false` limite la recherche aux packages classiques. La fonction `find_namespace_packages`, elle, sert dans l'ancien fichier de configuration `setup.py`, où `find_packages` ignore les dossiers sans `__init__.py`.

```bash
pip install -e .   # installation "editable"
```

L'installation **éditable** (`pip install -e .`) installe le projet sans copier ses fichiers dans l'environnement virtuel : elle crée à la place un fichier `.pth` qui pointe vers le dossier source. Modifier le code source prend effet immédiatement, sans réinstallation, ce qui rend cette commande indispensable en développement actif d'une bibliothèque.

## Le Python "portable" (*embeddable*) et le fichier `._pth`

Une installation Python classique ajoute automatiquement le dossier du script lancé à `sys.path` (la liste des dossiers où `import` cherche un module). Le **Python embarqué** (distribution ZIP minimale de [python.org](https://docs.python.org/3/using/windows.html#the-embeddable-package), sans droits administrateur requis, utilisée par exemple pour livrer un outil sans dépendre d'une installation système) fonctionne différemment :

```text
python-3.12.0-embed-amd64/
├── python.exe
├── python312.zip     # la bibliothèque standard, compressée
├── python312._pth    # la liste FIGÉE des dossiers de sys.path
└── mon_script.py
```

```text
# python312._pth
python312.zip
.
#import site          # commenté : site-packages désactivé, installation plus légère
```

Le fichier `._pth` **fige** entièrement `sys.path` à cette liste : contrairement à une installation classique, le dossier du script lancé n'y est PAS ajouté automatiquement.

```python
# mon_script.py, situé dans le même dossier
import sys
sys.path.insert(0, ".")  # sans ceci, un package voisin non listé dans ._pth reste introuvable

import mon_package
```

> **Piège :** un projet qui tourne sans problème avec une installation Python classique peut échouer avec `ModuleNotFoundError` une fois déployé sur un Python embarqué, faute de ce `sys.path.insert(0, ...)` manuel avant tout import d'un package voisin.

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Installer des bibliothèques globalement | Conflits de versions entre projets | Un environnement virtuel par projet |
| Redéfinir un nom importé, ou importer un nom déjà défini | La dernière instruction exécutée l'emporte, sans erreur | Choisir un autre nom ; contrôler avec `pyflakes` |
| `from module import *` | Des noms existants peuvent être écrasés | Importer les noms voulus, ou le module |
| Faute de frappe dans `pip install` | Un paquet imitateur peut être installé | Copier le nom depuis la documentation |
| Copier un dossier `.venv` | Il dépend des chemins d'origine | Le recréer à partir de `requirements.txt` |
| Croire qu'une modification de `os.environ` atteint le shell parent ou le système | Seuls le processus courant et ses enfants futurs la voient | Définir la variable hors de Python si elle doit durer |
| `os.environ.get(cle, defaut)` avec une valeur vide | La chaîne vide est renvoyée : le défaut ne vaut que si la clé est absente | `os.environ.get(cle) or defaut` |
| Python embarqué : package voisin hors de `._pth` | `ModuleNotFoundError` | `sys.path.insert(0, ...)` avant l'import |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| Un environnement virtuel par projet | Chaque projet a ses propres versions |
| Versionner `requirements.txt`, jamais `.venv/` | L'environnement se recrée à partir du fichier |
| `python -m pip install` | Le Python visé est nommé dans la commande |
| `pip install -e .` en développement actif d'une bibliothèque | Les modifications du code prennent effet sans réinstallation |

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | `import` charge un module, cherché par son nom dans `sys.path` ; `from ... import` charge aussi le module entier. Un nom ne désigne qu'une valeur à la fois : la dernière instruction exécutée l'emporte. `if __name__ == "__main__":` distingue exécution directe et import. `pip` installe des bibliothèques, un environnement virtuel isole les dépendances d'un projet : à ne pas confondre avec `os.environ`, qui donne accès aux variables d'environnement du système. Activer un environnement place ses programmes en tête de `PATH`. `pyproject.toml` décrit le projet lui-même, au-delà des seules versions figées par `requirements.txt`. |
| **Outils utilisables** | `pip install`/`freeze`/`list`, `requirements.txt`, `python -m venv`, `importlib.util`, `pyflakes`, `os.environ` (lecture/écriture/suppression comme un dict), `__init__.py` pour un package classique, `pyproject.toml` et `pip install -e .` pour le packaging moderne. |
