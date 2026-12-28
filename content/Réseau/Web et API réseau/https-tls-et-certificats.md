---
order: 3
---

# HTTPS, TLS et certificats

**HTTPS** est HTTP transporté dans **TLS** (*Transport Layer Security*), la couche qui chiffre les échanges. La version 1.3 est définie par la [RFC 9846](https://www.rfc-editor.org/rfc/rfc9846). Le chapitre [serveurs web](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web#les-ports-80-et-443-et-https) montre comment activer HTTPS sur un serveur ; ici, on regarde ce que le protocole garantit et comment il le vérifie.

## Trois garanties

| Garantie | Question | Moyen |
|---|---|---|
| **Confidentialité** | Un intermédiaire peut-il lire ? | Chiffrement |
| **Intégrité** | Peut-il modifier sans que cela se voie ? | Contrôle d'authenticité de chaque bloc |
| **Authentification du serveur** | Est-ce bien `www.exemple.test` ? | Certificat |

TLS ne dit rien de l'honnêteté du site, ni de ce que le serveur fait des données reçues.

Un **certificat** est un fichier public qui lie un nom à une **clé publique**, avec la signature d'une **autorité de certification** (CA). La clé publique va de pair avec une **clé privée** que seul le serveur détient ([cryptographie appliquée](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)).

## La poignée de main

La **poignée de main** (*handshake*) est l'échange d'ouverture qui précède les données, après l'[ouverture TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#trois-echanges).

```text
 client                                             serveur
   | ClientHello  (nom demandé, clé éphémère) ------->|
   |<---------- ServerHello  (clé éphémère)           |
   |<---------- EncryptedExtensions   (chiffré d'ici) |
   |<---------- Certificate                           |
   |<---------- CertificateVerify  (preuve de la clé) |
   |<---------- Finished                              |
   | Finished ---------------------------------------->|
   |====== requête HTTP chiffrée ====================>|
```

| Message | Ce qu'il apporte |
|---|---|
| `ClientHello`, `ServerHello` | Les **clés éphémères** (jetables, propres à cette connexion) d'où les deux côtés tirent le même secret |
| `EncryptedExtensions` | Des réglages, déjà chiffrés |
| `Certificate` | La chaîne de certificats |
| `CertificateVerify` | Une signature qui prouve que le serveur possède la clé privée |
| `Finished` | Un contrôle que personne n'a altéré l'échange |

Ces clés jetables donnent la **confidentialité persistante** : voler plus tard la clé privée du serveur ne déchiffre pas les anciennes conversations enregistrées (RFC 9846). Les modes à 0 ou 1 aller-retour sont repris par [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic#poignee-de-main-avec-tls).

## La chaîne de confiance

Votre système et votre navigateur gardent une liste d'**autorités racines** auxquelles ils font confiance. Le certificat d'un site est le plus souvent signé par une **autorité intermédiaire**, elle-même signée par une racine.

```text
 autorité racine        (déjà dans le magasin de confiance de la machine)
      | signe
 autorité intermédiaire (envoyée par le serveur)
      | signe
 certificat du site     (envoyé par le serveur)
```

Le client vérifie chaque maillon ([RFC 5280](https://www.rfc-editor.org/rfc/rfc5280)) :

| Contrôle | Échec typique |
|---|---|
| La signature de chaque certificat remonte à une racine connue | Autorité inconnue |
| La date du jour est dans la période de validité | Certificat expiré |
| Le nom demandé figure dans le champ **SAN** (*Subject Alternative Name*) | Mauvais nom |
| Le certificat n'a pas été révoqué (annulé avant son terme), selon le logiciel | Certificat annulé |

### Fabriquer une chaîne d'essai

[`openssl`](https://docs.openssl.org) est une boîte à outils en ligne de commande pour ces fichiers. On crée une autorité, puis un certificat de site signé par elle.

```bash
# autorité d'essai : clé ca.key et certificat ca.pem, valable 30 jours, sans mot de passe
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -keyout ca.key -out ca.pem \
    -subj "/CN=Autorite d'essai"
# clé du site et demande de signature (serveur.csr)
openssl req -newkey rsa:2048 -nodes -keyout serveur.key -out serveur.csr \
    -subj "/CN=www.exemple.test"
# les noms couverts (SAN) et « ceci n'est pas une autorité »
printf 'subjectAltName=DNS:www.exemple.test\nbasicConstraints=CA:FALSE\n' > serveur.ext
# l'autorité signe la demande
openssl x509 -req -in serveur.csr -CA ca.pem -CAkey ca.key -CAcreateserial -days 30 \
    -extfile serveur.ext -out serveur.pem
```

Ici il n'y a pas d'intermédiaire. Lire le certificat obtenu :

```bash
# -noout : n'affiche pas le fichier lui-même ; -ext : affiche l'extension demandée
openssl x509 -in serveur.pem -noout -subject -issuer -dates -ext subjectAltName
```

```text
subject=CN = www.exemple.test
issuer=CN = Autorite d'essai
notBefore=Dec 28 09:41:49 2026 GMT
notAfter=Jan 27 09:41:49 2027 GMT
X509v3 Subject Alternative Name:
    DNS:www.exemple.test
```

### Observer les vérifications

`openssl s_server` joue un serveur d'essai, `openssl s_client` un client.

```bash
# serveur d'essai sur le port 8483 ; -www : il répond par une page de diagnostic
openssl s_server -accept 127.0.0.1:8483 -cert serveur.pem -key serveur.key -www -quiet &
# -servername : le nom demandé ; -verify_hostname : le nom à contrôler
openssl s_client -connect 127.0.0.1:8483 -servername www.exemple.test \
    -CAfile ca.pem -verify_hostname www.exemple.test </dev/null
```

`</dev/null` ferme aussitôt la saisie pour que la commande se termine. Lignes utiles :

```text
 0 s:CN = www.exemple.test
   i:CN = Autorite d'essai
Verification: OK
Verified peername: www.exemple.test
New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384
```

`s:` est le sujet du certificat, `i:` son émetteur. Avec `-msg`, la même commande liste les messages du schéma précédent, dans l'ordre.

Trois façons d'échouer :

| Essai | Message obtenu |
|---|---|
| Sans `-CAfile` (autorité inconnue) | `unable to verify the first certificate` |
| `-verify_hostname banque.exemple.test` | `hostname mismatch` |
| Date portée après l'expiration (`openssl verify -attime`) | `certificate has expired` |

`curl` refuse de la même façon :

```bash
# le nom banque.exemple.test mène au serveur d'essai : le certificat ne le couvre pas
curl -sS --cacert ca.pem --resolve banque.exemple.test:8483:127.0.0.1 \
    https://banque.exemple.test:8483/
# sans --cacert : notre autorité d'essai est inconnue de la machine
curl -sS --resolve www.exemple.test:8483:127.0.0.1 https://www.exemple.test:8483/
```

```text
curl: (60) SSL: no alternative certificate subject name matches
    target host name 'banque.exemple.test'
curl: (60) SSL certificate problem: unable to get local issuer certificate
```

La tentation est de désactiver le contrôle : [voir ce que cela coupe réellement](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls).

## Le nom demandé : SNI

Une même adresse IP peut héberger plusieurs sites. Le client annonce le nom voulu dans le `ClientHello` avec **SNI** (*Server Name Indication*, [RFC 6066](https://www.rfc-editor.org/rfc/rfc6066)), pour que le serveur choisisse le bon certificat.

```bash
# -cert2 et -key2 : second certificat, servi quand le nom est autre.exemple.test
openssl s_server -accept 127.0.0.1:8483 -cert serveur.pem -key serveur.key \
    -servername autre.exemple.test -cert2 autre.pem -key2 autre.key -www -quiet &
```

`autre.pem` et `autre.key` se fabriquent comme ceux du site, avec l'autre nom (arrêter d'abord le premier serveur, qui occupe le port : `kill %1` arrête la tâche de fond).

| `-servername` envoyé | Sujet du certificat reçu |
|---|---|
| `www.exemple.test` | `CN = www.exemple.test` |
| `autre.exemple.test` | `CN = autre.exemple.test` |

SNI part en clair : un observateur peut lire le nom du site visité, sauf avec l'extension *Encrypted Client Hello* ([RFC 9849](https://www.rfc-editor.org/rfc/rfc9849)).

## Renouvellement

Un certificat a une date de fin. Passée celle-ci, tous les clients refusent la connexion.

| Étape | Moyen |
|---|---|
| Obtenir un certificat reconnu | Une autorité comme [Let's Encrypt](https://letsencrypt.org/docs/), gratuite |
| Prouver qu'on contrôle le nom, puis renouveler sans intervention | Le protocole **ACME** ([RFC 8555](https://www.rfc-editor.org/rfc/rfc8555)) |
| Surveiller | Une alerte bien avant la date `notAfter` |

La durée de validité des certificats publics est courte et évolue : la [FAQ de Let's Encrypt](https://letsencrypt.org/docs/faq/) donne la sienne.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Désactiver la vérification pour « faire marcher » | N'importe qui peut se faire passer pour le serveur | Faire confiance au certificat précis (`--cacert`) |
| Oublier le certificat intermédiaire | Certains clients ne trouvent plus la chaîne | Servir la chaîne complète |
| Commettre la clé privée dans un dépôt | Elle permet d'usurper le site | Fichier protégé, hors du dépôt ; la remplacer si elle fuite |
| Mettre le nom seulement dans `CN` | Les clients contrôlent le SAN | Toujours remplir `subjectAltName` |
| Renouveler à la main | Oubli, puis site en panne | Automatiser avec ACME et surveiller |

## Bonnes pratiques

- Rediriger HTTP vers HTTPS.
- Laisser le serveur web ou le proxy gérer TLS, avec ses réglages par défaut tenus à jour.
- Ne réserver les certificats auto-signés qu'aux essais.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Garanties | Confidentialité, intégrité, authentification du serveur |
| Chaîne | Site, intermédiaire, racine de confiance |
| Vérifications | Signature, dates, nom (SAN) |
| SNI | Nom demandé, visible sans ECH |
| Fin de validité | Renouveler automatiquement |
