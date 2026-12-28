---
order: 3
---

# DNS : enregistrements et cache

Le [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) (l'annuaire des noms) ne contient pas que des adresses. Chaque information est un **enregistrement** : un nom, une durée de vie, un type et une valeur ([RFC 1035](https://www.rfc-editor.org/rfc/rfc1035), un document de référence d'Internet).

## A, AAAA, CNAME, MX, TXT, NS, PTR

| Type | Contient | Exemple |
|---|---|---|
| `A` | Une adresse IPv4 | `www.exemple.test. A 203.0.113.10` |
| `AAAA` | Une adresse [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) ([RFC 3596](https://www.rfc-editor.org/rfc/rfc3596)) | `www.exemple.test. AAAA 2001:db8::10` |
| `CNAME` | Un autre nom : celui-ci est un **alias** | `boutique.exemple.test. CNAME www.exemple.test.` |
| `MX` | Le serveur qui reçoit le courrier, avec une priorité (le plus petit nombre d'abord) | `exemple.test. MX 10 courrier.exemple.test.` |
| `TXT` | Un texte libre, lu par des programmes | `exemple.test. TXT "v=spf1 -all"` |
| `NS` | Un serveur faisant autorité pour la zone | `exemple.test. NS ns1.exemple.test.` |
| `PTR` | Le nom d'une adresse (résolution **inverse**) | `10.113.0.203.in-addr.arpa. PTR www.exemple.test.` |
| `SOA` | La fiche de la zone (serveur principal, contact, délais) | Une par zone |

Le `TXT` de l'exemple est une règle **SPF** (*Sender Policy Framework*, [RFC 7208](https://www.rfc-editor.org/rfc/rfc7208)) : ici, aucune machine n'a le droit d'envoyer du courrier pour ce domaine.

Un nom qui porte un `CNAME` ne doit porter aucune autre donnée ([RFC 1034](https://www.rfc-editor.org/rfc/rfc1034)). Le résolveur suit l'alias jusqu'à l'adresse.

```text
boutique.exemple.test  --CNAME-->  www.exemple.test  --A-->  203.0.113.10
```

La résolution inverse écrit l'adresse à l'envers dans une branche réservée : `in-addr.arpa` en IPv4, `ip6.arpa` en IPv6.

```bash
# MX : serveurs de courrier du domaine
dig +noall +answer example.com MX

# TXT : textes publiés par le domaine
dig +noall +answer example.com TXT

# NS : serveurs faisant autorité
dig +noall +answer example.com NS

# -x : résolution inverse d'une adresse (ici un résolveur public)
dig +noall +answer -x 1.1.1.1
```

Extrait des sorties relevées le 28/12/2026 :

```text
example.com.             300     IN   MX    0 .
example.com.             300     IN   TXT   "v=spf1 -all"
example.com.             76554   IN   NS    hera.ns.cloudflare.com.
1.1.1.1.in-addr.arpa.    913     IN   PTR   one.one.one.one.
```

Le `MX` réduit à `.` déclare que le domaine ne reçoit aucun courrier ([RFC 7505](https://www.rfc-editor.org/rfc/rfc7505)).

## TTL

Le **TTL** (*Time To Live*, durée de vie) est le nombre de secondes pendant lesquelles un résolveur peut garder la réponse en mémoire : le **cache**. Il évite de refaire tout le chemin à chaque fois.

```text
t = 0 s      question -> serveur d'autorité : « 203.0.113.10, TTL 300 »
t = 100 s    question -> cache : même réponse, TTL restant 200
t = 200 s    l'adresse change chez le propriétaire du domaine
t = 250 s    question -> cache : encore l'ancienne adresse
t = 300 s    l'entrée expire ; la question suivante obtient la nouvelle
```

| TTL | Avantage | Inconvénient |
|---|---|---|
| Court (quelques minutes) | Un changement se voit vite | Plus de questions, donc plus de charge |
| Long (un jour) | Moins de trafic, réponses rapides | Un changement met longtemps à se voir |

Avant de déplacer un serveur, on abaisse le TTL, on attend l'ancien TTL, puis on change l'adresse.

Le cache est à plusieurs niveaux : résolveur récursif, système, parfois le programme lui-même (un navigateur). Sous Linux avec `systemd-resolved` (un service de résolution fourni par certaines distributions), la commande [`resolvectl flush-caches`](https://man7.org/linux/man-pages/man1/resolvectl.1.html) vide le cache local (**non rejouée**).

## Cache négatif

Une absence de réponse se retient aussi ([RFC 2308](https://www.rfc-editor.org/rfc/rfc2308)).

| Cas | Sens |
|---|---|
| `NXDOMAIN` | Le nom n'existe pas |
| `NOERROR` sans réponse (*NODATA*) | Le nom existe, mais pas pour ce type |

La durée est la plus petite des deux valeurs de la fiche `SOA` de la zone : son TTL et son dernier champ.

```bash
# +authority : affiche la section « autorité », où se trouve la fiche SOA
dig +noall +authority nexistepas.example.com A
```

Sortie relevée le 28/12/2026 (coupée ici en deux lignes entre parenthèses) :

```text
example.com. 1800 IN SOA elliott.ns.cloudflare.com. dns.cloudflare.com. (
    2422151317 10000 2400 604800 1800 )
```

| Champ de la fiche | Valeur | Sens |
|---|---|---|
| Serveur principal | `elliott.ns.cloudflare.com.` | La référence de la zone |
| Contact | `dns.cloudflare.com.` | Une adresse de courrier, le premier point tenant lieu de `@` |
| Numéro de série | `2422151317` | Change à chaque modification de la zone |
| Trois délais | `10000 2400 604800` | Recopie vers les serveurs secondaires : relecture, nouvel essai, expiration |
| Dernier champ | `1800` | Borne la durée du cache négatif |

Ici la réponse « n'existe pas » peut être gardée 1800 secondes, soit 30 minutes. Un nom demandé **avant** sa création reste donc introuvable un moment.

## DNS chiffré

Une question DNS classique circule en clair : quiconque voit passer le trafic lit les noms demandés.

| Variante | Transport | Port | Référence |
|---|---|---|---|
| DNS classique | UDP ou TCP, en clair | 53 | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| **DoT** (*DNS over TLS*) | TCP, chiffré par TLS | 853 | [RFC 7858](https://www.rfc-editor.org/rfc/rfc7858) |
| **DoH** (*DNS over HTTPS*) | Dans le protocole chiffré du web | 443 | [RFC 8484](https://www.rfc-editor.org/rfc/rfc8484) |
| **DoQ** (*DNS over QUIC*) | [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) | 853 (UDP) | [RFC 9250](https://www.rfc-editor.org/rfc/rfc9250) |

**TLS** (*Transport Layer Security*) est le protocole de chiffrement qui protège aussi les pages `https` ([principes du chiffrement](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)).

| Ce que le chiffrement protège | Ce qu'il ne fait pas |
|---|---|
| La lecture et la modification entre le poste et le résolveur | Cacher les noms au résolveur lui-même |
| | Prouver que les données viennent bien du propriétaire du domaine : c'est le rôle de **DNSSEC** ([RFC 4033](https://www.rfc-editor.org/rfc/rfc4033)), qui signe les enregistrements |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire qu'un changement DNS est immédiat | Les caches gardent l'ancienne valeur jusqu'à la fin du TTL | Abaisser le TTL à l'avance |
| Tester un nom avant de l'avoir créé | La réponse négative reste en cache | Créer, puis interroger ; au besoin, demander au serveur d'autorité (`dig @serveur`) |
| Ajouter un `CNAME` à côté d'un `MX` ou d'un `A` | Un alias ne porte rien d'autre | Utiliser un `A` / `AAAA` |
| Mettre un secret dans un `TXT` | Il est public | Ne rien y écrire de confidentiel |
| Confondre chiffrement et authenticité | DoT et DoH ne signent pas les données | Vérifier aussi le certificat du site |

## Bonnes pratiques

- Publier `A` et `AAAA` quand le serveur répond vraiment en IPv4 et en IPv6.
- Choisir le TTL selon la fréquence des changements prévus.
- Vérifier une modification sur le serveur faisant autorité, puis sur un résolveur.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Enregistrement | Nom, durée, type, valeur |
| Types courants | A, AAAA, CNAME, MX, TXT, NS, PTR |
| TTL | Durée maximale de mise en cache, en secondes |
| Cache négatif | L'inexistence se retient aussi |
| Chiffrement | DoT, DoH, DoQ protègent le trajet vers le résolveur |
