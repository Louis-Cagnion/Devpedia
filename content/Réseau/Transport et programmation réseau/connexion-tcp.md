---
order: 2
---

# Ouvrir et fermer une connexion TCP

**TCP** (*Transmission Control Protocol*) est le transport fiable d'Internet ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), un document officiel). Avant le moindre octet utile, les deux côtés se mettent d'accord ; à la fin, chacun annonce qu'il a terminé. Ce chapitre suit la connexion entre le client `192.168.1.10` et le serveur `203.0.113.10`, port 443.

## Trois échanges

TCP découpe les données en **segments** : des blocs précédés d'un [en-tête](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#l-encapsulation-sur-le-fil-rouge) (les informations de contrôle). L'en-tête contient des **drapeaux**, des cases à 0 ou 1.

| Drapeau | Sens |
|---|---|
| `SYN` | *Synchronize* : ouvrir, en annonçant son numéro de départ |
| `ACK` | *Acknowledgment* : accuser réception |
| `FIN` | Plus rien à envoyer de ce côté |
| `RST` | *Reset* : abandonner immédiatement |

Chaque octet envoyé a un **numéro de séquence**. Chaque côté choisit un numéro de départ et le communique à l'autre : c'est le rôle de l'ouverture, appelée **poignée de main en trois temps** (*three-way handshake*).

```text
 client 192.168.1.10                             serveur 203.0.113.10:443
   SYN-SENT     ----- SYN, seq=100 --------------->   (en écoute : LISTEN)
                <---- SYN+ACK, seq=300, ack=101 ---   SYN-RECEIVED
   ESTABLISHED  ----- ACK, seq=101, ack=301 ------>   ESTABLISHED
```

Les numéros 100 et 300 sont ceux de l'exemple de la RFC 9293 ; en réalité ils sont choisis de façon imprévisible. `ack=101` signifie « j'attends maintenant l'octet 101 » : le `SYN` compte pour un numéro.

| Temps | Message | Ce que sait celui qui le reçoit |
|---|---|---|
| 1 | `SYN` | Le serveur connaît le numéro de départ du client |
| 2 | `SYN+ACK` | Le client sait que le serveur l'a entendu, et connaît son numéro |
| 3 | `ACK` | Le serveur sait que le client l'a entendu |

Il faut trois messages pour que **chacun** soit sûr que son numéro est reçu. Ce mécanisme évite aussi qu'un vieux `SYN` égaré n'ouvre une connexion à tort.

## Fermeture

Chaque sens se ferme **séparément** : un côté peut avoir fini d'envoyer tout en continuant de recevoir.

```text
 côté qui ferme en premier                              autre côté
   FIN-WAIT-1   ----- FIN ----------------------------->
                <---- ACK ------------------------------   CLOSE-WAIT
   FIN-WAIT-2        (l'autre côté peut encore envoyer des données)
                <---- FIN ------------------------------   LAST-ACK
   TIME-WAIT    ----- ACK ----------------------------->   fermé
```

Le côté qui ferme en premier est dit **actif**, l'autre **passif**. L'`ACK` et le `FIN` du côté passif peuvent voyager dans le même segment.

## Les états

À tout moment, chaque extrémité est dans un **état** ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)).

| État | Signification |
|---|---|
| `LISTEN` | Serveur en attente d'une demande |
| `SYN-SENT` | Demande envoyée, pas encore de réponse |
| `SYN-RECEIVED` | Demande reçue, réponse envoyée, `ACK` attendu |
| `ESTABLISHED` | Connexion ouverte, les données circulent |
| `FIN-WAIT-1` | On a envoyé `FIN`, pas encore d'accusé |
| `FIN-WAIT-2` | Notre `FIN` est accusé, on attend celui de l'autre |
| `CLOSE-WAIT` | L'autre a fermé ; **notre programme** n'a pas encore fermé |
| `CLOSING` | Les deux ont fermé en même temps |
| `LAST-ACK` | On attend l'accusé de notre `FIN` |
| `TIME-WAIT` | On patiente avant d'oublier la connexion |
| `CLOSED` | Plus de connexion |

On peut les observer sur sa propre machine. Ce programme [Python](/?c=langages&s=python&p=python) ouvre une connexion avec lui-même, sur `127.0.0.1` (la machine s'adresse à elle-même), et affiche la sortie de [`ss`](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#lire-ss) à chaque étape.

```python
import socket                                    # sockets
import subprocess                                # lancer une autre commande
import time                                      # attendre

adresse = ("127.0.0.1", 8474)


def montrer(titre):
    """Affiche les lignes de `ss` qui concernent le port 8474."""
    time.sleep(0.2)                              # laisser les segments arriver
    print("#", titre, flush=True)
    subprocess.run("ss -tan | grep :8474", shell=True)


ecoute = socket.create_server(adresse)           # socket, bind et listen en un appel
client = socket.create_connection(adresse, timeout=2)
serveur, _ = ecoute.accept()
montrer("connexion ouverte")
client.close()                                   # le client ferme le premier
montrer("le client a fermé")
serveur.close()                                  # le serveur ferme à son tour
montrer("les deux ont fermé")
ecoute.close()
```

Sortie (colonnes resserrées ; le port `52878` du client est choisi par le système et change à chaque fois) :

```text
# connexion ouverte
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
ESTAB      0  0    127.0.0.1:52878   127.0.0.1:8474
ESTAB      0  0    127.0.0.1:8474    127.0.0.1:52878
# le client a fermé
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
FIN-WAIT-2 0  0    127.0.0.1:52878   127.0.0.1:8474
CLOSE-WAIT 1  0    127.0.0.1:8474    127.0.0.1:52878
# les deux ont fermé
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
TIME-WAIT  0  0    127.0.0.1:52878   127.0.0.1:8474
```

`ss` écrit `ESTAB` pour `ESTABLISHED`. Une connexion entre deux programmes de la même machine apparaît deux fois, une par extrémité.

## Quand la demande reste sans réponse

Si le `SYN` n'obtient rien (machine éteinte, filtre qui jette en silence, file d'attente pleine), le client le **renvoie**, à intervalles de plus en plus longs, puis abandonne. Ce programme remplit la file d'un serveur qui n'accepte rien, puis observe une seconde demande.

```python
import socket                                    # sockets
import subprocess                                # lancer une autre commande
import time                                      # attendre

adresse = ("127.0.0.1", 8477)

ecoute = socket.create_server(adresse, backlog=0)  # file d'attente réduite au minimum
premier = socket.create_connection(adresse, timeout=2)  # remplit la file
second = socket.socket()
second.setblocking(False)                        # ne pas attendre le résultat
second.connect_ex(adresse)                       # demande de connexion restée sans réponse
for pause in (0.5, 3, 4):                        # observer à 0,5 puis 3,5 puis 7,5 secondes
    time.sleep(pause)
    subprocess.run("ss -tano | grep SYN-SENT | grep :8477", shell=True)
second.close()
premier.close()
ecoute.close()
```

```text
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,494ms,0)
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,552ms,3)
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,3.636ms,6)
```

`-o` ajoute le **minuteur** : `(on, temps restant, nombre de renvois)`. Le point de `3.636ms` sépare ici les secondes des millisecondes, soit environ 3,6 secondes. Le compteur de renvois passe de 0 à 3 puis 6. Linux commence par quelques renvois à intervalle fixe (réglage `tcp_syn_linear_timeouts`), puis double l'attente ; par défaut il renvoie 6 fois en plus de ces 4, et abandonne après 131 secondes (réglage `tcp_syn_retries`, [documentation du noyau](https://docs.kernel.org/networking/ip-sysctl.html)).

Un programme ne doit donc jamais attendre une connexion sans **délai** (voir [les délais d'attente](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#delais-d-attente)).

## Réinitialisation et `TIME-WAIT`

### `RST`

Un segment `RST` coupe la connexion sans cérémonie.

| Situation | Ce que voit le programme |
|---|---|
| Aucun programme n'écoute le port demandé : la machine répond `RST` | `Connection refused` |
| L'autre côté abandonne une connexion ouverte | `Connection reset by peer` |

La différence avec une absence de réponse est nette : `refused` arrive immédiatement, le silence se termine par un délai dépassé.

### `TIME-WAIT`

Le côté qui ferme en premier reste en `TIME-WAIT`, pour deux raisons.

| Raison | Détail |
|---|---|
| Le dernier `ACK` peut se perdre | L'autre côté renvoie alors son `FIN` ; il faut pouvoir répondre |
| Des segments en retard peuvent circuler | Ils ne doivent pas être pris pour ceux d'une nouvelle connexion |

La RFC 9293 fixe la durée à deux fois la **MSL** (*Maximum Segment Lifetime*, durée de vie maximale d'un segment sur le réseau), qu'elle prend égale à 2 minutes. Sur la machine Linux utilisée ici, le minuteur part de 60 secondes :

```bash
# -o : afficher les minuteurs ; à lancer juste après une connexion fermée
ss -tano | grep 127.0.0.1:8478
```

```text
TIME-WAIT 0  0  127.0.0.1:8478  127.0.0.1:42748  timer:(timewait,59sec,0)
```

Conséquence pratique : relancer un serveur juste après l'avoir arrêté peut échouer. Le réglage `SO_REUSEADDR` de la socket l'autorise. Sous Linux, il doit être activé sur l'ancienne socket **et** sur la nouvelle. Le programme ci-dessous le montre.

```python
import socket                                    # sockets

adresse = ("127.0.0.1", 8478)

ecoute = socket.create_server(adresse)           # active SO_REUSEADDR sous Linux
client = socket.create_connection(adresse, timeout=2)
serveur, _ = ecoute.accept()
serveur.close()                                  # le serveur ferme le premier
client.recv(10)                                  # le client constate la fin, puis ferme
client.close()
ecoute.close()

sans = socket.socket()                           # relance sans le réglage
try:
    sans.bind(adresse)
except OSError as erreur:
    print("sans SO_REUSEADDR :", erreur)
sans.close()

with socket.create_server(adresse):              # relance avec le réglage
    print("avec SO_REUSEADDR : port repris")
```

```text
sans SO_REUSEADDR : [Errno 98] Address already in use
avec SO_REUSEADDR : port repris
```

`create_server` est une fonction de la [bibliothèque standard de Python](https://docs.python.org/3/library/socket.html#socket.create_server) : elle active elle-même `SO_REUSEADDR` sur Linux.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Des `CLOSE-WAIT` qui s'accumulent | Le programme n'appelle pas `close` après le départ de l'autre | Fermer la socket dès que la lecture signale la fin (bloc `with`) |
| Prendre `TIME-WAIT` pour une panne | C'est l'état normal du côté qui a fermé le premier | Laisser faire, et activer `SO_REUSEADDR` sur un serveur |
| Confondre « refusé » et « pas de réponse » | `RST` immédiat contre silence | Lire le message exact avant de diagnostiquer |
| Attendre une connexion sans limite | Le système insiste plus de deux minutes | Toujours poser un délai |
| Ouvrir une connexion par petit message | Chaque ouverture coûte un aller-retour avant les données | Réutiliser la connexion |

## Bonnes pratiques

- Fermer chaque socket dans un bloc `with` (ou l'équivalent du langage).
- Laisser le client fermer en premier quand le protocole le permet : le `TIME-WAIT` reste chez lui.
- Surveiller le nombre de `CLOSE-WAIT` d'un serveur : sa hausse signale un oubli de fermeture.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Ouverture | `SYN`, `SYN+ACK`, `ACK` |
| Fermeture | Un `FIN` et un `ACK` par sens |
| `CLOSE-WAIT` | À notre programme de fermer |
| `TIME-WAIT` | Attente volontaire du côté actif |
| `RST` | Coupure immédiate, port fermé compris |
