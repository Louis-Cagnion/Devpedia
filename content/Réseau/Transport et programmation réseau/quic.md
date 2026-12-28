---
order: 6
---

# QUIC

**QUIC** est un protocole de transport récent ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000), un document officiel d'Internet) : fiable comme [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp), chiffré d'office, et capable de mener plusieurs échanges indépendants sur une seule connexion. **HTTP/3**, la version récente du protocole des pages web, repose sur lui ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114)).

Ce chapitre décrit ce que disent ces documents : aucun échange QUIC n'y est exécuté, la bibliothèque standard de Python ne le proposant pas.

## Pourquoi au-dessus d'UDP

QUIC voyage dans des [datagrammes UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#un-datagramme-udp) (messages autonomes, sans garantie). La RFC 9000 explique ce choix : cela facilite le déploiement sur les systèmes et les réseaux existants.

```text
      TCP + chiffrement                       QUIC
  +----------------------+          +----------------------------+
  | application (HTTP/2) |          | application (HTTP/3)       |
  +----------------------+          +----------------------------+
  | TLS (chiffrement)    |          | QUIC : fiabilité, flux,    |
  +----------------------+          |        congestion, TLS     |
  | TCP                  |          +----------------------------+
  +----------------------+          | UDP (ports)                |
  | IP                   |          +----------------------------+
  +----------------------+          | IP                         |
                                    +----------------------------+
```

**TLS** (*Transport Layer Security*) est la couche de chiffrement du web : elle rend les échanges illisibles en route et permet au client de vérifier à qui il parle (voir [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats)).

| Travail | Qui le fait sous TCP | Qui le fait sous QUIC |
|---|---|---|
| Désigner le programme | Port TCP | Port UDP |
| Numéroter, accuser, retransmettre | TCP, dans le système | QUIC |
| Contrôle de flux et de [congestion](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#controle-de-congestion) | TCP | QUIC ([RFC 9002](https://www.rfc-editor.org/rfc/rfc9002)) |
| Chiffrer | TLS, à part | QUIC, avec TLS 1.3 intégré |

UDP n'apporte que les ports : tout le reste, QUIC le refait.

## Poignée de main avec TLS

Sous TCP, il faut d'abord la [poignée de main TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#trois-echanges), puis celle du chiffrement. QUIC réunit les deux ([RFC 9001](https://www.rfc-editor.org/rfc/rfc9001)).

```text
 TCP puis TLS 1.3                        QUIC
 SYN        -------->                    premier paquet (avec TLS)  -------->
            <-------- SYN+ACK                       <--------  réponse (avec TLS)
 ACK        -------->                    données de l'application   -------->
 début TLS  -------->
            <-------- réponse TLS
 données    -------->
```

Un **aller-retour** (**RTT**, *Round-Trip Time*) est le temps pour qu'un message parte et que la réponse revienne.

| Mode | Avant d'envoyer des données | Condition |
|---|---|---|
| **1-RTT** | Un aller-retour | Première rencontre |
| **0-RTT** | Aucune attente | Le client a déjà parlé à ce serveur et garde des informations de la fois précédente |

Le 0-RTT a un prix : un attaquant peut **rejouer** ces premières données (les renvoyer une seconde fois). La RFC 9001 le réserve donc aux demandes sans effet fâcheux si elles sont répétées : lire une page, oui ; passer une commande, non.

Le premier datagramme du client doit peser au moins 1200 octets. Et tant que l'adresse de l'interlocuteur n'est pas vérifiée, le serveur ne renvoie pas plus de trois fois ce qu'il a reçu : cela empêche de se servir de lui pour inonder une victime dont on aurait usurpé l'adresse ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)).

## Flux indépendants

Un **flux** (*stream*) est une suite ordonnée d'octets à l'intérieur de la connexion. Une connexion QUIC en porte plusieurs, numérotés.

Avec [HTTP/2 sur TCP](https://www.rfc-editor.org/rfc/rfc9113), plusieurs fichiers partagent **un seul** flux TCP. Si un paquet se perd, tout ce qui suit attend la retransmission, même les fichiers sans rapport : c'est le **blocage en tête de file** (*head-of-line blocking*).

```text
 TCP  :  [image][style][image X perdu][script][style]   tout s'arrête au X

 QUIC :  flux 0  [image][image X perdu]                 seul le flux 0 attend
         flux 4  [style][style]                         livré
         flux 8  [script]                               livré
```

| | HTTP/2 sur TCP | HTTP/3 sur QUIC |
|---|---|---|
| Échanges simultanés | Oui, sur un flux TCP | Oui, un flux QUIC chacun |
| Une perte bloque | Tous les échanges | Le seul flux concerné |
| Numéro de paquet après un renvoi | Numéro de séquence d'origine | Toujours un nouveau numéro |

Le dernier point aide la mesure du temps d'aller-retour : un accusé désigne sans ambiguïté la copie reçue ([RFC 9002](https://www.rfc-editor.org/rfc/rfc9002)), ce que TCP ne peut pas faire d'emblée.

## Changement de réseau

Une connexion TCP est liée à [quatre valeurs](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#le-quadruplet-d-une-connexion) : adresses et ports. Un téléphone qui passe du [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) au réseau mobile change d'adresse, et la connexion meurt.

QUIC identifie la connexion par un **identifiant de connexion**, porté dans ses paquets. L'adresse peut changer : c'est la **migration de connexion** ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)).

```text
 avant :  192.168.1.10:50000  --- identifiant A --->  203.0.113.10:443
 après :  198.51.100.77:61000 --- identifiant B --->  203.0.113.10:443
          même connexion : les flux continuent
```

| Règle | Détail |
|---|---|
| Qui peut migrer | Le **client** seulement, dans cette version |
| Vie privée | L'identifiant change avec le chemin, pour qu'un observateur ne relie pas les deux adresses |
| Vérification | Le serveur teste le nouveau chemin avant d'y envoyer beaucoup |
| [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) | Un changement de port par la box est toléré de la même façon |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Ouvrir seulement le port TCP 443 au pare-feu (le filtre du trafic) | HTTP/3 passe par **UDP** 443 (ou un autre port annoncé) | Autoriser aussi UDP, ou accepter le repli sur TCP |
| Envoyer en 0-RTT une action qui modifie des données | Elle peut être rejouée | Réserver le 0-RTT à la lecture |
| Croire qu'UDP signifie « non fiable » ici | QUIC ajoute la fiabilité | Distinguer le porteur du protocole |
| Attendre des flux ordonnés entre eux | Seul l'ordre **dans** un flux est garanti | Ne pas faire dépendre un flux d'un autre |
| Croire que QUIC supprime toute attente après une perte | Le flux touché attend sa retransmission | Répartir les données indépendantes sur des flux distincts |

## Bonnes pratiques

- Utiliser une bibliothèque ou un serveur web qui implémente QUIC, ne pas l'écrire soi-même.
- Garder un accès en HTTP/2 sur TCP : un réseau peut filtrer UDP.
- Chercher la version utilisée dans les outils du navigateur avant de diagnostiquer une lenteur.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Porteur | UDP ; la fiabilité et le chiffrement sont dans QUIC |
| Ouverture | 1-RTT, ou 0-RTT si déjà connu (rejouable) |
| Flux | Indépendants : une perte n'en bloque qu'un |
| Migration | La connexion survit à un changement d'adresse |
| Usage | HTTP/3 |
