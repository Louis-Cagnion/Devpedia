---
order: 6
---

# Les VLAN

Un [commutateur](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) (l'appareil qui relie les postes d'un réseau local) met par défaut toutes ses prises dans le même réseau : un message envoyé à tous atteint tout le monde. Les **VLAN** (*Virtual Local Area Network*, réseau local virtuel) découpent ce matériel en plusieurs réseaux séparés.

## Découper un réseau local

Un VLAN est un réseau local **logique** : il regroupe des ports (les prises du commutateur) indépendamment du câblage. Chaque VLAN porte un numéro.

```text
          un seul commutateur

   port 1   port 2   port 3   port 4
     PC       PC    caméra  imprimante
     |        |        |        |
     +---VLAN 10 ---+  +--- VLAN 20 ---+
        (bureaux)         (appareils)
```

| Sans VLAN | Avec VLAN |
|---|---|
| Un seul réseau : la diffusion atteint tous les appareils | Une diffusion reste dans son VLAN |
| Un appareil mal protégé voit ses voisins | Les VLAN ne se voient pas sans un routeur |
| Séparer demande du matériel en plus | Un réglage du commutateur suffit |

La **diffusion** est un envoi à toutes les cartes réseau d'un réseau local. Chaque VLAN forme son propre **domaine de diffusion** : l'ensemble des cartes qu'une diffusion atteint.

## L'étiquette 802.1Q

Quand un même câble transporte plusieurs VLAN, il faut dire à quel VLAN appartient chaque trame (le message Ethernet). La norme [IEEE 802.1Q](https://standards.ieee.org/ieee/802.1Q/10323/) (IEEE : une association d'ingénieurs qui normalise) ajoute pour cela une **étiquette** de 4 octets dans la trame.

```text
sans étiquette : [MAC dest.][MAC source][Type][Données][FCS]

avec étiquette : [MAC dest.][MAC source][0x8100][Info][Type][Données][FCS]
                                         \_____ 4 octets ____/
```

| Partie de l'étiquette | Taille | Rôle |
|---|---|---|
| Identifiant d'étiquette `0x8100` | 16 bits | Signale que la trame est étiquetée (le préfixe `0x` signale un nombre en base 16) |
| Priorité | 3 bits | Classer les trames les plus urgentes |
| Indicateur d'abandon | 1 bit | Signaler une trame qu'on peut écarter en premier en cas de saturation |
| **Numéro de VLAN** (*VLAN ID*) | 12 bits | Le VLAN de la trame |

12 bits donnent 4 096 valeurs (2 puissance 12), dont deux sont réservées : il reste **4094** VLAN utilisables, de 1 à 4094 (la limite est rappelée par la [RFC 7348](https://www.rfc-editor.org/rfc/rfc7348)).

## Ports d'accès et ports trunk

| Type de port | Relié à | Trames | Rôle |
|---|---|---|---|
| **Accès** | Un appareil ordinaire (poste, imprimante) | **Sans** étiquette : l'appareil ne sait rien des VLAN | Appartient à un seul VLAN |
| **Trunk** (lien partagé par plusieurs VLAN) | Un autre commutateur, un routeur | **Étiquetées** | Transporte plusieurs VLAN sur un seul câble |

```text
PC --(accès, VLAN 10)--+                        +--(accès, VLAN 10)-- PC
                       |                        |
                  commutateur A ==== trunk ==== commutateur B
                       |        (trames étiquetées 10 et 20)
caméra --(accès, VLAN 20)--+                    +--(accès, VLAN 20)-- caméra
```

Trajet d'une trame d'un PC vers l'autre :

| Étape | Étiquette | Explication |
|---|---|---|
| PC vers commutateur A | Aucune | Le port d'accès sait que ce qui entre est du VLAN 10 |
| A vers B, sur le trunk | 10 | L'étiquette transporte l'information |
| B vers PC | Retirée | Le port d'accès la supprime à la sortie |

Sous Linux, le **pont** (un commutateur logiciel) sait faire ces deux types de ports. Les commandes ci-dessous exigent les droits d'administrateur (`sudo`) et n'ont **pas été rejouées** pour ce chapitre. Elles supposent un pont existant, avec le filtrage VLAN activé, dont `eth1` et `eth2` sont membres.

```bash
# Port d'accès : eth1 est dans le VLAN 10 ; pvid = VLAN des trames arrivant sans étiquette,
# untagged = retirer l'étiquette à la sortie
sudo bridge vlan add dev eth1 vid 10 pvid untagged

# Port trunk : eth2 transporte le VLAN 10 avec son étiquette
sudo bridge vlan add dev eth2 vid 10
# Même port, VLAN 20 également étiqueté
sudo bridge vlan add dev eth2 vid 20
```

Une machine peut aussi être elle-même branchée sur un trunk et gérer les étiquettes (commandes non rejouées) :

```bash
# Créer une carte virtuelle eth0.10 qui ajoute et retire l'étiquette 10 sur eth0
sudo ip link add link eth0 name eth0.10 type vlan id 10

# Lui donner une adresse dans le réseau du VLAN 10
sudo ip address add 192.168.10.2/24 dev eth0.10

# Activer la carte
sudo ip link set eth0.10 up
```

Une **adresse IP** identifie la machine sur le réseau, et `/24` indique que ses 24 premiers bits désignent le réseau ([fondamentaux](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)). Références : manuels de [`ip link`](https://man7.org/linux/man-pages/man8/ip-link.8.html) et de [`bridge`](https://man7.org/linux/man-pages/man8/bridge.8.html).

## Passer d'un VLAN à l'autre

Deux VLAN sont deux réseaux séparés : pour aller de l'un à l'autre, il faut un **routeur** (l'appareil qui relie des réseaux différents), ou un commutateur capable de router.

```text
PC (VLAN 10, 192.168.10.x) --> commutateur --trunk--> routeur
                                                        |
caméra (VLAN 20, 192.168.20.x) <-- commutateur <--------+
```

| Point | Conséquence |
|---|---|
| Chaque VLAN a son propre réseau IP | Ici `192.168.10.0/24` et `192.168.20.0/24` |
| Le passage se fait au routeur | On peut y placer des règles de filtrage (un **pare-feu**) |
| Aucun routeur entre deux VLAN | Ils ne communiquent pas du tout |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire que les VLAN chiffrent | Ils séparent, sans cacher le contenu à qui accède au trunk | Chiffrer les données sensibles |
| Laisser un port en trunk vers un appareil non maîtrisé | Il peut atteindre plusieurs VLAN | Mettre les prises utilisateurs en accès |
| Oublier un VLAN d'un côté du trunk | La trame est abandonnée sans message clair | Vérifier la liste des VLAN des deux côtés |
| Croire que séparer suffit si un routeur relie tout | Sans filtrage, le routeur laisse tout passer | Ajouter des règles au point de passage |

## Bonnes pratiques

- Grouper par usage : postes, appareils connectés, invités, administration.
- Tenir un tableau « VLAN, numéro, réseau IP, ports » à jour.
- Désactiver les ports inutilisés.
- Appliquer au routeur le refus par défaut entre VLAN sensibles : tout est bloqué sauf ce qui est explicitement autorisé.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| VLAN | Plusieurs réseaux logiques sur un même matériel |
| 802.1Q | Étiquette de 4 octets, numéro sur 12 bits |
| Accès, trunk | Sans étiquette vers l'appareil, avec étiquette entre commutateurs |
| Passage | Uniquement par un routeur, où l'on filtre |
