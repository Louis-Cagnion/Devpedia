---
order: 8
---

# Les webhooks

Un **webhook** renverse les rôles : au lieu d'interroger un service en boucle pour savoir s'il s'est passé quelque chose, vous lui donnez une adresse, et il vous appelle par une requête [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) quand l'événement survient.

## Le serveur appelle

```text
 interroger en boucle                  webhook
 vous ----> « payée ? » ----> non      vous                    service de paiement
 vous ----> « payée ? » ----> non        |   (vous avez déclaré votre adresse)
 vous ----> « payée ? » ----> oui        |<---- POST « commande payée » ----|
                                         |----- 204 « bien reçu » --------->|
```

| | Interrogation | Webhook |
|---|---|---|
| Qui initie | Vous | Le service |
| Délai avant de savoir | Jusqu'à un intervalle | Dès l'envoi |
| Requêtes inutiles | Beaucoup | Aucune |
| Exigence | Un accès sortant | Une adresse joignable depuis le service |

## Recevoir

Un récepteur fait quatre choses, dans cet ordre.

| Étape | Pourquoi |
|---|---|
| 1. Vérifier la **signature** | N'importe qui peut appeler une adresse publique |
| 2. Repérer un doublon par l'identifiant de l'événement | Un même événement peut arriver plusieurs fois |
| 3. Enregistrer le travail | Ne pas le perdre |
| 4. Répondre `2xx` vite | Sinon le service croit à un échec et recommence |

La signature est un **HMAC** (un calcul à clé secrète) du corps : le principe, les comparaisons sûres et le rejeu sont dans [la sécurité des webhooks](/?c=securite&s=cybersecurite&p=securite-des-webhooks).

`recepteur.py` :

```python
import hashlib
import hmac
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

SECRET = b"secret-de-demonstration"             # partagé avec l'émetteur
vus = set()                                     # identifiants d'événements déjà traités


class Recepteur(BaseHTTPRequestHandler):
    def do_POST(self):
        corps = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        attendue = hmac.new(SECRET, corps, hashlib.sha256).hexdigest()
        recue = self.headers.get("X-Signature", "")
        if not hmac.compare_digest(recue.encode(), attendue.encode()):
            self.repondre(401)                  # signature fausse : rien n'est traité
            return
        evenement = json.loads(corps)           # lu APRÈS la vérification
        if evenement["id"] in vus:              # déjà reçu : on accuse, sans refaire
            print("doublon ignoré :", evenement["id"], flush=True)
        else:
            vus.add(evenement["id"])
            print("traité :", evenement["id"], evenement["type"], flush=True)
        self.repondre(204)                      # « bien reçu »

    def repondre(self, statut):
        self.send_response(statut)
        self.end_headers()

    def log_message(self, *args):               # coupe le journal par défaut
        pass


HTTPServer(("127.0.0.1", 8487), Recepteur).serve_forever()
```

## Réémissions et doublons

Si la réponse ne revient pas, l'émetteur ne sait pas si l'événement est arrivé : il le renvoie. Le nombre d'essais et leur espacement dépendent de chaque service, à lire dans sa documentation.

```text
 émetteur                               récepteur
   |---- evt-1 -------------------------->|  traité
   |         (réponse perdue)             |
   |---- evt-1 (réémission) ------------->|  doublon : ignoré, « 204 » quand même
```

L'ordre d'arrivée n'est pas garanti non plus : un événement réémis peut passer après un plus récent.

`emetteur.py`, qui joue le service :

```python
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request

URL = "http://127.0.0.1:8487/webhooks/commandes"


def livrer(evenement, secret=b"secret-de-demonstration", essais=3):
    """Envoie l'événement ; réessaie tant qu'aucun 2xx n'est reçu."""
    corps = json.dumps(evenement).encode()
    signature = hmac.new(secret, corps, hashlib.sha256).hexdigest()
    entetes = {"Content-Type": "application/json", "X-Signature": signature}
    for essai in range(1, essais + 1):
        requete = urllib.request.Request(URL, data=corps, headers=entetes)
        try:
            with urllib.request.urlopen(requete, timeout=2) as reponse:
                print(f"  {evenement['id']} essai {essai} : {reponse.status}")
                return
        except urllib.error.HTTPError as erreur:       # réponse 4xx ou 5xx
            print(f"  {evenement['id']} essai {essai} : {erreur.code}")
        except urllib.error.URLError:                  # récepteur injoignable
            print(f"  {evenement['id']} essai {essai} : injoignable")
        time.sleep(essai)                              # attend 1 s, puis 2 s


paiement = {"id": "evt-1", "type": "commande.payee"}
livrer(paiement)                                       # première livraison
livrer(paiement)                                       # la même, réémise
livrer({"id": "evt-2", "type": "commande.payee"}, secret=b"mauvais", essais=1)
```

Avec `recepteur.py` lancé, `python3 emetteur.py` affiche :

```text
  evt-1 essai 1 : 204
  evt-1 essai 1 : 204
  evt-2 essai 1 : 401
```

et le récepteur :

```text
traité : evt-1 commande.payee
doublon ignoré : evt-1
```

L'`evt-2`, signé avec un mauvais secret, est refusé sans être traité. Récepteur arrêté, l'émetteur affiche `injoignable` et essaie trois fois.

## Essayer sans adresse publique

Un service extérieur ne peut pas joindre `127.0.0.1`, ni une machine derrière une [box qui traduit les adresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). Pendant le développement, simuler l'émetteur comme ci-dessus suffit pour la logique ; pour un essai réel, déployer sur un serveur joignable en HTTPS.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Ne pas vérifier la signature | Faux événements | La vérifier avant de lire le corps |
| Signer ou vérifier un JSON réécrit | Un espace de différence change le HMAC | Calculer sur les **octets reçus** |
| Traiter longtemps avant de répondre | Réémissions en cascade | Répondre, puis traiter en tâche de fond |
| Garder les identifiants vus en mémoire seule | Perdus au redémarrage | Les enregistrer en base, avec une contrainte d'unicité |
| Se fier à l'ordre d'arrivée | Non garanti | Redemander l'état actuel à l'API en cas de doute |

## Bonnes pratiques

- Exposer le récepteur en HTTPS uniquement.
- Journaliser chaque événement reçu avec son identifiant.
- Prévoir un rattrapage (interroger l'API) pour les événements définitivement perdus.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Sens | Le service vous appelle |
| Sécurité | Signature HMAC sur le corps brut |
| Fiabilité | Réémissions : traiter de façon idempotente |
| Réponse | `2xx` rapidement |
