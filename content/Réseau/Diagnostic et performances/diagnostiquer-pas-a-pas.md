---
order: 2
---

# Diagnostiquer une panne pas à pas

La page `https://www.exemple.test` ne s'affiche pas. Plutôt que de tout essayer au hasard, on vérifie les [cinq étapes](/?c=reseau&s=diagnostic-et-performances&p=diagnostic-et-performances#la-methode-couche-par-couche) dans l'ordre. Les commandes sont pour Linux ; les [équivalents Windows](#equivalents-windows) sont à la fin.

Les sorties dont les valeurs sont `192.168.1.x`, `203.0.113.10` ou `eth0` sont des **exemples de documentation**. Les autres ont été relevées en s'adressant à la machine elle-même (`127.0.0.1`).

## IP : la machine a-t-elle une adresse ?

```bash
# -br (brief, résumé) : une ligne par interface (point d'entrée réseau de la machine)
ip -br address
```

```text
lo               UNKNOWN        127.0.0.1/8
eth0             UP             192.168.1.10/24
```

| Ce qu'on lit | Sens |
|---|---|
| `UP` | L'interface est active (`lo`, la boucle locale, affiche `UNKNOWN`, c'est normal) |
| `DOWN` | Interface coupée : câble, Wi-Fi désactivé |
| `192.168.1.10/24` | Adresse et [taille du réseau](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#la-notation-cidr-une-ecriture-abregee-du-masque) |
| `169.254.x.x` | La machine s'est donné une adresse faute de [DHCP](/?c=reseau&s=services-reseau&p=dhcp), le service qui distribue les adresses |
| Aucune adresse IPv4 | Rien n'est configuré |

## Routes : le paquet sait-il par où partir ?

Une **route** dit vers quel voisin envoyer un paquet (bloc de données avec ses adresses) pour atteindre une destination. La **passerelle** est le voisin qui mène hors du réseau local, ici la box.

```bash
# quelle route servirait pour cette destination ?
ip route get 203.0.113.10
```

```text
203.0.113.10 via 192.168.1.1 dev eth0 src 192.168.1.10 uid 1000
    cache
```

Sans route par défaut, la réponse est une erreur de réseau inaccessible ([lire les routes](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#lire-ip-route)).

On teste ensuite de proche en proche avec `ping`, qui envoie une demande d'[écho](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#echo) et attend la réponse.

| Ordre | Cible | Si cela échoue, la panne est probablement |
|---|---|---|
| 1 | `127.0.0.1` | Dans la machine |
| 2 | `192.168.1.1`, la passerelle | Sur le réseau local (câble, Wi-Fi, box) |
| 3 | `203.0.113.10`, le serveur | Au-delà de la box, ou l'écho est filtré |

```bash
# -c 2 : deux envois ; -W 1 : attendre au plus 1 seconde une réponse
# 192.0.2.1 est réservée aux exemples : personne n'y répond
ping -c 2 -W 1 192.0.2.1
```

```text
PING 192.0.2.1 (192.0.2.1) 56(84) bytes of data.

--- 192.0.2.1 ping statistics ---
2 packets transmitted, 0 received, 100% packet loss, time 1020ms
```

`ping` rend un **code de sortie** (un nombre laissé à la fin de la commande, lisible avec `echo $?`) : `0` s'il a reçu au moins une réponse, `1` s'il n'en a reçu aucune, `2` pour une autre erreur ([manuel](https://man7.org/linux/man-pages/man8/ping.8.html)).

Pour voir où le chemin s'arrête, `tracepath` interroge les relais l'un après l'autre en augmentant le [TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#temps-depasse) (le nombre de relais autorisés), sans droits particuliers.

```bash
# -n : afficher des adresses, pas des noms
tracepath -n 127.0.0.1
```

```text
 1:  127.0.0.1                                             0.057ms reached
     Resume: pmtu 65535 hops 1 back 1
```

| Morceau | Sens |
|---|---|
| `1:` | Premier relais (ici la destination elle-même) |
| `0.057ms` | Temps d'aller-retour jusqu'à lui |
| `reached` | La destination est atteinte |
| `pmtu 65535` | Plus grand paquet accepté sur tout le chemin ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |
| `no reply` | Ce relais n'a pas répondu (il peut filtrer sans bloquer le passage) |

`traceroute` rend le même service ([manuel](https://man7.org/linux/man-pages/man8/traceroute.8.html)). Il n'est pas toujours installé. Il envoie par défaut des messages **UDP** (transport sans connexion) ; `-I` utilise l'écho et `-T` des demandes de connexion TCP, utiles quand un filtre bloque le reste (ces deux variantes peuvent exiger des droits d'administrateur ; **non rejoué**). Une étoile `*` signifie « pas de réponse à temps ».

## DNS : le nom donne-t-il la bonne adresse ?

Le **DNS** est l'annuaire qui traduit un nom en adresse. Un test révélateur : si `ping 203.0.113.10` répond mais que `ping www.exemple.test` échoue avec « Name or service not known », la panne est dans les noms.

```bash
# getent suit la même chaîne que les programmes : fichier hosts, puis DNS
getent hosts localhost
```

```text
127.0.0.1       localhost
```

Pour un nom inconnu, `getent` n'écrit rien et rend le code de sortie `2`.

```bash
# dig interroge le DNS directement et affiche tout le détail
# .invalid est un suffixe réservé aux noms qui n'existent pas
dig nexiste.invalid
```

Extrait de la sortie (le numéro `id` change à chaque fois) :

```text
;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 44980
```

| `status` | Sens |
|---|---|
| `NOERROR` | La question a été traitée |
| `NXDOMAIN` | Le nom n'existe pas : vérifier l'orthographe |
| `SERVFAIL` | Le serveur de noms n'a pas réussi à répondre |

Si le serveur de noms ne répond pas du tout, le message change :

```bash
# @ : interroger ce serveur-ci ; -p : son port ; rien n'y écoute
# +tries=1 : un seul essai ; +time=2 : attendre 2 secondes au plus
dig @127.0.0.1 -p 8497 www.exemple.test +tries=1 +time=2
```

```text
;; communications error to 127.0.0.1#8497: connection refused
[...]
;; no servers could be reached
```

Comparer avec un autre serveur de noms (`dig @adresse nom`) départage un serveur en panne d'un nom faux ([le détail de `dig`](/?c=reseau&s=services-reseau&p=dns-resolution#dig)). `nslookup nom` fait une recherche semblable.

## Transport : un programme écoute-t-il ?

L'adresse répond : reste à joindre le **port**, le numéro du programme visé. Sur le **serveur**, on regarde ce qui écoute. Pour l'essayer, lancez dans un premier terminal un petit serveur web fourni avec [Python](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement) :

```bash
# serveur de fichiers du dossier courant, joignable par cette machine seulement
python3 -m http.server 8495 --bind 127.0.0.1
```

Dans un second terminal :

```bash
# -t TCP, -l en écoute, -n en chiffres ; grep garde l'en-tête et le port 8495
ss -tln | grep -E 'State|:8495'
```

```text
State  Recv-Q Send-Q Local Address:Port  Peer Address:PortProcess
LISTEN 0      5          127.0.0.1:8495       0.0.0.0:*
```

`LISTEN` sur `127.0.0.1` veut dire que seuls les programmes de la même machine peuvent s'y connecter : c'est une cause fréquente d'accès impossible depuis le réseau ([lire `ss`](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#lire-ss)).

Depuis le **client**, `nc` (netcat, [manuel](https://man.openbsd.org/nc.1)) tente une connexion TCP sans rien envoyer :

```bash
# -z : seulement tester ; -v : dire le résultat ; -w 2 : abandonner après 2 s
nc -zv -w 2 127.0.0.1 8495
nc -zv -w 2 127.0.0.1 8499
```

```text
Connection to 127.0.0.1 8495 port [tcp/*] succeeded!
nc: connect to 127.0.0.1 port 8499 (tcp) failed: Connection refused
```

| Résultat | Sens probable |
|---|---|
| Succès | Un programme accepte la connexion |
| Refus immédiat | La machine est là, rien n'écoute sur ce port (ou un filtre rejette) |
| Attente puis abandon | Paquet jeté en silence par un [pare-feu](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) (filtre), ou machine absente |

Avec **UDP**, il n'y a pas de connexion à ouvrir : un silence ne prouve rien. Sous Linux, une erreur « port inaccessible » n'est signalée à la socket (le point d'accès au réseau d'un programme) qu'après un `connect`, qui fixe le correspondant :

```python
import socket

for avec_connect in (True, False):
    prise = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)   # une socket UDP
    prise.settimeout(2)                                        # attendre 2 s au plus
    try:
        if avec_connect:
            prise.connect(("127.0.0.1", 8498))                 # fixer le correspondant
            prise.send(b"x")
        else:
            prise.sendto(b"x", ("127.0.0.1", 8498))            # rien n'écoute là
        prise.recvfrom(10)
    except OSError as erreur:
        print(avec_connect, type(erreur).__name__, erreur)
```

```text
True ConnectionRefusedError [Errno 111] Connection refused
False TimeoutError timed out
```

## Réponse applicative : que dit le serveur ?

La connexion s'ouvre. [`curl`](https://curl.se/docs/manpage.html) envoie alors une vraie demande [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) (le protocole des pages web) ; `-v` détaille le dialogue.

```bash
# -v : montrer la connexion, la demande (>) et la réponse (<)
curl -v http://127.0.0.1:8495/
```

Extrait avec un fichier `index.html` contenant `bonjour` (les dates et la version changent) :

```text
*   Trying 127.0.0.1:8495...
* Connected to 127.0.0.1 (127.0.0.1) port 8495
> GET / HTTP/1.1
> Host: 127.0.0.1:8495
[...]
< HTTP/1.0 200 OK
[...]
bonjour
```

| Ligne | Ce qui est prouvé |
|---|---|
| `Trying` | Le nom est résolu |
| `Connected` | Le transport fonctionne |
| `>` | La demande est partie |
| `< HTTP/1.0 200 OK` | Le serveur répond ([codes de statut](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses#les-codes-de-statut)) |

En cas d'échec, le code de sortie de `curl` désigne l'étape. Ces cas ont été rejoués avec `-sS` (`-s` sans barre de progression, `-S` en gardant les erreurs) :

| Essai | Message | Code de sortie | Étape |
|---|---|---|---|
| `http://nexiste.invalid/` | `Could not resolve host` | `6` | DNS |
| `http://127.0.0.1:8499/` | `Failed to connect` | `7` | Transport : refus |
| `--connect-timeout 2 http://192.0.2.1/` | `Timeout was reached` | `28` | Route ou filtre : silence |
| `https://127.0.0.1:8495/` (serveur sans chiffrement) | `wrong version number` | `35` | [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), la couche de chiffrement |
| `-f http://127.0.0.1:8495/absent` | `error: 404` | `22` | Application |

Sans `-f`, une page absente rend `0` : la demande a réussi, c'est la réponse qui dit non. Pour ne voir que le code de statut :

```bash
# -o /dev/null : jeter la page ; -w : écrire la valeur demandée
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8495/absent
```

```text
404
```

Arrêtez le serveur avec `Ctrl+C` dans son terminal.

## Arbre de décision

```text
La page ne s'affiche pas
|
+-- L'interface a une adresse ?  --- non ---> câble, Wi-Fi, DHCP
|        oui
+-- La passerelle répond ?       --- non ---> réseau local, box
|        oui
+-- Le nom donne une adresse ?   --- non ---> DNS
|        oui
+-- Le port accepte la connexion ?
|        refus ----------------------------> service arrêté, mauvais port
|        silence --------------------------> pare-feu, route
|        oui
+-- Le serveur répond un code ?  --- non ---> application bloquée ou TLS
         oui
         4xx : la demande est en cause ; 5xx : le serveur est en cause
```

`4xx` désigne les codes de 400 à 499, `5xx` ceux de 500 à 599. Un `ping` vers la passerelle sans réponse peut venir d'un filtrage : vérifiez alors la table des [voisins](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#lire-la-table-des-voisins) avec `ip neigh`.

## Équivalents Windows

Les commandes suivantes sont **non rejouées** (aucune machine Windows pour ce chapitre) ; elles suivent la documentation de Microsoft. `PowerShell` est le terminal de Windows.

| Étape | Commande Windows | Documentation |
|---|---|---|
| IP | `ipconfig /all` | [ipconfig](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig) |
| Routes | `route print` | [route](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/route_ws2008) |
| Écho | `ping /n 3 192.168.1.1` | [ping](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ping) |
| Chemin | `tracert /d 203.0.113.10` | [tracert](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert) |
| DNS | `Resolve-DnsName www.exemple.test` ou `nslookup` | [Resolve-DnsName](https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname) |
| Transport, côté client | `Test-NetConnection www.exemple.test -Port 443` | [Test-NetConnection](https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection) |
| Transport, côté serveur | `netstat -ano` | [netstat](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netstat) |

Dans le résultat de `Test-NetConnection`, `TcpTestSucceeded : True` signifie que la connexion au port a réussi. Sans `-Port`, la commande fait un test d'écho et affiche `PingSucceeded`.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Commencer par le navigateur | Il mélange toutes les étapes et garde des copies | Tester étape par étape, avec `curl` |
| Conclure « serveur éteint » après un `ping` muet | L'écho peut être filtré | Tester le port du service |
| Tester le DNS avec `dig` seulement | `dig` ne lit pas lui-même le fichier [hosts](/?c=reseau&s=services-reseau&p=dns-resolution#le-fichier-hosts-d-abord) | Comparer avec `getent hosts` |
| Tester depuis le serveur lui-même | Le trajet réseau et le pare-feu ne sont pas traversés | Tester aussi depuis le client |
| Modifier plusieurs réglages à la fois | On ne sait plus lequel a agi | Un changement, puis un test |

## Bonnes pratiques

- Noter le message d'erreur exact et l'heure avant de toucher à quoi que ce soit.
- Comparer avec une machine ou un service qui marche.
- Quand un doute reste, [capturer l'échange](/?c=reseau&s=diagnostic-et-performances&p=capturer-un-echange).

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Ordre | IP, routes, DNS, transport, application |
| Refus ou silence | Un refus : la machine répond ; un silence : filtre, route ou absence |
| `curl` | Son code de sortie désigne l'étape en échec |
| UDP | Un silence ne prouve rien |
| Windows | `ipconfig`, `tracert`, `Resolve-DnsName`, `Test-NetConnection` |
