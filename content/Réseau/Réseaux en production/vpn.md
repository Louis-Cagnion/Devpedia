---
order: 2
---

# Les VPN

Un **VPN** (*Virtual Private Network*, réseau privé virtuel) fait passer le trafic d'un réseau privé à travers un réseau que l'on ne maîtrise pas, comme Internet, en le **chiffrant** (en le rendant illisible pour qui le capte). « Virtuel » veut dire qu'aucun câble dédié n'est tiré : le lien est fabriqué par logiciel.

## Tunnel chiffré

Un **tunnel** place un paquet (une unité de données avec son adresse de départ et d'arrivée) à l'intérieur d'un autre paquet. Le paquet intérieur, avec ses adresses privées, est chiffré ; le paquet extérieur porte les adresses publiques qui permettent de traverser Internet. Cette mise en enveloppe s'appelle l'**encapsulation** (voir [les couches sur un échange](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip)).

```text
 paquet d'origine          [ 192.168.1.10 -> 10.0.2.11 | données ]

 dans le tunnel   [ 198.51.100.20 -> 203.0.113.10 | ###### chiffré ###### ]
                    adresse publique    passerelle VPN
                    de la box

 sorti du tunnel           [ 192.168.1.10 -> 10.0.2.11 | données ]
```

La **passerelle VPN** est la machine qui ouvre l'enveloppe à l'arrivée et renvoie le paquet sur le réseau interne. Les adresses publiques de l'exemple viennent de la [traduction d'adresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) de la box.

| Effet du tunnel | Conséquence |
|---|---|
| Contenu et adresses internes chiffrés | Qui observe Internet voit seulement deux adresses publiques qui échangent des données |
| Chaque extrémité prouve son identité | Un inconnu ne peut pas se faire passer pour le réseau |
| L'enveloppe prend de la place | Le [MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) (taille maximale d'un paquet) utile diminue |

## Accès distant ou site à site

| | **Accès distant** | **Site à site** |
|---|---|---|
| Qui est relié | Un appareil et un réseau | Deux réseaux (deux bureaux) |
| Qui porte le tunnel | Un logiciel sur l'appareil | La passerelle de chaque site |
| Les postes le savent-ils ? | Oui : on active le VPN | Non : leurs paquets sont pris en charge par la passerelle |
| Usage | Travailler depuis chez soi | Réunir des locaux éloignés |

```text
accès distant :   portable ====tunnel==== passerelle -- réseau de l'entreprise

site à site  :    réseau A -- passerelle ====tunnel==== passerelle -- réseau B
```

Un accès distant choisit aussi ce qui passe par le tunnel.

| Mode | Ce qui passe par le VPN | Conséquence |
|---|---|---|
| Tunnel complet | Tout le trafic | Internet aussi sort par la passerelle : débit et confidentialité dépendent d'elle |
| Tunnel partagé (*split tunneling*) | Seulement les réseaux listés | Le reste sort directement ; l'appareil est relié aux deux à la fois |

Techniquement, ce choix se traduit par des [routes](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) : une route par défaut vers le tunnel, ou des routes pour les seuls réseaux internes.

## IPsec, TLS, WireGuard

Trois familles se rencontrent.

| Famille | Principe | Transport | Détail |
|---|---|---|---|
| **IPsec** ([RFC 4301](https://www.rfc-editor.org/rfc/rfc4301)) | Protège directement les paquets IP | **ESP** (un format de paquet chiffré), clés négociées par **IKEv2** ([RFC 7296](https://www.rfc-editor.org/rfc/rfc7296)) sur les ports UDP 500 et 4500 | Norme d'Internet, aux réglages nombreux |
| **VPN sur TLS** (par exemple [OpenVPN](https://openvpn.net/community-docs/)) | S'appuie sur [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), le chiffrement du Web | TCP ou UDP | Sait passer par un proxy ou une traduction d'adresses ([manuel d'OpenVPN](https://openvpn.net/community-docs/)) |
| **[WireGuard](https://www.wireguard.com/)** | Des clés publiques échangées à l'avance, comme avec SSH | UDP uniquement | Très peu de réglages, intégré au noyau (le cœur du système) Linux |

[TCP et UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) sont les deux principaux transports d'Internet. La [RFC 9484](https://www.rfc-editor.org/rfc/rfc9484) décrit par ailleurs comment faire passer des paquets IP dans HTTP.

IPsec a deux modes.

| Mode IPsec | Ce qui est protégé | Usage |
|---|---|---|
| **Transport** | Le contenu du paquet, pas son adressage | Entre deux machines |
| **Tunnel** | Le paquet entier, dans un nouveau paquet | Entre deux passerelles, ou une machine et une passerelle |

### Lire une configuration WireGuard

Chaque participant, appelé **pair** (*peer*), possède une [paire de clés](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) : une clé privée gardée secrète, une clé publique donnée aux autres. Le fichier suivant configure le portable ; les clés sont remplacées par des noms, et il n'a **pas été rejoué** (WireGuard demande les droits d'administrateur).

```ini
# Réglages de la carte virtuelle créée sur ce poste
[Interface]
# clé secrète de ce poste, à ne jamais partager
PrivateKey = <clé privée du portable>
# adresse du poste à l'intérieur du tunnel
Address = 10.0.9.2/32

# Un bloc par pair : ici la passerelle VPN
[Peer]
# clé publique de la passerelle : seul son détenteur peut déchiffrer
PublicKey = <clé publique de la passerelle>
# adresse et port publics où l'envoyer (51820 : port d'exemple)
Endpoint = 203.0.113.10:51820
# réseaux à envoyer dans le tunnel ; 0.0.0.0/0 ferait un tunnel complet
AllowedIPs = 10.0.2.0/24, 10.0.9.1/32
# un petit message toutes les 25 s : garde ouverte l'entrée NAT de la box
PersistentKeepalive = 25
```

`AllowedIPs` sert dans les deux sens : à l'envoi, il choisit le pair selon la destination ; à la réception, il n'accepte d'un pair que les adresses sources qui y figurent ([présentation de WireGuard](https://www.wireguard.com/)). `Address` est lue par l'outil `wg-quick`, qui monte la carte virtuelle ([manuel de wg-quick](https://man7.org/linux/man-pages/man8/wg-quick.8.html)).

Un [tunnel SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) chiffre aussi, mais pour des ports choisis un à un.

| | Tunnel SSH | VPN |
|---|---|---|
| Portée | Un port, ou un proxy pour un programme | Des réseaux entiers, pour tous les programmes |
| Droits d'administrateur | Non | Oui, pour créer une carte réseau |

## Ce qu'un VPN ne protège pas

| Limite | Explication | Complément |
|---|---|---|
| Après la sortie du tunnel | La passerelle déchiffre : la suite du trajet n'est plus couverte par le VPN | Utiliser [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) de bout en bout |
| Qui tient la passerelle | Il voit vers où va le trafic | Choisir un opérateur de confiance |
| Appareil infecté | Le programme malveillant passe par le tunnel comme les autres | Mettre à jour, contrôler les appareils admis |
| Droits trop larges | Une fois entré, tout le réseau est à portée | [Filtrer](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) après la passerelle |
| Identité sur les sites | Un site où l'on s'est connecté reconnaît toujours le compte | Le VPN n'est pas un anonymat |

Un [pare-feu](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) placé sur le trajet du tunnel ne peut pas lire ce qu'il transporte : il filtre après la passerelle.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Deux réseaux avec le même bloc (`192.168.1.0/24` à la maison et au bureau) | La machine ne sait plus par où passer | Choisir des blocs internes peu communs |
| Petites requêtes réussies, gros transferts bloqués | Le MTU du tunnel est trop grand | Réduire le MTU de la carte virtuelle |
| Oublier les noms internes | Les adresses répondent, les noms non | Indiquer le [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) interne dans le VPN |
| Laisser actif l'accès d'une personne partie | Sa clé ouvre toujours la porte | Retirer le pair ou le compte le jour du départ |
| Exposer l'interface d'administration du VPN | La passerelle est une cible de choix | La limiter au réseau interne et la mettre à jour |

## Bonnes pratiques

- Donner à chaque appareil sa propre clé ou son propre compte, pour pouvoir en retirer un seul.
- Exiger un second facteur d'authentification quand le logiciel le permet.
- N'ouvrir à un accès distant que les réseaux nécessaires.
- Tenir à jour la passerelle : elle est exposée à Internet.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Principe | Un paquet privé chiffré, enveloppé dans un paquet public |
| Deux usages | Accès distant (un appareil) ou site à site (deux réseaux) |
| Familles | IPsec, VPN sur TLS, WireGuard |
| Limite | La protection s'arrête à la sortie du tunnel |
