---
order: 6
---

# ICMP, les messages de service

[IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) ne garantit rien, mais il peut prévenir. **ICMP** (*Internet Control Message Protocol*, protocole de messages de contrôle) transporte ces avertissements et les demandes de test ([RFC 792](https://www.rfc-editor.org/rfc/rfc792), document de référence d'Internet).

Un message ICMP voyage **dans un paquet IP** et porte un **type** (la famille) et un **code** (le détail).

```text
[ en-tête IP (protocole 1) ][ type | code | somme de contrôle | données ]
```

| Type ICMPv4 | Nom | Sens |
|---|---|---|
| 8 | Demande d'écho (*echo request*) | « Es-tu là ? » |
| 0 | Réponse d'écho (*echo reply*) | « Oui » |
| 3 | Destination inaccessible | Le paquet n'a pas pu être livré |
| 5 | Redirection | « Passe plutôt par ce routeur » |
| 11 | Temps dépassé | Le TTL est tombé à 0 |

Un **routeur** est un appareil qui relie des réseaux ; le **TTL** est le compteur de [relais restants](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl) d'un paquet.

## Echo

La commande `ping` envoie une demande d'écho et mesure le temps de la réponse.

```bash
# -c 1 : un seul envoi ; 127.0.0.1 : la boucle locale, la machine elle-même
ping -c 1 127.0.0.1
```

```text
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.
64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=0.039 ms

--- 127.0.0.1 ping statistics ---
1 packets transmitted, 1 received, 0% packet loss, time 0ms
rtt min/avg/max/mdev = 0.039/0.039/0.039/0.000 ms
```

| Morceau | Sens |
|---|---|
| `56(84)` | 56 octets de données (un **octet** vaut 8 bits), 84 avec les en-têtes ICMP (8) et IP (20) |
| `icmp_seq=1` | Numéro de l'envoi, pour repérer une perte |
| `ttl=64` | TTL restant sur la réponse reçue |
| `time=0.039 ms` | Aller-retour, en millisecondes |
| `0% packet loss` | Part des demandes restées sans réponse |
| `rtt` | *Round-Trip Time*, temps d'aller-retour : minimum, moyenne, maximum et dispersion |

Une réponse prouve que la machine est joignable. L'absence de réponse ne prouve pas l'inverse : un réglage ou un pare-feu (filtre du trafic) peut ignorer les demandes.

## Destination inaccessible

Le type 3 précise pourquoi, par son code.

| Code | Sens | Qui l'envoie en général |
|---|---|---|
| 0 | Réseau inaccessible | Un routeur sans route vers ce réseau |
| 1 | Hôte inaccessible | Le dernier routeur, qui n'obtient pas de réponse de la machine |
| 2 | Protocole inaccessible | La destination ne gère pas ce protocole |
| 3 | **Port** inaccessible (le numéro d'un programme) | La destination : aucun programme n'attend là |
| 4 | Fragmentation nécessaire mais interdite | Un routeur ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |

Le message contient le début du paquet en cause (son en-tête et au moins 8 octets de données), ce qui permet à l'émetteur de retrouver l'échange concerné. Aucun message d'**erreur** ICMP n'est envoyé à propos d'un autre message d'erreur ICMP, pour éviter les boucles (une demande d'écho, elle, peut en provoquer un).

## Temps dépassé

Le type 11 a deux codes.

| Code | Cas |
|---|---|
| 0 | TTL tombé à 0 en route |
| 1 | Délai de réassemblage d'un paquet découpé dépassé |

Le premier sert à découvrir le chemin : on envoie un paquet avec un TTL de 1, puis 2, puis 3, et chaque routeur se signale à son tour. C'est le principe de [`tracepath`](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#la-reponse).

```text
TTL 1  -->  routeur 1 répond « temps dépassé »
TTL 2  ----------> routeur 2 répond « temps dépassé »
TTL 3  -----------------> la destination répond
```

## ICMPv6

[IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) a sa propre version ([RFC 4443](https://www.rfc-editor.org/rfc/rfc4443)), indiquée par le numéro de protocole 58. Elle a un rôle plus large : sans elle, IPv6 ne fonctionne pas.

| Type ICMPv6 | Sens |
|---|---|
| 1 | Destination inaccessible |
| 2 | **Paquet trop gros** (*Packet Too Big*) |
| 3 | Temps dépassé |
| 4 | Problème de paramètre (en-tête incompréhensible) |
| 128, 129 | Demande et réponse d'écho |
| 133 à 136 | [Découverte des voisins et des routeurs](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#la-decouverte-des-voisins-ndp) |

Les types de 0 à 127 signalent des erreurs, ceux de 128 à 255 sont des messages d'information.

## Filtrer ICMP

Bloquer tout ICMP « par sécurité » casse des fonctions utiles. Pour le trafic qui traverse un pare-feu en IPv6, la [RFC 4890](https://www.rfc-editor.org/rfc/rfc4890) recommande de **ne pas** jeter les messages suivants.

| Message IPv6 à laisser passer | Si on le bloque |
|---|---|
| Destination inaccessible (type 1) | Les programmes attendent jusqu'à expiration au lieu d'échouer vite |
| Paquet trop gros (type 2) | Les gros envois restent bloqués sans erreur |
| Temps dépassé, code 0 (type 3) | Les boucles deviennent invisibles |
| Problème de paramètre, codes 1 et 2 (type 4) | Les erreurs d'en-tête passent inaperçues |
| Écho (128, 129) | Le test de joignabilité ne marche plus |

En IPv4, le message « fragmentation nécessaire » (type 3, code 4) doit de même arriver à l'émetteur.

Sous Linux, le réglage `icmp_echo_ignore_all` fait ignorer les demandes d'écho IPv4 ([manuel](https://man7.org/linux/man-pages/man7/icmp.7.html)).

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| « Pas de réponse au ping, donc la machine est éteinte » | L'écho peut être filtré | Essayer aussi le service visé |
| Bloquer tout ICMP au pare-feu | La découverte du MTU et IPv6 tombent | Filtrer par type |
| Croire une redirection ICMP sans contrôle | Un voisin malveillant peut détourner le trafic | La désactiver sur les serveurs qui n'en ont pas besoin |
| Croire que `ping` mesure la vitesse de transfert | Il mesure un délai, sur de petits paquets | Mesurer le débit avec un autre outil |

## Bonnes pratiques

- Lire le message exact : « réseau inaccessible », « hôte inaccessible » et « port inaccessible » désignent trois pannes différentes.
- Autoriser au minimum les erreurs ICMP nécessaires au fonctionnement.
- Limiter le débit des réponses plutôt que tout interdire.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Rôle | Signaler les problèmes et tester la joignabilité |
| `ping` | Écho, avec temps d'aller-retour |
| Temps dépassé | Base de la découverte du chemin |
| IPv6 | ICMPv6 est indispensable, voisins compris |
