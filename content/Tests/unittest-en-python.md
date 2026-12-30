---
order: 15
---

# Tester en Python sans réseau : unittest et les mocks

Comment tester une fonction qui n'est pas là pour renvoyer une valeur, mais pour afficher du texte ou interroger un serveur ? Python fournit de quoi capter l'affichage et remplacer le réseau par une fausse réponse, sans rien installer.

Ce chapitre suppose connus [le terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) (la fenêtre où l'on tape des commandes), [les fonctions](/?c=langages&s=python&p=fonctions), [les modules](/?c=langages&s=python&p=modules-et-environnements) (un fichier `.py` dont on importe les noms), [les classes](/?c=langages&s=python&p=poo) et [les exceptions et `with`](/?c=langages&s=python&p=gestion-des-erreurs). Les [tests unitaires](/?c=tests&p=tests-unitaires) (vérifier une fonction seule, sans dépendance extérieure) expliquent ce qu'est un bon test.

## `unittest` : le banc de tests de Python

[`unittest`](https://docs.python.org/fr/3/library/unittest.html) est livré avec Python. Il trouve les tests, les exécute et affiche un rapport. Voici une première fonction à tester : elle **affiche** et ne renvoie rien.

```python
# fichier livres.py
def afficher_retards(noms):
    """Affiche une ligne par personne en retard."""
    for nom in noms:                      # une personne à la fois
        print(f"Retard : {nom}")          # affiche, et ne renvoie rien
```

| Règle | Détail |
|---|---|
| Nom du fichier de tests | commence par `test`, par exemple `test_livres.py` |
| Groupe de tests | une classe qui hérite de `unittest.TestCase` |
| Test | une méthode (fonction d'une classe) dont le nom commence par `test_` |
| `self` | le premier paramètre de chaque méthode : l'objet test lui-même |
| Vérification | `self.assertEqual(obtenu, attendu)` : le test échoue si les deux diffèrent |

## Capter ce qu'une fonction affiche

`print` écrit sur la **sortie standard**, le canal de texte qui arrive normalement à l'écran (voir [les flux standard](/?c=langages&s=python&p=sous-processus-et-flux-standard)). Comme la fonction ne renvoie rien, le test détourne ce canal vers la mémoire.

```python
# fichier test_livres.py
import contextlib                          # outils autour de "with"
import io                                  # flux de texte ou d'octets en mémoire
import unittest                            # banc de tests fourni avec Python

from livres import afficher_retards        # la fonction à tester


class TestAfficherRetards(unittest.TestCase):    # un groupe de tests
    def test_une_ligne_par_personne(self):       # "test_" en tête : un test
        sortie = io.StringIO()                   # faux écran, en mémoire
        with contextlib.redirect_stdout(sortie): # print écrit dans "sortie"
            afficher_retards(["Ana", "Léo"])     # appel de la fonction testée
        # compare tout le texte reçu à celui attendu, sauts de ligne compris
        self.assertEqual(sortie.getvalue(), "Retard : Ana\nRetard : Léo\n")
```

| Élément | Rôle |
|---|---|
| [`io.StringIO()`](https://docs.python.org/fr/3/library/io.html#io.StringIO) | un « fichier » de texte qui vit en mémoire |
| [`contextlib.redirect_stdout(sortie)`](https://docs.python.org/fr/3/library/contextlib.html#contextlib.redirect_stdout) | le temps du `with`, la sortie standard est remplacée par `sortie` |
| `sortie.getvalue()` | tout le texte écrit, en une seule chaîne |
| `\n` | le **saut de ligne** ; `print` en ajoute un après chaque appel, il faut donc l'écrire dans le texte attendu |

La redirection ne capte ni la sortie d'erreur (le second canal, réservé aux messages d'erreur), ni l'affichage d'un autre programme lancé par la fonction.

## Lancer les tests

Dans le terminal, depuis le dossier des fichiers :

```bash
python3 -m unittest        # cherche les fichiers test*.py et exécute leurs tests
python3 -m unittest -v     # idem, avec une ligne par test (v pour "verbose", détaillé)
```

`-m` demande à Python d'exécuter un module par son nom. La réussite s'annonce par `OK` ; un échec affiche `FAIL`, les deux valeurs comparées, et donne un [code de retour](/?c=langages&s=python&p=sous-processus-et-flux-standard) (le nombre que le programme laisse en se terminant) différent de `0`.

## Le problème du réseau

La fonction suivante interroge une **API**, un serveur qui répond à des programmes (voir [API et HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http)). L'adresse est fictive. Le serveur répond en **JSON** (des données écrites sous forme de texte, voir [lire et écrire du JSON](/?c=langages&s=python&p=manipuler-des-fichiers-et-dossiers#lire-et-ecrire-du-json)), et par **pages** : on demande les livres 0 et 1, puis 2 et 3, jusqu'à recevoir une page vide. C'est la **pagination**.

```python
# fichier catalogue.py
import json                                  # conversion texte JSON <-> objets Python
import urllib.request                        # requêtes HTTP, fourni avec Python

ADRESSE = "https://exemple.invalid/livres"   # adresse fictive, qui n'existe pas
TAILLE = 2                                   # nombre de livres par page


def lire_titres():
    """Renvoie les titres de toutes les pages du catalogue."""
    titres = []                              # résultat, rempli page après page
    debut = 0                                # position du premier livre demandé
    while True:                              # s'arrête au "return" plus bas
        adresse = f"{ADRESSE}?debut={debut}&taille={TAILLE}"
        requete = urllib.request.Request(adresse)         # décrit la demande
        with urllib.request.urlopen(requete) as reponse:  # l'envoie
            livres = json.load(reponse)["livres"]         # lit le JSON reçu
        if not livres:                       # page vide : il n'y a plus rien
            return titres
        for livre in livres:
            titres.append(livre["titre"])    # ne garde que le titre
        debut += TAILLE                      # passe à la page suivante


def ajouter_livre(titre):
    """Envoie un livre au catalogue et renvoie son numéro."""
    corps = json.dumps({"titre": titre}).encode("utf-8")  # texte changé en octets
    requete = urllib.request.Request(ADRESSE, data=corps)  # avec data : un POST
    with urllib.request.urlopen(requete) as reponse:
        return json.load(reponse)["id"]
```

| Élément | Sens |
|---|---|
| `?debut=0&taille=2` | les **paramètres** de l'adresse : des réglages `nom=valeur` séparés par `&` |
| [`urlopen`](https://docs.python.org/fr/3/library/urllib.request.html) | la fonction qui envoie la requête et renvoie la réponse du serveur |
| `.encode("utf-8")` | change un texte en **octets** (les nombres qui circulent sur le réseau) |
| `POST` | la méthode HTTP qui envoie une donnée ; sans `data`, la requête est un `GET` (lecture) |

Appeler le vrai serveur dans un test le rendrait lent, dépendant du réseau, et ajouterait réellement des livres.

## `patch` : remplacer `urlopen` le temps d'un test

Un **mock** est un faux objet qui remplace un vrai et note comment on l'appelle (voir [mocks, stubs et fakes](/?c=tests&p=mocks-stubs-et-fakes-en-detail)). [`patch`](https://docs.python.org/fr/3/library/unittest.mock.html#patch), du module `unittest.mock`, pose ce faux à la place du nom indiqué, puis remet le vrai à la sortie du `with`.

```text
   test                 fonction testée              fausse urlopen
    |                          |                            |
    |--- ajouter_livre() ----->|                            |
    |                          |--- urlopen(requete) ------>|  note l'appel
    |                          |<------ fausse réponse -----|
    |<----- numéro 7 ----------|                            |
    |--- relit les notes du faux (call_count, call_args) -->|
```

Le test n'appelle **jamais** la fausse fonction lui-même : c'est la fonction testée qui le fait.

```python
# fichier test_ajout.py
import io
import json
import unittest
from unittest.mock import patch              # remplace un objet le temps d'un test

from catalogue import ajouter_livre


class TestAjouterLivre(unittest.TestCase):
    def test_envoie_le_titre_et_renvoie_le_numero(self):
        fausse_reponse = io.BytesIO(b'{"id": 7}')      # ce que le serveur enverrait
        with patch("urllib.request.urlopen") as faux:  # urlopen est remplacée
            faux.return_value = fausse_reponse         # ce que la fausse renvoie
            numero = ajouter_livre("Dune")             # la fonction appelle la fausse
        # après le "with", la vraie urlopen est revenue ; "faux" garde ses notes
        self.assertEqual(numero, 7)
        self.assertEqual(faux.call_count, 1)           # un seul appel
        requete = faux.call_args.args[0]               # 1er argument reçu
        self.assertEqual(requete.full_url, "https://exemple.invalid/livres")
        self.assertEqual(json.loads(requete.data), {"titre": "Dune"})
        self.assertEqual(requete.get_method(), "POST")
```

| Élément | Rôle |
|---|---|
| `io.BytesIO(b'...')` | des octets en mémoire ; comme une vraie réponse, il a `read()` (lire le contenu) et s'emploie avec `with` |
| `b'...'` | une chaîne d'octets ; elle n'accepte que les caractères sans accent (sinon `"é".encode("utf-8")`) |
| `return_value` | la valeur que la fausse fonction renvoie à chaque appel |
| `call_count` | le nombre d'appels reçus |
| `call_args.args[0]` | le premier argument du **dernier** appel : ici l'objet `Request` |
| `.full_url`, `.data` | l'adresse complète et les données envoyées, lues sur cet objet |

Le texte donné à `patch` est le chemin du nom **que le code testé utilise**. Ici le code écrit `urllib.request.urlopen`. S'il avait écrit `from urllib.request import urlopen` dans `catalogue.py`, il faudrait remplacer `"catalogue.urlopen"` : remplacer `"urllib.request.urlopen"` laisserait la copie importée en place, et le test partirait sur le réseau (voir [où remplacer](https://docs.python.org/fr/3/library/unittest.mock.html#where-to-patch)).

## Plusieurs appels : `side_effect`

`lire_titres` appelle `urlopen` une fois par page. Une seule `return_value` ne suffit pas : le `with` ferme la réponse après la première lecture, et la seconde lecture échoue avec `ValueError: I/O operation on closed file`. [`side_effect`](https://docs.python.org/fr/3/library/unittest.mock.html#unittest.mock.Mock.side_effect) reçoit une **liste** : chaque appel renvoie l'élément suivant.

```python
# fichier test_pages.py
import io
import json
import unittest
from unittest.mock import patch

from catalogue import lire_titres


def fausse_reponse(contenu):
    """Fabrique une réponse : le JSON de "contenu", sous forme d'octets."""
    return io.BytesIO(json.dumps(contenu).encode("utf-8"))


class TestLireTitres(unittest.TestCase):
    def test_rassemble_toutes_les_pages(self):
        pages = [                               # une réponse par appel attendu
            fausse_reponse({"livres": [{"titre": "Dune"}, {"titre": "Emma"}]}),
            fausse_reponse({"livres": [{"titre": "Ubik"}]}),
            fausse_reponse({"livres": []}),     # page vide : fin du catalogue
        ]
        with patch("urllib.request.urlopen", side_effect=pages) as faux:
            titres = lire_titres()
        self.assertEqual(titres, ["Dune", "Emma", "Ubik"])
        self.assertEqual(faux.call_count, 3)
        # adresse demandée à chacun des trois appels, dans l'ordre
        adresses = [appel.args[0].full_url for appel in faux.call_args_list]
        self.assertEqual(adresses, [
            "https://exemple.invalid/livres?debut=0&taille=2",
            "https://exemple.invalid/livres?debut=2&taille=2",
            "https://exemple.invalid/livres?debut=4&taille=2",
        ])
```

| Situation | Ce qui se passe |
|---|---|
| Un appel, élément disponible | la fausse renvoie l'élément suivant de la liste |
| Liste épuisée, nouvel appel | exception [`StopIteration`](/?c=langages&s=python&p=iterateurs-et-generateurs) (« plus rien à fournir ») |
| `call_args_list` | la liste de tous les appels, alors que `call_args` ne garde que le dernier |

Une erreur `StopIteration` dans un tel test signifie que la fonction a appelé plus souvent que prévu : page vide oubliée dans la liste, ou boucle qui ne s'arrête pas.

## Prouver qu'un test sert : remettre le bug

Un test qui n'a jamais échoué n'a rien prouvé. Remplacez `debut += TAILLE` par `debut += 0` (la position n'avance plus) et relancez.

| Test | Résultat avec le bug |
|---|---|
| Contrôle seulement les titres et `call_count` | **réussit** : la fausse `urlopen` accepte n'importe quelle adresse et sert les pages dans l'ordre |
| Contrôle aussi les adresses (`test_pages.py` ci-dessus) | **échoue** : `AssertionError: Lists differ`, avec trois fois `debut=0` |

Remettez ensuite `debut += TAILLE`.

## Les pièges

| Piège | Ce qui arrive | À faire |
|---|---|---|
| Donner à la fausse réponse la forme du **résultat** (`["Dune"]`) au lieu de celle du serveur (`{"livres": [...]}`) | `TypeError: list indices must be integers or slices, not str` | recopier la forme décrite par la documentation de l'API |
| Écrire le faux JSON à la main avec des apostrophes (`{'titre': 'Dune'}`) | `JSONDecodeError` : le JSON n'accepte que les guillemets doubles | fabriquer le texte avec `json.dumps` |
| Calculer la valeur attendue avec le même code que la fonction testée | le test est toujours d'accord avec elle, bug compris | écrire la valeur attendue en toutes lettres |
| Ne pas contrôler l'adresse demandée | un décalage de page qui n'avance pas passe inaperçu | vérifier `full_url` de chaque appel |
| Remplacer le mauvais nom | la vraie fonction part sur le réseau | viser le nom que le code testé utilise |

```python
# Valeur attendue recopiée du code testé : un défaut commun passe inaperçu
attendu = "".join(f"Retard : {nom}\n" for nom in noms)

# Valeur attendue écrite à la main : le test a sa propre référence
attendu = "Retard : Ana\nRetard : Léo\n"
```

Une fausse réponse ne prouve pas non plus que le vrai serveur accepte la requête : voir [ce qu'une fausse réponse ne vérifie jamais](/?c=tests&p=mocks-stubs-et-fakes-en-detail#ce-qu-une-fausse-reponse-ne-verifie-jamais).

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| `patch` dans un `with` | le vrai `urlopen` revient, même si le test échoue |
| Une liste `side_effect` de la longueur exacte des appels attendus | un appel en trop est signalé |
| Contrôler l'adresse et les données envoyées, pas seulement le résultat | la fausse fonction accepte tout |
| Remettre le bug et voir le test échouer | preuve que le test le détecte |

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | `unittest` exécute les méthodes `test_*` d'une classe `TestCase`. `redirect_stdout` capte l'affichage. `patch` remplace une fonction le temps d'un `with` ; la fonction testée appelle la fausse. |
| **Outils utilisables** | `io.StringIO`, `io.BytesIO`, `contextlib.redirect_stdout`, `unittest.mock.patch` avec `return_value`, `side_effect`, `call_args`, `call_args_list`, `call_count`. |
| **Pièges à éviter** | Une fausse réponse de la mauvaise forme. Une valeur attendue calculée comme le code testé. Une adresse jamais contrôlée. |
| **Bonnes pratiques** | Écrire les valeurs attendues à la main, contrôler ce qui est envoyé, vérifier que le test échoue quand le bug est là. |
