---
order: 3
---

# Calculer des sous-réseaux

Un **sous-réseau** est un morceau d'un bloc d'adresses, traité comme un réseau à part. Ce chapitre apprend à trouver ses limites et à découper un bloc. Il suppose acquis le [masque et la notation CIDR](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#la-notation-cidr-une-ecriture-abregee-du-masque) (`/24` : les 24 premiers bits désignent le réseau).

## Masque en binaire

Une adresse IPv4 compte 32 **bits** (chacun vaut 0 ou 1), groupés en 4 **octets** de 8 bits. Chaque position d'un octet a une [valeur](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal), de gauche à droite : 128, 64, 32, 16, 8, 4, 2, 1.

| Bits à 1 dans un octet | Écriture binaire | Valeur |
|---|---|---|
| 0 | `00000000` | 0 |
| 1 | `10000000` | 128 |
| 2 | `11000000` | 192 |
| 3 | `11100000` | 224 |
| 4 | `11110000` | 240 |
| 5 | `11111000` | 248 |
| 6 | `11111100` | 252 |
| 7 | `11111110` | 254 |
| 8 | `11111111` | 255 |

Un **masque** est une suite de bits à 1 suivie de bits à 0. `/26` vaut donc `255.255.255.192` : trois octets pleins (24 bits) puis 2 bits.

## Adresse réseau et diffusion

Dans un sous-réseau, deux adresses sont réservées :

| Adresse | Bits de la partie hôte | Rôle |
|---|---|---|
| **Adresse réseau** | Tous à 0 | Désigne le sous-réseau lui-même |
| **Adresse de diffusion** (*broadcast*) | Tous à 1 | Atteint toutes les machines du sous-réseau |

L'adresse réseau s'obtient par un **ET** bit à bit entre l'adresse et le masque : le résultat vaut 1 seulement quand les deux bits valent 1.

```text
adresse 192.168.1.130   11000000.10101000.00000001.10000010
masque  /26             11111111.11111111.11111111.11000000
ET                      11000000.10101000.00000001.10000000  -> 192.168.1.128
diffusion (hôte à 1)    11000000.10101000.00000001.10111111  -> 192.168.1.191
```

La méthode de tête, sans écrire les bits :

| Étape | Calcul pour `192.168.1.130/26` |
|---|---|
| 1. Bits d'hôte | 32 - 26 = 6 |
| 2. Taille du bloc | 2 puissance 6 = 64 adresses |
| 3. Les blocs commencent aux multiples de 64 | 0, 64, 128, 192 |
| 4. Bloc contenant 130 | de 128 à 191 |
| 5. Résultat | réseau `.128`, diffusion `.191`, machines `.129` à `.190` |

Le nombre de machines utilisables est la taille du bloc moins 2, soit ici 62.

## Découper un bloc

Chaque bit ajouté au préfixe coupe le bloc en deux.

```text
192.168.1.0/24  (256 adresses)
├── 192.168.1.0/25      (128)
│     ├── 192.168.1.0/26    (64)
│     └── 192.168.1.64/26   (64)
└── 192.168.1.128/25    (128)
```

| Préfixe | Masque | Adresses | Machines utilisables |
|---|---|---|---|
| `/24` | `255.255.255.0` | 256 | 254 |
| `/25` | `255.255.255.128` | 128 | 126 |
| `/26` | `255.255.255.192` | 64 | 62 |
| `/27` | `255.255.255.224` | 32 | 30 |
| `/28` | `255.255.255.240` | 16 | 14 |
| `/29` | `255.255.255.248` | 8 | 6 |
| `/30` | `255.255.255.252` | 4 | 2 |

Exemple : découper `192.168.1.0/24` pour 100 postes, 50 caméras et 20 invités. On sert les plus grands d'abord.

| Besoin | Bloc choisi | Plage | Machines possibles |
|---|---|---|---|
| 100 postes | `192.168.1.0/25` | `.0` à `.127` | 126 |
| 50 caméras | `192.168.1.128/26` | `.128` à `.191` | 62 |
| 20 invités | `192.168.1.192/27` | `.192` à `.223` | 30 |
| Libre | `192.168.1.224/27` | `.224` à `.255` | 30 |

Chaque bloc commence à un multiple de sa taille. Des machines de deux sous-réseaux différents ne se parlent qu'à travers un [routeur](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) (l'appareil qui relie des réseaux).

On peut vérifier ses calculs avec le module [`ipaddress`](https://docs.python.org/fr/3/library/ipaddress.html) de Python :

```python
import ipaddress  # module de la bibliothèque standard pour les adresses

# strict=False : accepter une adresse de machine et retrouver son réseau
reseau = ipaddress.ip_network("192.168.1.130/26", strict=False)

print(reseau)                    # 192.168.1.128/26
print(reseau.broadcast_address)  # 192.168.1.191
print(reseau.num_addresses)      # 64
```

## Cas /31 et /32

| Préfixe | Adresses | Usage |
|---|---|---|
| `/31` | 2 | Liaison entre deux routeurs seulement : les deux adresses désignent les deux bouts, sans adresse réseau ni diffusion ([RFC 3021](https://www.rfc-editor.org/rfc/rfc3021)) |
| `/32` | 1 | Une seule machine : route vers un hôte précis, ou règle de pare-feu (filtre du trafic) |

Sans la RFC 3021, une liaison à deux routeurs demande un `/30` et gaspille 2 adresses sur 4.

## Préfixes IPv6

Le calcul est le même sur 128 bits ([IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6)). Un réseau local prend un `/64` ; on découpe donc entre le préfixe reçu et 64.

```text
2001:db8:abcd::/48            bloc reçu (exemple)
2001:db8:abcd:0001::/64       réseau des postes
2001:db8:abcd:0002::/64       réseau des caméras
              ^^^^ 16 bits libres : 65 536 réseaux de /64
```

| Préfixe reçu | Nombre de réseaux `/64` |
|---|---|
| `/48` | 2 puissance 16 = 65 536 |
| `/56` | 2 puissance 8 = 256 |
| `/60` | 2 puissance 4 = 16 |

Il n'y a ni adresse de diffusion à retirer ni hôtes à compter : un `/64` en contient largement assez.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Donner à une machine l'adresse réseau ou de diffusion | Elle ne sera pas jointe correctement | Choisir entre les deux bornes |
| Faire commencer un bloc n'importe où (`192.168.1.100/26`) | Ce n'est pas un début de bloc | Vérifier que le départ est un multiple de la taille |
| Faire se chevaucher deux sous-réseaux | Le routage devient incohérent | Dessiner les plages avant de configurer |
| Masques différents sur un même réseau | Une machine croit l'autre hors du réseau | Appliquer le même préfixe à tous |

## Bonnes pratiques

- Tenir un tableau « bloc, usage, plage » à jour.
- Garder de la marge : prévoir la croissance avant de choisir le préfixe.
- Attribuer les plus grands blocs en premier.
- Vérifier un calcul douteux avec `ipaddress`.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Taille d'un bloc | 2 puissance (32 moins le préfixe) |
| Adresse réseau | Adresse ET masque |
| Machines | Taille moins 2, sauf `/31` et `/32` |
| IPv6 | Réseaux de `/64`, découpés entre le préfixe reçu et 64 |
