---
order: 5
---

# ARP et la découverte des voisins IPv6

Le client de notre [fil rouge](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) connaît l'adresse IP de la box, `192.168.1.1`. Mais pour lui remettre une [trame](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) (le message du réseau local), il lui faut son **adresse MAC** (le numéro de sa carte réseau). Ce chapitre explique comment il la trouve.

## Deux adresses à relier

| Adresse | Portée | Sert à |
|---|---|---|
| **IP** (par exemple `192.168.1.1`) | Bout en bout | Dire **qui** on veut joindre ([fondamentaux](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |
| **MAC** (par exemple `00:00:5e:00:53:01`) | Le réseau local seulement | Dire à **quelle carte** remettre la trame |

Une machine sur le **même réseau** se joint directement : on cherche sa MAC. Une machine sur un **autre réseau** ne se joint pas directement : on cherche la MAC de la passerelle (la box), et l'IP de destination reste celle du serveur.

```text
destination 192.168.1.20 (même réseau)  -->  chercher la MAC de 192.168.1.20
destination 203.0.113.10 (ailleurs)     -->  chercher la MAC de 192.168.1.1 (la box)
```

## ARP

**ARP** (*Address Resolution Protocol*, protocole de résolution d'adresse) répond à la question « quelle carte a cette adresse IPv4 ? » ([RFC 826](https://www.rfc-editor.org/rfc/rfc826), un document de référence d'Internet). **IPv4** est la version 4 du protocole IP, celle des adresses à quatre nombres.

```text
client 192.168.1.10                          box 192.168.1.1
     |                                              |
     |  trame vers ff:ff:ff:ff:ff:ff (diffusion)    |
     |  « qui a 192.168.1.1 ? dites-le à .10 »  --->|  (tout le réseau local reçoit)
     |                                              |
     |<---  « 192.168.1.1 est à 00:00:5e:00:53:01 » |  (réponse à .10 seulement)
     |                                              |
     +-- note le couple dans sa table, puis envoie la trame
```

La **diffusion** est un envoi à toutes les cartes du réseau local. La réponse, elle, va à la seule machine qui a demandé.

| Champ du message ARP | Question (demande) | Réponse |
|---|---|---|
| Opération | 1 (demande) | 2 (réponse) |
| MAC de l'émetteur | `00:00:5e:00:53:10` | `00:00:5e:00:53:01` |
| IP de l'émetteur | `192.168.1.10` | `192.168.1.1` |
| MAC visée | Inconnue, c'est ce qu'on cherche | `00:00:5e:00:53:10` |
| IP visée | `192.168.1.1` | `192.168.1.10` |

Le destinataire de la demande enregistre au passage le couple de l'émetteur : il en aura besoin pour répondre. La table ainsi remplie est le **cache ARP** : une mémoire temporaire des couples IP et MAC, qui évite de redemander à chaque trame.

## La découverte des voisins (NDP)

**IPv6** (la version 6 d'IP, dont les adresses s'écrivent avec des groupes hexadécimaux séparés par `:`) n'utilise pas ARP. Elle utilise **NDP** (*Neighbor Discovery Protocol*, protocole de découverte des voisins, [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861)). Les messages NDP sont transportés par **ICMPv6**, le protocole des messages de service d'IPv6.

Pour chercher une MAC, NDP n'envoie pas à tout le monde : il envoie à un **groupe** (la **multidiffusion** : un envoi aux seules machines inscrites à ce groupe). Ce groupe est calculé à partir des 24 derniers bits de l'adresse recherchée.

```text
adresse cherchée     : fe80::20
groupe sollicité     : ff02::1:ff00:20      (préfixe fixe + 24 derniers bits)
MAC de la trame      : 33:33:ff:00:00:20    (33:33 + 4 derniers octets du groupe)

client --- sollicitation de voisin (« qui a fe80::20 ? ») ---> groupe
client <-- annonce de voisin (« c'est moi, MAC ...:20 ») ----- voisin
```

| Message NDP | Numéro ICMPv6 | Rôle |
|---|---|---|
| Sollicitation de routeur | 133 | « Y a-t-il un routeur ? » |
| Annonce de routeur | 134 | Le routeur donne ses paramètres |
| **Sollicitation de voisin** | 135 | « Qui a cette adresse ? » |
| **Annonce de voisin** | 136 | « C'est moi, voici ma MAC » |

Une adresse **lien-local** commence par `fe80::` et n'est valable que sur le réseau local. La [RFC 4862](https://www.rfc-editor.org/rfc/rfc4862) précise qu'une machine la fabrique seule au démarrage, puis vérifie avec une sollicitation de voisin qu'aucune autre ne l'utilise déjà (**détection d'adresse dupliquée**). La traduction du groupe en MAC `33:33:...` vient de la [RFC 2464](https://www.rfc-editor.org/rfc/rfc2464).

| Critère | ARP (IPv4) | NDP (IPv6) |
|---|---|---|
| Envoi de la demande | Diffusion à tous | Multidiffusion au groupe sollicité |
| Transport | Directement dans la trame | Dans ICMPv6, donc dans un paquet IPv6 |
| Trouve aussi les routeurs | Non | Oui |

## Lire la table des voisins

Sous Linux, la table ARP et la table NDP se lisent avec `ip`, sans droits particuliers.

```bash
# neigh (neighbour, voisin) : la table des couples adresse IP / adresse MAC
ip neigh

# -6 : n'afficher que les voisins IPv6
ip -6 neigh
```

Exemple de sortie (valeurs de documentation) :

```text
192.168.1.1 dev eth0 lladdr 00:00:5e:00:53:01 REACHABLE
192.168.1.20 dev eth0 lladdr 00:00:5e:00:53:20 STALE
fe80::1 dev eth0 lladdr 00:00:5e:00:53:01 router REACHABLE
```

| Morceau | Sens |
|---|---|
| `192.168.1.1` | L'adresse IP du voisin |
| `dev eth0` | La carte réseau par laquelle on le joint |
| `lladdr` | *Link layer address* : son adresse MAC |
| `router` | Ce voisin est un routeur |
| État final | Le degré de confiance dans le couple |

| État | Signification |
|---|---|
| `INCOMPLETE` | La demande est partie, pas encore de réponse |
| `REACHABLE` | Le voisin a été joint récemment |
| `STALE` | Couple connu mais plus vérifié ; il sera revérifié à l'usage |
| `DELAY`, `PROBE` | Vérification en attente, puis en cours |
| `FAILED` | Aucune réponse après les essais |
| `PERMANENT` | Entrée fixée à la main, sans expiration |

Détail dans le [manuel de `ip neighbour`](https://man7.org/linux/man-pages/man8/ip-neighbour.8.html).

## Usurpation ARP

ARP et NDP **ne vérifient pas qui répond**. Une machine du réseau local peut donc répondre à la place d'une autre, par exemple « la box, c'est moi ».

```text
normal :        client ----------------------> box ---> Internet
usurpation :    client ---> machine pirate ---> box ---> Internet
                            (elle lit ou modifie au passage)
```

C'est l'**usurpation ARP** (*ARP spoofing*), une forme d'[attaque de l'homme du milieu](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls) (un tiers s'intercale entre deux correspondants). Elle suppose que l'attaquant est déjà sur le même réseau local. La [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861) signale le même risque pour NDP.

| Défense | Effet |
|---|---|
| Chiffrer les échanges (HTTPS pour le web, [SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) pour l'accès à distance) | L'intercepteur ne lit pas le contenu et ne peut pas se faire passer pour le serveur sans alerte |
| Séparer les réseaux ([VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan)) | Réduit le nombre de voisins capables d'attaquer |
| Contrôler qui rejoint le réseau | Un mot de passe Wi-Fi solide, pas de prise libre |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Chercher la MAC du serveur distant | ARP ne sort pas du réseau local | Regarder la MAC de la passerelle |
| Lire `STALE` comme une panne | C'est un état normal après un temps sans trafic | S'inquiéter d'un `FAILED` ou `INCOMPLETE` persistant |
| Bloquer tout ICMPv6 dans un pare-feu (le filtre du trafic réseau) | NDP cesse de fonctionner | Laisser passer les messages 133 à 136 sur le réseau local |
| Faire confiance à la table ARP | Elle accepte des réponses non vérifiées | Chiffrer, ne pas se fier à la MAC |

## Bonnes pratiques

- Devant une machine injoignable, lire `ip neigh` : un état `FAILED` indique que la carte ne répond pas sur le réseau local.
- Ne pas ignorer une alerte sur l'identité d'un serveur (certificat d'un site, clé d'un serveur SSH) : elle peut signaler une interception.
- Administrer les réseaux où circulent des données sensibles avec des VLAN.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| But | Trouver la MAC correspondant à une IP voisine |
| IPv4 | ARP : demande en diffusion, réponse directe |
| IPv6 | NDP, dans ICMPv6, en multidiffusion |
| Hors du réseau | On cherche la MAC de la passerelle |
| Risque | Aucune vérification de l'identité : usurpation possible |
