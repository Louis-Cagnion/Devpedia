---
order: 5
---

# API : authentification, pagination et reprises

Une API réelle doit savoir qui l'appelle, découper ses grandes listes et survivre aux coupures : le réseau perd des réponses et les serveurs sont parfois débordés. La forme des [ressources REST](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) est supposée connue.

## Clé, Basic, jeton

L'**authentification** prouve qui appelle ; l'[autorisation](/?c=securite&s=fondamentaux&p=authentification-vs-autorisation) décide de ce qu'il a le droit de faire.

| Moyen | Ce qui est envoyé | Remarque |
|---|---|---|
| **Clé d'API** | Une longue chaîne secrète, dans un en-tête choisi par l'API (`X-Api-Key`, par exemple) | Identifie un programme |
| **Basic** ([RFC 7617](https://www.rfc-editor.org/rfc/rfc7617)) | `Authorization: Basic` suivi du nom et du mot de passe codés en base64 (un codage, pas un chiffrement) | [Détail](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest) |
| **Jeton porteur** ([RFC 6750](https://www.rfc-editor.org/rfc/rfc6750)) | `Authorization: Bearer <jeton>` : quiconque détient le jeton est accepté | Souvent temporaire : [JWT](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens), [OAuth 2.0](/?c=securite&s=delegation-et-federation-didentite&p=oauth2-et-openid-connect) |

Les trois ne valent que sous [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats). Une requête sans preuve valide reçoit `401` avec l'en-tête `WWW-Authenticate`. Les règles de conduite sont dans [la sécurité des API](/?c=securite&s=cybersecurite&p=securite-api-web).

## Le serveur d'exemple

`api_commandes.py` exige un jeton, pagine, tombe en panne deux fois sur `/instable` et répond trop lentement à certaines commandes.

```python
import hmac
import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

JETON = "jeton-de-demonstration"                  # valeur d'exemple, jamais en production
commandes = [{"id": n, "article": f"livre {n}"} for n in range(1, 6)]
deja_traitees = {}                                # clé d'idempotence : réponse donnée
pannes = [503, 503]                               # deux échecs avant de répondre


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def envoyer(self, statut, donnees, extra=()):
        corps = json.dumps(donnees).encode()
        self.send_response(statut)
        for nom, valeur in extra:
            self.send_header(nom, valeur)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def autorise(self):                           # vérifie « Authorization: Bearer ... »
        recu = self.headers.get("Authorization", "").encode()
        if hmac.compare_digest(recu, f"Bearer {JETON}".encode()):   # durée constante
            return True
        self.envoyer(401, {"erreur": "jeton absent ou faux"}, [("WWW-Authenticate", "Bearer")])
        return False

    def do_GET(self):
        adresse = urlparse(self.path)
        if adresse.path == "/instable" and pannes:
            self.envoyer(pannes.pop(), {"erreur": "occupé"}, [("Retry-After", "1")])
        elif adresse.path == "/instable":
            self.envoyer(200, {"etat": "rétabli"})
        elif self.autorise():                     # tout le reste demande le jeton
            parametres = parse_qs(adresse.query)
            apres = int(parametres.get("apres", ["0"])[0])     # dernier id déjà reçu
            page = [c for c in commandes if c["id"] > apres][:2]    # 2 par page
            suite = []
            if page and page[-1]["id"] < commandes[-1]["id"]:  # il en reste
                suite = [("Link", f'</commandes?apres={page[-1]["id"]}>; rel="next"')]
            self.envoyer(200, page, suite)

    def do_POST(self):
        taille = int(self.headers.get("Content-Length", 0))
        demande = json.loads(self.rfile.read(taille))
        if not self.autorise():
            return
        cle = self.headers.get("Idempotency-Key")
        if cle in deja_traitees:                  # même demande : même réponse
            self.envoyer(201, deja_traitees[cle])
            return
        commande = {"id": len(commandes) + 1, "article": demande["article"]}
        commandes.append(commande)                # l'effet a lieu ici
        if cle:
            deja_traitees[cle] = commande
        if demande["article"] == "lent":
            time.sleep(2)                         # réponse trop tardive pour le client
        try:
            self.envoyer(201, commande)
        except BrokenPipeError:                   # le client est déjà parti
            pass


ThreadingHTTPServer(("127.0.0.1", 8485), Api).serve_forever()
```

`hmac.compare_digest` compare en un temps qui ne dépend pas du premier caractère faux, ce qui empêche de [deviner un secret en chronométrant](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest#comparer-les-secrets-en-temps-constant).

## Pagination

La **pagination** renvoie une longue liste par pages.

| Méthode | Requête | Limite |
|---|---|---|
| Par **décalage** (*offset*) | `?debut=20&nombre=10` | Une insertion au début décale tout : doublons ou oublis |
| Par **curseur** | `?apres=20` : « après l'élément 20 » | Pas de saut direct à la page 50 |

La suite peut s'annoncer dans l'en-tête `Link` ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)) :

```text
Link: </commandes?apres=2>; rel="next"
```

`rel="next"` dit que l'adresse est la page suivante ; le client la suit sans la fabriquer, et s'arrête quand l'en-tête disparaît.

## Délais d'attente et reprises

Sans **délai d'attente** (*timeout*), un appel peut rester bloqué indéfiniment. Après un échec **passager**, réessayer aide ; réessayer tout de suite et sans fin aggrave la panne.

| Échec | Réessayer ? |
|---|---|
| `400`, `401`, `403`, `404` | Non : la même requête échouera |
| `429`, `503` | Oui, après le délai de [`Retry-After`](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle#retry-after-reviens-plus-tard) s'il est donné |
| `502`, `504` | Oui, avec prudence |
| Pas de réponse | Seulement si l'opération est idempotente ou protégée |

Le **recul exponentiel** double l'attente à chaque essai ; la **gigue** (*jitter*) y ajoute une part de hasard pour que des clients tombés ensemble ne reviennent pas ensemble.

```text
 essai 1 --échec--> 0,5 s --essai 2 --échec--> 1 s --essai 3 --échec--> 2 s --essai 4
```

## Idempotence

Quand la réponse se perd, le client ignore si la commande a été créée.

```text
 client                                    serveur
   |-- POST /commandes ------------------->|  crée la commande 6
   |          (réponse trop tardive)       |
   |-- POST /commandes, même clé --------->|  clé connue : renvoie la commande 6
   |<------------------ 201 commande 6 ----|  aucune seconde commande
```

La parade : le client crée une **clé d'idempotence** unique par intention, et la répète à chaque essai ; le serveur garde la réponse sous cette clé. L'en-tête `Idempotency-Key` est largement cité mais reste un [brouillon de l'IETF](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/) (l'organisme qui publie les RFC), pas une norme : lisez la documentation de l'API visée.

## Le client qui fait tout cela

`client_robuste.py` :

```python
import json
import random
import time
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:8485"
AUTH = {"Authorization": "Bearer jeton-de-demonstration"}


def appeler(chemin, entetes=None, corps=None, essais=4):
    """Appelle l'API et réessaie les échecs passagers."""
    for essai in range(1, essais + 1):
        requete = urllib.request.Request(BASE + chemin, data=corps, headers=entetes or {})
        attente = 0.5 * 2 ** (essai - 1)          # recul : 0,5 puis 1 puis 2 secondes
        try:
            with urllib.request.urlopen(requete, timeout=1) as reponse:  # 1 s au plus
                return reponse.headers, json.load(reponse)
        except urllib.error.HTTPError as erreur:  # le serveur a répondu une erreur
            if erreur.code not in (429, 502, 503, 504) or essai == essais:
                raise                             # réessayer n'y changerait rien
            attente = float(erreur.headers.get("Retry-After", attente))  # en secondes
            cause = f"statut {erreur.code}"
        except (TimeoutError, urllib.error.URLError):   # pas de réponse à temps
            if essai == essais:
                raise
            cause = "pas de réponse"
        attente += random.uniform(0, 0.2)         # gigue : décale les clients entre eux
        print(f"  essai {essai} : {cause}, nouvel essai")
        time.sleep(attente)


print("1. reprises")
print(" ", appeler("/instable")[1])

print("2. pagination")
chemin = "/commandes"
while chemin:                                     # suit les liens rel="next"
    entetes, page = appeler(chemin, AUTH)
    print(" ", [commande["id"] for commande in page])
    lien = entetes.get("Link")
    chemin = lien.split(">")[0].lstrip("<") if lien else None   # un seul lien ici

print("3. idempotence")
entetes = AUTH | {"Idempotency-Key": str(uuid.uuid4())}   # une clé par commande voulue
print(" ", appeler("/commandes", entetes, b'{"article": "lent"}')[1])
```

Lancé contre le serveur (`python3 api_commandes.py`, puis `python3 client_robuste.py`), il affiche :

```text
1. reprises
  essai 1 : statut 503, nouvel essai
  essai 2 : statut 503, nouvel essai
  {'etat': 'rétabli'}
2. pagination
  [1, 2]
  [3, 4]
  [5]
3. idempotence
  essai 1 : pas de réponse, nouvel essai
  {'id': 6, 'article': 'lent'}
```

La commande 6 n'existe qu'une fois : la dernière page de la liste se termine par elle.

```bash
# -H : ajoute l'en-tête du jeton ; apres=4 : les commandes suivant la 4e
curl -s -H 'Authorization: Bearer jeton-de-demonstration' \
    'http://127.0.0.1:8485/commandes?apres=4'
```

```text
[{"id": 5, "article": "livre 5"}, {"id": 6, "article": "lent"}]
```

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Aucun délai d'attente | Le programme se fige | Un délai sur chaque appel |
| Réessayer un `POST` sans clé | Doublons : deux paiements | Clé d'idempotence, ou ne pas réessayer |
| Réessayer en boucle serrée | Le serveur déjà débordé s'effondre | Recul, gigue, nombre d'essais borné |
| Secret dans l'adresse (`?cle=...`) | Il finit dans les [journaux](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web#les-journaux-d-acces-et-d-erreur) | Dans un en-tête |
| Deux requêtes de même clé traitées en même temps | Les deux passent le contrôle avant l'enregistrement (cas du serveur d'exemple) | Contrainte d'unicité en base, réponse `409` à la seconde |
| Même clé, corps différent | L'ancienne réponse serait rendue | Refuser (`422` dans le brouillon) |

## Bonnes pratiques

- Donner aux jetons une durée limitée et les droits strictement utiles.
- [Limiter le débit](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#la-limitation-de-debit) côté serveur et annoncer `Retry-After`.
- Conserver les clés d'idempotence au moins aussi longtemps que les clients réessaient.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Identité | Clé, Basic ou jeton, toujours sous HTTPS |
| Pagination | Curseur et `Link: rel="next"` |
| Reprises | Seulement les échecs passagers, avec recul et gigue |
| Idempotence | Une clé par intention, réponse mémorisée |
