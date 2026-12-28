---
order: 9
---

# SSE et WebSocket

En [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) ordinaire, le serveur ne parle que si on l'interroge. Deux techniques permettent de recevoir des nouvelles en direct : **SSE** (*Server-Sent Events*) et **WebSocket**.

## Interroger en boucle

Le client redemande à intervalle fixe (*polling*). C'est simple et suffisant quand un retard de quelques dizaines de secondes est acceptable ; sinon, la plupart des requêtes ne rapportent rien. Le **long polling** garde la requête ouverte jusqu'à ce qu'il y ait du nouveau, puis le client en relance une.

```text
 polling      ?  non   ?  non   ?  oui
 long polling ?.............oui  ?...........
 SSE          ?....nouvelle....nouvelle....nouvelle
 WebSocket    <==== les deux sens, à tout moment ====>
```

## SSE

SSE est une réponse HTTP qui **ne se termine pas** : le serveur y ajoute des événements au fil du temps. Le format est défini par la [norme HTML](https://html.spec.whatwg.org/multipage/server-sent-events.html), de type `text/event-stream`, toujours en UTF-8.

| Ligne | Sens |
|---|---|
| `data: texte` | Le contenu de l'événement |
| `event: nom` | Son genre |
| `id: 7` | Son numéro, retenu par le client |
| `retry: 1000` | Délai avant reconnexion, en millisecondes |
| `: texte` | Commentaire ignoré, utile pour garder la connexion en vie |
| Ligne vide | Fin de l'événement |

`serveur_sse.py` envoie deux événements, puis ferme volontairement la réponse pour provoquer une reconnexion :

```python
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

nouvelles = ["commande reçue", "paquet préparé", "paquet parti", "paquet livré"]


class Flux(BaseHTTPRequestHandler):
    def do_GET(self):
        dernier = int(self.headers.get("Last-Event-ID", 0))     # où reprendre
        if dernier >= len(nouvelles):                           # plus rien à dire
            self.send_response(204)                             # « ne reviens pas »
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")   # le type du flux
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(b"retry: 1000\n\n")                    # reconnexion : 1 000 ms
        for numero in range(dernier + 1, min(dernier + 2, len(nouvelles)) + 1):
            bloc = f"id: {numero}\nevent: suivi\ndata: {nouvelles[numero - 1]}\n\n"
            self.wfile.write(bloc.encode())                     # ligne vide : fin
            self.wfile.flush()                                  # envoie sans attendre
            time.sleep(0.3)
        # la réponse se ferme ici : c'est une coupure provoquée pour l'essai


ThreadingHTTPServer(("127.0.0.1", 8488), Flux).serve_forever()
```

```bash
curl -sN -i http://127.0.0.1:8488/suivi   # -N : affiche dès l'arrivée, sans tampon
```

```text
HTTP/1.0 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache

retry: 1000

id: 1
event: suivi
data: commande reçue

id: 2
event: suivi
data: paquet préparé
```

(Les lignes `Server` et `Date` sont omises.)

## Reconnexion

Le navigateur fournit l'objet `EventSource`, qui lit le flux et **se reconnecte seul** en envoyant l'en-tête `Last-Event-ID`.

```javascript
const source = new EventSource("/suivi");            // ouvre le flux
source.addEventListener("suivi", (evenement) => {    // les événements nommés « suivi »
  console.log(evenement.lastEventId, evenement.data);   // numéro et contenu
});
source.onerror = () => console.log("état", source.readyState);   // 0 : il reconnecte
```

Pour que le serveur arrête ces reconnexions, il répond `204`. `client_sse.py` refait ce travail à la main, pour le voir :

```python
import time
import urllib.request

URL = "http://127.0.0.1:8488/suivi"
dernier, delai = None, 3.0                       # ce qu'EventSource retient

while True:
    entetes = {"Accept": "text/event-stream"}
    if dernier:
        entetes["Last-Event-ID"] = dernier       # « j'en étais là »
    requete = urllib.request.Request(URL, headers=entetes)
    with urllib.request.urlopen(requete, timeout=5) as flux:
        if flux.status == 204:                   # le serveur demande d'arrêter
            break
        for ligne in flux:                       # lit au fil de l'arrivée
            champ, _, valeur = ligne.decode().rstrip("\n").partition(": ")
            if champ == "id":
                dernier = valeur
            elif champ == "retry":
                delai = int(valeur) / 1000       # millisecondes en secondes
            elif champ == "data":
                print(f"événement {dernier} : {valeur}")
    print(f"connexion fermée, reprise dans {delai} s")
    time.sleep(delai)
print("terminé")
```

```text
événement 1 : commande reçue
événement 2 : paquet préparé
connexion fermée, reprise dans 1.0 s
événement 3 : paquet parti
événement 4 : paquet livré
connexion fermée, reprise dans 1.0 s
terminé
```

Sans `id` et sans reprise côté serveur, les événements émis pendant la coupure sont perdus.

## WebSocket

WebSocket ([RFC 6455](https://www.rfc-editor.org/rfc/rfc6455)) part d'une requête HTTP puis change de protocole : la connexion devient un canal à deux sens. Son fonctionnement, Socket.IO et un exemple de jeu sont dans [WebSocket et temps réel](/?c=infrastructure-devops&s=infrastructure&p=websocket-et-temps-reel). Deux points propres au réseau :

| Point | Détail |
|---|---|
| Preuve de compréhension | Le serveur renvoie `Sec-WebSocket-Accept`, calculé depuis la clé envoyée par le client : ce n'est **pas** une authentification |
| Masquage | Les trames envoyées par le client sont masquées, pour protéger les intermédiaires mal conçus |

Le calcul se vérifie avec l'exemple de la RFC :

```python
import base64                                                # codage en texte
import hashlib                                               # empreintes

cle = b"dGhlIHNhbXBsZSBub25jZQ=="                            # Sec-WebSocket-Key du client
constante = b"258EAFA5-E914-47DA-95CA-C5AB0DC85B11"          # fixée par la RFC 6455
empreinte = hashlib.sha1(cle + constante).digest()           # SHA-1 des deux collés
print(base64.b64encode(empreinte).decode())                  # s3pPLMBiTxaQ9kYGzzhZRbK+xOo=
```

## Choisir

| | SSE | WebSocket |
|---|---|---|
| Sens | Serveur vers client | Les deux |
| Protocole | HTTP ordinaire | Protocole propre après une requête HTTP |
| Contenu | Texte | Texte ou binaire |
| Reconnexion | Intégrée au navigateur | À écrire |
| Cas typique | Suivi, notifications, réponse qui s'affiche au fil de l'eau | Messagerie, jeu, édition à plusieurs |

Pour envoyer des données avec SSE, le client fait des requêtes ordinaires à côté. Choisir WebSocket quand les deux côtés parlent souvent. Pour un échange de serveur à serveur, voir les [webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks).

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Un [proxy inverse](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit) qui met la réponse en tampon (la retient en mémoire avant de la transmettre) | Les événements arrivent par paquets ou très tard | Désactiver le tampon sur cette route |
| Connexion muette longtemps | Un intermédiaire la coupe | Un commentaire `:` régulier (la norme suggère environ 15 s) |
| Un flux par onglet en HTTP/1.1 | La limite de connexions du navigateur s'épuise | HTTP/2, ou partager un flux |
| `EventSource` avec un jeton dans un en-tête | Il ne permet pas d'en ajouter | [Cookie](/?c=securite&s=sessions-et-tokens&p=sessions-et-cookies), ou `fetch` (la fonction d'appel HTTP du navigateur) avec lecture du flux |
| Oublier les messages manqués | La reconnexion seule ne les rejoue pas | Numéroter et conserver un historique |

## Bonnes pratiques

- Commencer par le plus simple qui répond au besoin : interrogation, puis SSE, puis WebSocket.
- Authentifier à l'ouverture et revérifier les droits à chaque message.
- Prévoir la reconnexion avec recul et gigue, comme pour [toute reprise](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse#delais-d-attente-et-reprises).

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| SSE | Flux HTTP du serveur vers le client, reconnexion et `Last-Event-ID` |
| WebSocket | Canal bidirectionnel après une requête HTTP |
| Arrêter SSE | Répondre `204` |
| Choix | Selon qui doit parler, et à quelle fréquence |
