---
order: 8
---

# MTU et fragmentation

Chaque réseau limite la taille de ce qu'il transporte d'un coup. Quand un [paquet](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet) (un bloc de données avec son en-tête IP) dépasse cette limite, il faut le découper ou en envoyer un plus petit.

## MTU

Le **MTU** (*Maximum Transmission Unit*, unité maximale de transmission) est la taille du plus gros paquet IP qu'un lien peut transporter, en **octets** (groupes de 8 bits). Sur [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#la-trame-champ-par-champ), il vaut usuellement 1500.

| Valeur | Sens | Référence |
|---|---|---|
| 1500 | MTU usuel d'Ethernet | [RFC 894](https://www.rfc-editor.org/rfc/rfc894) (une RFC est un document de référence d'Internet) |
| 1280 | MTU minimal exigé de tout lien IPv6 | [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200) |
| 68 | Taille que tout équipement IPv4 doit pouvoir faire suivre sans découpage | [RFC 791](https://www.rfc-editor.org/rfc/rfc791) |
| 576 | Taille de paquet que toute machine IPv4 doit pouvoir recevoir | [RFC 791](https://www.rfc-editor.org/rfc/rfc791) |

Le **MTU du chemin** (*Path MTU*) est le plus petit MTU rencontré entre la source et la destination. Un **tunnel** (un paquet transporté dans un autre, par exemple pour un réseau privé chiffré) ajoute des en-têtes et le fait donc baisser.

```text
client --(1500)-- box --(1400)-- routeur --(1500)-- serveur
                        ^^^^^^ le chemin a un MTU de 1400
```

```bash
# Affiche les cartes et leur MTU (ici la boucle locale, la machine elle-même)
ip link show lo
```

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN [...]
```

## Fragmentation IPv4

En IPv4, une source ou un routeur peut découper un paquet en **fragments**, chacun avec son en-tête. **Seule la destination** les réassemble.

| Champ de l'en-tête | Rôle |
|---|---|
| Identification | Le même numéro pour tous les fragments d'un paquet |
| Drapeau **MF** (*More Fragments*) | « D'autres fragments suivent » |
| **Position** (*offset*) | Place des données dans le paquet d'origine, en blocs de 8 octets |
| Drapeau **DF** (*Don't Fragment*) | Interdit le découpage |

Exemple : un paquet de 4000 octets (20 d'en-tête, 3980 de données) sur un lien de MTU 1500.

| Fragment | Données | En-tête + données | Position | MF |
|---|---|---|---|---|
| 1 | 1480 octets | 1500 | 0 | 1 |
| 2 | 1480 octets | 1500 | 185 (1480 / 8) | 1 |
| 3 | 1020 octets | 1040 | 370 (2960 / 8) | 0 |

Ce découpage coûte cher : la perte d'un seul fragment fait perdre tout le paquet, et le délai de réassemblage finit par expirer.

## Pas de fragmentation par les routeurs IPv6

En [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), **un routeur ne découpe jamais**. Trop gros, le paquet est jeté et le routeur répond *Packet Too Big* avec le MTU du lien, par [ICMPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#icmpv6) (les messages de service d'IPv6). La source, elle seule, peut découper avec un en-tête supplémentaire.

| Cas | IPv4 | IPv6 |
|---|---|---|
| Qui peut découper | La source et les routeurs | La source seule |
| Paquet trop gros en route | Découpé, sauf avec DF | Jeté, avec message à la source |
| MTU minimal | 68 | 1280 |

## Découverte du MTU

Pour éviter de découper, l'émetteur cherche le MTU du chemin : c'est la **découverte du MTU du chemin** (*Path MTU Discovery*, [RFC 1191](https://www.rfc-editor.org/rfc/rfc1191) en IPv4, [RFC 8201](https://www.rfc-editor.org/rfc/rfc8201) en IPv6).

```text
1. l'émetteur envoie 1500 octets, avec DF (en IPv4)
2. un routeur au lien de 1400 jette le paquet
3. il répond : « trop gros, MTU 1400 » (ICMP type 3 code 4, ou Packet Too Big)
4. l'émetteur envoie désormais des paquets de 1400
```

On peut tester une taille avec `ping` ([manuel](https://man7.org/linux/man-pages/man8/ping.8.html)). Il faut retirer 28 octets du MTU : 20 d'en-tête IPv4 et 8 d'[ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp).

```bash
# -M do : interdire le découpage ; -s 1472 : 1472 octets de données, soit 1500 au total
ping -c 1 -M do -s 1472 192.0.2.1

# Un octet de plus dépasse le MTU de 1500
ping -c 1 -M do -s 1473 192.0.2.1
```

La seconde commande, sur une carte de MTU 1500, affiche sans même envoyer le paquet :

```text
ping: local error: message too long, mtu=1500
```

`192.0.2.1` est une adresse de documentation, qui ne répond pas : remplacez-la par une machine réelle pour mesurer un chemin. [`tracepath`](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#la-reponse) affiche aussi le MTU trouvé (`pmtu`).

Cette découverte dépend des messages ICMP. Si un pare-feu (filtre du trafic) les bloque, les gros paquets disparaissent sans erreur : c'est le **trou noir** ([RFC 2923](https://www.rfc-editor.org/rfc/rfc2923)). La connexion s'ouvre, puis se fige au premier gros transfert. Une méthode de secours sonde des tailles croissantes sans compter sur ICMP ([RFC 4821](https://www.rfc-editor.org/rfc/rfc4821), [RFC 8899](https://www.rfc-editor.org/rfc/rfc8899)).

TCP (le transport fiable) limite en outre la taille de ses blocs, le **MSS** (*Maximum Segment Size*) : au plus 1460 octets sur un lien de 1500 en IPv4 (20 d'en-tête IP et 20 d'en-tête TCP).

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Petites requêtes réussies, gros transferts figés | Trou noir de MTU | Tester avec `ping -M do` en réduisant la taille |
| Bloquer tous les messages ICMP | La découverte ne fonctionne plus | Laisser passer « trop gros » |
| Oublier le coût d'un tunnel | Il réduit la place disponible | Baisser le MTU de la carte du tunnel |
| Augmenter le MTU d'une seule machine | Les autres ne le supportent pas | Le régler sur tout le réseau, équipements compris |

## Bonnes pratiques

- Garder 1500 sur Ethernet tant qu'aucune raison précise n'impose une autre valeur.
- Vérifier le MTU du chemin quand un tunnel ou un [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (réseau privé à travers un autre) est en jeu.
- Éviter la fragmentation : envoyer des messages UDP (transport sans découpage ni retransmission) plus petits que le MTU du chemin.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| MTU | Taille maximale d'un paquet sur un lien ; 1500 sur Ethernet |
| IPv4 | Fragmentation possible, réassemblage à l'arrivée |
| IPv6 | Jamais par les routeurs, minimum 1280 |
| Découverte | Par messages ICMP « trop gros » ; les bloquer crée un trou noir |
