---
order: 2
---

# IPv6

**IPv6** est la version 6 du protocole [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets). Son adresse fait 128 bits au lieu de 32 en [IPv4](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) (un **bit** vaut 0 ou 1). Elle s'écrit autrement, et une machine peut se la fabriquer elle-même.

## Pourquoi

| Version | Longueur | Nombre d'adresses possibles |
|---|---|---|
| IPv4 | 32 bits | 2 puissance 32, environ 4,3 milliards |
| IPv6 | 128 bits | 2 puissance 128, environ 3,4 × 10 puissance 38 |

Avec si peu d'adresses, IPv4 oblige à en partager une entre plusieurs machines par le [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). IPv6 permet de donner une adresse publique à chaque machine. Sa définition est la [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200) (une **RFC** est un document de référence d'Internet).

## Écrire une adresse

Les 128 bits s'écrivent en 8 groupes de 4 chiffres [hexadécimaux](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (base 16 : de 0 à 9 puis de a à f), séparés par `:`. Un groupe vaut 16 bits.

```text
forme complète :  2001:0db8:0000:0000:0000:0000:0000:0010
forme abrégée  :  2001:db8::10
```

| Règle d'abréviation ([RFC 5952](https://www.rfc-editor.org/rfc/rfc5952)) | Exemple |
|---|---|
| Supprimer les zéros en tête d'un groupe | `0db8` devient `db8`, `0010` devient `10` |
| Remplacer la plus longue suite de groupes nuls par `::` | `0000:0000:0000` devient `::` |
| Un seul `::` par adresse | Deux `::` rendraient la longueur de chaque suite inconnue |
| Ne pas utiliser `::` pour un seul groupe nul | Écrire `0` |
| Lettres en minuscules | `2001:db8::a`, pas `2001:DB8::A` |

Dans une adresse de page web, les crochets évitent de confondre les `:` de l'adresse avec celui qui précède le **port** (le numéro qui désigne un programme sur la machine) : `http://[2001:db8:2::10]:8080/`.

## Préfixe et types d'adresses

Comme en IPv4, `/64` indique combien de bits de gauche désignent le réseau. Dans un réseau local, la règle est `/64` : les 64 bits restants, l'**identifiant d'interface**, désignent la carte réseau dans ce réseau ([RFC 4291](https://www.rfc-editor.org/rfc/rfc4291)).

```text
2001:db8:1:1  :  0000:0000:0000:0010
|__________|     |_________________|
 préfixe (64)    identifiant d'interface (64)
```

| Type | Préfixe | Portée | Exemple |
|---|---|---|---|
| **Unicast global** (*unicast* : un seul destinataire) | `2000::/3` actuellement | Internet entier | `2a00:...` chez un fournisseur |
| **Lien-local** | `fe80::/10` | Le réseau local seulement | `fe80::200:5eff:fe00:5310` |
| **Local unique** (l'équivalent des adresses privées, [RFC 4193](https://www.rfc-editor.org/rfc/rfc4193)) | `fc00::/7`, en pratique `fd...` | Les réseaux d'une organisation | `fd12:3456:789a::1` |
| **Multidiffusion** (*multicast* : un groupe) | `ff00::/8` | Les machines inscrites | `ff02::1` (toutes les machines du réseau local) |
| **Boucle locale** | `::1/128` | La machine elle-même | `::1` |
| **Non spécifiée** | `::/128` | « Pas encore d'adresse » | `::` |
| **Documentation** ([RFC 3849](https://www.rfc-editor.org/rfc/rfc3849)) | `2001:db8::/32` | Exemples seulement | `2001:db8:2::10` |

IPv6 n'a **pas de diffusion** (un envoi à tous) : la multidiffusion la remplace.

Une carte réseau porte donc souvent plusieurs adresses à la fois : au moins une lien-local, et une ou plusieurs globales.

## Obtenir son adresse

| Méthode | Comment | Référence |
|---|---|---|
| **SLAAC** (*Stateless Address Autoconfiguration*, autoconfiguration sans état) | Un routeur annonce le préfixe du réseau ; la machine ajoute elle-même l'identifiant d'interface | [RFC 4862](https://www.rfc-editor.org/rfc/rfc4862) |
| **[DHCPv6](/?c=reseau&s=services-reseau&p=dhcp)** | Un serveur attribue l'adresse ou d'autres réglages | [RFC 9915](https://www.rfc-editor.org/rfc/rfc9915) |
| **Manuelle** | L'administrateur la saisit | |

```text
1. la machine se fabrique une adresse lien-local fe80::...
2. elle vérifie qu'aucun voisin ne l'utilise
3. elle demande : « y a-t-il un routeur ? »
4. le routeur annonce le préfixe 2001:db8:1:1::/64
5. la machine compose 2001:db8:1:1:<son identifiant>
```

Ces messages sont ceux de la [découverte des voisins](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#la-decouverte-des-voisins-ndp). Un routeur peut y indiquer qu'il faut passer par DHCPv6.

Un identifiant d'interface dérivé de l'adresse de la carte permettrait de reconnaître une machine d'un réseau à l'autre. Les **adresses temporaires** ([RFC 8981](https://www.rfc-editor.org/rfc/rfc8981)) utilisent un identifiant aléatoire, remplacé au bout de quelques heures ou jours, pour les connexions que la machine lance.

```bash
# -6 : n'afficher que les adresses IPv6 ; -br : affichage bref
ip -6 -br address

# Tester sa propre pile IPv6 avec la boucle locale ; -c 1 : un seul envoi
ping -c 1 ::1
```

```text
PING ::1 (::1) 56 data bytes
64 bytes from ::1: icmp_seq=1 ttl=64 time=0.028 ms
```

`ping` envoie une demande de réponse, détaillée dans [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp).

## IPv4 et IPv6 côte à côte

| Critère | IPv4 | IPv6 |
|---|---|---|
| Longueur d'adresse | 32 bits | 128 bits |
| En-tête (les informations devant les données) | 20 octets au moins (un **octet** vaut 8 bits) | 40 octets, taille fixe |
| Somme de contrôle de l'en-tête (valeur qui détecte une altération) | Oui | Non |
| Trouver la carte d'un voisin | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) | Découverte des voisins (NDP) |
| Diffusion | Oui | Non, multidiffusion |
| Découpage d'un paquet trop gros | Par la source ou un routeur | Par la source seule ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |

Les deux versions ne se parlent pas directement. La plupart des réseaux les font donc fonctionner en même temps : c'est la **double pile** (*dual stack*).

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire qu'une adresse `fe80::` marche partout | Elle n'est valable que sur son réseau local, et plusieurs cartes peuvent la porter | Préciser la carte : `fe80::1%eth0` |
| Bloquer tout le trafic ICMPv6 | La découverte des voisins et des routeurs cesse | Filtrer par type ([ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#filtrer-icmp)) |
| Oublier les règles de pare-feu IPv6 | Un pare-feu qui ne filtre qu'IPv4 laisse la porte IPv6 ouverte | Écrire les règles pour les deux versions |
| Compter sur le NAT pour protéger les machines | En IPv6, elles ont souvent une adresse publique | Filtrer au routeur |

## Bonnes pratiques

- Utiliser l'écriture abrégée en minuscules dans les fichiers et les journaux.
- Prévoir un `/64` par réseau local : l'autoconfiguration sans état en dépend sur Ethernet.
- Tester un service en IPv4 **et** en IPv6.
- Utiliser `2001:db8::/32` dans les exemples.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Adresse | 128 bits, 8 groupes hexadécimaux, `::` une seule fois |
| Réseau local | Préfixe `/64` |
| Lien-local | `fe80::/10`, toujours présente |
| Obtention | SLAAC, DHCPv6 ou à la main |
| Coexistence | Double pile avec IPv4 |
