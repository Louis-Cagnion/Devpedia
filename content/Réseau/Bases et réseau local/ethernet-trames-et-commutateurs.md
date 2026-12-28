---
order: 3
---

# Ethernet, trames et commutateurs

Sur un réseau local filaire, les données voyagent presque toujours selon les règles d'**Ethernet**. Ce chapitre montre comment elles sont emballées, adressées et acheminées jusqu'à la bonne prise. Il suit [Du disque au signal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal).

## Ethernet

**Ethernet** est la famille de normes des réseaux locaux filaires, publiée par l'IEEE (une association d'ingénieurs qui normalise) sous le numéro [802.3](https://standards.ieee.org/ieee/802.3/10422/). Elle définit les câbles, les signaux et le format des messages.

| Élément | Rôle |
|---|---|
| **Carte réseau** | Le composant de la machine qui émet et reçoit le signal |
| **Câble** | Le support ; le cuivre porte des tensions, la fibre de la lumière |
| **Commutateur** (*switch*) | L'appareil central auquel les machines sont branchées |
| **Trame** | Le message Ethernet complet, adresses comprises |

## L'adresse MAC

Chaque carte réseau porte une **adresse MAC** (*Media Access Control*, contrôle d'accès au support) : un numéro de 48 bits, soit 6 octets, écrit en six groupes de deux chiffres [hexadécimaux](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (une écriture en base 16, avec les chiffres 0 à 9 puis les lettres a à f).

```text
00:00:5e:00:53:10
|______| |______|
préfixe     numéro dans ce préfixe
```

| Adresse | Signification |
|---|---|
| `00:00:5e:00:53:10` | La carte du client de notre fil rouge (adresse réservée à la documentation) |
| `00:00:5e:00:53:01` | La carte de la box, côté maison |
| `ff:ff:ff:ff:ff:ff` | **Diffusion** : toutes les cartes du réseau local reçoivent la trame |

La MAC sert **seulement à l'intérieur d'un réseau local**. Pour aller plus loin, c'est l'adresse IP qui compte ([fondamentaux réseau](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)). La comparaison : l'IP est l'adresse postale du destinataire final, la MAC est le nom sur la porte du prochain voisin à qui remettre le paquet.

Une adresse MAC peut être changée par logiciel sur beaucoup de cartes : ce n'est pas une preuve d'identité.

## La trame champ par champ

Une **trame** est une enveloppe : un **en-tête** (les informations placées devant), les données transportées, puis une fin de contrôle.

```text
+---------------+---------------+-----------+------------------------+------+
| MAC           | MAC           | Type      | Données                | FCS  |
| destination   | source        |           | (le paquet IP, etc.)   |      |
| 6 octets      | 6 octets      | 2 octets  | 46 à 1500 octets       | 4 o. |
+---------------+---------------+-----------+------------------------+------+
 <------------- en-tête : 14 octets ------->
```

| Champ | Taille | Rôle |
|---|---|---|
| MAC destination | 6 octets | À quelle carte remettre la trame |
| MAC source | 6 octets | Qui l'envoie |
| **Type** (*EtherType*) | 2 octets | Ce que contiennent les données |
| **Données** | 46 à 1500 octets | La charge utile ; complétée par des zéros si elle est trop courte |
| **FCS** (*Frame Check Sequence*, séquence de contrôle) | 4 octets | Valeur calculée sur la trame ; le destinataire la recalcule pour détecter une trame abîmée |

| Valeur du type | Contenu |
|---|---|
| `0x0800` | Un **paquet** (le message du protocole IP) IPv4 (l'[IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) de version 4) |
| `0x86DD` | Un paquet IPv6 (la version 6) |
| `0x0806` | Un message [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) |
| `0x8100` | Une trame étiquetée pour un [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) |

Le préfixe `0x` signale un nombre écrit en hexadécimal.

La taille maximale de données, **1500 octets**, est le **MTU** (*Maximum Transmission Unit*, unité maximale de transmission) usuel d'Ethernet. Une trame complète va donc de 64 à 1518 octets (14 d'en-tête, les données, 4 de FCS). La façon de transporter IP sur Ethernet est décrite par la [RFC 894](https://www.rfc-editor.org/rfc/rfc894) (une RFC est un document de référence d'Internet).

## Le commutateur et sa table

Un commutateur ne recopie pas tout partout. Il **apprend** quelle MAC se trouve derrière quelle prise (ou **port** : ici une prise physique, à ne pas confondre avec le numéro de port d'un programme).

```text
                 +---------------------------+
   PC A ---- 1 --|                           |-- 3 ---- box
                 |       commutateur         |
   PC B ---- 2 --|                           |
                 +---------------------------+
```

| Étape | Le commutateur reçoit | Ce qu'il fait |
|---|---|---|
| 1. Il apprend | Une trame de A arrive sur le port 1 | Il note « la MAC de A est sur le port 1 » (la MAC **source**) |
| 2. Il cherche | La MAC destination | Il consulte sa table |
| 3a. Connue | Elle est sur le port 3 | Il envoie la trame sur le port 3 seulement |
| 3b. Inconnue | Elle n'est pas dans la table | Il l'envoie sur tous les autres ports (**inondation**) |
| 3c. Diffusion | Destination `ff:ff:ff:ff:ff:ff` | Il l'envoie sur tous les autres ports |

La table ressemble à ceci :

| MAC apprise | Port |
|---|---|
| `00:00:5e:00:53:10` | 1 |
| `00:00:5e:00:53:20` | 2 |
| `00:00:5e:00:53:01` | 3 |

Dans un réseau à commutateur, chaque câble est un canal séparé : les machines n'ont pas à attendre leur tour pour émettre, contrairement à un câble partagé unique.

Sous Linux, un commutateur logiciel existe : le **pont** (*bridge*), dont l'apprentissage et l'inondation sont les deux réglages `learning` et `flood` de l'outil [`bridge`](https://man7.org/linux/man-pages/man8/bridge.8.html).

## Commutateur ou routeur

Les deux acheminent des données, à des niveaux différents.

| Critère | Commutateur | **Routeur** |
|---|---|---|
| Relie | Des machines d'**un même** réseau local | Des réseaux **différents** |
| Décide sur | L'adresse MAC | L'adresse IP (la partie réseau) |
| Modifie la trame ? | Non, il la fait suivre telle quelle | Oui : il retire la trame et en fabrique une nouvelle pour le réseau suivant |
| Exemple | Relier les postes d'un bureau | Relier la maison à Internet |

```text
même réseau local :      A ---[commutateur]--- B
réseaux différents :     A ---[commutateur]--- [routeur] ======== autre réseau
```

La « box » réunit les deux dans un même boîtier, avec un [point d'accès Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi).

## Observer ses cartes

La commande `ip`, dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) Linux, liste les cartes sans droits particuliers.

```bash
# -br : affichage bref, une ligne par carte ; link : les cartes réseau
ip -br link
```

Exemple de sortie (valeurs de documentation) :

```text
lo    UNKNOWN  00:00:00:00:00:00 <LOOPBACK,UP,LOWER_UP>
eth0  UP       00:00:5e:00:53:10 <BROADCAST,MULTICAST,UP,LOWER_UP>
```

| Colonne | Sens |
|---|---|
| `lo`, `eth0` | Le nom de la carte ; `lo` est la **boucle locale**, une carte virtuelle par laquelle la machine se parle à elle-même |
| `UP`, `DOWN` | La carte fonctionne ou non ; `UNKNOWN` est habituel pour `lo` |
| `00:00:5e:...` | L'adresse MAC |
| `<...>` | Des drapeaux : `UP` activée, `BROADCAST` capable de diffusion, `NO-CARRIER` (quand il apparaît) aucun signal sur le support |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire qu'une MAC identifie une personne | Elle peut être modifiée par logiciel | Ne jamais s'en servir seule pour autoriser un accès |
| Croire que la MAC voyage jusqu'au serveur | Chaque routeur la remplace | La chercher seulement dans le réseau local |
| Confondre port d'un commutateur et port d'un programme | Le premier est une prise, le second un numéro | Préciser lequel on désigne |
| Penser qu'un commutateur cache le trafic aux voisins | Il inonde les adresses inconnues et la diffusion | Chiffrer les échanges sensibles |

## Bonnes pratiques

- Vérifier que la carte est `UP` et sans `NO-CARRIER` avant de chercher plus haut (câble débranché).
- Éviter de relier deux ports d'un même commutateur entre eux : une trame de diffusion peut alors tourner en boucle si le commutateur ne sait pas détecter ce cas.
- Étiqueter les câbles d'un réseau qu'on administre.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Trame | MAC destination, MAC source, type, 46 à 1500 octets de données, FCS |
| MAC | 48 bits, locale au réseau |
| Commutateur | Apprend les MAC sources, inonde quand la destination est inconnue |
| Routeur | Relie des réseaux et décide sur l'adresse IP |
