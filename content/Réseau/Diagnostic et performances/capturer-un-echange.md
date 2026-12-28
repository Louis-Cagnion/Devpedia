---
order: 1
---

# Observer un échange avec tcpdump et Wireshark

Un programme dit seulement « connexion impossible ». Une **capture** (copie des paquets qui passent par une carte réseau) montre ce qui est réellement parti et ce qui est revenu. Un **paquet** est un bloc de données muni de ses adresses de départ et d'arrivée ; la **carte réseau** est le composant, filaire ou sans fil, qui relie la machine au réseau.

| Outil | Forme | Usage typique |
|---|---|---|
| [`tcpdump`](https://www.tcpdump.org/manpages/tcpdump.1.html) | Commande de [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) | Sur un serveur, sans écran graphique |
| [Wireshark](https://www.wireshark.org/docs/wsug_html_chunked/) | Fenêtre avec menus | Explorer une capture paquet par paquet |

Les deux lisent le même format de fichier, **pcap** (un fichier de capture, extension `.pcap`). On peut donc capturer avec l'un et lire avec l'autre.

## Capturer

Capturer demande des droits particuliers, car on voit alors passer les données d'autres programmes. Sans eux, sous Linux :

```bash
# -i lo : écouter l'interface de bouclage (la machine qui se parle à elle-même)
# -c 1  : s'arrêter après un paquet
tcpdump -i lo -c 1
```

```text
tcpdump: lo: You don't have permission to perform this capture on that device
(socket: Operation not permitted)
```

Une **interface** est un point d'entrée réseau de la machine : `lo` est la boucle locale (`127.0.0.1`), `eth0` un nom courant de carte filaire.

Avec les droits d'administrateur (`sudo`, qui exécute une commande en tant qu'administrateur), les commandes suivantes sont **non rejouées** ici.

```bash
# lister les interfaces sur lesquelles on peut capturer
sudo tcpdump -D

# afficher en direct les paquets du port 8495 sur la boucle locale
# -n : garder les adresses et les ports en chiffres, sans les traduire en noms
sudo tcpdump -i lo -n port 8495

# enregistrer 100 paquets dans un fichier, pour les lire plus tard
sudo tcpdump -i eth0 -c 100 -w capture.pcap

# relire le fichier (aucun droit particulier si le fichier vous appartient)
tcpdump -n -r capture.pcap
```

| Option | Effet ([manuel](https://man7.org/linux/man-pages/man8/tcpdump.8.html)) |
|---|---|
| `-i` | Choisir l'interface |
| `-n` | Ne pas traduire les adresses et ports en noms |
| `-c` | S'arrêter après ce nombre de paquets |
| `-w` | Écrire les paquets dans un fichier |
| `-r` | Lire un fichier au lieu d'écouter le réseau |
| `-v` | Afficher plus de détails ([TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl), longueur, vérifications) |
| `-e` | Ajouter l'en-tête de la [trame](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#la-trame-champ-par-champ) (adresses MAC) |
| `-A` | Afficher le contenu des paquets en texte |

Une **adresse MAC** est l'identifiant d'une carte réseau sur le réseau local. Un **en-tête** est la partie d'un paquet qui précède les données et dit à qui elles vont.

Dans Wireshark, on choisit une interface dans la liste d'accueil pour démarrer la capture. Sous Linux, la capture passe par un petit programme séparé, `dumpcap`, à qui l'on donne les droits ; ne lancez pas toute l'interface graphique en administrateur ([droits de capture](https://wiki.wireshark.org/CaptureSetup/CapturePrivileges)).

## Filtres

Une machine échange sans arrêt. Un **filtre** ne garde que les paquets qui répondent à une condition. tcpdump et Wireshark n'emploient pas la même écriture.

| Sens du filtre | `tcpdump` ([syntaxe](https://www.tcpdump.org/manpages/pcap-filter.7.html)) | Affichage Wireshark ([syntaxe](https://www.wireshark.org/docs/wsug_html_chunked/ChWorkBuildDisplayFilterSection.html)) |
|---|---|---|
| Une adresse | `host 192.168.1.1` | `ip.addr == 192.168.1.1` |
| Un port TCP | `tcp port 80` | `tcp.port == 80` |
| Le DNS | `udp port 53` | `dns` |
| Les demandes de connexion | `tcp[tcpflags] & tcp-syn != 0` | `tcp.flags.syn == 1` |
| Deux conditions | `host 192.168.1.1 and udp` | `ip.addr == 192.168.1.1 and dns` |

**TCP** est le transport qui ouvre une connexion et renvoie ce qui se perd ; **UDP** envoie des messages sans garantie ; le **DNS** traduit un nom en adresse. `tcp-syn` désigne le drapeau `SYN` (une case de l'en-tête qui demande l'ouverture d'une [connexion TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#trois-echanges)).

Wireshark a aussi un [**filtre de capture**](https://www.wireshark.org/docs/wsug_html_chunked/ChCapCaptureFilterSection.html), posé avant de capturer, qui utilise la syntaxe de `tcpdump`. Le **filtre d'affichage** du tableau, lui, masque des paquets déjà enregistrés sans les supprimer.

## Lire un échange local

Sans droits d'administrateur, on peut s'entraîner sur un fichier fabriqué. Le programme [Python](/?c=langages&s=python&p=python) (un langage de programmation) ci-dessous écrit `echange.pcap` : un faux échange du fil rouge, avec la demande du nom, puis une page demandée en **HTTP** (le protocole des pages web), sur le port 80 et donc en clair. Ce n'est **pas** une capture : les adresses sont des valeurs de documentation.

```python
import socket
import struct

CLIENT, BOX, SERVEUR = "192.168.1.10", "192.168.1.1", "203.0.113.10"
MAC_CLIENT, MAC_BOX = "00005e005310", "00005e005301"
SYN, ACK, PSH, FIN = 0x02, 0x10, 0x08, 0x01      # les drapeaux TCP

def ip(src, dst, protocole, contenu):
    """Entoure le contenu d'un en-tête IPv4 puis d'un en-tête Ethernet."""
    # struct.pack range des nombres en octets (un octet = 8 bits) ; TTL = 64
    entete = struct.pack("!BBHHHBBH4s4s", 0x45, 0, 20 + len(contenu), 0, 0, 64,
                         protocole, 0, socket.inet_aton(src), socket.inet_aton(dst))
    # la trame va de la machine vers la box, ou de la box vers la machine
    macs = MAC_BOX + MAC_CLIENT if src == CLIENT else MAC_CLIENT + MAC_BOX
    return bytes.fromhex(macs + "0800") + entete + contenu

def udp(src, ps, dst, pd, donnees):
    """Un datagramme UDP (un message) de src:ps vers dst:pd."""
    entete = struct.pack("!HHHH", ps, pd, 8 + len(donnees), 0)
    return ip(src, dst, 17, entete + donnees)

def tcp(src, ps, dst, pd, seq, ack, drapeaux, donnees=b""):
    """Un segment TCP ; la somme de contrôle (anti-erreur) reste à zéro."""
    entete = struct.pack("!HHIIBBHHH", ps, pd, seq, ack, 5 << 4, drapeaux, 64240, 0, 0)
    return ip(src, dst, 6, entete + donnees)

nom = b"\x03www\x07exemple\x04test\x00"
question = nom + struct.pack("!HH", 1, 1)                  # type A, classe Internet
demande = struct.pack("!6H", 4242, 0x0100, 1, 0, 0, 0) + question
reponse = struct.pack("!6H", 4242, 0x8180, 1, 1, 0, 0) + question
reponse += struct.pack("!HHHIH", 0xC00C, 1, 1, 300, 4) + socket.inet_aton(SERVEUR)
get = b"GET / HTTP/1.1\r\nHost: www.exemple.test\r\n\r\n"
ok = b"HTTP/1.1 200 OK\r\nContent-Length: 7\r\n\r\nbonjour"

c, s = (CLIENT, 50000, SERVEUR, 80), (SERVEUR, 80, CLIENT, 50000)
fin_get, fin_ok = 1 + len(get), 1 + len(ok)

# chaque couple : (instant en millisecondes, trame)
echange = [
    (0, udp(CLIENT, 53124, BOX, 53, demande)),
    (3, udp(BOX, 53, CLIENT, 53124, reponse)),
    (4, tcp(*c, 0, 0, SYN)),
    (24, tcp(*s, 0, 1, SYN | ACK)),
    (24, tcp(*c, 1, 1, ACK)),
    (25, tcp(*c, 1, 1, PSH | ACK, get)),
    (45, tcp(*s, 1, fin_get, ACK)),
    (47, tcp(*s, 1, fin_get, PSH | ACK, ok)),
    (47, tcp(*c, fin_get, fin_ok, ACK)),
    (48, tcp(*c, fin_get, fin_ok, FIN | ACK)),
    (68, tcp(*s, fin_ok, fin_get + 1, FIN | ACK)),
    (68, tcp(*c, fin_get + 1, fin_ok + 1, ACK)),
]

with open("echange.pcap", "wb") as fichier:
    # en-tête du format pcap ; le dernier nombre, 1, signifie « Ethernet »
    fichier.write(struct.pack("<IHHiIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1))
    for instant, trame in echange:
        taille = len(trame)
        fichier.write(struct.pack("<IIII", 1, instant * 1000, taille, taille) + trame)
```

Enregistrez-le sous le nom `fabriquer.py`, puis :

```bash
# fabriquer le fichier echange.pcap
python3 fabriquer.py

# -n : chiffres ; -r : lire le fichier ; -ttttt : temps écoulé depuis le premier paquet
tcpdump -n -r echange.pcap -ttttt
```

```text
reading from file echange.pcap, link-type EN10MB (Ethernet), snapshot length 65535
 00:00:00.000000 IP 192.168.1.10.53124 > 192.168.1.1.53: 4242+ A? www.exemple.test. (34)
 00:00:00.003000 IP 192.168.1.1.53 > 192.168.1.10.53124: 4242 1/0/0 A 203.0.113.10 (50)
 00:00:00.004000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [S], seq 0, win 64240, length 0
 00:00:00.024000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [S.], seq 0, ack 1, win 64240, length 0
 00:00:00.024000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 1, win 64240, length 0
 00:00:00.025000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [P.], seq 1:43, ack 1, win 64240, length 42: HTTP: GET / HTTP/1.1
 00:00:00.045000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [.], ack 43, win 64240, length 0
 00:00:00.047000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [P.], seq 1:46, ack 43, win 64240, length 45: HTTP: HTTP/1.1 200 OK
 00:00:00.047000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 46, win 64240, length 0
 00:00:00.048000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [F.], seq 43, ack 46, win 64240, length 0
 00:00:00.068000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [F.], seq 46, ack 44, win 64240, length 0
 00:00:00.068000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 47, win 64240, length 0
```

Chaque ligne suit le même modèle.

```text
 heure        IP  source.port     >  destination.port : détails
 00:00:00.004 IP 192.168.1.10.50000 > 203.0.113.10.80 : Flags [S], seq 0, ...
                 \__________/ \___/   \__________/ \_/
                   adresse    port      adresse    port
```

| Morceau | Sens |
|---|---|
| `4242+ A?` | Question DNS numéro 4242 ; `+` demande de chercher la réponse complète ; `A?` demande l'adresse IPv4 |
| `1/0/0` | 1 réponse, 0 serveur faisant autorité, 0 information en plus |
| `[S]`, `[S.]`, `[.]` | `SYN`, `SYN` avec accusé de réception (`ACK`, noté `.`), accusé seul |
| `[P.]`, `[F.]` | Données à transmettre tout de suite (`PSH`), fin de l'envoi (`FIN`), avec accusé |
| `seq 1:43` | Octets 1 à 42 de l'envoi ([numéros de séquence](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#numeros-de-sequence)) |
| `ack 43` | « J'ai tout reçu jusqu'à 42, envoie le 43 » |
| `win 64240` | Place disponible chez l'expéditeur pour recevoir, en octets |
| `length 42` | Nombre d'octets de données |

Par défaut, `seq` et `ack` sont comptés à partir du début de la connexion et non avec les vraies valeurs ; `-S` affiche les vraies.

Trois lectures immédiates sur ce fichier :

| Observation | Ce qu'elle dit |
|---|---|
| `[S]`, `[S.]`, `[.]` | La connexion est ouverte |
| 20 ms entre `[S]` et `[S.]` | Temps d'aller-retour jusqu'au serveur |
| `HTTP: HTTP/1.1 200 OK` | Le serveur a accepté la demande |

Et ce qu'on verrait si cela échouait :

| Ce qu'on voit | Lecture probable |
|---|---|
| Le `[S]` se répète sans réponse | Paquet perdu, machine éteinte ou filtre muet ([renvois](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#quand-la-demande-reste-sans-reponse)) |
| `[S]` puis `[R.]` | Connexion refusée : `R` (`RST`, réinitialisation), aucun programme sur le port |
| La question DNS sans réponse | Le serveur de noms est injoignable |
| La connexion s'ouvre, la demande part, rien ne revient | La panne est du côté de l'application |

Pour ne garder qu'une partie, on ajoute un filtre à la fin de la commande :

```bash
# seulement les paquets qui portent SYN (les deux premiers de la connexion)
tcpdump -n -r echange.pcap -t 'tcp[tcpflags] & tcp-syn != 0'
```

```text
reading from file echange.pcap, link-type EN10MB (Ethernet), snapshot length 65535
IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [S], seq 0, win 64240, length 0
IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [S.], seq 0, ack 1, win 64240, length 0
```

Et `-A` montre le texte transporté :

```bash
# vers le port 80, paquets d'au moins 90 octets (ceux qui portent la demande)
tcpdump -n -r echange.pcap -t -A 'dst port 80 and greater 90'
```

```text
reading from file echange.pcap, link-type EN10MB (Ethernet), snapshot length 65535
IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [P.], seq 1:43, ack 1, win 64240, length 42: HTTP: GET / HTTP/1.1
E..R....@......
..q
.P.P........P.......GET / HTTP/1.1
Host: www.exemple.test
```

Les premières lignes illisibles sont les octets des en-têtes, affichés comme du texte. Ensuite vient la demande.

Avec Wireshark, ouvrez `echange.pcap` : chaque ligne devient cliquable et détaillée couche par couche. Le menu `Analyze` puis [`Follow`](https://www.wireshark.org/docs/wsug_html_chunked/ChAdvFollowStreamSection.html) rassemble les données d'une connexion dans l'ordre (**non rejoué** : Wireshark n'est pas installé sur la machine de rédaction).

Sur le port 443, le même échange serait chiffré par [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) : on verrait les adresses, les ports et les tailles, mais pas la page demandée.

## Vie privée et autorisation

Une capture contient ce que les gens envoient : noms des sites demandés, et, en clair, mots de passe ou messages. C'est un fichier sensible.

| Règle | Pourquoi |
|---|---|
| Capturer seulement ses machines, ou avec une autorisation écrite | Écouter le réseau d'autrui sans accord n'est pas un test ([cadre légal](/?c=securite&s=cybersecurite&p=signaler-une-faille-trouvee)) |
| Filtrer dès la capture (`host`, `port`) | On ne garde pas ce dont on n'a pas besoin |
| Ne jamais publier un `.pcap` brut | Il peut contenir des identifiants et des adresses privées |
| Supprimer le fichier après le diagnostic | Une copie oubliée reste une [donnée personnelle](/?c=securite&s=cybersecurite&p=donnees-personnelles-dans-les-journaux) à protéger |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Capturer sur la mauvaise interface | Aucun paquet, on conclut à tort que rien ne part | Vérifier la route avec [`ip route get`](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#lire-ip-route) |
| Chercher un échange local sur `eth0` | Les échanges avec `127.0.0.1` passent par `lo` | `-i lo` |
| Capturer sans filtre sur un serveur chargé | Fichier énorme, difficile à lire | Filtre et `-c` |
| Croire voir le contenu d'une page HTTPS | Il est chiffré | Regarder côté application (journaux, outils du navigateur) |
| Lancer toute l'interface Wireshark avec `sudo` | Un programme complexe reçoit tous les droits | Donner les droits à `dumpcap` seul |

## Bonnes pratiques

- Noter l'heure et le filtre avec chaque capture.
- Capturer des deux côtés (client et serveur) quand on le peut : on voit où le paquet disparaît.
- S'entraîner sur la boucle locale avec son propre serveur.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Capture | Copie des paquets, au format pcap |
| Droits | Nécessaires pour capturer, pas pour lire un fichier |
| Ligne de tcpdump | Source, destination, drapeaux, numéros, taille |
| Filtres | Deux syntaxes : tcpdump et affichage Wireshark |
| Prudence | Autorisation, filtre, suppression |
