---
order: 4
---

# Choisir une route

**Router** un paquet, c'est décider par où l'envoyer. Chaque machine et chaque routeur (un appareil qui relie des réseaux) prend cette décision seul, pour le prochain relais uniquement, en consultant sa **table de routage**.

## Table de routage

Une **route** est une ligne « pour telle destination, passer par là ». La destination est un bloc d'adresses écrit avec un [préfixe](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) (`192.168.1.0/24`).

| Destination | Prochain relais | Carte | Sens |
|---|---|---|---|
| `192.168.1.0/24` | aucun | `eth0` | Le réseau local : envoi direct à la machine visée |
| `default` | `192.168.1.1` | `eth0` | Tout le reste : remettre à la passerelle (la box) |

Le **prochain relais** (*next hop*) est le routeur voisin à qui remettre le paquet. La **carte** est l'interface réseau par laquelle il sort.

## Préfixe le plus long

Plusieurs routes peuvent correspondre à la même destination. La règle : la plus précise gagne, c'est-à-dire celle au **préfixe le plus long** ([RFC 1812](https://www.rfc-editor.org/rfc/rfc1812), document de référence des routeurs).

| Route | Couvre `10.1.2.3` ? | Préfixe |
|---|---|---|
| `0.0.0.0/0` | Oui (tout) | 0 |
| `10.0.0.0/8` | Oui | 8 |
| `10.1.0.0/16` | Oui | 16 |
| `10.1.2.0/24` | Oui | 24, **choisie** |
| `10.9.0.0/16` | Non | Écartée |

```text
paquet pour 10.1.2.3
  -> 0.0.0.0/0, /8, /16, /24 correspondent
  -> /24 est la plus précise : c'est elle qui décide
```

Quand deux routes ont le **même** préfixe, Linux préfère celle dont la **métrique** (un coût chiffré) est la plus basse.

## Route par défaut

La route `0.0.0.0/0` (`default` à l'écran, `::/0` en IPv6) a un préfixe de longueur 0 : elle correspond à toute adresse et perd contre toute autre route. Sans elle, un routeur abandonne le paquet d'une destination inconnue et prévient l'émetteur par un message [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#destination-inaccessible) (les messages de service d'IP) ; sur la machine qui émet, le programme reçoit directement une erreur « réseau inaccessible ».

Une machine ordinaire n'a souvent que deux sortes de routes : son réseau local et la route par défaut.

## Lire `ip route`

Sous Linux, ces commandes s'exécutent sans droits particuliers ([manuel](https://man7.org/linux/man-pages/man8/ip-route.8.html)).

```bash
# Afficher la table de routage IPv4
ip route

# Demander au noyau (le cœur du système) quelle route servirait pour cette adresse
ip route get 203.0.113.10

# -6 : la table IPv6
ip -6 route
```

Exemple de sortie (valeurs de documentation) :

```text
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.10 metric 600
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.10 metric 600
```

```text
203.0.113.10 via 192.168.1.1 dev eth0 src 192.168.1.10 uid 1000
    cache
```

| Morceau | Sens |
|---|---|
| `default` | La route par défaut |
| `via 192.168.1.1` | Le prochain relais |
| `dev eth0` | La carte de sortie |
| `scope link` | La destination est directement sur le réseau local |
| `src 192.168.1.10` | L'adresse source utilisée |
| `proto dhcp` | Route reçue par [DHCP](/?c=reseau&s=services-reseau&p=dhcp) (le service qui configure la machine à son arrivée) |
| `proto kernel` | Route ajoutée par le noyau quand la carte a reçu son adresse |
| `proto ra` | Route reçue d'une annonce de routeur [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) |
| `metric 600` | Coût ; le plus bas est préféré |
| `linkdown` | La carte de cette route n'a plus de liaison |
| `uid 1000` | Numéro de l'utilisateur qui a posé la question |

Ajouter ou supprimer une route exige les droits d'administrateur (`sudo`) ; commandes **non rejouées** ici :

```bash
# Envoyer le réseau 10.20.0.0/16 à un second routeur du réseau local
sudo ip route add 10.20.0.0/16 via 192.168.1.2

# Retirer cette route
sudo ip route del 10.20.0.0/16
```

Une route ajoutée ainsi disparaît au redémarrage : pour la conserver, il faut la déclarer dans la configuration réseau du système.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Ne vérifier que l'aller | Le retour suit la table de l'autre côté | Contrôler les routes des deux extrémités |
| Deux routes par défaut (câble et Wi-Fi) | La métrique tranche, parfois pas comme prévu | Lire `ip route get` |
| Indiquer un relais hors du réseau local | La machine ne peut pas lui remettre de trame (le message du réseau local) | Choisir un relais directement joignable |
| Ajouter une route trop large | Elle détourne d'autres destinations | Utiliser le préfixe le plus précis utile |

## Bonnes pratiques

- Devant une destination injoignable, lancer d'abord `ip route get <adresse>`.
- Documenter chaque route ajoutée à la main et sa raison.
- Garder une table courte : un seul préfixe large plutôt que dix petits contigus, quand ils mènent au même relais.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Décision | Locale, pour le prochain relais seulement |
| Priorité | Préfixe le plus long, puis métrique la plus basse |
| Route par défaut | `0.0.0.0/0`, en dernier recours |
| Commandes | `ip route`, `ip route get`, `ip -6 route` |

Comment un routeur remplit sa table tout seul : [OSPF et BGP](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage-dynamique-ospf-bgp).
