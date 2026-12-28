---
order: 2
---

# Les versions de HTTP

HTTP a changé de forme plusieurs fois sans changer de sens : méthodes, codes et en-têtes sont les mêmes ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)). Ce qui change, c'est la façon de les **transporter**. Les [requêtes et réponses](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) sont supposées connues.

## HTTP/1.0 et 1.1

Les messages sont du texte, envoyé sur une connexion [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp). La [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) décrit HTTP/1.1.

| Point | HTTP/1.0 | HTTP/1.1 |
|---|---|---|
| Connexion | Une par requête, sauf demande explicite | **Persistante** par défaut : elle sert à plusieurs requêtes |
| En-tête `Host` | Facultatif | Obligatoire : un serveur peut héberger plusieurs sites |
| Corps de taille inconnue | Fermeture de la connexion | Envoi **par morceaux** (*chunked*), chacun précédé de sa taille |

Une connexion persistante évite de refaire l'[ouverture en trois échanges](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#trois-echanges) à chaque fichier. Mais les réponses y arrivent **dans l'ordre des demandes** : une réponse lente bloque les suivantes. C'est le **blocage en tête de file** (*head-of-line blocking*).

## HTTP/2

La [RFC 9113](https://www.rfc-editor.org/rfc/rfc9113) garde TCP et remplace le texte par des **trames** binaires (de petits blocs étiquetés).

```text
 HTTP/1.1, une connexion          HTTP/2, une connexion
 requête A  -------->             [A][B][C]  --------->   trois « flux » mêlés
            <-------- réponse A              <---------   [B][A][B][C][A]
 requête B  -------->
            <-------- réponse B
```

| Apport | Définition |
|---|---|
| **Multiplexage** | Plusieurs échanges simultanés, chacun dans son **flux** (*stream*) numéroté |
| **HPACK** ([RFC 7541](https://www.rfc-editor.org/rfc/rfc7541)) | Compression des en-têtes répétés d'une requête à l'autre |
| Contrôle de flux par flux | Un flux que son lecteur n'absorbe pas cesse d'être alimenté, sans occuper toute la connexion |
| *Server push* | Le serveur envoie une ressource avant qu'on la demande (le client peut le désactiver) ; les principaux navigateurs l'ont depuis abandonné ([Chrome](https://developer.chrome.com/blog/removing-push), [Firefox](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/132)) |

HTTP/2 supprime le blocage entre réponses, mais pas celui de TCP : un paquet perdu retarde **tous** les flux ([voir QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic#flux-independants)).

## HTTP/3 sur QUIC

**HTTP/3** ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114)) transporte le même HTTP sur [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic), lui-même porté par [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#un-datagramme-udp). Les en-têtes sont compressés avec **QPACK** ([RFC 9204](https://www.rfc-editor.org/rfc/rfc9204)), une variante de HPACK adaptée à des flux qui arrivent dans le désordre.

| | HTTP/1.1 | HTTP/2 | HTTP/3 |
|---|---|---|---|
| Format | Texte | Binaire | Binaire |
| Transport | TCP | TCP | QUIC (sur UDP) |
| Échanges simultanés par connexion | Non | Oui | Oui |
| Une perte bloque | La connexion | Toute la connexion | Le seul flux touché |
| Chiffrement | Facultatif | TLS en pratique, `h2c` en clair possible | Toujours |

## Négociation de la version

Client et serveur doivent s'accorder.

| Cas | Mécanisme |
|---|---|
| HTTP/2 ou 1.1 en HTTPS | **ALPN** ([RFC 7301](https://www.rfc-editor.org/rfc/rfc7301)) : pendant la [poignée de main TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), le client propose `h2` et `http/1.1`, le serveur choisit |
| Passage à HTTP/3 | Le serveur l'annonce avec l'en-tête `Alt-Svc: h3=":443"` ; le client essaie ensuite en QUIC |
| Port UDP filtré | Le client se replie sur HTTP/2 ou 1.1 |

### Voir la négociation

Un serveur d'essai [Node.js](/?c=langages&s=javascript&p=javascript) (un programme qui exécute du JavaScript hors du navigateur), à enregistrer sous `serveur_versions.js`, accepte les deux versions. Il lui faut un certificat : les fichiers `serveur.key`, `serveur.pem` et `ca.pem` sont fabriqués [au chapitre suivant](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats#fabriquer-une-chaine-d-essai).

```javascript
const http2 = require("node:http2");                  // HTTP/2, avec repli HTTP/1.1
const fs = require("node:fs");                        // lecture des fichiers

const options = {
  key: fs.readFileSync("serveur.key"),                // clé privée
  cert: fs.readFileSync("serveur.pem"),               // certificat
  allowHTTP1: true,                                   // accepte aussi HTTP/1.1
};

const serveur = http2.createSecureServer(options, (requete, reponse) => {
  reponse.setHeader("content-type", "text/plain");    // en-tête de réponse
  reponse.end(`vous parlez HTTP/${requete.httpVersion}\n`);   // version utilisée
});

serveur.listen(8482, "127.0.0.1");                    // cette machine, port 8482
```

```bash
node serveur_versions.js &   # & : le serveur tourne en arrière-plan
# --cacert : fait confiance à l'autorité d'essai ; -v : affiche le dialogue
curl -sv --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    --http1.1 https://www.exemple.test:8482/
curl -sv --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    --http2 https://www.exemple.test:8482/
```

Lignes utiles des deux sorties :

```text
* ALPN: curl offers http/1.1
* ALPN: server accepted http/1.1
> GET / HTTP/1.1
< HTTP/1.1 200 OK
vous parlez HTTP/1.1

* ALPN: curl offers h2,http/1.1
* ALPN: server accepted h2
> GET / HTTP/2
< HTTP/2 200
vous parlez HTTP/2.0
```

### Compter les connexions

Trois adresses demandées en parallèle (`-Z`) ; `%{num_connects}` affiche le nombre de connexions ouvertes pour chacune.

```bash
# {a,b,c} : curl fabrique trois adresses ; -o /dev/null : jette le corps
curl -s -Z --http1.1 --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    -o /dev/null -w '%{url_effective} : %{num_connects}\n' \
    'https://www.exemple.test:8482/{a,b,c}'
# la même commande en HTTP/2
curl -s -Z --http2 --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    -o /dev/null -w '%{url_effective} : %{num_connects}\n' \
    'https://www.exemple.test:8482/{a,b,c}'
```

| Version | Connexions ouvertes pour `a`, `b`, `c` |
|---|---|
| HTTP/1.1 | 1, 1, 1 : une connexion par demande simultanée |
| HTTP/2 | 1, 0, 0 : les trois partagent la même |

HTTP/3 n'est pas essayé ici : le `curl` utilisé (8.5.0) répond que l'option `--http3` n'est pas prise en charge.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire qu'il faut réécrire une application pour HTTP/2 | Le sens des messages ne change pas | Activer la version sur le serveur ou le [proxy](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit) |
| Garder des astuces de HTTP/1.1 (fichiers regroupés, images sur plusieurs domaines) | Le multiplexage réduit leur intérêt, et plusieurs domaines obligent à plusieurs connexions | Mesurer avant de les conserver |
| Ouvrir seulement TCP 443 pour HTTP/3 | QUIC passe par UDP | Autoriser aussi UDP |
| Envoyer `Connection: close` partout | Chaque requête paie une nouvelle ouverture | Réutiliser les connexions |

## Bonnes pratiques

- Laisser le serveur web négocier la version ([Caddy, nginx, Apache](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web)).
- Dans un programme, réutiliser le même objet de connexion pour plusieurs requêtes.
- Vérifier la version réellement utilisée (`curl -v`, outils du navigateur) avant de conclure.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Sens | Identique dans toutes les versions |
| HTTP/1.1 | Texte, connexion persistante, une réponse à la fois |
| HTTP/2 | Trames binaires, flux multiplexés sur TCP |
| HTTP/3 | Sur QUIC : une perte ne bloque qu'un flux |
| Choix | ALPN pour `h2`, `Alt-Svc` pour annoncer `h3` |
