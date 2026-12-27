---
order: 14
---

# Construire une CLI avec `argparse`

Une **CLI** (*Command-Line Interface*, interface en ligne de commande) est un programme qu'on pilote par des commandes tapées dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), plutôt que par des clics : `git`, `ls`, ou le script `pdf_parser.py` de ce chapitre en sont des exemples. Les mots tapés après le nom du programme sont ses **arguments**. **[`argparse`](https://docs.python.org/3/library/argparse.html)**, un [module](/?c=langages&s=python&p=modules-et-environnements) de la bibliothèque standard (livrée avec Python), les lit à partir d'une simple description de ce qu'on attend.

## Sans `argparse` : lire `sys.argv` soi-même

Un script Python reçoit les mots de la ligne de commande dans `sys.argv`, une [liste](/?c=langages&s=python&p=listes-et-tuples) de [chaînes](/?c=langages&s=python&p=variables) (du texte). L'élément 0 est le nom du script, comme [`argv[0]` en C](/?c=langages&s=c&p=argc-et-argv), et `len(sys.argv)` (le nombre d'éléments) joue le rôle d'`argc` : Python n'a pas de compteur séparé.

```python
# argv.py
import sys  # module qui donne accès à la ligne de commande

print(sys.argv)       # la liste des mots reçus
print(len(sys.argv))  # le nombre de mots, nom du script compris
```

On lance le script avec `python3`, l'**interpréteur** (le programme qui lit et exécute le code Python) :

```bash
python3 argv.py --port 8080  # ['argv.py', '--port', '8080'] puis 3
python3 argv.py 8080         # ['argv.py', '8080'] puis 2, sans aucune erreur
```

Ce qu'on constate, et ce que la lecture à la main laisse à écrire :

| Constat sur `sys.argv` | Ce qu'il faut écrire soi-même |
|---|---|
| Tout reste une chaîne (`'8080'` n'est pas un nombre) | La conversion |
| Rien ne rattache `--port` à `8080` | Le découpage en options et valeurs |
| Python accepte n'importe quel mot | Les contrôles et les messages d'erreur |
| Aucune description des arguments | Le texte d'aide |

La lecture à la main laisse tous les choix libres ; `argparse` fait ce travail à votre place.

## Arguments positionnels et optionnels

On crée un **analyseur** (`parser`), on lui **déclare** les arguments attendus avec `add_argument`, puis on lui demande de **lire** la ligne de commande avec `parse_args`. L'ordre compte : `parse_args` ne connaît que ce qui est déjà déclaré.

```python
# convertisseur.py
import argparse  # le module qui analyse la ligne de commande

parser = argparse.ArgumentParser(prog="convertisseur")  # l'analyseur, nommé "convertisseur"
# positionnel : obligatoire, identifié par sa position
parser.add_argument("fichier", help="Chemin du fichier à convertir")
# optionnel (une "option") : identifié par son nom, "--" devant
parser.add_argument("--format", default="json", help="Format de sortie")

args = parser.parse_args()  # lit sys.argv et range les valeurs dans args
print(args.fichier, args.format)  # chaque valeur se lit après un point
```

La valeur `default=` sert quand l'option n'est pas tapée :

```bash
python3 convertisseur.py rapport.csv               # rapport.csv json
python3 convertisseur.py rapport.csv --format=xml  # rapport.csv xml
python3 convertisseur.py rapport.csv --format xml  # rapport.csv xml (même chose)
```

| | Positionnel | Optionnel |
|---|---|---|
| Déclaration | `add_argument("nom")` | `add_argument("--nom")` |
| Identifié par | Sa position dans la commande | Son nom, précédé de `--` |
| Obligatoire par défaut ? | Oui | Non, sauf `required=True` |
| Lecture | `args.nom` | `args.nom` (sans le `--`) |

### Une option absente vaut `None`

Sans `default=`, une option non tapée vaut [`None`](/?c=langages&s=python&p=variables), la valeur qui signifie « rien » : ni `0`, ni une chaîne vide. Et seuls les arguments déclarés sont acceptés.

```python
# lance.py
import argparse  # le module qui analyse la ligne de commande

parser = argparse.ArgumentParser()  # sans prog= : le nom du script est utilisé
parser.add_argument("--port")       # déclare la seule option --port
args = parser.parse_args()          # lit la ligne de commande
print(args.port)                    # affiche la valeur reçue, ou None
```

| Commande | Résultat |
|---|---|
| `python3 lance.py --port 8080` | Affiche `8080` |
| `python3 lance.py` | Affiche `None` |
| `python3 lance.py 8080` | `lance.py: error: unrecognized arguments: 8080`, code de sortie 2 |

Le **[code de sortie](/?c=langages&s=bash&p=scripts-et-shebang)** est le nombre qu'un programme rend en se terminant (`0` = succès). Ici, `8080` seul n'est pas reconnu : aucun argument positionnel n'est déclaré. Un calcul sur une option absente échoue avec une [exception](/?c=langages&s=python&p=gestion-des-erreurs) (une erreur qui arrête le programme si rien ne la traite) :

```python
# calc.py
import argparse  # le module qui analyse la ligne de commande

parser = argparse.ArgumentParser()        # l'analyseur
parser.add_argument("--port", type=int)   # convertie en entier si elle est tapée
args = parser.parse_args()                # sans --port, args.port vaut None
print(args.port + 1)                      # None + 1 est impossible
```

Lancé sans `--port`, le programme affiche à la dernière ligne :

```
TypeError: unsupported operand type(s) for +: 'NoneType' and 'int'
```

Il faut donc donner un `default=`, exiger l'option avec `required=True`, ou tester `if args.port is None` avant le calcul.

> **Piège :** `argparse` accepte par défaut le début d'un nom d'option s'il ne désigne qu'une seule option : `python3 lance.py --po 8080` affiche `8080`. `ArgumentParser(allow_abbrev=False)` l'interdit.

## Types, valeurs par défaut, drapeaux booléens

`type=` indique la [fonction](/?c=langages&s=python&p=fonctions) qui convertit la chaîne reçue (`int` pour un entier). Un **drapeau** est une option sans valeur : sa seule présence compte. Il donne un **booléen** (`True`, vrai, ou `False`, faux).

```python
import argparse  # le module qui analyse la ligne de commande

parser = argparse.ArgumentParser()  # un nouvel analyseur
parser.add_argument("--repetitions", type=int, default=1)  # convertie en entier
parser.add_argument("--verbeux", action="store_true")      # présent : True, absent : False

# la liste fournie remplace la ligne de commande
args = parser.parse_args(["--repetitions", "3", "--verbeux"])
print(args.repetitions, args.verbeux)  # 3 True
```

> **Piège :** sans `type=int`, `args.repetitions` reste une **chaîne** (`"3"`), même si elle « ressemble » à un nombre : `args.repetitions * 2` donne `"33"` (répétition de chaîne), pas `6`.
>
> **Bonne pratique :** préciser `type=` dès qu'un argument attend autre chose qu'une chaîne. Si la conversion échoue (`--repetitions abc`), `argparse` affiche lui-même `argument --repetitions: invalid int value: 'abc'`, au lieu d'une erreur confuse plus loin dans le programme.

## L'aide générée automatiquement

`argparse` construit l'option `--help` à partir des `help=` fournis à chaque argument. Pour le script `convertisseur.py` :

```bash
python3 convertisseur.py --help  # affiche le texte ci-dessous puis s'arrête
# usage: convertisseur [-h] [--format FORMAT] fichier
#
# positional arguments:
#   fichier          Chemin du fichier à convertir
#
# options:
#   -h, --help       show this help message and exit
#   --format FORMAT  Format de sortie
```

Les crochets signalent ce qui est facultatif ; `-h` est la forme courte de `--help`.

> **Bonne pratique :** fournir `help=` sur chaque argument, même évident : c'est ce texte que lira un utilisateur qui découvre l'outil des mois plus tard.

## Les sous-commandes : plusieurs actions dans un seul programme

Un outil qui propose plusieurs actions (`git commit`, `git push`, [`docker run`](/?c=infrastructure-devops&s=docker&p=commandes-essentielles)...) les regroupe en **sous-commandes**, chacune avec ses propres arguments. `add_subparsers` construit ce découpage :

```python
# pdf_parser.py
import argparse  # le module qui analyse la ligne de commande

parser = argparse.ArgumentParser(prog="pdf_parser")  # l'analyseur principal
# le groupe des sous-commandes : leur nom sera rangé dans args.command
sous_commandes = parser.add_subparsers(dest="command", required=True)

process_parser = sous_commandes.add_parser("process", help="Traite un PDF")  # "process"
process_parser.add_argument("pdf_path", help="Chemin vers le PDF à traiter")  # positionnel
process_parser.add_argument("--marque", required=True, help="Identifiant de la marque")

args = parser.parse_args()  # lit la ligne de commande

if args.command == "process":  # quelle sous-commande a été tapée ?
    # f-string : les expressions entre accolades sont remplacées par leur valeur
    print(f"Traitement de {args.pdf_path} pour la marque {args.marque}")
```

Avec et sans l'option obligatoire :

```bash
python3 pdf_parser.py process rapport.pdf --marque peugeot
# Traitement de rapport.pdf pour la marque peugeot

python3 pdf_parser.py process rapport.pdf
# pdf_parser process: error: the following arguments are required: --marque
```

- `dest="command"` nomme l'attribut (la valeur rangée dans `args`, ici `args.command`) qui contient le nom de la sous-commande utilisée, à tester ensuite avec un [`if`](/?c=langages&s=python&p=conditions).
- Chaque sous-commande créée par `add_parser(...)` est un `ArgumentParser` à part entière, avec ses propres arguments.

> **Piège :** omettre `required=True` sur `add_subparsers()`. Lancé sans sous-commande, le programme laisse alors `args.command` à `None`, sans erreur, et continue jusqu'à échouer plus loin de façon confuse.
>
> **Bonne pratique :** déclarer `required=True` dès qu'une sous-commande est nécessaire ; `argparse` refuse alors la commande avec un message explicite.

## Rendre une CLI testable : ne pas lire `sys.argv` en dur

`parse_args()` sans argument lit `sys.argv` : pratique à l'usage, mais un [test unitaire](/?c=tests&p=tests-unitaires) (du code qui vérifie automatiquement une fonction) devrait alors lancer un programme séparé. La parade : recevoir les arguments en paramètre, avec `None` par défaut pour retomber sur `sys.argv`.

```python
# pdf_outil.py
import argparse  # le module qui analyse la ligne de commande
import sys       # donne sys.exit

def main(argv: list[str] | None = None) -> int:  # argv : liste de chaînes ou None
    parser = argparse.ArgumentParser(prog="pdf_outil")  # l'analyseur
    parser.add_argument("pdf_path")  # un argument positionnel
    # argv=None : argparse lit sys.argv ; sinon, la liste fournie
    args = parser.parse_args(argv)
    print(f"Traitement de {args.pdf_path}")  # le travail du programme
    return 0  # 0 = succès

if __name__ == "__main__":  # vrai si le fichier est lancé, faux s'il est importé
    sys.exit(main())  # la valeur rendue devient le code de sortie
```

Un test appelle alors la fonction directement, sans terminal, et vérifie la valeur renvoyée :

```python
from pdf_outil import main  # importe la fonction sans lancer le programme

# assert lève une exception si la condition est fausse
assert main(["test.pdf"]) == 0
```

> **Note :** `sys.exit(x)` lève l'exception `SystemExit(x)` : écrire `raise SystemExit(x)` a le même effet. `raise SystemExit("message")` arrête le programme en affichant le message (code de sortie 1), sans avoir à importer `sys`.

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| Option sans `default=` non tapée | Elle vaut `None` : un calcul lève `TypeError` | `default=`, `required=True` ou test `is None` |
| Mot tapé sans argument déclaré pour lui | `unrecognized arguments`, code de sortie 2 | Déclarer l'argument avant `parse_args` |
| Argument numérique sans `type=` | Il reste une chaîne (`"3" * 2` donne `"33"`) | `type=int` |
| Nom d'option abrégé | `--po` est accepté pour `--port` | `allow_abbrev=False` |
| `add_subparsers()` sans `required=True` | `args.command` peut valoir `None` sans erreur | `required=True` |

## Bonnes pratiques

- Fournir `help=` sur chaque argument.
- Préciser `type=` pour tout ce qui n'est pas du texte.
- Accepter `argv` en paramètre de `main()` pour pouvoir la tester.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| `sys.argv` | Liste de chaînes ; l'élément 0 est le nom du script |
| `argparse` | Déclarer (`add_argument`) puis lire (`parse_args`) : arguments positionnels, optionnels, typés |
| Réglages d'un argument | `type=`, `default=`, `required=`, `help=`, `action="store_true"` |
| Option absente sans `default=` | `None` |
| `--help` | Généré automatiquement |
| Sous-commandes | `add_subparsers(dest=..., required=True)` regroupe plusieurs actions |
