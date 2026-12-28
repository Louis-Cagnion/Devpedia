---
order: 1
---

# Pare-feu et segmentation

Un **pare-feu** (*firewall*) est un programme ou un appareil qui examine le trafic et bloque ce qu'il juge inapproprié ou dangereux ([RFC 2979](https://www.rfc-editor.org/rfc/rfc2979), un document de référence d'Internet). La **segmentation** consiste à découper un réseau en morceaux, pour que le pare-feu ait des frontières où filtrer. Les commandes [UFW et firewalld](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld), pour protéger un serveur, ont leur propre chapitre.

## Filtrer

Un pare-feu applique une liste de **règles** : des conditions, suivies d'une décision. Les conditions portent sur ce que les paquets (les unités de données qui circulent sur le réseau) transportent dans leur en-tête, et sur la carte réseau par laquelle ils passent.

| Critère | Exemple |
|---|---|
| Adresse source | `10.0.1.10` |
| Adresse destination | `10.0.2.0/24` (un [bloc d'adresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr)) |
| Protocole | [TCP, UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (les deux transports d'Internet) ou [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) (les messages de service) |
| [Port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (numéro qui désigne un programme) | `443` |
| Carte et sens | Ce qui entre par la carte côté Internet |

Une règle accepte le paquet ou le bloque. Pour bloquer, il y a deux manières.

| Décision | Ce que fait le pare-feu | Ce que voit l'émetteur |
|---|---|---|
| **Rejeter** (*reject*) | Abandonne le paquet et renvoie un message d'erreur | Le programme échoue aussitôt ([connexion refusée](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reinitialisation-et-time-wait)) |
| **Jeter** (*drop*) | Abandonne le paquet sans rien dire | Le programme attend, puis abandonne ([demande sans réponse](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#quand-la-demande-reste-sans-reponse)) |

Le filtrage qui s'applique à une requête web elle-même (son adresse, ses en-têtes, son contenu) est le rôle d'un autre outil, le [WAF](/?c=securite&s=cybersecurite&p=waf-pare-feu-applicatif) (pare-feu applicatif).

## Avec ou sans état

Un échange a un aller et un retour. Les deux familles de pare-feu traitent le retour différemment ([NIST SP 800-41](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf), le guide des pare-feu de l'institut américain de normalisation).

| | **Sans état** (*stateless*) | **Avec état** (*stateful*) |
|---|---|---|
| Principe | Juge chaque paquet seul | Tient un tableau des connexions en cours |
| Réponses | Il faut une règle pour les autoriser | Reconnues : elles appartiennent à une connexion acceptée |
| Effet d'une réponse « inventée » | Passe si elle ressemble à une réponse autorisée | Bloquée : aucune connexion ne lui correspond |
| Coût | Peu de mémoire | De la mémoire pour chaque connexion |

```text
aller  : 10.0.1.10:50000 -> 10.0.2.11:3000   règle « TCP vers le port 3000 » : accepté
                                              l'état retient la connexion
retour : 10.0.2.11:3000  -> 10.0.1.10:50000   connexion connue : accepté, sans règle
```

Sans état, il faudrait ouvrir en plus une large [plage de ports](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#les-plages) pour le retour, car le port du client est choisi au hasard par son système.

## Zones et DMZ

Une **zone** est un groupe de réseaux qui ont le même niveau de confiance. Les règles se décrivent alors de zone à zone, plutôt que machine par machine.

La **DMZ** est la zone des machines que l'on veut joignables depuis Internet (serveur web, messagerie, [proxy inverse](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit), un intermédiaire placé devant les serveurs). Si l'une est compromise, le pare-feu sépare encore l'attaquant du reste du réseau : le trafic entre la DMZ et l'intérieur continue de passer par ses règles ([NIST SP 800-41](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf), section 3).

```text
              Internet
                 |
          [ pare-feu externe ]
                 |
      DMZ   10.0.1.0/24   (proxy inverse)
                 |
          [ pare-feu interne ]
                 |
   interne  10.0.2.0/24 (application)   10.0.3.0/24 (base de données)
```

| Zone | Qui peut y entrer |
|---|---|
| DMZ | Internet, sur le seul port `443` du proxy (celui de [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), le Web chiffré) |
| Application | Le proxy de la DMZ, sur le port `3000` |
| Données | Les serveurs d'application, sur le port `3306` |

La séparation se fait avec des [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) (des réseaux virtuels sur un même commutateur), des câbles distincts, ou des réseaux virtuels chez un [hébergeur](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud). Un seul pare-feu à trois cartes peut aussi tenir les deux frontières du schéma.

## Refus par défaut

La **politique par défaut** est la décision prise quand aucune règle ne correspond. Le **refus par défaut** (*deny by default*) bloque tout ce qui n'est pas explicitement autorisé, en entrée comme en sortie.

| Politique par défaut | Effet d'un oubli |
|---|---|
| Accepter tout, puis bloquer ce qui est connu | Ce qui n'est pas listé reste ouvert, sans que rien ne le signale |
| Refuser tout, puis autoriser ce qui est utile | Ce qui n'est pas listé ne marche pas, et l'on s'en aperçoit |

Sous Linux, [`nftables`](https://www.netfilter.org/projects/nftables/manpage.html) (l'outil `nft`) règle le filtre du noyau (le cœur du système). Le fichier suivant applique le schéma à un pare-feu qui **fait transiter** les paquets entre quatre cartes : `eth0` (Internet), `eth1` (DMZ), `eth2` (application) et `eth3` (données). Il exige les droits d'administrateur et n'a **pas été rejoué**.

```text
# table : un conteneur de règles ; inet vaut pour IPv4 et IPv6
table inet pare_feu {
    # chaîne : une liste de règles ; « hook forward » = les paquets qui transitent
    chain transit {
        # policy drop : tout ce qu'aucune règle n'accepte est jeté
        type filter hook forward priority filter; policy drop;

        # avec état : la suite d'une connexion déjà acceptée passe
        ct state established,related accept
        # paquets incohérents avec toute connexion connue : jetés
        ct state invalid drop

        # Internet vers le proxy de la DMZ, en HTTPS seulement
        iifname "eth0" oifname "eth1" ip daddr 10.0.1.10 tcp dport 443 accept
        # proxy vers les deux serveurs d'application
        iifname "eth1" oifname "eth2" ip daddr { 10.0.2.11, 10.0.2.12 } tcp dport 3000 accept
        # serveurs d'application vers la base de données
        iifname "eth2" oifname "eth3" ip saddr { 10.0.2.11, 10.0.2.12 } \
            ip daddr 10.0.3.10 tcp dport 3306 accept
    }
}
```

`iifname` désigne la carte d'entrée, `oifname` la carte de sortie, `ip daddr` l'adresse de destination, `tcp dport` le port visé, `ct state` l'état de la connexion, et `\` continue une règle sur la ligne suivante. Une dernière étape se traite à côté de ces règles.

| Étape | Détail |
|---|---|
| Passer de `203.0.113.10` à `10.0.1.10` | Une [redirection de port](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#redirection-entrante) (NAT), appliquée avant le filtrage : la règle vise donc l'adresse privée |

Pour protéger la machine elle-même (et non ce qui la traverse), les règles portent sur les paquets qui lui sont destinés (`hook input`), ou se posent avec [UFW](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld).

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Passer la politique à `drop` à distance avant d'autoriser SSH | On se coupe l'accès à la machine | Autoriser d'abord [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh), garder une console de secours |
| Ne filtrer que IPv4 | La porte [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) reste ouverte | Utiliser `inet`, ou écrire les deux jeux de règles |
| Bloquer tout ICMP | Des fonctions réseau tombent | [Filtrer par type](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#filtrer-icmp) |
| Publier un port [Docker](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#publier-un-port-vers-l-exterieur) en comptant sur UFW | Le trafic du conteneur est détourné avant les règles d'UFW ([documentation Docker](https://docs.docker.com/engine/network/packet-filtering-firewalls/)) | Publier sur `127.0.0.1`, ou filtrer avec les mécanismes prévus par Docker |
| Confondre NAT et pare-feu | Le [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#limites) bloque par effet de bord, sans règle explicite | Écrire des règles |
| Ne filtrer qu'à l'entrée | Un programme malveillant déjà présent sort librement | Filtrer aussi la sortie (*egress*) |

## Bonnes pratiques

- Partir du refus total et ajouter une règle par besoin réel, en notant à quoi elle sert.
- Restreindre chaque règle à la source, la destination et le port nécessaires.
- Placer dans des zones différentes ce qui n'a pas le même niveau de confiance.
- Relire les règles régulièrement et retirer celles qui ne servent plus.
- Tester après chaque changement ce qui doit passer **et** ce qui doit être bloqué.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Règle | Des conditions (adresses, protocole, ports, carte) et une décision |
| Rejeter ou jeter | Erreur immédiate, ou silence jusqu'au délai |
| Avec état | Les réponses d'une connexion acceptée passent seules |
| DMZ | Les machines exposées, séparées de l'intérieur par des règles |
| Refus par défaut | Tout ce qui n'est pas autorisé est bloqué |
