---
order: 3
---

# Transport et programmation réseau

La [sous-section précédente](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) amène un paquet d'une machine à une autre. Il reste à le remettre au bon **programme**, puis à décider que faire s'il se perd. C'est le travail du **transport**, et cette sous-section montre comment un programme s'en sert.

## Le rôle du transport

Une machine fait tourner de nombreux programmes en même temps : navigateur, messagerie, jeu. L'adresse IP désigne la machine ; le **port**, un numéro, désigne le programme.

```text
   client 192.168.1.10                          serveur 203.0.113.10
  +---------------------+                     +---------------------+
  | navigateur :50000 --|----- IP (paquets) --|--> :443 serveur web |
  | messagerie :50001   |                     |    :22  accès SSH   |
  +---------------------+                     +---------------------+
        programmes           la machine              programmes
```

SSH est le protocole qui permet d'ouvrir une [session à distance](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) sur une machine.

| Couche | Question | Réponse |
|---|---|---|
| [Liaison](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) | À quel voisin remettre ? | L'adresse MAC, le numéro de la carte réseau |
| [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) | À quelle machine ? | L'adresse IP |
| **Transport** | À quel programme ? Et si ça se perd ? | Le port, et le protocole de transport |

## TCP, UDP, QUIC

Un **protocole** est un ensemble de règles d'échange. Trois protocoles de transport reviennent partout.

| | **TCP** | **UDP** | **QUIC** |
|---|---|---|---|
| Nom complet | *Transmission Control Protocol* | *User Datagram Protocol* | QUIC (un nom, pas un sigle) |
| Connexion à ouvrir avant d'envoyer | Oui | Non | Oui |
| Arrivée et ordre garantis | Oui | Non | Oui, flux par flux |
| Ce que reçoit le programme | Un flux d'octets continu | Des messages séparés (**datagrammes**) | Plusieurs flux indépendants |
| Chiffrement inclus | Non | Non | Oui |
| Transporté par | IP | IP | UDP |
| Exemple d'usage | Pages web, SSH, courrier | Résolution de noms, voix et vidéo en direct | HTTP/3, la version récente du protocole du web |
| Référence (document officiel, une **RFC**) | [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293) | [RFC 768](https://www.rfc-editor.org/rfc/rfc768) | [RFC 9000](https://www.rfc-editor.org/rfc/rfc9000) |

Un **octet** vaut 8 bits (8 chiffres valant 0 ou 1). Un **flux** est une suite d'octets qui arrive dans l'ordre d'envoi, sans séparation entre les envois.

## Dans cette sous-section

| Ordre | Chapitre | La question traitée |
|---|---|---|
| 1 | [Ports et sockets](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) | Comment désigner un programme ? |
| 2 | [Ouvrir et fermer une connexion TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) | Que s'échange-t-on avant et après les données ? |
| 3 | [Accusés, retransmissions et débit de TCP](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp) | Comment rien ne se perd, et à quelle vitesse ? |
| 4 | [Faire parler deux programmes](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp) | Comment écrire un échange UDP et un échange TCP ? |
| 5 | [Sockets et E/S non bloquante](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante) | Comment servir plusieurs clients à la fois ? |
| 6 | [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) | Qu'apporte un transport construit sur UDP ? |
