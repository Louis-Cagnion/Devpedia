---
order: 1
---

# Bases et réseau local

Un **réseau informatique** est un ensemble de machines reliées pour s'échanger des données. Cette sous-section part des machines d'un même lieu : qui demande et qui répond, comment les données passent par un câble ou par les ondes, et comment une machine en trouve une autre à côté d'elle.

## Ce qu'est un réseau

Pour s'échanger des données, des machines ont besoin de trois choses.

| Besoin | Ce que c'est | Exemple |
|---|---|---|
| Un **support** | Ce qui transporte le signal d'une machine à l'autre | Un câble, ou les ondes radio du Wi-Fi |
| Une **adresse** | Un numéro qui désigne la machine visée | `192.168.1.10` |
| Un **protocole** | Un ensemble de règles que les deux côtés suivent pour se comprendre | HTTP, le protocole des pages web |

C'est la même logique qu'un courrier : un moyen de transport, une adresse sur l'enveloppe, et une langue que le destinataire lit.

```text
ordinateur ---- support ---- appareil de liaison ---- support ---- autre machine
(adresse)                    (fait suivre)                         (adresse)
```

## Le fil rouge

Tout le cours Réseau suit le même échange : un ordinateur de la maison demande une page à un serveur lointain. Toutes les adresses ci-dessous sont **réservées à la documentation** : elles ne désignent aucune machine réelle, on peut les recopier sans risque.

```text
  réseau local (la maison)                              Internet

  client                         box                      serveur
  192.168.1.10/24 ------------ 192.168.1.1 ---- ... ---- www.exemple.test
  MAC 00:00:5e:00:53:10        MAC 00:00:5e:00:53:01      203.0.113.10, port 443
```

| Élément | Valeur | Sens, en une phrase |
|---|---|---|
| Client | `192.168.1.10/24` | L'ordinateur qui demande ; `/24` dit que les 24 premiers bits de l'adresse désignent le réseau local ([voir les fondamentaux](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |
| **Passerelle** | `192.168.1.1` | La porte de sortie du réseau local, ici la box |
| Serveur | `www.exemple.test`, `203.0.113.10` | La machine qui répond ; un nom lisible et son adresse |
| **Port** | `443` | Un numéro qui désigne le programme visé sur la machine (ici le serveur web chiffré) |
| **Adresse MAC** | `00:00:5e:00:53:10` | Le numéro de la carte réseau, qui sert à l'intérieur du réseau local |

Les adresses `203.0.113.x` sont réservées à la documentation par la [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737) et les noms en `.test` par la [RFC 6761](https://www.rfc-editor.org/rfc/rfc6761). Une **RFC** est un document publié par l'IETF, l'organisme qui définit les protocoles d'Internet. Les adresses MAC en `00:00:5e:00:53:..` sont réservées par la [RFC 9542](https://www.rfc-editor.org/rfc/rfc9542).

## Dans cette sous-section

| Ordre | Chapitre | La question traitée |
|---|---|---|
| 1 | [Client, serveur et formes de réseaux](/?c=reseau&s=bases-et-reseau-local&p=client-serveur-lan-wan-et-topologies) | Qui demande, qui répond, et comment les machines sont reliées ? |
| 2 | [Du disque au signal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal) | Comment un fichier devient-il un courant, une lumière ou une onde ? |
| 3 | [Ethernet, trames et commutateurs](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) | Comment les données voyagent-elles sur un câble ? |
| 4 | [Le Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) | Qu'est-ce qui change sans fil ? |
| 5 | [ARP et la découverte des voisins](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) | Comment trouver la carte réseau d'une adresse IP voisine ? |
| 6 | [Les VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) | Comment découper un réseau local en plusieurs ? |
| 7 | [Les couches OSI et TCP/IP](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) | Comment tout s'emboîte sur un échange complet ? |
