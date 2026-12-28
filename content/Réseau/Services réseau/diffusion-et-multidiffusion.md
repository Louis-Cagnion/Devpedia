---
order: 5
---

# Diffusion et multidiffusion

La plupart des échanges vont d'une machine à une autre. Certains s'adressent à plusieurs à la fois : chercher un serveur [DHCP](/?c=reseau&s=services-reseau&p=dhcp) (celui qui distribue les adresses), trouver une imprimante, envoyer la même vidéo à une salle.

## Un, tous, un groupe

| Mode | Destinataires | Exemple |
|---|---|---|
| **Unidiffusion** (*unicast*) | Une machine | Charger une page |
| **Diffusion** (*broadcast*) | Toutes les machines du réseau local | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), qui cherche le numéro d'une carte réseau |
| **Multidiffusion** (*multicast*) | Les machines inscrites à un **groupe** | Découverte de services |

```text
unidiffusion    A ----> C
diffusion       A ----> B, C, D, E          (tout le réseau local)
multidiffusion  A ----> C, E                (les inscrites au groupe seulement)
```

## Diffusion IPv4

| Adresse | Nom | Portée |
|---|---|---|
| `255.255.255.255` | Diffusion **limitée** | Le réseau local ; un routeur ne la transmet jamais ([RFC 919](https://www.rfc-editor.org/rfc/rfc919), un document de référence d'Internet) |
| `192.168.1.255` | Diffusion **dirigée** vers le réseau `192.168.1.0/24` | La dernière adresse du [sous-réseau](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) |

Les routeurs ne doivent pas, par défaut, relayer une diffusion dirigée venue de loin ([RFC 2644](https://www.rfc-editor.org/rfc/rfc2644)) : elle servait à noyer une victime sous les réponses de tout un réseau.

Sur la carte réseau, la diffusion vise l'adresse MAC (le numéro de la carte) `ff:ff:ff:ff:ff:ff`. Chaque machine du réseau local la reçoit et doit la traiter.

Un programme doit demander explicitement le droit de diffuser. Sans cela, le système refuse :

```python
import socket                          # accès au réseau depuis Python

# une socket est le point d'entrée d'un programme vers le réseau
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)   # SOCK_DGRAM : UDP
try:
    s.sendto(b"a tous", ("255.255.255.255", 50007))    # message, puis (adresse, port)
except PermissionError as erreur:
    print("refusé :", erreur.strerror)
```

```text
refusé : Permission denied
```

L'autorisation se demande avec l'option `SO_BROADCAST` de la [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets). Ce garde-fou évite d'arroser tout un réseau par erreur.

## Multidiffusion et IGMP

Les groupes IPv4 occupent le bloc `224.0.0.0/4`, de `224.0.0.0` à `239.255.255.255` ([RFC 1112](https://www.rfc-editor.org/rfc/rfc1112)). Une adresse de groupe n'est jamais celle d'une machine.

| Adresse ou bloc | Usage |
|---|---|
| `224.0.0.0/24` | Contrôle du réseau local, jamais relayé par un routeur ([RFC 5771](https://www.rfc-editor.org/rfc/rfc5771)) |
| `224.0.0.1` | Toutes les machines du réseau local |
| `224.0.0.251` | [Découverte par mDNS](/?c=reseau&s=services-reseau&p=decouverte-de-services) |
| `239.0.0.0/8` | Usage interne à une organisation ([RFC 2365](https://www.rfc-editor.org/rfc/rfc2365)) |

**IGMP** (*Internet Group Management Protocol*, [RFC 9776](https://www.rfc-editor.org/rfc/rfc9776) pour sa version 3) sert à dire aux routeurs quels groupes intéressent les machines d'un réseau.

```text
machine  --- « je rejoins le groupe 239.255.0.1 » --->  routeur
routeur  --- « qui écoute encore quoi ? »          --->  réseau local
machine  --- « je quitte le groupe »               --->  routeur
```

Entre plusieurs réseaux, les routeurs ont besoin d'un protocole de plus pour acheminer les groupes, par exemple **PIM** ([RFC 7761](https://www.rfc-editor.org/rfc/rfc7761)).

Un commutateur (le boîtier qui relie les câbles) peut écouter IGMP pour n'envoyer un groupe qu'aux prises intéressées : l'**IGMP snooping** ([RFC 4541](https://www.rfc-editor.org/rfc/rfc4541)). Sans lui, il traite en général la multidiffusion comme une diffusion.

Essai rejouable sur une seule machine, par l'interface locale `127.0.0.1`, sans droits particuliers :

```python
import socket

GROUPE = "239.255.0.1"   # adresse de groupe choisie dans le bloc 239.0.0.0/8
PORT = 50007

recepteur = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)   # SOCK_DGRAM : UDP
recepteur.bind((GROUPE, PORT))                                 # écoute le groupe
# inscription au groupe sur l'interface locale 127.0.0.1
# inet_aton : adresse écrite en texte -> ses 4 octets
demande = socket.inet_aton(GROUPE) + socket.inet_aton("127.0.0.1")
recepteur.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, demande)
recepteur.settimeout(2)                                        # n'attendre que 2 s

emetteur = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
emetteur.setsockopt(
    socket.IPPROTO_IP,
    socket.IP_MULTICAST_IF,              # par quelle interface envoyer
    socket.inet_aton("127.0.0.1"),
)
emetteur.sendto(b"bonjour le groupe", (GROUPE, PORT))

donnees, (adresse, _) = recepteur.recvfrom(100)   # 100 octets au plus
print(adresse, donnees.decode())                  # decode : octets -> texte
```

```text
127.0.0.1 bonjour le groupe
```

Les groupes d'une interface se lisent avec `ip maddr` (extrait pour l'interface locale `lo`) :

```bash
# maddr : adresses de multidiffusion ; dev lo : seulement l'interface locale
ip maddr show dev lo
```

```text
1:  lo
    inet  224.0.0.1
    inet6 ff02::1
```

## IPv6 sans diffusion

[IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (la version 6 d'IP) n'a **pas de diffusion** : des groupes la remplacent. Tous commencent par `ff`.

| Groupe | Membres ([RFC 4291](https://www.rfc-editor.org/rfc/rfc4291)) |
|---|---|
| `ff02::1` | Toutes les machines du réseau local |
| `ff02::2` | Tous les routeurs du réseau local |
| `ff02::1:ffXX:XXXX` | Le groupe calculé pour chercher un voisin ([NDP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#la-decouverte-des-voisins-ndp)) |

| | IPv4 | IPv6 |
|---|---|---|
| Diffusion | Oui | Non |
| Inscription aux groupes | IGMP | **MLD** (*Multicast Listener Discovery*, [RFC 9777](https://www.rfc-editor.org/rfc/rfc9777)) |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Attendre qu'une diffusion traverse un routeur | Elle reste dans son réseau local | Utiliser un relais (comme pour DHCP) ou une adresse précise |
| Attendre qu'un message de groupe arrive toujours | Il voyage souvent en UDP, sans accusé de réception | Prévoir la perte et la répétition |
| Multidiffuser beaucoup en Wi-Fi | Ces messages partent souvent au débit le plus lent ([Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi)) | Limiter le volume |
| Oublier l'interface lors d'une inscription | Le système en choisit une autre | L'indiquer quand la machine en a plusieurs |

## Bonnes pratiques

- Préférer un groupe à la diffusion : les machines non concernées ne sont pas dérangées.
- Choisir un groupe privé dans `239.0.0.0/8`.
- Séparer les réseaux avec des [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) pour limiter la portée des diffusions.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Trois modes | Un, tous, un groupe |
| Portée | La diffusion reste dans le réseau local |
| Groupes IPv4 | `224.0.0.0/4`, inscription par IGMP |
| IPv6 | Pas de diffusion, groupes et MLD |
