---
order: 3
---

# Accusés, retransmissions et débit de TCP

[IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) peut perdre, dupliquer ou mélanger les paquets. **TCP** (le transport fiable) répare tout cela, sans que le programme s'en aperçoive, et règle en plus la vitesse d'envoi. Ce chapitre part d'une [connexion déjà ouverte](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp).

## Numéros de séquence

Chaque **octet** (8 bits) du flux a un numéro. Un **segment** (bloc TCP) annonce le numéro de son premier octet ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), un document officiel d'Internet). Le destinataire remet les blocs dans l'ordre et élimine les doublons.

```text
 flux à envoyer :  octets 101 ............................................ 3100
                   [ segment seq=101 ][ segment seq=1101 ][ segment seq=2101 ]
                        1000 octets        1000 octets         1000 octets
```

La taille maximale des données d'un segment est le **MSS** (*Maximum Segment Size*) : 1460 octets sur un réseau [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) en IPv4 (voir [le MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation), la taille maximale d'un paquet). Les exemples ci-dessous prennent 1000 pour simplifier.

## Accusés

Le destinataire renvoie un **accusé de réception** (`ACK`) : le numéro du **prochain octet attendu**. Il est **cumulatif** : `ack=2101` veut dire « j'ai tout jusqu'à 2100 ».

```text
 émetteur                                   récepteur
   seq=101   (1000 octets)  ------------->
   seq=1101  (1000 octets)  ------------->
                            <-------------  ack=2101
```

| Mécanisme | Ce qu'il fait |
|---|---|
| Accusé différé | Le récepteur n'accuse pas chaque segment : au moins un sur deux pleins, et dans les 500 ms ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)) |
| Accusé sélectif (**SACK**) | Il signale en plus les blocs reçus après un trou ([RFC 2018](https://www.rfc-editor.org/rfc/rfc2018)) |

Sans SACK, l'émetteur n'apprend qu'une perte par aller-retour. Avec, il ne renvoie que ce qui manque.

## Retransmission

L'émetteur garde une copie de tout ce qui n'est pas accusé. Il la renvoie dans deux cas.

### Le minuteur expire

Le **RTT** (*Round-Trip Time*) est le temps d'un aller-retour. TCP le mesure en permanence, en lisse la valeur et sa variation, et en tire le **RTO** (*Retransmission TimeOut*), le délai au-delà duquel un segment est jugé perdu ([RFC 6298](https://www.rfc-editor.org/rfc/rfc6298)).

| Règle de la RFC 6298 | Détail |
|---|---|
| Avant toute mesure | RTO de 1 seconde |
| Après mesure | RTO = RTT lissé + 4 fois la variation |
| Minimum conseillé | 1 seconde (Linux descend plus bas : environ 0,2 s observé ci-dessous) |
| Chaque expiration | Le RTO **double** |
| Mesure | Jamais sur un segment retransmis : on ignore à quelle copie répond l'accusé (algorithme de Karn) |

Linux abandonne une connexion ouverte après 15 retransmissions non accusées (réglage `tcp_retries2`, [documentation du noyau](https://docs.kernel.org/networking/ip-sysctl.html), le noyau étant le cœur du système), soit au moins 924 secondes.

### Trois accusés identiques

Si un segment se perd mais que les suivants arrivent, le récepteur répète le même accusé à chacun. Au **troisième accusé dupliqué**, l'émetteur renvoie sans attendre le minuteur : c'est la **retransmission rapide** (*fast retransmit*, [RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)).

```text
 seq=101   ---->                    <---- ack=1101
 seq=1101  ----X  (perdu)
 seq=2101  ---->                    <---- ack=1101   (dupliqué 1)
 seq=3101  ---->                    <---- ack=1101   (dupliqué 2)
 seq=4101  ---->                    <---- ack=1101   (dupliqué 3)
 seq=1101  ----> (renvoyé)          <---- ack=5101
```

## Contrôle de flux

Il protège le **récepteur** : un expéditeur rapide ne doit pas déborder un programme qui lit lentement. Chaque accusé annonce une **fenêtre** (*window*) : le nombre d'octets que le récepteur accepte encore.

| Élément | Valeur |
|---|---|
| Champ fenêtre | 16 bits, donc 65535 au plus |
| Option d'agrandissement (*window scale*) | Multiplie par 2 puissance n, n de 0 à 14, soit environ 1 Gio (environ un milliard d'octets) au plus ([RFC 7323](https://www.rfc-editor.org/rfc/rfc7323)) |
| Fenêtre à 0 | L'émetteur s'arrête, puis envoie des **sondes** périodiques pour savoir quand elle se rouvre |

On peut le voir : ce programme [Python](/?c=langages&s=python&p=python) envoie sans que personne ne lise.

```python
import socket                                    # sockets
import subprocess                                # lancer une autre commande
import time                                      # attendre

adresse = ("127.0.0.1", 8475)

ecoute = socket.create_server(adresse)
emetteur = socket.create_connection(adresse, timeout=2)
recepteur, _ = ecoute.accept()                   # ce côté ne lit rien
emetteur.setblocking(False)                      # send échoue au lieu d'attendre

accepte = 0
try:
    while True:
        accepte += emetteur.send(b"x" * 65536)   # remplir tant que c'est accepté
except BlockingIOError:                          # plus de place
    print("accepté avant blocage :", accepte, "octets", flush=True)
time.sleep(1)
subprocess.run("ss -tano | grep :8475 | grep ESTAB", shell=True)

recepteur.settimeout(1)
lu = 0
try:
    while True:
        lu += len(recepteur.recv(65536))         # le récepteur se met enfin à lire
except TimeoutError:                             # plus rien pendant 1 seconde
    print("lu :", lu, "octets", flush=True)
emetteur.close()
recepteur.close()
ecoute.close()
```

Sortie sur la machine Linux d'essai (les tailles dépendent des réglages du système) :

```text
accepté avant blocage : 2612608 octets
ESTAB 0  2485440  127.0.0.1:51740  127.0.0.1:8475  timer:(persist,693ms,1)
ESTAB 127168  0   127.0.0.1:8475   127.0.0.1:51740
lu : 2612608 octets
```

| Morceau | Sens |
|---|---|
| `2485440` (2e colonne, Send-Q) | Octets que l'émetteur garde encore : envoyés ou non, pas accusés |
| `127168` (Recv-Q) | Octets arrivés chez le récepteur, pas encore lus |
| `persist` | Minuteur des sondes de fenêtre nulle |
| `lu` égal à `accepté` | Rien n'a été perdu : l'envoi a seulement été freiné |

## Contrôle de congestion

Il protège le **réseau** : des routeurs surchargés jettent des paquets. L'émetteur tient une seconde limite, la **fenêtre de congestion** (`cwnd`, *congestion window*), qu'il ajuste selon les pertes. Il n'envoie jamais plus que le plus petit des deux : fenêtre du récepteur et `cwnd` ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)).

| Phase | Quand | Évolution de `cwnd` |
|---|---|---|
| Démarrage lent (*slow start*) | Au début, sous le seuil `ssthresh` | Grandit d'un segment au plus par accusé : environ le double à chaque aller-retour |
| Évitement de congestion | Au-dessus du seuil | Grandit d'environ un segment par aller-retour |
| Trois accusés dupliqués | Perte isolée probable | Le seuil devient la moitié des données en route, `cwnd` repart de là |
| Minuteur expiré | Perte grave | `cwnd` retombe à 1 segment, puis démarrage lent |

```text
 cwnd
  |                  perte (3 accusés dupliqués)
  |                 /|          /|
  |               /  |        /  |
  |          ___/    |______/    |______
  |        /
  |      /  démarrage lent puis évitement
  |    /
  +------------------------------------------------> temps
```

Ce schéma est le modèle classique, dit **Reno**. L'algorithme réel est remplaçable ; Linux utilise par défaut **CUBIC** ([RFC 9438](https://www.rfc-editor.org/rfc/rfc9438)), qui fait croître la fenêtre selon une courbe en cube (le temps écoulé à la puissance 3 : t × t × t) à partir du dernier recul. La fenêtre de départ standard est de 2 à 4 segments ; la [RFC 6928](https://www.rfc-editor.org/rfc/rfc6928), expérimentale, propose 10.

## Lire les mesures de TCP

`ss` affiche ces valeurs pour chaque connexion. Ce programme envoie 100 000 octets puis regarde.

```python
import socket                                    # sockets
import subprocess                                # lancer une autre commande
import time                                      # attendre

adresse = ("127.0.0.1", 8473)

ecoute = socket.create_server(adresse)
emetteur = socket.create_connection(adresse, timeout=2)
recepteur, _ = ecoute.accept()
emetteur.sendall(b"x" * 100000)                  # envoyer 100 000 octets
time.sleep(0.3)
recepteur.recv(65536)                            # n'en lire qu'une partie
# -t : TCP ; -n : nombres ; -i : détails internes de TCP
subprocess.run("ss -tni dport = :8473", shell=True)
emetteur.close()
recepteur.close()
ecoute.close()
```

`dport = :8473` ne garde que les connexions dont le port de destination est 8473. Extrait de la sortie (la ligne de détails est longue) :

```text
cubic wscale:7,7 rto:206 rtt:5.12/10.174 mss:47168 cwnd:10
bytes_sent:100000 bytes_acked:100001 segs_out:6
```

| Champ | Sens ([manuel de ss](https://man7.org/linux/man-pages/man8/ss.8.html)) |
|---|---|
| `cubic` | Algorithme de congestion |
| `wscale:7,7` | Fenêtres multipliées par 2 puissance 7, soit 128, dans chaque sens |
| `rto:206` | Délai de retransmission, en millisecondes |
| `rtt:5.12/10.174` | Aller-retour moyen / variation, en millisecondes |
| `mss:47168` | Taille d'un segment ; très grande ici, car la liaison interne a un MTU de 65536 |
| `cwnd:10` | Fenêtre de congestion, en segments |
| `bytes_acked:100001` | Octets accusés ; le 100001e est le numéro pris par le `SYN` |

## Ce que cela change pour le débit

L'émetteur ne peut avoir qu'**une fenêtre** de données sans accusé. Le **débit** (quantité transmise par seconde) est donc au plus de **fenêtre divisée par RTT**.

| Fenêtre | RTT | Débit maximal |
|---|---|---|
| 65535 octets | 10 ms | environ 52 Mbit/s (millions de bits par seconde) |
| 65535 octets | 100 ms | environ 5,2 Mbit/s |

C'est pourquoi l'agrandissement de fenêtre existe : sur une longue distance, une liaison rapide resterait sous-utilisée.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire qu'un `send` réussi prouve la réception | Les données sont seulement confiées au système | Faire répondre l'application (un accusé à soi) |
| Envoyer à un correspondant qui ne lit plus | L'envoi finit par bloquer | Lire en continu, et poser un délai |
| Confondre contrôle de flux et de congestion | L'un protège le récepteur, l'autre le réseau | Regarder `Recv-Q` puis les pertes |
| Attendre le débit d'une liaison rapide sur une grande distance | Fenêtre et RTT le plafonnent | Mesurer le RTT, envoyer de gros blocs |
| Envoyer beaucoup de tout petits messages | L'en-tête coûte plus que les données | Regrouper avant d'envoyer |

## Bonnes pratiques

- Laisser TCP retransmettre : ne pas réinventer ses accusés, mais répondre au niveau de l'application quand la suite en dépend.
- Poser un délai sur les échanges : TCP peut insister des minutes avant d'abandonner.
- Devant une lenteur, comparer RTT, fenêtre et retransmissions avant d'accuser le réseau.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Accusé | Numéro du prochain octet attendu, cumulatif |
| Perte | Minuteur (RTO) ou trois accusés dupliqués |
| Flux | La fenêtre annoncée par le récepteur |
| Congestion | `cwnd`, grandit puis recule après une perte |
| Débit | Au plus une fenêtre par aller-retour |
