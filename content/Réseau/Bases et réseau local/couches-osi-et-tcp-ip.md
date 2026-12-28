---
order: 7
---

# Les couches OSI et TCP/IP sur un échange

Les chapitres précédents ont vu des signaux, des trames et des adresses. Les **couches** rangent tout cela : chacune a une tâche, et s'appuie sur celle d'en dessous. Ce chapitre les applique à la demande de page du [fil rouge](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local).

## Pourquoi des couches

Un **protocole** est un ensemble de règles d'échange. Au lieu d'un seul protocole géant, on en empile plusieurs, chacun avec une responsabilité.

| Avantage | Exemple |
|---|---|
| Changer une couche sans toucher les autres | Passer du câble au [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) : la page web ne change pas |
| Réutiliser | Le même protocole IP porte le web, le courrier, les jeux |
| Diagnostiquer | Chercher la panne couche par couche |

C'est comme un envoi de colis : vous écrivez la lettre, on la met dans une enveloppe, puis dans un sac postal, puis dans un camion. Le camion ne lit pas la lettre.

## Les deux modèles face à face

Deux découpages sont courants. Le **modèle OSI** (*Open Systems Interconnection*), normalisé par l'[UIT](https://www.itu.int/rec/T-REC-X.200) (l'agence des télécommunications des Nations unies, recommandation X.200), a 7 couches. Le **modèle TCP/IP**, celui d'Internet, en a 4 ([RFC 1122](https://www.rfc-editor.org/rfc/rfc1122), un document de référence d'Internet).

| Couche OSI | Couche TCP/IP | Rôle | Exemples |
|---|---|---|---|
| 7. Application | Application | Le protocole du programme | HTTP (web), DNS (noms) |
| 6. Présentation | Application | Format et chiffrement des données | TLS, à cet endroit par approximation |
| 5. Session | Application | Ouvrir et suivre une conversation | Rarement un protocole à part |
| 4. Transport | Transport | Échanger entre deux programmes | **TCP**, **UDP** |
| 3. Réseau | Internet | Adresser et acheminer entre réseaux | **IP**, le routeur |
| 2. Liaison | Liaison | Remettre à un voisin du réseau local | Ethernet, adresses MAC, commutateur |
| 1. Physique | Liaison | Le signal sur le support | Câble, fibre, ondes radio |

La RFC 1122 précise que sa couche application réunit les fonctions des couches présentation et application d'OSI. En pratique, on parle en numéros OSI (« un problème de couche 2 ») même si Internet suit TCP/IP.

| Sigle | Sens |
|---|---|
| **HTTP** | *HyperText Transfer Protocol*, le protocole des pages web ([API et HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http)) |
| **[DNS](/?c=reseau&s=services-reseau&p=dns-resolution)** | *Domain Name System*, traduit un nom comme `www.exemple.test` en adresse IP |
| **TLS** | *Transport Layer Security*, chiffre les échanges |
| **TCP** | *Transmission Control Protocol*, transport fiable : il numérote et renvoie ce qui se perd ([sockets](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante)) |
| **UDP** | *User Datagram Protocol*, transport sans garantie d'arrivée |
| **IP** | *Internet Protocol*, les adresses et l'acheminement ([fondamentaux](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |

## L'encapsulation sur le fil rouge

À l'envoi, chaque couche ajoute son **en-tête** (des informations placées devant les données) autour de ce qu'elle reçoit de la couche supérieure. C'est l'**encapsulation**. Le destinataire fait l'inverse : il retire les en-têtes un à un, la **désencapsulation**.

```text
application                                      [ requête HTTP ]
transport                            [ en-tête TCP ][ requête HTTP ]
internet                [ en-tête IP ][ en-tête TCP ][ requête HTTP ]
liaison   [ en-tête Ethernet ][ en-tête IP ][ en-tête TCP ][ requête HTTP ][ FCS ]
physique                        signal sur le câble ou dans l'air
```

Le **FCS** est la valeur de contrôle placée en fin de [trame](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs). Chaque niveau a un nom pour son unité.

| Couche | Nom de l'unité | Adresse utilisée | Valeur dans le fil rouge |
|---|---|---|---|
| Application | Message | Nom | `www.exemple.test` |
| Transport | **Segment** (TCP) ou **datagramme** (UDP) | **Port**, numéro du programme visé | 443 |
| Internet | **Paquet** | Adresse IP | `192.168.1.10` vers `203.0.113.10` |
| Liaison | **Trame** | Adresse MAC | `...53:10` vers `...53:01` |

Les en-têtes IPv4 et TCP font chacun au moins 20 octets ([RFC 791](https://www.rfc-editor.org/rfc/rfc791), [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)). Une trame transporte au plus 1500 octets de données : il reste donc au plus 1460 octets pour l'application quand les deux en-têtes sont minimaux.

Le trajet complet :

| Étape | Qui | Couches lues | Ce qui change |
|---|---|---|---|
| 1 | Client `192.168.1.10` | 7 vers 1 | Ajoute tous les en-têtes ; MAC destination = celle de la box |
| 2 | Commutateur | 1 et 2 | Rien, il fait suivre selon la MAC |
| 3 | Box (routeur) | 1 à 3 | Jette la trame, en fabrique une nouvelle pour le réseau suivant |
| 4 | Routeurs d'Internet | 1 à 3 | Idem à chaque **saut** (passage par un routeur) |
| 5 | Serveur `203.0.113.10` | 1 vers 7 | Retire les en-têtes et lit la requête |

Deux règles à retenir de ce tableau :

| Adresse | Pendant le trajet |
|---|---|
| **MAC** | Change à chaque réseau traversé |
| **IP** | Reste la même de bout en bout, **sauf** quand un équipement la réécrit : c'est le **NAT**, que fait la box pour les adresses privées comme `192.168.1.10` ([fondamentaux](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |

Avant la première trame, deux autres mécanismes ont agi : le DNS a traduit le nom en `203.0.113.10`, et [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) a trouvé la MAC de la box.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire que les modèles sont une loi stricte | Certains protocoles chevauchent des couches (TLS, ARP) | S'en servir comme d'une carte, pas comme d'une règle |
| Confondre paquet, trame et segment | Ils désignent des niveaux différents | Utiliser le nom du niveau en cause |
| Dire que l'adresse IP ne change jamais | Le NAT la réécrit | Vérifier s'il y a un NAT sur le chemin |
| Chercher la panne en haut alors que le câble est débranché | Les couches hautes dépendent des basses | Remonter depuis le bas |

## Bonnes pratiques

- Diagnostiquer de bas en haut : liaison (carte `UP`), IP, transport, application.
- Dans un message d'erreur, repérer la couche en cause (adresse introuvable, connexion refusée, page en erreur).
- Chiffrer au niveau application ou transport (HTTPS) sans compter sur les couches basses.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Deux modèles | OSI en 7 couches, TCP/IP en 4 |
| Encapsulation | Chaque couche ajoute son en-tête, le destinataire les retire |
| Unités | Message, segment ou datagramme, paquet, trame |
| Trajet | La MAC change à chaque saut, l'IP seulement avec un NAT |
