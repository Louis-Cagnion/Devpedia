---
order: 6
---

# GraphQL

**GraphQL** est un langage de requête pour les API : le client écrit la liste des champs qu'il veut, et reçoit exactement cette forme ([spécification](https://spec.graphql.org/October2021/)). Il se compare aux [API REST](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi).

## Le besoin

Un écran affiche une liste de livres avec le nom de chaque auteur.

| Avec des ressources REST | Problème | Avec GraphQL |
|---|---|---|
| `GET /livres`, puis `GET /auteurs/a`, `GET /auteurs/b`... | Plusieurs allers-retours | Une requête |
| Chaque livre renvoie tous ses champs | Des données inutiles | Les seuls champs demandés |

```text
 requête                          réponse (même forme)
 { livres {                       {"data": {"livres": [
     titre                            {"titre": "...",
     auteur { nom }                    "auteur": {"nom": "..."}}
 } }                              ]}}
```

## Schéma, requête, résolveur

| Terme | Rôle |
|---|---|
| **Schéma** | Le contrat : les types et leurs champs |
| **Type** | Une forme de donnée (`Livre`) ; `String`, `Int`, `ID` sont des types de base |
| **Query** | Le type des lectures ; les écritures passent par `Mutation` |
| **Résolveur** | La fonction du serveur qui fournit la valeur d'un champ |

L'exemple utilise [`graphql-core`](https://pypi.org/project/graphql-core/) (`pip install graphql-core`), une bibliothèque Python ; tout tourne dans un seul programme, sans réseau, pour se concentrer sur le langage. Fichier `demo_graphql.py` :

```python
import json

from graphql import build_schema, graphql_sync

schema = build_schema("""
  type Auteur { nom: String! }                  # ! : jamais absent
  type Livre  { id: ID!, titre: String!, annee: Int, stock: Int, auteur: Auteur! }
  type Query  { livres: [Livre!]!, livre(id: ID!): Livre }    # points d'entrée
""")

livres = [
    {"id": "1", "titre": "Les réseaux", "annee": 2024, "auteur_id": "a"},
    {"id": "2", "titre": "TCP", "annee": 2025, "auteur_id": "b"},
    {"id": "3", "titre": "DNS", "annee": 2026, "auteur_id": "a"},
]
auteurs = {"a": {"nom": "Ada"}, "b": {"nom": "Blaise"}}
lectures_auteur = []                             # trace les accès aux auteurs


def lire_auteur(livre, info):                    # « résolveur » du champ auteur
    lectures_auteur.append(livre["auteur_id"])   # une lecture de plus
    return auteurs[livre["auteur_id"]]


def lire_livre(racine, info, id):                # résolveur de livre(id:)
    return next((l for l in livres if l["id"] == id), None)


def lire_stock(livre, info):                     # simule un service en panne
    raise ValueError("stock indisponible")


schema.query_type.fields["livres"].resolve = lambda racine, info: livres
schema.query_type.fields["livre"].resolve = lire_livre
schema.type_map["Livre"].fields["auteur"].resolve = lire_auteur
schema.type_map["Livre"].fields["stock"].resolve = lire_stock


def demander(requete):                           # exécute et affiche la réponse JSON
    resultat = graphql_sync(schema, requete)
    print(json.dumps(resultat.formatted, ensure_ascii=False))


demander('{ livre(id: "1") { titre } }')         # seulement le titre
demander('{ livre(id: "9") { titre } }')         # livre inconnu : null
demander('{ livre(id: "1") { titre prix } }')    # champ absent du schéma
demander('{ livre(id: "1") { titre stock } }')   # un champ en échec
demander("{ livres { titre auteur { nom } } }")  # données liées
print("lectures d'auteur :", len(lectures_auteur))
```

`python3 demo_graphql.py` affiche (les longues lignes sont coupées ici) :

```text
{"data": {"livre": {"titre": "Les réseaux"}}}
{"data": {"livre": null}}
{"data": null, "errors": [{"message": "Cannot query field 'prix' on type 'Livre'.",
    "locations": [{"line": 1, "column": 26}]}]}
{"data": {"livre": {"titre": "Les réseaux", "stock": null}},
    "errors": [{"message": "stock indisponible",
        "locations": [{"line": 1, "column": 26}], "path": ["livre", "stock"]}]}
{"data": {"livres": [{"titre": "Les réseaux", "auteur": {"nom": "Ada"}},
    {"titre": "TCP", "auteur": {"nom": "Blaise"}},
    {"titre": "DNS", "auteur": {"nom": "Ada"}}]}}
lectures d'auteur : 3
```

## Sur le réseau

Le serveur expose en général **une seule adresse** (souvent `/graphql`). Le client envoie un `POST` dont le corps JSON porte la requête :

```json
{"query": "{ livre(id: \"1\") { titre } }"}
```

La spécification du langage n'impose pas de transport ; le [guide officiel](https://graphql.org/learn/serving-over-http/) décrit l'usage de HTTP.

## Les erreurs

La réponse a deux champs : `data` et `errors`.

| Cas | Réponse | Exemple ci-dessus |
|---|---|---|
| La requête ne respecte pas le schéma | Une erreur, rien n'est exécuté | Champ `prix` |
| Un champ échoue pendant l'exécution | Ce champ vaut `null`, le reste est rendu, `path` dit où | `stock` |
| L'élément demandé n'existe pas | `null`, sans erreur (choix du schéma) | `livre(id: "9")` |

Un champ marqué `!` ne peut pas valoir `null` : s'il échoue, le `null` remonte au champ parent.

Un résultat partiel peut arriver avec le code HTTP `200` : lire `errors`, jamais le seul code de statut.

## Le coût des requêtes

Le résolveur `auteur` est appelé **une fois par livre** : trois lectures pour deux auteurs. Avec mille livres, mille lectures en base : c'est le problème dit **N+1** (une requête pour la liste, puis N pour ses éléments). La parade est de regrouper ou mémoriser les lectures le temps d'une requête.

Fichier `demo_lot.py` :

```python
from graphql import graphql_sync

from demo_graphql import auteurs, lectures_auteur, schema


def lire_auteur_memorise(livre, info):
    cle = livre["auteur_id"]
    if cle not in info.context:                  # pas encore lu pour CETTE requête
        lectures_auteur.append(cle)              # seule vraie lecture
        info.context[cle] = auteurs[cle]
    return info.context[cle]


schema.type_map["Livre"].fields["auteur"].resolve = lire_auteur_memorise
lectures_auteur.clear()                          # remet le compteur à zéro
graphql_sync(schema, "{ livres { auteur { nom } } }", context_value={})   # mémoire vide
print("lectures d'auteur :", len(lectures_auteur))
```

`python3 demo_lot.py` affiche, après les lignes de l'exemple importé :

```text
lectures d'auteur : 2
```

Le client choisit la forme, il peut donc choisir une forme ruineuse. Le [guide de sécurité](https://graphql.org/learn/security/) cite ces limites :

| Protection | Principe |
|---|---|
| Profondeur maximale | Refuser les imbrications trop longues |
| Listes paginées | Plafonner le nombre d'éléments par champ |
| Largeur et alias | Limiter le nombre de champs racine et d'**alias** (un champ redemandé sous un autre nom) |
| Documents de confiance | N'accepter que des requêtes enregistrées à l'avance |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Aucune limite de coût | Une requête peut saturer le serveur | Profondeur, pagination, débit |
| Tester seulement le code HTTP | `200` avec des erreurs | Lire `errors` |
| Contrôler les droits à la seule entrée | Une requête traverse les types | Vérifier dans les résolveurs |
| Espérer le cache HTTP d'une API REST | Un `POST` vers une seule adresse ne se prête pas au cache | Des lectures en `GET`, ou un cache applicatif |
| Croire que cacher le schéma suffit (**introspection**, qui permet de le demander) | Ce n'est qu'une gêne | Autorisation réelle |

## Bonnes pratiques

- Ajouter des champs plutôt que modifier les existants.
- Grouper les lectures (le modèle *DataLoader*, [bibliothèque de référence](https://github.com/graphql/dataloader)).
- Ne pas choisir GraphQL pour une petite API aux besoins stables : REST y suffit.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Principe | Le client choisit les champs, le schéma dit lesquels existent |
| Transport | Souvent un `POST` sur une adresse unique |
| Erreurs | `data` et `errors` peuvent coexister |
| Coût | N+1 et requêtes géantes : limiter |
