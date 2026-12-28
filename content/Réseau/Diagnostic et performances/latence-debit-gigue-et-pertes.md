---
order: 3
---

# Latence, débit, gigue et pertes

La page s'affiche, mais lentement, ou la voix d'un appel se hache. « Lent » recouvre quatre grandeurs différentes, qui ne se corrigent pas de la même façon.

## Définitions

| Grandeur | La question | Unité courante | Image d'un tuyau |
|---|---|---|---|
| **Latence** (délai) | Combien de temps met une donnée pour arriver ? | ms (milliseconde, un millième de seconde) | La longueur du tuyau |
| **Débit** | Quelle quantité passe par seconde ? | Mbit/s (millions de bits par seconde) | Ce qui sort du robinet |
| **Gigue** (*jitter*) | La latence est-elle régulière ? | ms | Des à-coups |
| **Perte** | Quelle part des paquets n'arrive jamais ? | % | Des fuites |

Un **paquet** est un bloc de données muni de ses adresses ; un **bit** vaut 0 ou 1, et un **octet** vaut 8 bits. La **bande passante** (ou capacité) est le débit maximal qu'une liaison peut porter ; le débit mesuré est ce qu'on obtient réellement.

La latence se mesure de deux façons.

```text
 client                                serveur
   | ---------- aller ------------------> |   latence à sens unique
   | <--------- retour ------------------ |
   |<-------------- aller-retour ------------>|   RTT (Round-Trip Time)
```

Le **RTT** se mesure avec une seule horloge. La latence à sens unique demande deux horloges bien [synchronisées](/?c=reseau&s=services-reseau&p=ntp). Les deux sens ne prennent pas forcément le même chemin : diviser le RTT par 2 n'est qu'une estimation ([RFC 2681](https://www.rfc-editor.org/rfc/rfc2681), un document de référence d'Internet).

La **gigue** n'a pas une définition unique. La norme [RFC 3393](https://www.rfc-editor.org/rfc/rfc3393) parle de variation du délai entre paquets et évite ce mot, jugé ambigu. Le protocole de la voix et de la vidéo en direct, RTP ([RFC 3550](https://www.rfc-editor.org/rfc/rfc3550)), la calcule ainsi, pour chaque paquet :

```text
gigue = gigue précédente + (|D| - gigue précédente) / 16
```

`D` est la différence entre le temps de trajet de ce paquet et celui du précédent ; les barres `| |` enlèvent le signe moins. La division par 16 lisse les à-coups isolés.

| Usage | Sensible surtout à |
|---|---|
| Téléchargement d'un gros fichier | Le débit |
| Page web avec beaucoup de petits fichiers | La latence |
| Appel vocal, jeu en ligne | La latence, la gigue et les pertes |

## Mesurer

### La latence avec `ping`

```bash
# -c 20 : 20 envois ; -i 0.2 : un toutes les 0,2 s ; -q : seulement le bilan
ping -c 20 -i 0.2 -q 127.0.0.1
```

```text
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.

--- 127.0.0.1 ping statistics ---
20 packets transmitted, 20 received, 0% packet loss, time 3945ms
rtt min/avg/max/mdev = 0.041/0.080/0.140/0.019 ms
```

| Valeur | Sens ([manuel](https://man7.org/linux/man-pages/man8/ping.8.html)) |
|---|---|
| `0% packet loss` | Aucune réponse manquante |
| `min`, `avg`, `max` | RTT le plus court, moyen, le plus long |
| `mdev` | Écart-type : de combien, en moyenne, les RTT s'écartent de la moyenne |

Le `mdev` indique la variabilité, mais n'est pas la gigue de la RFC 3550. La mesure porte ici sur la machine elle-même (`127.0.0.1`) : les valeurs sont minuscules.

### Le débit avec `curl`

[`curl`](https://curl.se/docs/manpage.html) télécharge une adresse et peut afficher ses chronomètres. Préparez un fichier de 10 millions d'octets, puis lancez dans un premier terminal un petit [serveur local](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement) :

```bash
# écrire 10 000 000 octets nuls dans un fichier
head -c 10000000 /dev/zero > fichier.bin

# servir le dossier courant, pour cette machine seulement
python3 -m http.server 8495 --bind 127.0.0.1
```

Dans un second terminal :

```bash
# -s : silencieux ; -o /dev/null : jeter le fichier ; -w : écrire les mesures
F='%{size_download} octets en %{time_total} s : %{speed_download} octets/s\n'
curl -s -o /dev/null -w "$F" http://127.0.0.1:8495/fichier.bin

# --limit-rate 1M : brider à environ un mébioctet (1 048 576 octets) par seconde
curl -s -o /dev/null -w "$F" --limit-rate 1M http://127.0.0.1:8495/fichier.bin
```

```text
10000000 octets en 0.009672 s : 1033912324 octets/s
10000000 octets en 8.701694 s : 1149201 octets/s
```

La bride a transformé une liaison rapide en liaison lente. Pour passer en Mbit/s : `1 149 201 × 8 = 9 193 608 bits/s`, soit environ 9,2 Mbit/s.

`curl` donne aussi le moment où chaque étape s'achève, compté depuis le départ :

| Variable | Instant atteint |
|---|---|
| `time_namelookup` | Le nom est traduit en adresse |
| `time_connect` | La connexion TCP (transport fiable) est ouverte |
| `time_appconnect` | Le chiffrement [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) est établi (`0` sans chiffrement) |
| `time_starttransfer` | Le premier octet de la réponse arrive |
| `time_total` | Tout est reçu |

Arrêtez le serveur avec `Ctrl+C`, puis supprimez `fichier.bin`.

### La gigue et les pertes avec un programme

La boucle locale ne montre presque ni retard ni perte. Ce programme [Python](/?c=langages&s=python&p=python) simule un mauvais réseau : un serveur [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#un-datagramme-udp) (messages sans garantie) répond avec 20 à 30 ms de retard et ignore environ un message sur dix.

```python
import random
import socket
import statistics
import threading
import time

ADRESSE = ("127.0.0.1", 8496)
ENVOIS = 50

def repondre(serveur, hasard):
    """Renvoie chaque message, avec un retard variable et quelques pertes voulues."""
    while True:
        message, client = serveur.recvfrom(100)
        if hasard.random() < 0.1:                    # environ 10 % jamais renvoyés
            continue
        time.sleep(0.020 + hasard.random() * 0.010)  # entre 20 et 30 ms
        serveur.sendto(message, client)

serveur = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
serveur.bind(ADRESSE)
# la même graine (1) redonne les mêmes tirages à chaque exécution
threading.Thread(target=repondre, args=(serveur, random.Random(1)), daemon=True).start()

client = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
client.settimeout(0.2)                               # au-delà, le message est perdu
delais = []                                          # allers-retours, en ms
for numero in range(ENVOIS):
    depart = time.monotonic()                        # horloge qui ne recule jamais
    client.sendto(str(numero).encode(), ADRESSE)
    try:
        client.recvfrom(100)
    except TimeoutError:
        continue
    delais.append((time.monotonic() - depart) * 1000)

gigue = 0.0                                          # formule de la RFC 3550
for precedent, suivant in zip(delais, delais[1:]):
    gigue += (abs(suivant - precedent) - gigue) / 16

pertes = (ENVOIS - len(delais)) / ENVOIS * 100
centiles = statistics.quantiles(delais, n=100)       # 99 seuils : 1 %, 2 %, ... 99 %
print(f"reçus    : {len(delais)} sur {ENVOIS} (perte {pertes:.0f} %)")
print(f"minimum  : {min(delais):.1f} ms")
print(f"médiane  : {statistics.median(delais):.1f} ms")
print(f"95e cent.: {centiles[94]:.1f} ms")
print(f"maximum  : {max(delais):.1f} ms")
print(f"gigue    : {gigue:.1f} ms")
```

```text
reçus    : 42 sur 50 (perte 16 %)
minimum  : 20.9 ms
médiane  : 25.9 ms
95e cent.: 30.3 ms
maximum  : 30.7 ms
gigue    : 3.0 ms
```

Les durées varient un peu d'une exécution à l'autre. La perte réglée à 10 % donne ici 16 % : sur 50 essais, le hasard pèse lourd. La gigue est calculée sur l'aller-retour, une approximation de la formule prévue pour un seul sens.

### Le débit d'une liaison avec iperf3

Pour mesurer entre deux machines à soi, [iperf3](https://software.es.net/iperf/invoking.html) envoie des données d'essai (**non rejoué** : non installé ici).

```bash
# sur la machine A : attendre les essais (port 5201 par défaut)
iperf3 -s

# sur la machine B : envoyer vers A (ici 203.0.113.10)
iperf3 -c 203.0.113.10

# -R : sens inverse, de A vers B
iperf3 -c 203.0.113.10 -R

# -u : faire l'essai en UDP au lieu de TCP
iperf3 -c 203.0.113.10 -u
```

## Lire les résultats

| Indicateur | Ce qu'il dit |
|---|---|
| **Minimum** | Le trajet sans attente : surtout la distance et la transmission |
| **Médiane** | La valeur du milieu : la moitié des mesures sont plus rapides |
| **95e centile** | 95 % des mesures sont plus rapides ; il montre les mauvais moments |
| **Maximum** | Le pire cas observé, sensible à un seul incident |
| Écart entre le minimum et le reste | Indice d'un encombrement ([RFC 2681](https://www.rfc-editor.org/rfc/rfc2681)) |

La moyenne seule trompe : neuf mesures à 20 ms et une à 500 ms donnent 68 ms, une valeur que personne n'a connue.

```text
 latence
   |                              x        <- à-coups : gigue forte
   |   x  x           x    x   x
   |  x x  xx x x  x x xxx xx x  x xx      <- plancher : latence de base
   +------------------------------------> temps
```

## Causes

La latence d'un paquet s'additionne en quatre parts.

| Part | Ce que c'est | Comment agir |
|---|---|---|
| **Propagation** | Le temps de parcourir la distance | Rapprocher le serveur ([CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn#cdn), copies proches) |
| **Transmission** | Le temps de pousser tous les bits sur la liaison | Liaison plus rapide, envois plus petits |
| **File d'attente** | L'attente derrière d'autres paquets dans un [routeur](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#commutateur-ou-routeur) | Réduire l'encombrement |
| **Traitement** | Le temps de décision de chaque appareil et du serveur | Optimiser le serveur |

Exemple de transmission : 10 millions d'octets (80 millions de bits) à 10 Mbit/s demandent au moins `80 000 000 / 10 000 000 = 8` secondes.

| Symptôme | Causes à chercher |
|---|---|
| Latence élevée et stable | Distance, chemin détourné |
| Latence qui monte pendant un gros transfert | Files d'attente qui se remplissent |
| Pertes | Liaison saturée, [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi#partager-l-air) encombré, câble abîmé |
| Gigue | Attente variable dans les files, partage de l'air |
| Débit faible mais liaison rapide | [Fenêtre TCP divisée par RTT](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#ce-que-cela-change-pour-le-debit), pertes |

TCP renvoie ce qui se perd et ralentit quand des pertes apparaissent ([contrôle de congestion](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#controle-de-congestion)) : quelques pertes suffisent donc à réduire le débit.

Avec de nombreux petits échanges, la latence compte plus que le débit : voir [le recouvrement de latence](/?c=qualite-performance-et-outils&s=performance&p=recouvrement-de-latence) (lancer des demandes sans attendre la précédente) et [mesurer avant d'optimiser](/?c=qualite-performance-et-outils&s=performance&p=mesurer-avant-d-optimiser).

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Confondre Mbit/s et Mo/s | Il y a un facteur 8 (`Mo` : million d'octets) | Écrire l'unité en entier |
| Croire qu'une liaison plus rapide réduit toujours la latence | La distance ne change pas | Mesurer les deux séparément |
| Conclure sur une seule mesure | Le réseau varie | Répéter, à des heures différentes |
| Lire la moyenne seule | Les mauvais moments disparaissent | Regarder médiane et 95e centile |
| Mesurer le débit avec `ping` | Il envoie de petits paquets | `curl` ou iperf3 |
| Lancer un essai de débit sur un réseau partagé sans prévenir | Il sature la liaison des autres | Choisir un moment et une durée courte |

## Bonnes pratiques

- Garder une mesure de référence quand tout va bien, pour comparer.
- Noter l'heure, la taille, le sens et la liaison (filaire ou Wi-Fi) avec chaque mesure.
- Changer un seul réglage entre deux mesures.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Latence | Un délai ; le RTT compte l'aller et le retour |
| Débit | Une quantité par seconde, au plus égale à la bande passante |
| Gigue | La régularité du délai |
| Perte | Les paquets jamais arrivés |
| Lecture | Minimum, médiane, 95e centile plutôt que la moyenne seule |
