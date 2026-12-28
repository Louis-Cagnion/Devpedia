---
order: 18
---

# Factoriser : nommer une règle écrite à plusieurs endroits

**Factoriser**, c'est écrire une seule fois ce qui était recopié, puis s'en servir depuis chaque endroit qui en a besoin. Ce chapitre traite le cas le plus discret : une **condition** (la question qui fait choisir au programme entre deux chemins, voir [les conditions en Python](/?c=langages&s=python&p=conditions)) recopiée d'un bout à l'autre du code. La recopie d'instructions entières est traitée par [les structures indexées](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=eviter-la-repetition-structures-indexees), celle des données par [la source unique de vérité](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=source-unique-de-verite).

## Le défaut : une règle, deux copies

Une boutique offre la livraison en France à partir de 50 euros. La même condition est écrite dans la page du panier et dans le calcul de la facture. Le seuil descend ensuite à 40 euros, et une seule copie est modifiée. Voici `boutique.py`, un programme [Python](/?c=langages&s=python&p=python) :

```python
def panier(total, pays):
    if total >= 40 and pays == "FR":                # seuil changé ici
        return "livraison offerte"
    return "livraison payante"


def facture(total, pays):
    frais = 5                                       # frais de livraison, en euros
    if total >= 50 and pays == "FR":                # ancien seuil oublié
        frais = 0
    return total + frais


print(panier(45, "FR"))                             # ce que la page annonce
print(facture(45, "FR"))                            # ce que le client paie
```

```text
livraison offerte
50
```

La page annonce la livraison offerte, la facture de 45 euros en demande 50. Python n'affiche aucune erreur : chaque copie est un code valide.

## La correction : une fonction qui porte le nom de la règle

Une [fonction](/?c=langages&s=python&p=fonctions) est un bloc d'instructions auquel on donne un nom, pour l'exécuter depuis plusieurs endroits. La condition y est écrite une fois, et chaque endroit l'**appelle** par son nom.

```python
def livraison_offerte(total, pays):
    """Dit si la commande est livrée sans frais."""
    return total >= 40 and pays == "FR"             # la règle, écrite une seule fois


def panier(total, pays):
    if livraison_offerte(total, pays):
        return "livraison offerte"
    return "livraison payante"


def facture(total, pays):
    frais = 5                                       # frais de livraison, en euros
    if livraison_offerte(total, pays):
        frais = 0
    return total + frais


print(panier(45, "FR"))
print(facture(45, "FR"))
```

```text
livraison offerte
45
```

| | Condition recopiée | Condition nommée |
|---|---|---|
| Lignes à modifier quand le seuil change | Une par copie, à retrouver toutes | Une seule |
| Ce que dit le code à l'endroit de l'emploi | `total >= 40 and pays == "FR"` : un calcul à interpréter | `livraison_offerte(total, pays)` : la règle du programme |
| Oubli d'une copie | Deux comportements contradictoires, sans erreur | Impossible : il n'y a qu'une copie |

## Quand le faire

Le critère n'est pas la taille du code, mais **le nombre d'endroits à modifier quand la règle change**. Une condition courte recopiée trois fois mérite une fonction, même si le programme ne raccourcit pas.

| Situation | Nommer la condition ? | Raison |
|---|---|---|
| La même règle est testée à plusieurs endroits | Oui | Un changement de règle doit les toucher tous |
| Une condition longue, à un seul endroit | Possible | Le nom la rend lisible, sans enjeu de copie |
| Deux conditions identiques **par hasard** (deux règles différentes valent aujourd'hui 40) | Non | Elles changeront séparément : les réunir lierait deux règles sans rapport |

Pour retrouver les copies, une recherche de texte dans le projet suffit souvent, avec [`grep`](/?c=langages&s=bash&p=traitement-de-texte) ou la recherche de l'éditeur de code :

```bash
grep -n "total >=" boutique.py      # -n : affiche le numéro de chaque ligne trouvée
```

```text
2:    if total >= 40 and pays == "FR":                # seuil changé ici
9:    if total >= 50 and pays == "FR":                # ancien seuil oublié
```

La recherche porte sur le début commun de la condition : chercher `total >= 40` n'aurait pas montré la copie restée à 50.

## En OCaml, la fonction s'écrit avant son emploi

En [OCaml](/?c=langages&s=ocaml&p=ocaml), un nom n'est connu qu'à partir de la ligne qui suit sa définition. La fonction commune se place donc **avant** son premier emploi dans le fichier.

```ocaml
let panier total =                                  (* emploi placé trop tôt *)
  if livraison_offerte total then "offerte" else "payante"

let livraison_offerte total = total >= 40           (* définition : trop bas *)

let () = print_endline (panier 45)                  (* affiche le résultat *)
```

```text
Error: Unbound value livraison_offerte
```

*Unbound value* signifie « nom inconnu à cet endroit ». En remontant la définition, le programme fonctionne :

```ocaml
let livraison_offerte total = total >= 40           (* définie en premier *)

let panier total =
  if livraison_offerte total then "offerte" else "payante"

let () = print_endline (panier 45)                  (* affiche : offerte *)
```

## Les pièges

| Piège | Conséquence | Parade |
|---|---|---|
| Ne modifier qu'une des copies | Deux parties du programme appliquent deux règles, sans message d'erreur | Une seule fonction |
| Donner un nom qui décrit le calcul (`total_superieur_a_40`) | Le nom devient faux dès que le seuil change | Nommer la règle : `livraison_offerte` |
| Créer la fonction et laisser une ancienne copie | La copie oubliée garde l'ancienne règle | Chercher toutes les copies, puis relancer la recherche après la correction |
| Réunir deux conditions qui se ressemblent sans dire la même chose | Changer l'une change l'autre | Deux fonctions, une par règle |

## Bonnes pratiques

- Nommer une règle dès qu'elle est testée à un deuxième endroit.
- Choisir un nom qui se lit dans le `if` : `if livraison_offerte(total, pays)`.
- Vérifier le résultat par un [test unitaire](/?c=tests&p=tests-unitaires) (un test qui appelle une seule fonction) juste en dessous et juste au-dessus du seuil.

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | Une condition écrite à plusieurs endroits se nomme dans une fonction, appelée partout : une seule ligne à changer quand la règle change, et le nom dit la règle du programme. |
| **Outils utilisables** | Une fonction, `grep -n` ou la recherche de l'éditeur pour trouver les copies, un test unitaire pour vérifier la règle. |
| **Pièges à éviter** | Modifier une seule copie ; laisser une copie après la correction ; réunir deux règles différentes ; en OCaml, appeler la fonction avant de la définir. |
| **Bonnes pratiques** | Compter les endroits à modifier plutôt que les lignes économisées. |
