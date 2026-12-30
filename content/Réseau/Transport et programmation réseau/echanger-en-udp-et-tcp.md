---
order: 4
---

# Faire parler deux programmes

Ce chapitre fait dialoguer deux programmes d'une même machine, d'abord en **UDP** (messages séparés, sans garantie), puis en **TCP** (flux fiable). Les programmes sont écrits en [Python](/?c=langages&s=python&p=python), un langage de programmation, avec son module [`socket`](https://docs.python.org/3/library/socket.html) livré d'origine.

| Élément | Choix |
|---|---|
| Adresse | `127.0.0.1`, la [boucle locale](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#port-localhost-deux-notions-a-connaitre) : rien ne sort de la machine |
| Ports | 8471 (UDP), 8472 (TCP) |
| Lancement | Deux [terminaux](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) : le serveur d'abord, puis le client |

Sur un vrai réseau, seule l'adresse change : le client viserait `203.0.113.10` au lieu de `127.0.0.1`.

## Un datagramme UDP

Un **datagramme** est un message autonome : il part sans connexion préalable ([RFC 768](https://www.rfc-editor.org/rfc/rfc768), un document officiel d'Internet). Son en-tête tient en quatre champs.

```text
 +----------------+------------------+
 |  port source   | port destination |
 +----------------+------------------+
 |    longueur    | somme de contrôle|   puis les données
 +----------------+------------------+
      (chaque champ occupe 16 bits, soit 8 octets au total)
```

La **somme de contrôle** est une valeur calculée qui détecte une altération.

Le serveur, `serveur_udp.py` :

```python
import socket                                   # bibliothèque standard des sockets

with socket.socket(socket.AF_INET,              # AF_INET : adresses IPv4
                   socket.SOCK_DGRAM) as prise: # SOCK_DGRAM : datagrammes, donc UDP
    prise.bind(("127.0.0.1", 8471))             # réserver l'adresse et le port
    prise.settimeout(30)                        # abandonner après 30 secondes de silence
    print("serveur UDP en attente sur 127.0.0.1:8471", flush=True)

    donnees, client = prise.recvfrom(2048)      # un datagramme et l'adresse de l'expéditeur
    print("reçu :", donnees.decode())           # octets reçus, traduits en texte
    prise.sendto(b"bien recu", client)          # répondre à cette adresse
```

Le client, `client_udp.py` :

```python
import socket                                   # bibliothèque standard des sockets

with socket.socket(socket.AF_INET,                 # AF_INET : adresses IPv4
                   socket.SOCK_DGRAM) as prise:    # SOCK_DGRAM : UDP
    prise.settimeout(2)                            # ne pas attendre plus de 2 secondes
    prise.sendto(b"bonjour", ("127.0.0.1", 8471))  # envoyer, sans connexion préalable
    print("mon port :", prise.getsockname()[1])    # port choisi par le système

    donnees, serveur = prise.recvfrom(2048)     # attendre la réponse
    print("réponse :", donnees.decode(), "de", serveur)
```

Commandes :

```bash
python3 serveur_udp.py   # terminal 1
python3 client_udp.py    # terminal 2
```

Sortie du terminal 1 :

```text
serveur UDP en attente sur 127.0.0.1:8471
reçu : bonjour
```

Sortie du terminal 2 (le port change d'une exécution à l'autre) :

```text
mon port : 60844
réponse : bien recu de ('127.0.0.1', 8471)
```

`b"bonjour"` est une suite d'octets, pas un texte : [le réseau ne transporte que des octets](/?c=donnees&s=representation-des-donnees&p=encodage-des-textes). `encode()` et `decode()` font la traduction.

## Un flux TCP

TCP exige d'abord une [connexion](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp). Le serveur obtient ensuite **une socket par client**, distincte de celle qui écoute.

| Étape | Serveur | Client |
|---|---|---|
| 1 | `socket`, `bind`, `listen` | |
| 2 | `accept` (attend) | `connect` |
| 3 | `recv` puis `sendall` | `sendall` puis `recv` |
| 4 | `close` | `close` |

Le serveur, `serveur_tcp.py` :

```python
import socket                                   # bibliothèque standard des sockets

with socket.socket(socket.AF_INET,              # IPv4
                   socket.SOCK_STREAM) as ecoute:  # SOCK_STREAM : flux d'octets, donc TCP
    ecoute.setsockopt(socket.SOL_SOCKET,        # réglage de la socket elle-même :
                      socket.SO_REUSEADDR, 1)   # pouvoir relancer le serveur sans attendre
    ecoute.bind(("127.0.0.1", 8472))            # réserver l'adresse et le port
    ecoute.listen()                             # accepter les demandes de connexion
    ecoute.settimeout(30)                       # abandonner après 30 secondes sans client
    print("serveur TCP en écoute sur 127.0.0.1:8472", flush=True)

    connexion, client = ecoute.accept()         # nouvelle socket, propre à ce client
    with connexion:                             # fermée à la sortie du bloc
        connexion.settimeout(30)                # délai des lectures de cette connexion
        recu = b""                              # tampon : les octets déjà arrivés
        while morceau := connexion.recv(1024):  # b"" signifie : le client a fini d'envoyer
            print("morceau de", len(morceau), "octets")
            recu += morceau                     # accumuler
        print("message complet :", recu.decode())
        connexion.sendall(b"bien recu")         # sendall envoie tout
```

| Notation | Sens |
|---|---|
| `with ... as ecoute` | La socket est fermée automatiquement à la fin du bloc |
| `while morceau := ...` | Ranger le résultat dans `morceau`, et continuer tant qu'il n'est pas vide |
| `recv(1024)` | Lire **au plus** 1024 octets |

Le client, `client_tcp.py` :

```python
import socket                                   # bibliothèque standard des sockets

# create_connection crée la socket TCP et se connecte, avec un délai de 5 secondes
with socket.create_connection(("127.0.0.1", 8472), timeout=5) as prise:
    print("mon port :", prise.getsockname()[1]) # port choisi par le système
    prise.sendall(b"bonjour, ")                 # premier envoi
    prise.sendall(b"serveur")                   # second envoi, même flux
    prise.shutdown(socket.SHUT_WR)              # « j'ai fini d'envoyer »

    reponse = b""                               # tampon de la réponse
    while morceau := prise.recv(1024):          # lire jusqu'à la fermeture par le serveur
        reponse += morceau
    print("réponse :", reponse.decode())
```

Sortie du serveur :

```text
serveur TCP en écoute sur 127.0.0.1:8472
morceau de 16 octets
message complet : bonjour, serveur
```

Sortie du client :

```text
mon port : 45436
réponse : bien recu
```

Le client a fait **deux** envois, le serveur a reçu **un** morceau de 16 octets. `shutdown(SHUT_WR)` envoie le `FIN` : sans lui, le serveur attendrait toujours la suite et le client la réponse.

## Frontières des messages

La différence essentielle entre les deux transports : UDP garde les messages séparés, TCP ne garde que l'**ordre des octets**. Ce programme envoie les mêmes choses des deux façons.

```python
import socket                                    # sockets

adresse = ("127.0.0.1", 8473)

# UDP : deux envois
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as recepteur, \
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as emetteur:
    recepteur.bind(adresse)
    recepteur.settimeout(2)
    emetteur.sendto(b"un", adresse)
    emetteur.sendto(b"deux", adresse)
    print("UDP :", recepteur.recv(1024), recepteur.recv(1024))
    emetteur.sendto(b"abcdefgh", adresse)        # 8 octets
    emetteur.sendto(b"xy", adresse)
    print("tampon trop petit :", recepteur.recv(4), recepteur.recv(4))

# TCP : deux envois
with socket.create_server(adresse) as ecoute, \
        socket.create_connection(adresse, timeout=2) as emetteur:
    recepteur, _ = ecoute.accept()
    with recepteur:
        recepteur.settimeout(2)
        emetteur.sendall(b"un")
        emetteur.sendall(b"deux")
        emetteur.shutdown(socket.SHUT_WR)        # plus rien à envoyer
        recu = b""
        while morceau := recepteur.recv(1024):
            recu += morceau
        print("TCP :", recu)
```

```text
UDP : b'un' b'deux'
tampon trop petit : b'abcd' b'xy'
TCP : b'undeux'
```

| Constat | Explication |
|---|---|
| UDP rend `un` puis `deux` | Un datagramme par lecture |
| `efgh` a disparu | Un datagramme plus grand que le **tampon** (la zone mémoire où `recv` range les octets, ici 4) est tronqué, le reste est jeté ([`recv`](https://man7.org/linux/man-pages/man2/recv.2.html)) |
| TCP rend `undeux` | Aucune frontière : à l'application de la marquer |

Un datagramme a aussi une taille maximale : 65507 octets de données en IPv4 (le paquet fait 65535 au plus, moins 20 d'en-tête IP et 8 d'en-tête UDP). À 65508, Python répond `[Errno 90] Message too long`. Sur un vrai réseau, au-delà du [MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) le paquet est découpé, et la perte d'un morceau perd tout : rester sous cette taille.

### Marquer les messages dans un flux TCP

| Méthode | Principe | Limite |
|---|---|---|
| Séparateur | Terminer chaque message par un caractère, souvent un saut de ligne | Le message ne doit pas le contenir |
| Longueur en tête | Envoyer d'abord la taille, puis le contenu | Il faut borner la taille annoncée |
| Une connexion par message | La fermeture marque la fin | Coûte une ouverture à chaque fois |

La seconde méthode, complète. `socketpair` fournit deux sockets déjà reliées, pratiques pour essayer sans serveur.

```python
import socket                                    # sockets
import struct                                    # convertir un nombre en octets


def envoyer_message(prise, texte):
    """Envoie un texte précédé de sa longueur."""
    donnees = texte.encode()                     # le texte devient des octets
    entete = struct.pack("!I", len(donnees))     # longueur sur 4 octets, ordre réseau
    prise.sendall(entete + donnees)              # en-tête puis contenu


def recevoir_exactement(prise, taille):
    """Lit exactement `taille` octets sur un flux TCP."""
    recu = b""
    while len(recu) < taille:                    # un seul recv peut en donner moins
        morceau = prise.recv(taille - len(recu)) # ne jamais lire au-delà du message
        if not morceau:                          # b"" : connexion fermée trop tôt
            raise ConnectionError("flux coupé avant la fin du message")
        recu += morceau
    return recu


def recevoir_message(prise):
    """Lit un message : d'abord sa longueur, puis son contenu."""
    (longueur,) = struct.unpack("!I", recevoir_exactement(prise, 4))
    if longueur > 1_000_000:                     # borne : la longueur vient de l'autre bout
        raise ValueError("message trop grand")
    return recevoir_exactement(prise, longueur).decode()


a, b = socket.socketpair()                       # deux sockets reliées, pour l'essai
with a, b:
    a.settimeout(2)
    b.settimeout(2)
    envoyer_message(a, "un")                     # deux envois à la suite
    envoyer_message(a, "deux")
    print(recevoir_message(b))                   # deux messages bien séparés
    print(recevoir_message(b))
```

```text
un
deux
```

`"!I"` demande à [`struct`](https://docs.python.org/3/library/struct.html) un entier positif sur 4 octets, dans l'ordre du réseau (l'octet de poids fort, le plus grand, en premier). Ici `socketpair` relie les sockets à l'intérieur de la machine sans passer par TCP ; les trois fonctions s'emploient telles quelles sur une connexion TCP.

## Délais d'attente

Par défaut, `recv` et `accept` attendent **sans limite**. `settimeout` borne l'attente, et une erreur est levée à l'échéance. Voici ce qui arrive quand aucun programme n'écoute le port visé.

```python
import socket                                    # sockets

adresse = ("127.0.0.1", 8476)                    # aucun programme n'écoute ce port

try:
    socket.create_connection(adresse, timeout=2)
except ConnectionRefusedError as erreur:
    print("TCP :", erreur)

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as prise:
    prise.settimeout(1)
    prise.sendto(b"x", adresse)                  # aucune erreur à l'envoi
    try:
        prise.recvfrom(100)
    except TimeoutError as erreur:
        print("UDP :", erreur)

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as prise:
    prise.settimeout(1)
    prise.connect(adresse)                       # fixe le correspondant, sans rien envoyer
    prise.send(b"x")
    try:
        prise.recv(100)
    except ConnectionRefusedError as erreur:
        print("UDP après connect :", erreur)
```

```text
TCP : [Errno 111] Connection refused
UDP : timed out
UDP après connect : [Errno 111] Connection refused
```

| Cas | Pourquoi |
|---|---|
| TCP refusé | La machine répond par un [`RST`](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reinitialisation-et-time-wait) |
| UDP silencieux | L'envoi réussit toujours ; le message [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) « port inaccessible » n'est pas rapporté à une socket sans correspondant |
| UDP après `connect` | La socket a un correspondant fixe : le système lui rapporte l'erreur (constaté sous Linux) |

Avec UDP, rien ne garantit l'arrivée : c'est au programme de renvoyer après un délai, un nombre limité de fois, et de reconnaître une réponse en double (par exemple avec un numéro dans chaque message). Il doit aussi modérer son débit, car UDP n'a aucun [contrôle de congestion](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#controle-de-congestion) ([RFC 8085](https://www.rfc-editor.org/rfc/rfc8085)).

Les serveurs ci-dessus traitent **un seul** client puis s'arrêtent. Pour en servir plusieurs : la [multiplexion](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante#la-multiplexion-d-e-s-surveiller-plusieurs-sockets-a-la-fois), des [threads](/?c=langages&s=c&p=threads) (plusieurs fils d'exécution dans un programme) ou des [processus](/?c=langages&s=c&p=processus) séparés.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Un `recv` = un message | TCP ne garde aucune frontière | Séparateur ou longueur en tête, et boucle de lecture |
| `send` à la place de `sendall` | `send` peut n'envoyer qu'une partie | Utiliser `sendall` |
| Oublier le cas `b""` | La boucle tourne sans fin après la fermeture | Sortir quand `recv` rend une suite vide |
| Aucun délai | Le programme reste bloqué pour toujours | `settimeout` sur chaque socket |
| Faire confiance à une longueur reçue | Un correspondant peut annoncer des milliards d'octets | La borner avant de lire |
| Attendre une réponse UDP sans renvoi | Un datagramme peut se perdre | Délai, puis renvoi limité |
| Envoyer des données sensibles en clair | Ni TCP ni UDP ne chiffrent | Chiffrer avec [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), la couche de chiffrement du web |

## Bonnes pratiques

- Fermer les sockets avec `with`.
- Écrire le protocole avant le code : qui parle en premier, où finit un message, combien de temps attendre.
- Tester avec des messages coupés en plusieurs envois et plus grands que le tampon de lecture.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| UDP | `sendto` / `recvfrom`, un message par lecture, sans garantie |
| TCP | `connect` / `accept`, puis un flux sans frontières |
| Fin d'un flux | `recv` rend une suite vide |
| Toujours | Un délai d'attente et une borne sur les tailles |
