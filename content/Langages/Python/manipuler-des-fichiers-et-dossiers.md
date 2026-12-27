---
order: 15
---

# Manipuler des fichiers et des dossiers avec `pathlib`

[La gestion des erreurs](/?c=langages-de-programmation&s=python&p=gestion-des-erreurs) ouvre déjà un fichier avec `open("donnees.txt")`, un simple chemin écrit en chaîne de caractères. Le module standard **`pathlib`** représente un chemin comme un véritable objet, manipulable et portable entre systèmes d'exploitation, sans jamais concaténer de chaînes à la main.

## `pathlib.Path` : représenter un chemin comme un objet

```python
from pathlib import Path

# "/" construit le chemin, PORTABLE (\ sous Windows, / ailleurs)
dossier = Path("rapports") / "2026" / "aout.txt"
print(dossier)  # rapports/2026/aout.txt

dossier.exists()   # True/False -> le fichier/dossier existe-t-il réellement sur le disque ?
dossier.is_file()  # True/False
dossier.is_dir()   # True/False
```

> **Note :** l'opérateur `/` est ici surchargé (voir [Méthodes réfléchies](/?c=langages-de-programmation&s=python&p=poo)) : `Path.__truediv__` construit un NOUVEAU chemin en ajoutant un segment, sans jamais toucher au chemin d'origine.

> **Équivalence :** un objet `Path` expose aussi `.open()` comme MÉTHODE, strictement équivalente à la fonction native `open()` (mêmes arguments : mode, `encoding`...) : `dossier.open("a", encoding="utf-8")` évite de repasser par `open(str(dossier), "a", encoding="utf-8")` une fois qu'on a déjà un `Path` sous la main.

## Ouvrir un fichier : modes et `with`

`open(chemin, mode)` ouvre un fichier. Le **mode** dit ce qu'on va en faire, avec les mêmes lettres que [`fopen` en C](/?c=langages&s=c&p=lecture-de-fichiers) ; le [tableau des modes](/?c=langages&s=python&p=gestion-des-erreurs#les-modes-de-open) les détaille.

| Mode | Effet sur un fichier de 3 lignes |
|---|---|
| `"r"` (défaut) | le lit, il garde ses 3 lignes |
| `"w"` | le vide dès l'ouverture (ou le crée s'il n'existe pas) |
| `"a"` | écrit après la 3e ligne |

```python
# prépare un fichier de 3 lignes ("\n" marque une fin de ligne)
Path("notes.txt").write_text("a\nb\nc\n", encoding="utf-8")

# ouvre en "w" puis referme aussitôt, sans rien écrire
with open("notes.txt", "w", encoding="utf-8") as f:
    pass                      # "pass" : ne rien faire

# splitlines() découpe le texte en lignes, len() les compte
len(Path("notes.txt").read_text(encoding="utf-8").splitlines())  # 0
```

`with` [ferme le fichier](/?c=langages&s=python&p=gestion-des-erreurs#le-gestionnaire-de-contexte-with) à la sortie du bloc, même après une erreur. Le nom `f` désigne le **fichier ouvert**, pas son contenu : le texte s'obtient avec `f.read()`.

## Créer un dossier : `.mkdir()`

```python
dossier = Path("rapports") / "2026"

# FileNotFoundError si "rapports" n'existe pas encore (le parent)
dossier.mkdir()
# crée aussi les parents manquants -> plus de FileNotFoundError
dossier.mkdir(parents=True)
# FileExistsError si le dossier existe déjà (sans parents=True)
dossier.mkdir(exist_ok=True)
# les deux combinés : ne râle JAMAIS, crée ce qui manque
dossier.mkdir(parents=True, exist_ok=True)
```

`parents=True, exist_ok=True` est le pattern idiomatique « créer le dossier si besoin » : il remplace un `if not dossier.exists(): dossier.mkdir()` explicite par une seule ligne qui ne plante jamais, que le dossier existe déjà ou non. Usage courant : créer le dossier parent d'un fichier juste avant de l'ouvrir en écriture.

```python
chemin_fichier = Path("rapports") / "2026" / "aout.txt"

# crée "rapports/2026" avant d'écrire le fichier
chemin_fichier.parent.mkdir(parents=True, exist_ok=True)
with chemin_fichier.open("w", encoding="utf-8") as f:
    f.write("terminé")
```

> **Piège :** oublier `exist_ok=True` fait planter un script relancé une seconde fois sur un dossier déjà créé au premier passage (`FileExistsError`), un cas fréquent pour un dossier de sortie recréé à chaque exécution.

## Lire/écrire un fichier entier en une ligne : `.write_text()`/`.read_text()`

```python
chemin_fichier.write_text("terminé", encoding="utf-8")
# équivaut à :
with chemin_fichier.open("w", encoding="utf-8") as f:
    f.write("terminé")

contenu = chemin_fichier.read_text(encoding="utf-8")
# équivaut à :
with chemin_fichier.open(encoding="utf-8") as f:
    contenu = f.read()
```

`write_text()`/`read_text()` ouvrent, écrivent (ou lisent) tout le contenu, puis referment le fichier en un seul appel, sans bloc `with` explicite : pratique pour un fichier entier traité d'un coup, pas ligne par ligne ou en flux.

> **Piège :** utiliser `write_text()`/`read_text()` sur un fichier volumineux ou traité ligne par ligne (voir plus bas) : ces méthodes chargent tout le contenu en mémoire d'un coup, là où un bloc `with` classique permet d'itérer sur les lignes sans jamais tout charger en même temps.

## Décomposer un chemin : `.name`, `.stem`, `.suffix`

```python
rapport = Path("rapport.txt")

rapport.name    # "rapport.txt" -> nom complet du fichier
rapport.stem    # "rapport"     -> nom SANS l'extension
rapport.suffix  # ".txt"        -> l'extension, avec le point

# Path("brouillon.txt") -> remplace le nom entier
rapport.with_name("brouillon.txt")
# Path("rapport.csv") -> remplace juste l'extension
rapport.with_suffix(".csv")
# Path("rapport.peugeot.txt") -> insère un mot au milieu
rapport.with_name(f"{rapport.stem}.peugeot{rapport.suffix}")
```

> **Piège :** `.with_name()` remplace le DERNIER segment du chemin (le nom de fichier), contrairement à `/` qui en AJOUTE un nouveau : `Path("a/b") / "c"` donne `a/b/c`, `Path("a/b").with_name("c")` donne `a/c`.

## Supprimer un fichier : `.unlink()`

```python
# FileNotFoundError si le fichier n'existe déjà plus
chemin_fichier.unlink()
# ne râle jamais, même si le fichier est déjà absent
chemin_fichier.unlink(missing_ok=True)
```

`.unlink()` supprime un FICHIER, jamais un dossier (voir `.rmdir()`/`shutil.rmtree()` plus bas pour ça). `missing_ok=True` évite une `FileNotFoundError` si le fichier a déjà été supprimé : même logique « idempotent, ne râle jamais si l'état visé est déjà atteint » que `exist_ok=True` sur `.mkdir()`.

## Supprimer un dossier non vide : `shutil.rmtree()`

```python
# OSError si le dossier n'est pas vide -> pathlib refuse exprès de supprimer du contenu
dossier.rmdir()

import shutil
# supprime le dossier ET tout son contenu, récursivement
shutil.rmtree(dossier)
# n'importe quelle erreur (fichier verrouillé...) est ignorée, en silence
shutil.rmtree(dossier, ignore_errors=True)
```

`shutil` (« *shell utilities* », module standard) fournit des opérations de fichiers de plus haut niveau que `pathlib`. `shutil.rmtree()` équivaut à `rm -rf` en [Bash](/?c=shells&s=bash&p=redirections-et-pipes) ou `Remove-Item -Recurse` en [PowerShell](/?c=shells&s=powershell&p=powershell) ; `shutil.copy()`/`shutil.move()` couvrent la copie et le déplacement.

> **Piège :** `ignore_errors=True` rend un échec de suppression totalement silencieux : le dossier peut rester en place sans qu'aucune exception ne le signale. Ne l'utiliser que si l'appelant revérifie ensuite (ex. `dossier.exists()`) plutôt que de supposer la suppression réussie.

## Lire et écrire un fichier CSV

```python
import csv

with open("contacts.csv", newline="", encoding="utf-8") as f:
    lecteur = csv.reader(f, delimiter=",")
    for ligne in lecteur:
        # ["Jean", "Dupont", "25"] -> une simple LISTE, par position
        print(ligne)
```

```python
with open("contacts.csv", newline="", encoding="utf-8") as f:
    lecteur = csv.DictReader(f, delimiter=",")  # utilise la première ligne comme en-têtes
    for ligne in lecteur:
        # {"prenom": "Jean", "nom": "Dupont", "age": "25"} -> un DICT, par nom de colonne
        print(ligne)
        print(ligne["prenom"])   # "Jean" -> accès par nom, plus lisible que par index
```

`csv.reader` renvoie chaque ligne comme une liste positionnelle ; `csv.DictReader` transforme chaque ligne en dictionnaire à partir de la ligne d'en-tête (voir [hachabilité et clés de dict](/?c=langages-de-programmation&s=python&p=dictionnaires-et-ensembles)), plus lisible et plus robuste à un réordonnancement des colonnes. `delimiter=";"` (courant en France) remplace la virgule par défaut. En écriture, `csv.writer`/`csv.DictWriter` suivent la même logique inverse.

> **Note :** `newline=""` dans `open()` est recommandé par la documentation du module `csv` : sans lui, des retours à la ligne au milieu d'une valeur entre guillemets peuvent être mal interprétés selon le système d'exploitation.

### Pourquoi pas `split(",")` ?

`ligne.split(",")` coupe à **chaque** virgule. Le module `csv` comprend les guillemets : une virgule placée entre eux fait partie de la valeur.

```python
import csv

ligne = '"Dupont, Jean",12'     # deux valeurs, la première contient une virgule
ligne.split(",")                # ['"Dupont', ' Jean"', '12'] -> 3 morceaux, faux
next(csv.reader([ligne]))       # ['Dupont, Jean', '12'] -> next() lit la 1re ligne

# une valeur vide entre deux virgules est gardée par les deux méthodes
"a,,b".split(",")               # ['a', '', 'b']
next(csv.reader(["a,,b"]))      # ['a', '', 'b']
```

Toutes les valeurs lues par `csv` avec ses réglages par défaut sont des **chaînes** (du texte) : `'12'` n'est pas le nombre `12`. Convertissez avant de calculer, avec `int("12")` ou `float("9.5")`.

## Lire et écrire du JSON

Un CSV structure des données en tableau (lignes/colonnes) ; le module standard [`json`](https://docs.python.org/3/library/json.html) structure des données arborescentes (dicts et listes imbriqués) en texte, lisible par n'importe quel langage, pas seulement Python.

```python
import json

utilisateur = {"nom": "Léa", "notes": [15, 12, 18]}   # un dict Python "normal"

# '{"nom": "Léa", "notes": [15, 12, 18]}' -> texte JSON
texte = json.dumps(utilisateur, ensure_ascii=False)
# objet Python, redécodé depuis le texte (== utilisateur)
objet = json.loads(texte)
```

| Fonction | Entrée | Sortie |
|---|---|---|
| `json.dumps(objet)` | objet Python (dict, list...) | texte JSON (`str`) |
| `json.loads(texte)` | texte JSON (`str`) | objet Python |
| `json.dump(objet, fichier)` | objet Python + fichier déjà ouvert | rien : écrit directement dans `fichier` |
| `json.load(fichier)` | fichier déjà ouvert | objet Python, lu directement |

> **Note :** sans `ensure_ascii=False` (comportement par défaut), un caractère accentué comme « é » est échappé en notation Unicode `\uXXXX` illisible dans le texte JSON produit (`XXXX` étant son code hexadécimal). `ensure_ascii=False` le garde tel quel ; `json.loads()` redécode les deux formes de façon identique.

### Le format « JSON Lines » : ajouter des entrées sans réécrire tout le fichier

Un fichier JSON classique contient un seul objet ou tableau racine : ajouter une entrée oblige à relire le fichier entier, le modifier en mémoire, puis le réécrire en entier. Le format **JSON Lines** (extension `.jsonl`) contourne ce problème : chaque LIGNE du fichier est un objet JSON complet et indépendant, pratique pour un fichier qui grossit au fil de l'exécution d'un programme (ex. suivi de progression d'une tâche longue).

```python
with open("etats.jsonl", "a", encoding="utf-8") as f:
    # AJOUTE une ligne, sans toucher au reste du fichier
    f.write(json.dumps({"id": 1, "status": "ok"}, ensure_ascii=False) + "\n")
```

```python
with open("etats.jsonl", encoding="utf-8") as f:
    for ligne in f:
        entree = json.loads(ligne)   # chaque ligne se décode indépendamment des autres
        print(entree["id"])
```

### Ne relire que ce qui a été ajouté depuis la dernière lecture : `.seek()`/`.tell()`

Un fichier de log grossit pendant qu'un autre processus l'alimente en continu. Le relire en entier à intervalle régulier pour n'en extraire que les nouvelles lignes gaspille du temps sur un fichier qui devient volumineux ; retenir la position déjà lue permet de ne relire que ce qui a été écrit depuis.

```python
position = 0

def lire_les_nouvelles_lignes(chemin):
    global position
    with open(chemin, encoding="utf-8") as f:
        f.seek(position)              # reprend où la lecture précédente s'est arrêtée
        nouvelles_lignes = f.readlines()
        position = f.tell()           # mémorise la position atteinte, pour le prochain appel
    return nouvelles_lignes
```

`.tell()` renvoie la position actuelle du curseur de lecture (en octets depuis le début du fichier) ; `.seek(position)` y replace le curseur avant de lire. En retenant `position` entre deux appels, chaque passage ne relit que les octets écrits depuis le précédent, jamais le fichier entier.

> **Note :** c'est le mécanisme sous-jacent de `tail -f` en [Bash](/?c=shells&s=bash&p=redirections-et-pipes) ou `Get-Content -Wait` en [PowerShell](/?c=shells&s=powershell&p=powershell) : ces commandes suivent elles-mêmes un fichier qui grossit en ne relisant que son contenu ajouté, jamais depuis le début.

## Télécharger un fichier sans `curl` ni `wget`

[`curl`](https://curl.se) et [`wget`](https://www.gnu.org/software/wget/) sont deux programmes qui téléchargent un fichier depuis le [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). Une machine **minimale** (installée avec le strict nécessaire) peut n'avoir ni l'un ni l'autre ; si Python y est, son module [`urllib.request`](https://docs.python.org/3/library/urllib.request.html) suffit. Dans le terminal, `python3 -c "<programme>"` exécute le texte entre guillemets comme un petit programme.

```bash
# urlretrieve(adresse, nom) télécharge l'adresse et l'enregistre sous ce nom
# le ";" sépare deux instructions Python écrites sur la même ligne
python3 -c "import urllib.request as r; r.urlretrieve('https://example.com/', 'page.html')"
```

| Élément | Rôle |
|---|---|
| `'https://example.com/'` | l'[adresse](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) (URL) du fichier à télécharger, à remplacer par la vôtre |
| `'page.html'` | le nom du fichier créé dans le dossier courant (celui où se trouve le terminal) ; un fichier du même nom est remplacé sans avertissement |
| `as r` | donne au module un nom plus court |

Si le serveur (la machine qui fournit le fichier) répond que la page n'existe pas (code 404), la commande échoue avec `HTTPError` et ne crée aucun fichier. La documentation de Python classe `urlretrieve` parmi les fonctions héritées d'une ancienne version, qui pourraient être retirées un jour.

## Les pièges

| Piège | Conséquence |
|---|---|
| Ouvrir en `"w"` un fichier à compléter | Son contenu est effacé dès l'ouverture |
| Découper un CSV avec `split(",")` | Une valeur entre guillemets qui contient une virgule est coupée en deux |
| Calculer avec une valeur lue par `csv` sans la convertir | C'est une chaîne : `"12" + "1"` donne `"121"` |
| `.with_name()` pris pour `/` | Le dernier segment du chemin est remplacé au lieu d'en ajouter un |
| `.mkdir()` sans `exist_ok=True` | Erreur si le dossier existe déjà |
| `.write_text()`/`.read_text()` sur un gros fichier à traiter ligne par ligne | Tout le contenu est chargé en mémoire |
| `shutil.rmtree(ignore_errors=True)` | Un échec reste silencieux |
| Oublier `newline=""` avec `csv` | Les valeurs de plusieurs lignes entre guillemets peuvent être mal lues |
| Oublier `ensure_ascii=False` | Accents illisibles dans le texte JSON (`json.loads()` le relit quand même) |
| Relire un fichier de log entier à chaque passage | Temps perdu à mesure qu'il grossit |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| Ouvrir un fichier avec `with` | Il est fermé même après une erreur |
| `dossier.mkdir(parents=True, exist_ok=True)` (ou `chemin_fichier.parent.mkdir(...)`) avant d'écrire | Remplace un `if not dossier.exists(): ...` |
| Vérifier `dossier.exists()` après `rmtree(ignore_errors=True)` | Ne pas supposer le succès |
| `DictReader`/`DictWriter` plutôt qu'un accès par index quand le CSV a des en-têtes | Lisible et insensible à l'ordre des colonnes |
| JSON Lines pour un fichier d'état qui grossit, JSON classique pour un objet figé | On ajoute sans tout réécrire |
| Mémoriser la position (`.tell()`) et y revenir (`.seek()`) | Seul le contenu ajouté est relu |

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | `pathlib.Path` représente un chemin comme un objet manipulable (`/` pour construire, `.stem`/`.suffix`/`.with_name()` pour décomposer, `.open()` équivalent à `open()`, `.mkdir()` pour créer un dossier). `open()` lit (`"r"`), efface ou crée (`"w"`), ajoute (`"a"`). `shutil.rmtree()` supprime un dossier non vide, ce que `Path.rmdir()` refuse. `csv.DictReader` lit un CSV en dicts nommés par en-tête, `csv.reader` en listes positionnelles ; les valeurs sont des chaînes. `json.dumps`/`loads` convertissent objet Python et texte JSON dans les deux sens ; le format JSON Lines (une ligne = un objet) permet d'ajouter des entrées sans réécrire tout le fichier. `.seek()`/`.tell()` permettent de ne relire que ce qu'un fichier qui grossit a reçu depuis la dernière lecture. |
| **Outils utilisables** | `Path()`, `open()`, `with`, `.exists()`/`.is_file()`/`.is_dir()`/`.open()`/`.mkdir()`/`.unlink()`, `.write_text()`/`.read_text()`, `.with_name()`/`.with_suffix()`, `shutil.rmtree()`/`.copy()`/`.move()`, `csv.reader`/`DictReader`/`writer`/`DictWriter`, `json.dumps`/`loads`/`dump`/`load`, `.seek()`/`.tell()`, `urllib.request.urlretrieve()`. |
