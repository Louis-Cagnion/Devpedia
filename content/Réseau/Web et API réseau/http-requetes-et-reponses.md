---
order: 1
---

# HTTP : requêtes, réponses et en-têtes

**HTTP** est un protocole (un ensemble de règles d'échange) de questions et de réponses : un **client** envoie une **requête**, un **serveur** renvoie une **réponse**. Ce chapitre ouvre les deux messages octet par octet ; la [première vue d'ensemble](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) est supposée lue. La définition officielle est la [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (une *RFC* est un document qui décrit une norme d'Internet).

## Anatomie d'un échange

Pour voir de vrais messages, deux petits programmes [Python](/?c=langages&s=python&p=python) tournent sur la même machine, à l'adresse `127.0.0.1` (qui désigne toujours « moi-même »). Le serveur, dans `serveur_http.py`, avec le module [`http.server`](https://docs.python.org/3/library/http.server.html) :

```python
from http.server import BaseHTTPRequestHandler, HTTPServer


class Page(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"          # répond en HTTP/1.1 (1.0 par défaut)

    def do_GET(self):                      # appelée pour chaque requête GET
        corps = "Bonjour\n".encode()       # le corps, converti en octets
        self.send_response(200)            # ligne de statut, plus Server et Date
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))   # taille en octets
        self.end_headers()                 # la ligne vide qui clôt les en-têtes
        self.wfile.write(corps)            # le corps


HTTPServer(("127.0.0.1", 8481), Page).serve_forever()   # cette machine, port 8481
```

Le client, dans `client_brut.py`, écrit la requête à la main avec une [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#la-socket) (la prise réseau d'un programme) :

```python
import socket

lignes = [
    "GET /bonjour HTTP/1.1",              # ligne de requête
    "Host: www.exemple.test",             # obligatoire en HTTP/1.1
    "Connection: close",                  # « ferme après la réponse »
    "",                                   # ligne vide : fin des en-têtes
    "",
]
requete = "\r\n".join(lignes).encode()    # chaque ligne finit par CR LF

with socket.create_connection(("127.0.0.1", 8481), timeout=5) as connexion:
    connexion.sendall(requete)            # envoie le texte tel quel
    reponse = b""                         # accumule les octets reçus
    while morceau := connexion.recv(4096):    # vide : le serveur a fermé
        reponse += morceau

print(repr(requete))                      # repr : montre \r et \n
print(reponse.decode())                   # la réponse, en clair
```

On lance `python3 serveur_http.py`, puis `python3 client_brut.py` dans un second terminal. La sortie (la date et la version de Python varient) :

```text
b'GET /bonjour HTTP/1.1\r\nHost: www.exemple.test\r\nConnection: close\r\n\r\n'
HTTP/1.1 200 OK
Server: BaseHTTP/0.6 Python/3.12.3
Date: Mon, 28 Dec 2026 09:41:42 GMT
Content-Type: text/plain; charset=utf-8
Content-Length: 8

Bonjour
```

`CR LF` (notés `\r\n`) sont les deux caractères « retour chariot » et « nouvelle ligne » qui terminent chaque ligne en HTTP/1.1 ([RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)).

| Partie de la requête | Exemple | Rôle |
|---|---|---|
| Méthode | `GET` | Ce que l'on veut faire |
| Cible | `/bonjour` | La ressource visée |
| Version | `HTTP/1.1` | La forme du message |
| En-têtes | `Host: www.exemple.test` | Informations sur la requête |
| Ligne vide | | Fin des en-têtes |
| Corps (facultatif) | des données envoyées | Absent d'un `GET` ordinaire |

La réponse a la même forme, avec une **ligne de statut** (`HTTP/1.1 200 OK`) à la place de la ligne de requête.

## Les méthodes : sûres, idempotentes

Deux propriétés disent ce que l'on a le droit de faire sans risque ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110), section 9.2) :

- **Sûre** : la méthode ne demande que de lire ; le client n'attend aucun changement sur le serveur.
- **Idempotente** : envoyer la même requête plusieurs fois vise le même effet que l'envoyer une fois.

| Méthode | Usage | Sûre | Idempotente |
|---|---|---|---|
| `GET` | Lire une ressource | Oui | Oui |
| `HEAD` | Comme `GET`, sans le corps | Oui | Oui |
| `OPTIONS` | Demander ce qui est permis | Oui | Oui |
| `POST` | Soumettre des données (créer, déclencher) | Non | Non |
| `PUT` | Remplacer la ressource à cette adresse | Non | Oui |
| `PATCH` | Modifier une partie ([RFC 5789](https://www.rfc-editor.org/rfc/rfc5789)) | Non | Non |
| `DELETE` | Supprimer | Non | Oui |

Cela décide de ce qu'un programme peut **rejouer** après une coupure : un `PUT` sans crainte, un `POST` seulement avec une protection ([voir les reprises](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse)).

Le serveur d'essai ne connaît que `GET` :

```bash
curl -sS -i -X DELETE http://127.0.0.1:8481/bonjour   # -i : en-têtes ; -X : la méthode
```

```text
HTTP/1.1 501 Unsupported method ('DELETE')
```

`501` signifie que le serveur ne sait pas traiter cette méthode. [`curl`](https://curl.se) est un outil qui envoie des requêtes depuis un terminal ; `-sS` cache la barre de progression mais garde les erreurs.

## Les en-têtes

Un **en-tête** est une ligne `Nom: valeur` ; la casse du nom ne compte pas.

| En-tête | Sens | Qui l'envoie |
|---|---|---|
| `Host` | Le nom du site demandé, obligatoire en HTTP/1.1 ([RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)) | Client |
| `User-Agent` | Le logiciel client | Client |
| `Accept` | Les formats que le client sait lire | Client |
| `Authorization` | La preuve d'identité | Client |
| `Content-Type` | Le format du corps | Les deux |
| `Content-Length` | La taille du corps en octets | Les deux |
| `Location` | L'adresse où aller (redirection) ou créée | Serveur |
| `Cache-Control` | Combien de temps garder une copie ([RFC 9111](https://www.rfc-editor.org/rfc/rfc9111)) | Les deux |

Avec `-v`, `curl` montre les deux côtés : `>` part, `<` revient.

```bash
# --resolve : « www.exemple.test, port 8481 » désigne 127.0.0.1, pour cet appel seulement
curl -v --resolve www.exemple.test:8481:127.0.0.1 http://www.exemple.test:8481/bonjour
```

```text
> GET /bonjour HTTP/1.1
> Host: www.exemple.test:8481
> User-Agent: curl/8.5.0
> Accept: */*
>
< HTTP/1.1 200 OK
< Content-Type: text/plain; charset=utf-8
< Content-Length: 8
```

(Extrait : les lignes `Server` et `Date` sont omises.) `*/*` veut dire « tous les formats ».

## Les codes de statut

Le premier chiffre donne la famille.

| Famille | Sens |
|---|---|
| `1xx` | Information provisoire |
| `2xx` | Réussite |
| `3xx` | Il faut aller ailleurs, ou la copie du client reste bonne |
| `4xx` | La requête pose problème |
| `5xx` | Le serveur a échoué |

Le détail de chaque code, de `Location` et de `Retry-After` est dans [codes de statut et en-têtes de contrôle](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle).

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Modifier des données avec `GET` | Un outil peut le rejouer tout seul | `GET` lit, les autres méthodes agissent |
| Croire un message fini au premier `recv` | [TCP ne garde pas les frontières](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#frontieres-des-messages) | Lire selon `Content-Length`, ou utiliser une bibliothèque |
| Oublier la ligne vide après les en-têtes | Le serveur attend la suite | Terminer par `\r\n\r\n` |
| Annoncer un `Content-Length` en caractères | La taille se compte en **octets** | Mesurer après encodage |
| Faire confiance à un en-tête reçu | Le client écrit ce qu'il veut | Le vérifier avant de s'en servir |

## Bonnes pratiques

- Choisir la méthode selon l'effet, pas selon la commodité.
- Toujours envoyer un `Content-Type` avec un corps.
- Passer par une bibliothèque HTTP ; réserver la requête à la main à l'apprentissage et au diagnostic.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Requête | Méthode, cible, version, en-têtes, ligne vide, corps éventuel |
| Réponse | Ligne de statut, en-têtes, ligne vide, corps |
| Sûre | Ne demande que de lire |
| Idempotente | La répétition vise le même effet |
| Outil | `curl -v` pour voir les deux sens |
