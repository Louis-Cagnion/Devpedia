# Plan de rédaction du cours Réseau (todo.md §45 et §17)

Abréviations : `R/` = `content/Réseau/`, `I/` = `content/Infrastructure & DevOps/`, `S/` = `content/Sécurité/Cybersécurité/`. "todo:N" = ligne de `todo.md`.

## 0. Préalables (moniteur ou feuille de code, AVANT L1 à L8)

- **Les 8 blocs deviennent 8 sous-sections.** todo:309 demande un `order` et des libellés de sous-sections.
- **Les 4 chapitres existants se déplacent d'un seul coup.** `scripts/generate-struct.js` (`buildCategory`) ignore les `.md` directs d'une catégorie dès qu'elle a un sous-dossier.
- Déplacements (FR, EN, ES, BR et audio, absent du worktree) :

| Fichier actuel dans `R/` | Destination |
|---|---|
| `fondamentaux-reseau.md` | `IP et trajet des paquets/` |
| `sockets-et-io-non-bloquante.md` | `Transport et programmation réseau/` |
| `tunnel-ssh-et-redirection-de-port.md` | `Accès distant et transferts/` |
| `protocoles-pair-a-pair.md` | `Services réseau/` (voir question 2) |

- **Redirections** : `js/legacy-category-redirects.js` (`resolveLegacyCategory`) renvoie toujours `subjectId: null` pour `reseau`. Il faut une table page -> sous-section, et couvrir `?c=reseau&p=<ancien>`, `reseaux` et `infrastructure-devops&s=reseaux`, avec les tests de `tests/links.test.js` (vers la ligne 106). Environ 20 liens FR pointent sur ces 4 pages ; les réécrire aussi dans les 4 langues.
- **Tests à adapter** :
  - `tests/category-identity.test.js` exige 50 sous-sections (donc 58), une couleur et une icône pour chacune dans `js/category-identity.js`, et des **groupes obligatoires dès 4 sous-sections**.
  - `structure/ui-strings.json` : `subjectSummaries` `reseau/<id>` et libellés des groupes, en 4 langues ; `categorySummaries.reseau` à revoir.
  - `structure/struct-en|es|br.json` à la main.
- `scripts/illustrations/scenes.json:407-410` : renommer les 4 clés. `R/description.md` à actualiser.
- Titre de la page principale = nom du dossier. Son `order` = rang de la sous-section. Les chapitres repartent de 1 dans chaque sous-section.

| Sous-section (dossier) | id (`s=`, et fichier principal `<id>.md`) | order |
|---|---|---|
| Bases et réseau local | `bases-et-reseau-local` | 1 |
| IP et trajet des paquets | `ip-et-trajet-des-paquets` | 2 |
| Transport et programmation réseau | `transport-et-programmation-reseau` | 3 |
| Services réseau | `services-reseau` | 4 |
| Web et API réseau | `web-et-api-reseau` | 5 |
| Accès distant et transferts | `acces-distant-et-transferts` | 6 |
| Réseaux en production | `reseaux-en-production` | 7 |
| Diagnostic et performances | `diagnostic-et-performances` | 8 |

Lien : `/?c=reseau&s=<id>&p=<chapitre>` (page principale : `p=<id>`). Les noms ci-dessous sont canoniques, donc chaque feuille peut lier les chapitres des autres avant qu'ils existent.

## Décisions du moniteur (28/12/2026, réversibles, à revoir par Louis avant la fusion)

- Aucune page hors des 4 chapitres de `content/Réseau/` n'est déplacée.
- Le pair-à-pair va en fin de « Services réseau ».
- Deux groupes de sous-sections : « Comprendre le réseau » (blocs 1 à 4), « Utiliser et exploiter » (blocs 5 à 8).
- Aucun conteneur privilégié pour les captures : ce qui exige root est marqué « non rejoué ».

## Questions posées par le plan (non posées par le todo, mais à trancher)

1. **Quelles pages extérieures déplacer ?** (todo:307) Recommandation : aucune en dehors des 4. Lier `api-et-http`, `websocket-et-temps-reel`, `openapi`, `serveurs-web`, Docker et Kubernetes, qui structurent d'autres cours.
2. **Où ranger le pair-à-pair ?** Aucun bloc ne le nomme. Recommandation : fin de "Services réseau" (découverte de pairs).
3. **Groupes de sous-sections** (imposés par le test). Recommandation : "Comprendre le réseau" (blocs 1 à 4) et "Utiliser et exploiter" (blocs 5 à 8).

## Consignes communes aux 8 feuilles

- Appliquer "Critères communs d'un chapitre FR" (contexte.md). Plusieurs fichiers par feuille, contrairement à la règle "un seul fichier" du contexte : le brief doit le dire.
- Chaque chapitre finit par `## Les pièges`, `## Bonnes pratiques`, `## Ce qu'il faut retenir` (non répétés ci-dessous).
- Page principale : intro courte, schéma du bloc, `## Dans cette sous-section`.
- Fil rouge commun (todo:296), proposé :
  - client `192.168.1.10/24`, passerelle `192.168.1.1` ;
  - serveur `www.exemple.test` = `203.0.113.10` (RFC 5737, RFC 6761), port 443 ;
  - IPv6 dans `2001:db8::/32` (RFC 3849) ;
  - MAC dans la plage de documentation `00-00-5E-00-53-xx` (à vérifier dans la RFC 9542).

## L1 : Bases et réseau local (todo:298, todo:103)

Dossier `R/Bases et réseau local/`.

| order | Fichier | Titre | Plan `##` et points |
|---|---|---|---|
| 1 (sous-section) | `bases-et-reseau-local.md` | Bases et réseau local | Ce qu'est un réseau ; Le fil rouge ; Dans cette sous-section |
| 1 | `client-serveur-lan-wan-et-topologies.md` | Client, serveur et formes de réseaux | Client et serveur ; LAN et WAN ; Les topologies (étoile, bus, anneau, maillage) ; La box |
| 2 | `du-disque-au-signal.md` | Du disque au signal | Ce qui est lu sur le disque ; Du bit à l'octet ; De la RAM à la carte réseau ; Modulation et démodulation ; Câble, fibre, air ; Limites et envoi physique du disque |
| 3 | `ethernet-trames-et-commutateurs.md` | Ethernet, trames et commutateurs | Ethernet ; L'adresse MAC ; La trame champ par champ ; Le commutateur et sa table ; Commutateur ou routeur |
| 4 | `wifi.md` | Le Wi-Fi | Point d'accès et nom du réseau ; Partager l'air ; Chiffrement ; Ethernet ou Wi-Fi |
| 5 | `arp-et-decouverte-des-voisins.md` | ARP et la découverte des voisins IPv6 | Deux adresses à relier ; ARP ; La découverte des voisins (NDP) ; Lire la table des voisins ; Usurpation ARP |
| 6 | `vlan.md` | Les VLAN | Découper un réseau local ; L'étiquette 802.1Q ; Ports d'accès et ports trunk ; Passer d'un VLAN à l'autre |
| 7 | `couches-osi-et-tcp-ip.md` | Les couches OSI et TCP/IP sur un échange | Pourquoi des couches ; Les deux modèles face à face ; L'encapsulation sur le fil rouge |

- **§17 complet dans `du-disque-au-signal`** (todo:103) :
  - SSD : charge ; disque dur : aimantation ; `a` = 97 = 01100001, avec 64+32+1.
  - Tableau bit / émetteur / récepteur ; amplitude, phase, QAM ; origine de "modem" ; tensions sur Ethernet.
  - Ethernet contre Wi-Fi.
  - Pièges : l'onde radio n'est pas plus lente que le signal électrique ; "état" et non "sens" de la charge ; tensions et non intensités.
  - Limites : volume contre débit, RAM volatile, bruit, interception.
- **Lier** : `I/Systèmes d'exploitation/composants-dun-ordinateur-et-demarrage.md` (bit, octet, RAM, SSD), `content/Données/Représentation des données/binaire-et-hexadecimal.md` et `encodage-des-textes.md`.
- **Coordination L2** : L1 reprend les sections "Routeur vs switch" et "Les couches OSI" de `fondamentaux-reseau` ; L2 les retire de l'original. Aucun lien ne vise leurs ancres.
- **À vérifier** : `ip -br link`, `ip neigh`, `ip -6 neigh` (essayés, sans droits). Créer un VLAN exige root : marquer "non rejoué". RFC 826, 894, 4861, 4862. Liens externes IEEE 802.3, 802.11, 802.1Q à chercher.

## L2 : IP et trajet des paquets (todo:299)

Dossier `R/IP et trajet des paquets/`.

| order | Fichier | Titre | Plan `##` et points |
|---|---|---|---|
| 2 (sous-section) | `ip-et-trajet-des-paquets.md` | IP et trajet des paquets | Le rôle d'IP ; Schéma aller et retour ; Dans cette sous-section |
| 1 | `fondamentaux-reseau.md` (existant, à compléter) | Fondamentaux réseau | Garder les titres liés ; ajouter Adresses privées et publiques |
| 2 | `ipv6.md` | IPv6 | Pourquoi ; Écrire une adresse ; Préfixe et types d'adresses ; Obtenir son adresse ; IPv4 et IPv6 côte à côte |
| 3 | `sous-reseaux-et-cidr.md` | Calculer des sous-réseaux | Masque en binaire ; Adresse réseau et diffusion ; Découper un bloc ; Cas /31 et /32 ; Préfixes IPv6 |
| 4 | `routage.md` | Choisir une route | Table de routage ; Préfixe le plus long ; Route par défaut ; Lire `ip route` |
| 5 | `trajet-d-un-paquet.md` | Le trajet d'un paquet, aller et retour | Encapsulation ; En-tête IP ; De routeur en routeur (MAC changées, IP conservées) ; TTL ; La réponse |
| 6 | `icmp.md` | ICMP, les messages de service | Echo ; Destination inaccessible ; Temps dépassé ; ICMPv6 ; Filtrer ICMP |
| 7 | `nat.md` | La traduction d'adresses (NAT) | Le besoin ; La table de traduction ; Redirection entrante ; Limites |
| 8 | `mtu-et-fragmentation.md` | MTU et fragmentation | MTU ; Fragmentation IPv4 ; Pas de fragmentation par les routeurs IPv6 ; Découverte du MTU |
| 9 | `routage-dynamique-ospf-bgp.md` | Le routage dynamique : OSPF et BGP | Statique ou dynamique ; Systèmes autonomes ; OSPF ; BGP ; Panne et convergence |

- **Titres à conserver** dans `fondamentaux-reseau` (ancres liées) : "L'adresse IP : identifier une machine", "La notation CIDR : une écriture abrégée du masque", "Deux mécanismes complémentaires : DHCP et NAT" (à raccourcir avec liens vers L4 et `nat`).
- La note actuelle "ce chapitre se concentre sur IPv4" renvoie vers `ipv6`.
- **Lier** : `I/Infrastructure/api-et-http.md` ("préfixe le plus long"), `I/Administration système/qemu-kvm-et-disques-qcow2.md`.
- **À vérifier** : `ip -br address`, `ip route`, `ip route get`, `ping -c 1 127.0.0.1`, `tracepath -n` (essayés) ; `ping -M do -s <taille>` (non essayé). NAT réel : root. RFC 791, 792, 950, 1918, 4632, 3021, 6890, 8200, 4291, 4443, 1191, 8201, 8899, 3022, 1812, 2328, 4271.

## L3 : Transport et programmation réseau (todo:300)

Dossier `R/Transport et programmation réseau/`.

| order | Fichier | Titre | Plan `##` et points |
|---|---|---|---|
| 3 (sous-section) | `transport-et-programmation-reseau.md` | Transport et programmation réseau | Le rôle du transport ; TCP, UDP, QUIC (tableau) |
| 1 | `ports-et-sockets.md` | Ports et sockets | Le port ; Les plages ; Le quadruplet d'une connexion ; La socket ; Lire `ss` |
| 2 | `connexion-tcp.md` | Ouvrir et fermer une connexion TCP | Trois échanges ; Fermeture ; Les états ; Réinitialisation et `TIME-WAIT` |
| 3 | `fiabilite-et-debit-tcp.md` | Accusés, retransmissions et débit de TCP | Numéros de séquence ; Accusés ; Retransmission ; Contrôle de flux ; Contrôle de congestion |
| 4 | `echanger-en-udp-et-tcp.md` | Faire parler deux programmes | Un datagramme UDP ; Un flux TCP ; Frontières des messages ; Délais d'attente |
| 5 | `sockets-et-io-non-bloquante.md` (existant) | inchangé | Lier les nouveaux chapitres, sans redite |
| 6 | `quic.md` | QUIC | Pourquoi au-dessus d'UDP ; Poignée de main avec TLS ; Flux indépendants ; Changement de réseau |

- **Point obligatoire** : deux programmes locaux réellement exécutés, en UDP et en TCP.
- **Lier** : `tunnel-ssh` (section `port-localhost-deux-notions-a-connaitre`), `content/Langages/C/appels-systeme-et-descripteurs.md`, `processus.md`, `threads.md`, `content/Fondamentaux/Bases de l'informatique/serveur-local-de-developpement.md`.
- **À vérifier** : scripts Python (bibliothèque standard) ou C sur `127.0.0.1` ; `ss -tan`, `ss -uln`, `ss -tln` (seul `-tln` essayé). Observer le handshake par capture exige des droits. RFC 768, 9293, 5681, 6298, 2018, 7323, 6335, 9000, 9001, 9002.

## L4 : Services réseau (todo:301)

Dossier `R/Services réseau/`.

| order | Fichier | Titre | Plan `##` et points |
|---|---|---|---|
| 4 (sous-section) | `services-reseau.md` | Services réseau | Ce qu'un réseau rend automatiquement ; L'arrivée d'un poste |
| 1 | `dhcp.md` | DHCP | Les quatre messages ; Le bail ; Options (passerelle, DNS) ; DHCPv6 ; Serveur DHCP pirate |
| 2 | `dns-resolution.md` | DNS : résoudre un nom | Arbre des noms ; Résolveur, racine, serveurs faisant autorité ; Fichier hosts d'abord ; `dig` |
| 3 | `dns-enregistrements-et-cache.md` | DNS : enregistrements et cache | A, AAAA, CNAME, MX, TXT, NS, PTR ; TTL ; Cache négatif ; DNS chiffré |
| 4 | `ntp.md` | Synchroniser l'heure avec NTP | Pourquoi ; Strates ; Calcul du décalage ; Vérifier |
| 5 | `diffusion-et-multidiffusion.md` | Diffusion et multidiffusion | Un, tous, un groupe ; Diffusion IPv4 ; Multidiffusion et IGMP ; IPv6 sans diffusion |
| 6 | `decouverte-de-services.md` | La découverte de services | mDNS et `.local` ; DNS-SD ; Dans un réseau de conteneurs (renvoi) |
| 7 | `protocoles-pair-a-pair.md` (existant) | inchangé | Liens vers NAT et découverte |

- **Lier** : `I/Infrastructure/environnement-local-php-sql-server.md` (hosts et `nsswitch`, lignes 62 à 108 : la demande todo:111 y est déjà traitée), `I/Docker/volumes-et-reseaux.md`, `I/Serveurs web/serveurs-web.md`.
- **À vérifier** : `getent hosts`, `dig` et `nslookup` (réseau nécessaire), `resolvectl status`, `timedatectl show -p NTPSynchronized` (essayé). `chronyc` et `avahi-browse` absents ; l'échange DHCP non observable sans droits. RFC 2131, **9915** (remplace 8415), 1034, 1035, 2181, 2308, 9499, 7858, 8484, 5905, 919, 1112, **9776** (remplace 3376), 6762, 6763.

## L5 : Web et API réseau (todo:302)

Dossier `R/Web et API réseau/`. Bloc le plus lourd, à couper en deux feuilles si besoin.

| order | Fichier | Titre | Plan `##` et points |
|---|---|---|---|
| 5 (sous-section) | `web-et-api-reseau.md` | Web et API réseau | Du réseau à l'application ; Choisir son style d'API (tableau) |
| 1 | `http-requetes-et-reponses.md` | HTTP : requêtes, réponses et en-têtes | Anatomie ; Méthodes (sûres, idempotentes) ; En-têtes ; Familles de codes (renvoi) |
| 2 | `versions-de-http.md` | Les versions de HTTP | 1.0 et 1.1 ; 2 ; 3 sur QUIC ; Négociation |
| 3 | `https-tls-et-certificats.md` | HTTPS, TLS et certificats | Trois garanties ; Poignée de main ; Chaîne de confiance ; Nom et SNI ; Renouvellement |
| 4 | `api-rest-json-et-openapi.md` | API REST, JSON et OpenAPI | Ressources ; Verbes et codes ; JSON ; Un contrat OpenAPI concret ; Erreurs |
| 5 | `api-authentification-et-robustesse.md` | API : authentification, pagination et reprises | Clé, Basic, jeton ; Pagination ; Délais d'attente ; Reprises avec recul ; Idempotence |
| 6 | `graphql.md` | GraphQL | Le besoin ; Schéma et requête ; Erreurs ; Coût des requêtes |
| 7 | `grpc.md` | gRPC | Appel distant ; Contrat `.proto` ; Flux ; REST ou gRPC |
| 8 | `webhooks.md` | Les webhooks | Le serveur appelle ; Recevoir ; Réémissions et doublons ; Signature (renvoi) |
| 9 | `websocket-et-sse.md` | SSE et WebSocket | Interroger en boucle ; SSE ; WebSocket (renvoi) ; Reconnexion ; Choisir |

- **Lier sans redire** :
  - `I/Infrastructure/api-et-http.md`, `json.md`, `websocket-et-temps-reel.md`
  - `content/IA/NLP et LLM/openapi.md`
  - `I/Serveurs web/codes-de-statut-et-en-tetes-de-controle.md` (codes, `Retry-After`, cache), `serveurs-web.md` (section HTTPS), `proxy-inverse-et-limitation-de-debit.md`
  - `S/authentification-http-basic-et-ressource-rest.md`, `cryptographie-appliquee.md`, `desactiver-la-verification-tls.md`, `securite-des-webhooks.md`, `securite-api-web.md`
  - `content/Sécurité/Sessions et tokens/jwt-et-tokens.md`, `content/Sécurité/Délégation et fédération d'identité/oauth2-et-openid-connect.md`
- **À vérifier** : `curl -v`, `curl --http1.1` et `--http2`, `openssl s_client`, `python3 -m http.server`, `node`. Le curl 8.5.0 local n'a pas HTTP/3 ; le module `websockets` est absent ; aucun essai gRPC ou GraphQL sans installation.
- **RFC** : 9110, 9111, 9112, 9113, 9114, 7541, 9204, **9846** (TLS 1.3, remplace 8446, juillet 2026), 5280, 6066, 8555, 8259, 7617, 6750, 9457, 6455, 8288.
- **Hors RFC** : sites officiels OpenAPI, GraphQL, gRPC ; spécification HTML pour SSE. Le statut de l'en-tête `Idempotency-Key` est à vérifier (je le crois encore brouillon).

## L6 : Accès distant et transferts (todo:303)

Dossier `R/Accès distant et transferts/`.

| order | Fichier | Titre | Plan `##` et points |
|---|---|---|---|
| 6 (sous-section) | `acces-distant-et-transferts.md` | Accès distant et transferts | Quel protocole pour quel usage (tableau) |
| 1 | `ssh.md` | SSH | Ouvrir une session ; Clé d'hôte et `known_hosts` ; Clés de l'utilisateur ; `~/.ssh/config` |
| 2 | `tunnel-ssh-et-redirection-de-port.md` (existant) | inchangé | Liens vers `ssh` |
| 3 | `sftp-et-scp.md` | SFTP et SCP | Se connecter ; Envoyer et récupérer ; `scp` ; Choisir |
| 4 | `ftp-et-ftps.md` | FTP et FTPS | Deux connexions ; Actif et passif ; En clair ; TLS ; Comparatif FTP, FTPS, SFTP, SCP |

- todo:222 (`scp -P`, `-r`, message `download`) : `scp` est déjà traité dans `qemu-kvm-et-disques-qcow2.md` (vers les lignes 593 à 612), qui couvre aussi les clés et la clé d'hôte changée (vers 539 à 591). Lier, ne pas redire.
- **Lier aussi** : `I/Administration système/durcissement-ssh-sudo-mots-de-passe.md`, `pare-feu-ufw-firewalld.md`.
- **À vérifier** : `ssh-keygen` sur des fichiers du scratchpad, `ssh -G`, `man ssh sftp scp`. Aucun `sshd` local trouvé, donc les transferts réels sont "non rejoués" (un conteneur est possible, voir risques). RFC 4251 à 4254, 959, 4217. SFTP n'a pas de RFC à ma connaissance : lien externe à chercher.

## L7 : Réseaux en production (todo:304)

Dossier `R/Réseaux en production/`.

| order | Fichier | Titre | Plan `##` et points |
|---|---|---|---|
| 7 (sous-section) | `reseaux-en-production.md` | Réseaux en production | Schéma d'une architecture complète |
| 1 | `pare-feu-et-segmentation.md` | Pare-feu et segmentation | Filtrer ; Avec ou sans état ; Zones et DMZ ; Refus par défaut |
| 2 | `vpn.md` | Les VPN | Tunnel chiffré ; Accès distant ou site à site ; IPsec, TLS, WireGuard ; Ce qu'un VPN ne protège pas |
| 3 | `proxys-repartition-de-charge-et-cdn.md` | Proxys, répartition de charge et CDN | Direct ou inverse ; Répartir ; Vérifications de santé ; CDN |
| 4 | `reseaux-docker-kubernetes-et-cloud.md` | Réseaux des conteneurs et du cloud | Docker ; Kubernetes ; Cloud ; Table de correspondance |

- Chapitres 3 et 4 : surtout des renvois.
- **Lier** : `pare-feu-ufw-firewalld.md`, `S/waf-pare-feu-applicatif.md`, `I/Serveurs web/proxy-inverse-et-limitation-de-debit.md` (section "Proxy direct contre proxy inverse" déjà complète), `I/Conception à grande échelle/autoscaling-et-repartition-de-charge.md`, `cdn-et-diffusion-adaptative.md`, `I/Docker/volumes-et-reseaux.md`, `I/Kubernetes/services-et-ingress.md`, `I/Infrastructure/le-cloud.md`.
- **À vérifier** : pare-feu et VPN exigent root, marquer "non rejoué". RFC 4301, 7296, 9484, 1928. WireGuard : site officiel.

## L8 : Diagnostic et performances (todo:305)

Dossier `R/Diagnostic et performances/`.

| order | Fichier | Titre | Plan `##` et points |
|---|---|---|---|
| 8 (sous-section) | `diagnostic-et-performances.md` | Diagnostic et performances | La méthode, couche par couche |
| 1 | `capturer-un-echange.md` | Observer un échange avec tcpdump et Wireshark | Capturer ; Filtres ; Lire un échange local ; Vie privée et autorisation |
| 2 | `diagnostiquer-pas-a-pas.md` | Diagnostiquer une panne pas à pas | IP ; Routes ; DNS ; Transport ; Réponse applicative ; Arbre de décision ; Équivalents Windows |
| 3 | `latence-debit-gigue-et-pertes.md` | Latence, débit, gigue et pertes | Définitions ; Mesurer ; Lire les résultats ; Causes |

- Outils exigés par le todo : `ping`, `traceroute`/`tracert`, `dig`/`nslookup`, `ss`, `curl`, `Test-NetConnection`.
- **Lier** : `content/Qualité, performance et outils/Performance/recouvrement-de-latence.md`, `mesurer-avant-d-optimiser.md`.
- **À vérifier** :
  - `ping`, `tracepath`, `ss -tln` essayés. `dig`, `nslookup`, `curl -w` présents, non essayés.
  - `tcpdump` refusé sans droits (essayé). `wireshark`, `tshark`, `traceroute`, `iperf3`, `pwsh` absents.
  - `tracert` et `Test-NetConnection` demandent la machine Windows.
  - RFC 3393 (variation de délai), 3550 (gigue RTP), 2544.

## Vérifications faites et risques

- Aucune écriture dans le dépôt. Seul fichier créé : `/tmp/claude-1000/s/601253677404/scratchpad/rfc/rfc-index.txt`.
- Numéros et remplacements de RFC lus le 28/12/2026 dans https://www.rfc-editor.org/rfc-index.txt (titres seulement, pas le contenu des textes). RFC 9846, 9915 et 9776 remplacent 8446, 8415 et 3376.
- **Captures réseau** : sans droits, impossibles ici (`unshare -Urn` refusé aussi). Le compte est dans le groupe `docker` : un conteneur avec `NET_ADMIN` permettrait capture, VLAN, NAT et `sshd`. Cela équivaut à un droit root, c'est au moniteur de l'autoriser ; non essayé.
- **Volume** : environ 53 nouveaux fichiers FR, donc autant à traduire en 3 langues et à sonoriser en 4. L'instruction 10 de `plan-zero-connaissance.md` impose un chapitre complet (traductions et audio) avant le suivant : des feuilles FR en parallèle s'en écartent, au moniteur ou à Louis de trancher.
- Les chapitres existants gardent leur ancienne fin `## 📋 Récapitulatif` ; les harmoniser ou non est à préciser dans le brief.
- Hors périmètre : todo:197 (`hostfwd`) semble déjà traité dans la section "Joindre une machine virtuelle QEMU" du chapitre tunnel SSH.
