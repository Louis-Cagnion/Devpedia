---
order: 1
---

# Fondamentaux réseau

Un **réseau informatique** est un ensemble de machines reliées entre elles, capables de s'échanger des données. Avant de savoir comment deux programmes communiquent (voir [Sockets et E/S non bloquante](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante)), il faut comprendre comment une machine est identifiée sur ce réseau, et comment ses données trouvent leur chemin jusqu'à la bonne destination. Un **routeur** est un appareil qui relie des réseaux différents ([commutateur ou routeur](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#commutateur-ou-routeur)).

## L'adresse IP : identifier une machine

Une **adresse IP** (*Internet Protocol*) identifie de façon unique une machine sur un réseau, un peu comme un numéro de téléphone identifie un correspondant. La version la plus répandue, **IPv4**, s'écrit sous forme de 4 nombres entre 0 et 255, séparés par des points. Chacun tient sur 8 **bits** (un bit vaut 0 ou 1), soit un **octet** :

```text
192.168.1.10
 |    |  | |
 └────┴──┴─┴─ 4 blocs de 8 bits (0-255) = 32 bits au total
```

> **Note :** IPv4 ne permet que ~4,3 milliards d'adresses distinctes (2 puissance 32), trop peu pour tous les appareils connectés. Sa version plus récente, [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (adresses sur 128 bits, ex. `2001:db8::1`), lève cette limite ; ce chapitre traite IPv4.

## Le masque de sous-réseau : découper une adresse en deux parties

Une adresse IP seule ne dit pas quelles machines sont sur le **même** réseau local. Le **masque de sous-réseau** (*subnet mask*) répond à cette question : il découpe l'adresse IP en une partie **réseau** (identique pour toutes les machines du même réseau local) et une partie **hôte** (unique à chaque machine de ce réseau).

```text
Adresse IP    :  192.168.1  .  10
Masque        :  255.255.255.0
                 └─────────┘ └┘
                  partie        partie
                  réseau        hôte
```

| Élément | Rôle | Exemple |
|---|---|---|
| Partie réseau | Identifie le réseau local lui-même | `192.168.1` |
| Partie hôte | Identifie une machine précise à l'intérieur de ce réseau | `10` |

Deux machines dont la partie réseau (une fois le masque appliqué) est identique peuvent se parler **directement**, sans passer par un routeur. Si la partie réseau diffère, leurs données doivent obligatoirement transiter par un routeur pour se rejoindre.

## La notation CIDR : une écriture abrégée du masque

Plutôt que d'écrire le masque en notation décimale pointée (`255.255.255.192`), on peut l'exprimer comme un simple nombre de bits à 1 en partant de la gauche : la **notation CIDR** (*Classless Inter-Domain Routing*).

```text
255.255.255.192
= 11111111.11111111.11111111.11000000  (en binaire)
= 26 bits à 1 (partie réseau) + 6 bits à 0 (partie hôte)
-> s'écrit /26
```

Une adresse s'écrit alors directement avec son masque accolé : `192.168.1.10/26`. Cette notation est la plus courante en pratique (configuration d'une carte réseau, règles d'un **pare-feu**, le filtre du trafic réseau, ou tables de routage), largement préférée à l'écriture décimale pointée du masque.

| Masque décimal | Notation CIDR | Bits réseau |
|---|---|---|
| `255.255.255.0` | `/24` | 24 |
| `255.255.255.128` | `/25` | 25 |
| `255.255.255.192` | `/26` | 26 |

> **Piège :** confondre le chiffre après le `/` avec le nombre d'adresses disponibles. `/26` désigne le nombre de bits **réseau**, pas le nombre d'hôtes : un `/26` laisse 6 bits pour la partie hôte, soit 2⁶ = 64 adresses (dont 2 réservées, réseau et diffusion). Le calcul complet est dans [les sous-réseaux](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr).

## Adresses privées et publiques

Toutes les adresses ne sont pas utilisables partout. Une adresse **publique** est acheminée sur Internet ; une adresse **privée** ne sert qu'à l'intérieur d'un réseau, et des milliers de maisons peuvent utiliser la même.

| Bloc réservé aux réseaux privés | De | À |
|---|---|---|
| `10.0.0.0/8` | `10.0.0.0` | `10.255.255.255` |
| `172.16.0.0/12` | `172.16.0.0` | `172.31.255.255` |
| `192.168.0.0/16` | `192.168.0.0` | `192.168.255.255` |

Ces trois blocs viennent de la [RFC 1918](https://www.rfc-editor.org/rfc/rfc1918) (une **RFC** est un document de référence qui définit les règles d'Internet). D'autres blocs ont un usage particulier :

| Bloc | Usage |
|---|---|
| `127.0.0.0/8` | La **boucle locale** : la machine se parle à elle-même (`127.0.0.1`) |
| `169.254.0.0/16` | Adresse **lien-local**, valable sur le seul réseau local, qu'une machine peut se donner sans configuration ([RFC 3927](https://www.rfc-editor.org/rfc/rfc3927)) |
| `100.64.0.0/10` | Réservé aux opérateurs, entre eux et leurs abonnés ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598)) |
| `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | Documentation et exemples ([RFC 5737](https://www.rfc-editor.org/rfc/rfc5737)) |

Une machine à adresse privée atteint Internet grâce au [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

Pour voir ses adresses sous Linux, dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), sans droits particuliers :

```bash
# -br : affichage bref, une ligne par carte ; address : les adresses des cartes
ip -br address
```

Exemple de sortie (valeurs de documentation) :

```text
lo      UNKNOWN  127.0.0.1/8 ::1/128
eth0    UP       192.168.1.10/24 2001:db8:1:1::10/64 fe80::200:5eff:fe00:5310/64
```

| Colonne | Sens |
|---|---|
| `lo`, `eth0` | Le nom de la carte réseau ; `lo` est la boucle locale |
| `UP`, `UNKNOWN` | L'état de la carte ; `UNKNOWN` est habituel pour `lo` |
| Le reste | Les adresses, IPv4 et [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), avec leur préfixe |

## La passerelle par défaut : la sortie du réseau local

La **passerelle par défaut** (*default gateway*) est l'adresse IP à laquelle une machine envoie ses données dès que la destination ne se trouve **pas** sur son réseau local (partie réseau différente). Il s'agit presque toujours de l'adresse du routeur local.

```text
Ordinateur (192.168.1.10)
        |
        | destination sur le même réseau (192.168.1.x) -> envoi direct
        | destination hors du réseau (ex: un site web)  -> envoi vers la passerelle
        v
Passerelle / routeur (192.168.1.1) --------> reste d'Internet
```

## La table de routage : plusieurs routes possibles

Dès qu'un réseau comporte plus d'un routeur, une machine ne connaît plus une seule passerelle unique mais une **table de routage** : une liste d'entrées, chacune associant un sous-réseau de destination à la passerelle à utiliser pour l'atteindre.

| Destination | Passerelle |
|---|---|
| `10.0.0.0/24` | `192.168.1.5` |
| `172.16.0.0/16` | `192.168.1.9` |
| `0.0.0.0/0` (route par défaut) | `192.168.1.1` |

Le paquet suit l'entrée dont le sous-réseau de destination correspond le plus précisément à l'adresse visée. La **route par défaut** (`0.0.0.0/0`, qui correspond à n'importe quelle adresse puisqu'elle n'impose aucun bit de préfixe) est utilisée en dernier recours, quand aucune route plus spécifique ne correspond : c'est la généralisation de la passerelle par défaut unique vue plus haut, au cas de plusieurs routes explicites concurrentes. Le détail est dans [Choisir une route](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage).

> **Bonne pratique :** face à un problème de connectivité entre deux réseaux via plusieurs routeurs, vérifier la table de routage de chaque machine impliquée avant de soupçonner une panne matérielle : une route manquante ou incorrecte produit exactement les mêmes symptômes qu'un câble débranché.

## Deux mécanismes complémentaires : DHCP et NAT

| Service | Ce qu'il automatise |
|---|---|
| **[DHCP](/?c=reseau&s=services-reseau&p=dhcp)** (*Dynamic Host Configuration Protocol*, [RFC 2131](https://www.rfc-editor.org/rfc/rfc2131)) | Attribue une adresse IP, un masque et une passerelle à chaque machine qui rejoint le réseau |
| **[NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat)** (*Network Address Translation*, traduction d'adresses) | Fait partager une adresse publique à plusieurs machines à adresse privée ; c'est le travail de la box |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Lire `/26` comme 26 adresses | C'est le nombre de bits réseau | Calculer 2 puissance (32 moins 26) = 64 adresses |
| Croire qu'une adresse privée identifie une machine dans le monde | Des milliers de réseaux utilisent `192.168.1.10` | Préciser de quel réseau on parle |
| Donner la même adresse à deux machines d'un réseau | Les messages du réseau local partent tantôt vers l'une, tantôt vers l'autre | Laisser DHCP attribuer, ou réserver une plage aux adresses fixes |
| Oublier la passerelle | Le réseau local répond, pas Internet | Vérifier la ligne `default` de `ip route` |

## Bonnes pratiques

- Vérifier d'abord si deux machines ont la même partie réseau avant de chercher pourquoi elles ne communiquent pas directement.
- Choisir les adresses internes dans les blocs de la RFC 1918, jamais au hasard.
- Écrire les exemples d'une documentation avec les blocs réservés à cet usage.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Adresse IPv4 | 32 bits, 4 nombres de 0 à 255 |
| Masque et CIDR | Ils séparent la partie réseau de la partie hôte (`/24`) |
| Adresses privées | `10/8`, `172.16/12`, `192.168/16` |
| Passerelle | Le routeur à qui l'on remet ce qui sort du réseau local |
| Table de routage | Une liste destination et passerelle ; `0.0.0.0/0` en dernier recours |
