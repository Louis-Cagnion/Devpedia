---
order: 1
---

# DHCP

Un poste neuf sur un réseau n'a pas d'adresse IP : il ne peut ni être désigné, ni joindre Internet. **DHCP** (*Dynamic Host Configuration Protocol*, protocole de configuration automatique des machines, [RFC 2131](https://www.rfc-editor.org/rfc/rfc2131), un document de référence d'Internet) lui prête une adresse et lui donne les réglages du réseau. À la maison, c'est en général la box qui tient ce rôle de **serveur DHCP** ; le poste qui demande est le **client**.

## Les quatre messages

Le client n'a pas encore d'adresse. Il parle donc à tout le réseau local par [diffusion](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) (un envoi à toutes les machines), à l'adresse `255.255.255.255`, avec `0.0.0.0` comme adresse de départ.

```text
client (sans adresse)                                   serveur (box)
  |  DHCPDISCOVER  « y a-t-il un serveur DHCP ? »  --->  |  diffusion
  |<---  DHCPOFFER  « je propose 192.168.1.10 »          |
  |  DHCPREQUEST   « je prends celle-là »          --->  |  diffusion
  |<---  DHCPACK    « accordé, voici les réglages »      |
```

| Message | Envoyé par | Sens |
|---|---|---|
| `DHCPDISCOVER` | Client | Chercher les serveurs |
| `DHCPOFFER` | Serveur | Proposer une adresse et des réglages |
| `DHCPREQUEST` | Client | Accepter une offre. Diffusé : les autres serveurs apprennent que la leur est refusée |
| `DHCPACK` | Serveur | Confirmer |
| `DHCPNAK` | Serveur | Refuser (adresse devenue incorrecte, par exemple après un changement de réseau) |
| `DHCPDECLINE` | Client | Signaler que l'adresse est déjà utilisée |
| `DHCPRELEASE` | Client | Rendre l'adresse |

Ces messages voyagent dans [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (un transport sans connexion à ouvrir). Le serveur écoute sur le [port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (le numéro qui désigne un programme) `67`, le client sur le `68`.

Une diffusion ne franchit pas un routeur. Quand le serveur est sur un autre réseau, un **relais DHCP** reçoit la demande et la lui fait suivre.

## Le bail

L'adresse n'est pas donnée, elle est **prêtée** pour une durée : le **bail**. Le client essaie de le prolonger avant la fin.

```text
0 %                        50 % (T1)                   87,5 % (T2)        100 %
|---- adresse utilisée -------|---- demande au serveur ----|-- à tout serveur --|
                                   qui a accordé le bail                     expiration
```

| Instant | Valeur par défaut | Action du client |
|---|---|---|
| **T1** | 50 % du bail | Demande la prolongation au serveur qui l'a accordé |
| **T2** | 87,5 % du bail | Sans réponse, la demande en diffusion à n'importe quel serveur |
| Expiration | 100 % | Cesse d'utiliser l'adresse et recommence depuis le début |

Au redémarrage, un client peut redemander directement son ancienne adresse par un `DHCPREQUEST`, sans repasser par la découverte.

## Les options : passerelle, DNS

En plus de l'adresse, le serveur envoie des **options**, des réglages numérotés ([RFC 2132](https://www.rfc-editor.org/rfc/rfc2132)).

| Option | Réglage | Valeur du fil rouge |
|---|---|---|
| 1 | Le [masque](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr), qui délimite le réseau local | `255.255.255.0` (`/24`) |
| 3 | La **passerelle** (*router*), la porte de sortie du réseau local | `192.168.1.1` |
| 6 | Les serveurs [DNS](/?c=reseau&s=services-reseau&p=dns-resolution), qui traduisent les noms | `192.168.1.1` |
| 12 | Le nom de la machine cliente | |
| 51 | La durée du bail | |
| 42 | Les serveurs de temps ([NTP](/?c=reseau&s=services-reseau&p=ntp)) | |

Sous Linux, ces réglages se lisent sans droits particuliers.

```bash
# adresses de chaque carte réseau, avec la durée de validité restante (valid_lft)
ip address

# table de routage : la ligne « default » donne la passerelle
ip route
```

Extrait de la sortie de `ip route` (valeurs de documentation) :

```text
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.10
```

| Morceau | Sens |
|---|---|
| `default via 192.168.1.1` | Tout ce qui sort du réseau local passe par la box |
| `dev eth0` | La carte réseau utilisée |
| `proto dhcp` | Cette route vient de DHCP |
| `src 192.168.1.10` | L'adresse du poste |

L'échange lui-même ne s'observe qu'avec une capture du trafic, qui exige les droits d'administrateur : il n'a **pas été rejoué** ici.

Sans aucune réponse, certains systèmes se choisissent une adresse en `169.254.x.x` ([RFC 3927](https://www.rfc-editor.org/rfc/rfc3927)), valable sur le réseau local seulement. La voir signale en général qu'aucun serveur DHCP n'a répondu.

## DHCPv6

[IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (la version 6 du protocole IP) a sa propre version, **DHCPv6** ([RFC 9915](https://www.rfc-editor.org/rfc/rfc9915)). Elle travaille avec les annonces que les routeurs émettent d'eux-mêmes ([découverte des voisins](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins)).

| | DHCP (IPv4) | DHCPv6 |
|---|---|---|
| Messages habituels | Discover, Offer, Request, Ack | Solicit, Advertise, Request, Reply |
| Échange court possible | | Solicit puis Reply (option *Rapid Commit*) |
| Destination de la première demande | Diffusion | Groupe `ff02::1:2` (les serveurs et relais DHCPv6) |
| Ports client et serveur | 68 et 67 | 546 et 547 |
| Passerelle | Option 3 | Annonces de routeur, pas DHCPv6 |
| Serveurs DNS | Option 6 | DHCPv6, ou annonces de routeur ([RFC 8106](https://www.rfc-editor.org/rfc/rfc8106)) |

## Serveur DHCP pirate

DHCP n'authentifie pas le serveur dans son usage courant : la RFC 2131 le dit elle-même peu sûr. N'importe quelle machine du réseau peut répondre aux demandes et distribuer de faux réglages.

```text
client ---- DHCPDISCOVER (diffusion) ----> vrai serveur : passerelle = la box
                              \----------> serveur pirate : passerelle = le pirate
```

| Faux réglage distribué | Effet |
|---|---|
| Passerelle | Le trafic sortant passe par la machine du pirate |
| Serveur DNS | Les noms mènent à de fausses adresses |
| Adresse déjà prise | Conflit, coupures |

| Défense | Principe |
|---|---|
| **DHCP snooping** sur le commutateur (le boîtier qui relie les câbles du réseau) | Les réponses de serveur ne sont acceptées que sur le port où est branché le vrai serveur |
| **DHCPv6-Shield** ([RFC 7610](https://www.rfc-editor.org/rfc/rfc7610)) | La même idée pour DHCPv6 |
| Chiffrer les échanges et vérifier l'identité du serveur ([certificats](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)) | Une redirection ne suffit plus à se faire passer pour un site |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Brancher une box ou un routeur de plus, DHCP activé | Deux serveurs distribuent des réglages contradictoires | Un seul serveur par réseau local, désactiver l'autre |
| Fixer à la main une adresse prise dans la plage distribuée | Le serveur peut la prêter à un autre | Réserver l'adresse dans le serveur, ou la choisir hors de la plage |
| Chercher une panne d'Internet avec une adresse `169.254.x.x` | La configuration n'a pas été reçue | Vérifier le câble, le Wi-Fi et le serveur DHCP |
| Croire qu'une adresse reçue ne changera jamais | C'est un bail | Créer une réservation pour un serveur à la maison |

## Bonnes pratiques

- Attribuer les adresses fixes par réservation (le serveur associe une adresse à l'[adresse MAC](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs), le numéro de la carte réseau).
- Sur un réseau partagé, activer le DHCP snooping.
- Devant une panne, lire d'abord l'adresse, puis la route par défaut, puis le DNS.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Rôle | Prêter une adresse et donner masque, passerelle et DNS |
| Échange | Discover, Offer, Request, Ack |
| Bail | Prolongé à partir de 50 % de sa durée par défaut |
| IPv6 | DHCPv6 ; la passerelle vient des annonces de routeur |
| Risque | Un serveur pirate peut détourner le trafic |
