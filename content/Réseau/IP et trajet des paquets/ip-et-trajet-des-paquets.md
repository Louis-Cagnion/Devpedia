---
order: 2
---

# IP et trajet des paquets

La [sous-section précédente](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) s'arrêtait à la porte du réseau local. Ici, les données la franchissent : comment une adresse désigne une machine n'importe où, comment chaque relais choisit la suite du chemin, et comment la réponse revient.

## Le rôle d'IP

**IP** (*Internet Protocol*) est le protocole (un ensemble de règles d'échange) qui donne une adresse à chaque machine et achemine les données d'un réseau à un autre, découpées en blocs appelés **paquets**.

| IP fait | IP ne fait pas |
|---|---|
| Adresser la source et la destination | Garantir que le paquet arrive |
| Faire avancer le paquet de réseau en réseau | Garantir que les paquets arrivent dans l'ordre |
| Accepter des réseaux de natures différentes (câble, Wi-Fi, fibre) | Renvoyer un paquet perdu |

Ce qui manque est ajouté au-dessus, par la couche [transport](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) (celle qui relie deux programmes, avec TCP notamment).

Il existe deux versions en service : **IPv4**, aux adresses de 32 bits (un **bit** vaut 0 ou 1), et **IPv6**, aux adresses de 128 bits.

## Schéma aller et retour

Le [fil rouge](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) du cours : le client `192.168.1.10` demande une page au serveur `203.0.113.10`.

```text
                    aller : source 192.168.1.10, destination 203.0.113.10
   client ----> box (routeur) ----> routeurs d'Internet ----> serveur
   client <---- box (routeur) <---- routeurs d'Internet <---- serveur
                    retour : les deux adresses sont échangées
```

Un **routeur** est un appareil qui relie des réseaux différents et fait passer les paquets de l'un à l'autre. La box remplace au passage l'adresse privée du client : c'est le [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

## Dans cette sous-section

| Ordre | Chapitre | La question traitée |
|---|---|---|
| 1 | [Fondamentaux réseau](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) | Adresse IP, masque, passerelle : qu'est-ce que c'est ? |
| 2 | [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) | Comment écrire et obtenir une adresse de 128 bits ? |
| 3 | [Calculer des sous-réseaux](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) | Comment découper un bloc d'adresses ? |
| 4 | [Choisir une route](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) | Par où envoyer un paquet ? |
| 5 | [Le trajet d'un paquet](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet) | Qu'est-ce qui change à chaque relais, et comment la réponse revient-elle ? |
| 6 | [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) | Comment le réseau signale-t-il un problème ? |
| 7 | [Le NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) | Comment une box partage-t-elle une seule adresse publique ? |
| 8 | [MTU et fragmentation](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) | Que faire d'un paquet trop gros ? |
| 9 | [OSPF et BGP](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage-dynamique-ospf-bgp) | Comment les routeurs apprennent-ils les chemins ? |
