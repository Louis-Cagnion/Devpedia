---
order: 5
---

# Le trajet d'un paquet, aller et retour

Le client `192.168.1.10` demande une page au serveur `203.0.113.10` ([fil rouge](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local)). Ce chapitre suit le paquet relais par relais, puis la réponse.

## Encapsulation

Un **paquet** IP porte des données, et voyage lui-même dans une **trame** (le message du réseau local, avec les adresses MAC, c'est-à-dire les numéros des cartes réseau). Ajouter ainsi une enveloppe autour de l'autre est l'[encapsulation](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#l-encapsulation-sur-le-fil-rouge).

```text
[ trame Ethernet [ paquet IP [ segment TCP [ requête HTTP ] ] ] ]
```

**TCP** est le protocole de transport fiable, **HTTP** celui des pages web.

## En-tête IP

L'**en-tête** est la série d'informations placées devant les données. Celui d'IPv4 fait au moins 20 octets (un **octet** vaut 8 bits) ([RFC 791](https://www.rfc-editor.org/rfc/rfc791)).

| Champ IPv4 | Rôle |
|---|---|
| Version | 4 |
| Longueur de l'en-tête | L'en-tête peut contenir des options |
| Type de service | Indication de priorité |
| Longueur totale | Taille du paquet, 65 535 octets au plus |
| Identification, drapeaux, position du fragment | Découpage d'un paquet trop gros ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |
| **TTL** | Durée de vie, en nombre de relais |
| **Protocole** | Ce que contiennent les données : 1 ICMP, 6 TCP, 17 UDP ([registre de l'IANA](https://www.iana.org/assignments/protocol-numbers/), l'organisme qui tient les numéros d'Internet) |
| Somme de contrôle | Détecte une altération de l'en-tête |
| Adresse source | `192.168.1.10` |
| Adresse destination | `203.0.113.10` |

**ICMP** porte les [messages de service](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp), **UDP** est un transport sans garantie. L'en-tête [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) est de 40 octets : le TTL s'y appelle *Hop Limit*, le champ protocole *Next Header*, et il n'a pas de somme de contrôle ([RFC 8200](https://www.rfc-editor.org/rfc/rfc8200)).

## De routeur en routeur

Le client regarde d'abord sa [table de routage](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) : `203.0.113.10` n'est pas sur son réseau, il faut passer par la passerelle `192.168.1.1`. Il cherche la MAC de la passerelle par [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), puis envoie.

À chaque **saut** (passage par un routeur), celui-ci fait la même chose :

| Étape | Action du routeur |
|---|---|
| 1 | Reçoit la trame adressée à sa MAC et retire l'enveloppe |
| 2 | Lit l'adresse IP de destination |
| 3 | Diminue le TTL de 1 et recalcule la somme de contrôle |
| 4 | Cherche la route au préfixe le plus long |
| 5 | Construit une **nouvelle** trame vers le prochain relais et l'envoie |

```text
   réseau A                  réseau B                   réseau C
 client ------------> box ------------> routeur -------------> serveur

 trame 1 : MAC client -> MAC box
 trame 2 : MAC box (côté fournisseur) -> MAC routeur
 trame 3 : MAC routeur -> MAC serveur
```

| Saut | MAC source vers destination | IP source vers destination | TTL (si 64 au départ) |
|---|---|---|---|
| Client vers box | `...53:10` vers `...53:01` | `192.168.1.10` vers `203.0.113.10` | 64 |
| Box vers routeur | `...53:02` vers `...53:a1` | `198.51.100.20` vers `203.0.113.10` | 63 |
| Routeur vers serveur | `...53:a2` vers `...53:b1` | `198.51.100.20` vers `203.0.113.10` | 62 |

Les **MAC changent** à chaque réseau. Les **IP restent**, sauf ici à la box, qui remplace l'adresse privée par son adresse publique `198.51.100.20` : c'est le [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). Sur Internet, les routeurs sont bien plus nombreux ; ce schéma en garde un.

Un routeur Linux ne fait transiter des paquets entre ses cartes que si le réglage [`ip_forward`](https://docs.kernel.org/networking/ip-sysctl.html) est activé.

## TTL

Le **TTL** (*Time To Live*, durée de vie) est un compteur sur 8 bits (255 au plus). Chaque routeur le diminue d'au moins 1 ; à 0, le paquet est jeté et l'émetteur reçoit un message « temps dépassé ». Sans lui, une erreur de routage ferait tourner un paquet sans fin.

```text
 routeur A  -->  routeur B
    ^              |
    +--------------+      boucle : le TTL finit par tomber à 0
```

Linux met 64 par défaut (réglage `net.ipv4.ip_default_ttl`). On peut l'observer en forçant un TTL de 1 : le premier routeur répond.

```bash
# -c 1 : un seul envoi ; -t 1 : TTL de 1
ping -c 1 -t 1 203.0.113.10
```

```text
From 192.168.1.1 icmp_seq=1 Time to live exceeded
```

## La réponse

Le serveur répond avec un **nouveau** paquet : les adresses (et les ports, les numéros qui désignent les programmes) sont inversées.

| Champ | Aller | Retour |
|---|---|---|
| IP source | `198.51.100.20` (après NAT) | `203.0.113.10` |
| IP destination | `203.0.113.10` | `198.51.100.20`, puis `192.168.1.10` après la box |
| TTL | Décompte depuis le client | Décompte depuis le serveur |

Le retour suit la table de routage de chaque relais, **indépendamment** de l'aller : les deux chemins peuvent différer. La box, qui a mémorisé l'échange, remet la réponse au bon poste.

Pour voir les relais un à un, `tracepath` envoie des paquets à TTL croissant et note qui répond ([manuel](https://man7.org/linux/man-pages/man8/tracepath.8.html)) :

```bash
# -n : afficher des adresses, sans chercher leurs noms
tracepath -n 203.0.113.10
```

```text
 1:  192.168.1.1          1.2ms
 2:  198.51.100.1         8.4ms
 3:  203.0.113.10        12.0ms reached
     Resume: pmtu 1500 hops 3 back 3
```

Sortie illustrative (adresses et durées inventées). La dernière ligne donne la taille maximale sur le chemin ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) et le nombre de sauts. Une ligne sans réponse ne prouve pas une panne : un routeur peut ne rien renvoyer.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire que la MAC du serveur est connue du client | Elle ne sort pas du réseau du serveur | Regarder la MAC de la passerelle |
| Supposer que le retour suit le même chemin | Chaque relais décide seul | Diagnostiquer les deux sens |
| Prendre un nombre de sauts pour une distance | Un saut peut traverser un océan ou une pièce | Mesurer le temps de réponse |
| Lire un relais muet comme une coupure | Le message peut être filtré ou limité | Regarder si les relais suivants répondent |

## Bonnes pratiques

- Raisonner en deux colonnes : ce qui change à chaque saut (MAC, TTL) et ce qui reste (IP, hors NAT).
- Avant un diagnostic, noter l'adresse source réellement vue par le serveur : avec un NAT, ce n'est pas celle du poste.
- Ne pas filtrer les messages « temps dépassé » : le diagnostic de chemin en dépend.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Par saut | Nouvelle trame, TTL diminué |
| Adresses IP | Conservées, sauf réécriture par NAT |
| TTL | Empêche les boucles sans fin |
| Retour | Un autre paquet, routé indépendamment |
