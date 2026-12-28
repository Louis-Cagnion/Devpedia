---
order: 7
---

# La traduction d'adresses (NAT)

La box d'une maison reçoit en général une seule adresse IPv4 [publique](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#adresses-privees-et-publiques) (utilisable sur Internet) pour tous ses appareils. Le **NAT** (*Network Address Translation*, traduction d'adresses) réécrit les adresses au passage pour les faire partager ([RFC 3022](https://www.rfc-editor.org/rfc/rfc3022), document de référence d'Internet).

## Le besoin

Les adresses privées (`192.168.1.10`) ne sont pas acheminées sur Internet. Le serveur ne pourrait pas répondre à une adresse que des milliers de réseaux utilisent.

```text
  192.168.1.10 ---+
                   \
  192.168.1.20 ------ box (NAT) ---- 198.51.100.20 ----> serveur 203.0.113.10
                   /
  192.168.1.30 ---+
```

| Forme | Ce qui est réécrit |
|---|---|
| **NAT simple** (*Basic NAT*) | L'adresse IP seule : une adresse publique par machine active |
| **NAPT** (*Network Address Port Translation*) | L'adresse **et le port** : une seule adresse publique pour tous. C'est ce que fait une box |

Un **port** est un numéro qui désigne un programme sur une machine.

## La table de traduction

Quand un paquet sort, la box note la correspondance. Au retour, elle la lit à l'envers.

| Adresse et port privés | Adresse et port publics | Destination |
|---|---|---|
| `192.168.1.10:50000` | `198.51.100.20:50000` | `203.0.113.10:443` |
| `192.168.1.20:50000` | `198.51.100.20:50001` | `203.0.113.10:443` |

Les deux postes ont choisi le même port `50000` : la box en change un pour les distinguer.

```text
aller  : source 192.168.1.10:50000      -> réécrite en 198.51.100.20:50000
retour : destination 198.51.100.20:50000 -> réécrite en 192.168.1.10:50000
```

Une entrée inutilisée est effacée après un délai. Pour **UDP** (un transport sans connexion), la [RFC 4787](https://www.rfc-editor.org/rfc/rfc4787) demande qu'il ne soit pas inférieur à 2 minutes, sauf exceptions. Un programme qui reste silencieux plus longtemps envoie de petits messages périodiques pour garder son entrée.

La réécriture modifie l'en-tête : la box recalcule les sommes de contrôle (les valeurs qui détectent une altération) d'IP et de TCP ou UDP.

## Redirection entrante

Sans entrée dans la table, un paquet venu d'Internet ne sait pas vers quel poste aller : il est abandonné. Pour héberger un service chez soi, on crée une entrée fixe, la **redirection de port** (*port forwarding*).

```text
Internet -> 198.51.100.20:8443  ==redirection==>  192.168.1.20:443
```

| Réglage d'une redirection | Exemple |
|---|---|
| Port externe | `8443` |
| Machine interne | `192.168.1.20` (adresse **fixe**) |
| Port interne | `443` |
| Protocole | TCP |

Elle se configure dans l'interface d'administration de la box. Sur un routeur Linux, l'outil [`nft`](https://www.netfilter.org/projects/nftables/manpage.html) la pose ; les commandes suivantes exigent les droits d'administrateur (`sudo`) et n'ont **pas été rejouées**. `eth1` désigne ici la carte côté Internet.

```bash
# Autoriser le routeur à faire transiter des paquets entre ses cartes
sudo sysctl -w net.ipv4.ip_forward=1

# Créer une table « nat » pour IPv4
sudo nft add table ip nat

# Chaîne appliquée à la sortie, après le choix de la route
sudo nft add chain ip nat postrouting '{ type nat hook postrouting priority srcnat; }'

# Sortie par eth1 : remplacer la source par l'adresse de cette carte
sudo nft add rule ip nat postrouting oifname "eth1" masquerade

# Chaîne appliquée à l'arrivée, avant le choix de la route
sudo nft add chain ip nat prerouting '{ type nat hook prerouting priority dstnat; }'

# Arrivée sur eth1, TCP port 8443 : envoyer vers la machine interne
sudo nft add rule ip nat prerouting iifname "eth1" tcp dport 8443 dnat to 192.168.1.20:443
```

La même idée existe entre une machine et ses machines virtuelles : voir [QEMU et les redirections](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2). Le [tunnel SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) redirige des ports sans toucher à la box.

## Limites

| Limite | Explication |
|---|---|
| Pas de connexion entrante spontanée | Il faut une redirection, ou que l'intérieur ait parlé en premier |
| Protocoles qui écrivent une adresse dans leurs données (FTP, un transfert de fichiers) | La box doit les comprendre et les corriger, ce que le chiffrement empêche |
| **Double NAT** | Deux boîtiers en série : deux redirections à poser |
| **NAT d'opérateur** (*CGNAT*) | L'opérateur partage lui-même une adresse entre abonnés, avec le bloc `100.64.0.0/10` ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598)) : la redirection sur sa box ne suffit plus pour être joint |
| Journaux | Le serveur ne voit qu'une adresse pour tout un foyer |

Le NAT **n'est pas un pare-feu** : il bloque les arrivées imprévues par effet de bord, sans règle de sécurité explicite. En [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), les adresses publiques rendent ce partage inutile : la protection revient au pare-feu (le filtre du trafic).

Les applications [pair-à-pair](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair), où deux particuliers se joignent directement, sont les premières gênées par le NAT.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Rediriger vers une adresse attribuée au hasard | Elle peut changer | Réserver une adresse fixe à la machine |
| Tester la redirection depuis son propre réseau | Certaines box ne la traitent pas de l'intérieur | Tester depuis une connexion extérieure |
| Ouvrir un port vers un service non mis à jour | Tout Internet peut le joindre | Mettre à jour, authentifier, ou passer par un tunnel chiffré |
| Confondre adresse du poste et adresse vue par le serveur | La box la remplace | Regarder les deux |

## Bonnes pratiques

- N'ouvrir que les ports nécessaires, et les refermer après usage.
- Lister les redirections actives de temps en temps.
- Pour un accès distant, préférer un tunnel chiffré à un port exposé.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Rôle | Partager une adresse publique entre plusieurs machines |
| Mécanisme | Une table « privé, public », lue dans les deux sens |
| Entrée | Uniquement par redirection explicite |
| Sécurité | Le NAT ne remplace pas un pare-feu |
