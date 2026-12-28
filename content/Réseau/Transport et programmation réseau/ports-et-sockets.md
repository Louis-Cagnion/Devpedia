---
order: 1
---

# Ports et sockets

Un serveur reçoit, sur la même adresse IP, des demandes destinées à des programmes différents. Ce chapitre explique comment elles sont triées.

## Le port

Un **port** est un numéro de 0 à 65535 (il tient sur 16 **bits**, des chiffres valant 0 ou 1) placé dans l'[en-tête](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#l-encapsulation-sur-le-fil-rouge) de transport, les informations qui précèdent les données. Chaque envoi en porte deux : le port **source** (l'expéditeur) et le port **destination** (le programme visé).

L'adresse IP est celle d'un immeuble, le port celui d'un appartement. **TCP** (transport fiable) et **UDP** (transport sans garantie) comptent chacun leurs ports : le port 53 en TCP et le port 53 en UDP sont deux portes différentes.

```text
  demande au serveur 203.0.113.10
                                  +--> port 22  : programme SSH (session à distance)
  paquet --> adresse IP ----------+--> port 443 : programme web chiffré
                                  +--> port 53  : programme des noms (DNS)
```

Le [DNS](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) traduit un nom comme `www.exemple.test` en adresse IP.

## Les plages

L'[IANA](https://www.iana.org/assignments/service-names-port-numbers/), l'organisme qui tient les registres de numéros d'Internet, découpe les ports en trois plages ([RFC 6335](https://www.rfc-editor.org/rfc/rfc6335), un document officiel d'Internet).

| Plage | Nom | Usage |
|---|---|---|
| 0 à 1023 | Ports système (*System Ports*, dits « bien connus ») | Services classiques, attribués par l'IANA |
| 1024 à 49151 | Ports utilisateur (*User Ports*, dits « enregistrés ») | Attribués sur demande à des applications |
| 49152 à 65535 | Ports dynamiques (*Dynamic Ports*) | Jamais attribués : libres |

| Port | Service | Transport |
|---|---|---|
| 22 | SSH, connexion chiffrée à une machine distante | TCP |
| 53 | DNS, noms | UDP et TCP |
| 80 | HTTP, le protocole des pages web | TCP |
| 443 | HTTPS, HTTP chiffré | TCP, et UDP pour [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) |

Un client ne choisit pas son port source : le système en prend un libre, dit **éphémère** (utilisé le temps d'un échange). Linux le pioche par défaut entre 32768 et 60999, réglage `ip_local_port_range` ([documentation du noyau](https://docs.kernel.org/networking/ip-sysctl.html), le noyau étant le cœur du système). Cette plage diffère de celle de l'IANA.

```bash
# Affiche la plage des ports éphémères de cette machine Linux
cat /proc/sys/net/ipv4/ip_local_port_range
```

```text
32768	60999
```

Sous Linux, réserver un port inférieur à 1024 demande par défaut des droits d'administrateur (réglage `ip_unprivileged_port_start`). Essai sans ces droits, en [Python](/?c=langages&s=python&p=python) (un langage de programmation), après avoir créé une socket (définie plus bas) :

```python
import socket                        # bibliothèque standard des sockets

prise = socket.socket()              # une socket TCP
prise.bind(("127.0.0.1", 80))        # réserver le port 80
```

```text
PermissionError: [Errno 13] Permission denied
```

`127.0.0.1` est l'adresse de [bouclage](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#port-localhost-deux-notions-a-connaitre) : la machine s'adresse à elle-même.

## Le quadruplet d'une connexion

Un serveur web n'a qu'un port 443, et pourtant des milliers de clients lui parlent en même temps. Une connexion TCP est identifiée par **quatre** valeurs ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)) : adresse et port de chaque côté.

| Connexion | Adresse source | Port source | Adresse destination | Port destination |
|---|---|---|---|---|
| Onglet 1 | `192.168.1.10` | 50000 | `203.0.113.10` | 443 |
| Onglet 2 | `192.168.1.10` | **50001** | `203.0.113.10` | 443 |
| Autre poste | **`192.168.1.20`** | 50000 | `203.0.113.10` | 443 |

Une seule valeur différente suffit : ce sont trois connexions distinctes. C'est aussi ce qu'utilise la [box avec le NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#la-table-de-traduction), qui remplace l'adresse privée et parfois le port.

## La socket

Une **socket** est le point d'accès au réseau que le système donne à un programme. Le programme y écrit et y lit ; le système s'occupe des paquets. C'est un [descripteur de fichier](/?c=langages&s=c&p=appels-systeme-et-descripteurs), c'est-à-dire un numéro qui désigne une ressource ouverte.

```text
 programme  <--- écrit / lit --->  socket  <--->  système (TCP ou UDP, puis IP)  <--->  réseau
```

| Type de socket | Nom en Python | Transport |
|---|---|---|
| Flux | `SOCK_STREAM` | TCP |
| Datagramme (message séparé) | `SOCK_DGRAM` | UDP |

Un serveur **attache** sa socket à une adresse et un port (`bind`), pour qu'on sache où le joindre. Le cycle complet côté serveur est détaillé dans [Sockets et E/S non bloquante](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante#le-cycle-de-vie-d-une-socket-serveur), et les programmes complets dans [Faire parler deux programmes](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp).

## Lire `ss`

La commande [`ss`](https://man7.org/linux/man-pages/man8/ss.8.html) de Linux liste les sockets de la machine. Elle se tape dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

| Option | Effet |
|---|---|
| `-t` | Sockets TCP |
| `-u` | Sockets UDP |
| `-l` | Seulement celles qui **écoutent** (attendent des demandes) |
| `-a` | Toutes, en écoute ou non |
| `-n` | Afficher les numéros, sans les traduire en noms de service |
| `-p` | Indiquer le programme propriétaire |

Sortie relevée avec un serveur TCP sur le port 8472 et un serveur UDP sur le port 8471, les autres lignes retirées par `grep` (un filtre qui garde les lignes contenant un texte) :

```bash
# -t TCP, -u UDP, -l en écoute, -n en chiffres ; grep garde les ports 8471 à 8479
ss -tuln | grep ':847'
```

```text
udp   UNCONN 0      0          127.0.0.1:8471       0.0.0.0:*
tcp   LISTEN 0      128        127.0.0.1:8472       0.0.0.0:*
```

| Colonne | Exemple | Sens |
|---|---|---|
| Netid | `tcp` | Transport |
| State | `LISTEN` | En écoute (TCP) ; `UNCONN` : sans connexion (UDP) |
| Recv-Q, Send-Q | `0`, `128` | Sur une socket en écoute : connexions en attente, et taille maximale de cette file |
| Local Address:Port | `127.0.0.1:8472` | Adresse et port de ce côté |
| Peer Address:Port | `0.0.0.0:*` | Correspondant : aucun pour le moment |

Avec `-p`, `ss` ajoute le programme et son numéro (le **PID**, identifiant d'un [processus](/?c=langages&s=c&p=processus), un programme en cours d'exécution) :

```text
users:(("python3",pid=1234,fd=3))
```

`1234` est un exemple ; `fd=3` est le descripteur de la socket.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire qu'un port n'a qu'un seul utilisateur à la fois | Des milliers de connexions partagent le port 443 du serveur | Raisonner avec les quatre valeurs |
| `Address already in use` au lancement | Le port est déjà réservé, ou une ancienne connexion traîne | Chercher avec `ss -tlnp`, voir [`TIME-WAIT`](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reinitialisation-et-time-wait) |
| Écouter sur `0.0.0.0` (toutes les adresses) par habitude | Le réseau entier peut joindre le programme | Écouter sur `127.0.0.1` tant qu'on développe |
| Choisir un port inférieur à 1024 pour un essai | Il faut des droits d'administrateur | Prendre un port au-delà |
| Croire qu'un port « ouvert » est sûr | Le programme derrière peut être vulnérable | N'exposer que ce qui est nécessaire ([pare-feu](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld)) |

## Bonnes pratiques

- Rendre le port d'un programme configurable, avec une valeur par défaut hors de la plage système.
- Vérifier avec `ss -tln` ce que la machine écoute vraiment, plutôt que de le supposer.
- Ne pas écrire un port éphémère en dur : il change à chaque exécution.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Port | Numéro de 0 à 65535 qui désigne un programme |
| Plages | 0-1023 système, 1024-49151 utilisateur, 49152-65535 dynamiques |
| Connexion TCP | Quatre valeurs : deux adresses, deux ports |
| Socket | Point d'accès au réseau donné au programme |
| `ss` | Liste les sockets et leur état |
