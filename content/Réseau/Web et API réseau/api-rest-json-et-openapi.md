---
order: 4
---

# API REST, JSON et OpenAPI

Une **API REST** organise ses données en **ressources**, chacune à une adresse, que l'on manipule avec les [méthodes HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses#les-methodes-sures-idempotentes). Ce style vient de la [thèse de Roy Fielding](https://roy.gbiv.com/pubs/dissertation/rest_arch_style.htm) ; la notion de ressource est détaillée [ici](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest#ce-qu-est-une-ressource-rest). Les données voyagent le plus souvent en [JSON](/?c=infrastructure-devops&s=infrastructure&p=json).

## Ressources, verbes et codes

Exemple : une bibliothèque. L'adresse désigne la chose (un nom), la méthode l'action.

| Requête | Effet | Code de succès |
|---|---|---|
| `GET /livres` | Lire la collection | `200` |
| `GET /livres/1` | Lire un élément | `200` |
| `POST /livres` | Créer ; le serveur choisit le numéro | `201`, avec `Location` |
| `PUT /livres/2` | Remplacer l'élément entier | `200` |
| `DELETE /livres/2` | Supprimer | `204`, sans corps |

Les [codes d'erreur](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle) font partie du contrat : `400` pour un corps invalide, `404` pour une ressource absente.

## Un serveur d'exemple

`api_livres.py`, avec la bibliothèque standard de Python ; les données vivent en mémoire et disparaissent à l'arrêt.

```python
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

livres = {1: {"id": 1, "titre": "Les réseaux", "annee": 2024}}   # données en mémoire


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def envoyer(self, statut, donnees=None, type_="application/json", extra=()):
        corps = b"" if donnees is None else json.dumps(donnees, ensure_ascii=False).encode()
        self.send_response(statut)
        for nom, valeur in extra:                 # en-têtes propres à ce cas
            self.send_header(nom, valeur)
        if donnees is not None:
            self.send_header("Content-Type", type_)
        if statut != 204:                         # 204 : réponse sans corps
            self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def erreur(self, statut, titre, detail):      # format d'erreur de la RFC 9457
        probleme = {"title": titre, "status": statut, "detail": detail}
        self.envoyer(statut, probleme, "application/problem+json")

    def numero(self):                             # /livres/7 donne 7, sinon None
        morceaux = self.path.strip("/").split("/")
        if len(morceaux) == 2 and morceaux[0] == "livres" and morceaux[1].isdecimal():
            return int(morceaux[1])
        return None

    def lire_livre(self):                         # corps JSON vérifié, ou None
        taille = int(self.headers.get("Content-Length", 0))
        try:
            livre = json.loads(self.rfile.read(taille))
        except ValueError:                        # texte qui n'est pas du JSON
            return None
        if not isinstance(livre, dict) or not isinstance(livre.get("titre"), str):
            return None
        return {"titre": livre["titre"], "annee": livre.get("annee")}

    def do_GET(self):
        if self.path == "/livres":                # la collection
            self.envoyer(200, list(livres.values()))
        elif self.numero() in livres:             # un élément
            self.envoyer(200, livres[self.numero()])
        else:
            self.erreur(404, "Livre introuvable", f"{self.path} n'existe pas")

    def do_POST(self):
        livre = self.lire_livre()
        if self.path != "/livres":
            self.erreur(404, "Chemin inconnu", self.path)
        elif livre is None:
            self.erreur(400, "Corps invalide", "objet JSON avec un titre attendu")
        else:
            numero = max(livres, default=0) + 1   # le serveur choisit le numéro
            livres[numero] = {"id": numero, **livre}
            adresse = [("Location", f"/livres/{numero}")]
            self.envoyer(201, livres[numero], extra=adresse)

    def do_PUT(self):
        numero, livre = self.numero(), self.lire_livre()
        if numero not in livres:
            self.erreur(404, "Livre introuvable", f"{self.path} n'existe pas")
        elif livre is None:
            self.erreur(400, "Corps invalide", "objet JSON avec un titre attendu")
        else:
            livres[numero] = {"id": numero, **livre}      # remplace tout l'élément
            self.envoyer(200, livres[numero])

    def do_DELETE(self):
        if livres.pop(self.numero(), None) is None:
            self.erreur(404, "Livre introuvable", f"{self.path} n'existe pas")
        else:
            self.envoyer(204)


HTTPServer(("127.0.0.1", 8484), Api).serve_forever()
```

## Les erreurs

La [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) donne un format commun, `application/problem+json`, pour que le client n'ait pas à deviner.

| Champ | Contenu |
|---|---|
| `type` | Une adresse qui identifie le genre d'erreur (absent : `about:blank`) |
| `title` | Résumé lisible du genre d'erreur |
| `status` | Le code HTTP, répété |
| `detail` | Explication propre à ce cas |

```bash
B=http://127.0.0.1:8484   # raccourci : l'adresse du serveur
curl -s -i $B/livres/1                                  # lire
curl -s -i -X POST $B/livres -H 'Content-Type: application/json' \
    -d '{"titre": "TCP", "annee": 2025}'                # créer (-d : le corps envoyé)
curl -s -i -X PUT $B/livres/2 -H 'Content-Type: application/json' \
    -d '{"titre": "TCP et UDP"}'                        # remplacer
curl -s -i -X DELETE $B/livres/2                        # supprimer
curl -s -i -X DELETE $B/livres/2                        # supprimer à nouveau
```

Extraits des cinq réponses (les lignes `Server`, `Date` et les longueurs sont omises) :

```text
HTTP/1.1 200 OK
{"id": 1, "titre": "Les réseaux", "annee": 2024}

HTTP/1.1 201 Created
Location: /livres/2
{"id": 2, "titre": "TCP", "annee": 2025}

HTTP/1.1 200 OK
{"id": 2, "titre": "TCP et UDP", "annee": null}

HTTP/1.1 204 No Content

HTTP/1.1 404 Not Found
Content-Type: application/problem+json
{"title": "Livre introuvable", "status": 404, "detail": "/livres/2 n'existe pas"}
```

Deux remarques :

- Le `PUT` sans `annee` la met à `null` : il **remplace**, il ne fusionne pas.
- Le second `DELETE` répond `404` : la réponse diffère, mais l'état du serveur est le même. L'idempotence porte sur l'effet.

## JSON : les limites à connaître

La [syntaxe](/?c=infrastructure-devops&s=infrastructure&p=json) est supposée connue. La [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259) précise ce qui compte entre deux programmes :

| Règle | Conséquence |
|---|---|
| Texte échangé entre systèmes encodé en **UTF-8** (l'encodage universel des caractères) | Pas d'autre encodage sur le réseau |
| Les noms d'un objet **devraient** être uniques | Sinon le résultat dépend du lecteur : Python garde le dernier |
| Les entiers au-delà de 2^53 ne sont pas lus exactement partout | Envoyer les grands identifiants **en texte** |

Le dernier point, vérifié : JavaScript lit `9007199254740993` comme `9007199254740992`.

```bash
# node -e exécute le texte ; JSON.parse transforme le JSON en objet
node -e 'console.log(JSON.parse("{\"id\": 9007199254740993}").id)'
```

## Un contrat OpenAPI concret

[OpenAPI](/?c=ia&s=nlp-llm&p=openapi) décrit une API HTTP dans un fichier, lisible par un humain et par des outils ([spécification](https://spec.openapis.org/oas/latest.html)). Extrait pour `GET /livres/{id}`, au format **YAML** (un format de données où l'indentation marque l'imbrication), à enregistrer sous `openapi.yaml` :

```yaml
openapi: 3.1.0                          # version de la spécification OpenAPI
info:
  title: Bibliothèque d'exemple         # nom de l'API
  version: 1.0.0                        # version de CE contrat
paths:                                  # les chemins servis
  /livres/{id}:                         # {id} : partie variable du chemin
    get:                                # la méthode décrite
      parameters:
        - name: id                      # décrit la partie variable
          in: path                      # elle est dans le chemin
          required: true                # obligatoire
          schema: {type: integer}       # un nombre entier
      responses:
        "200":                          # succès
          description: Le livre demandé
          content:
            application/json:           # format du corps
              schema: {$ref: "#/components/schemas/Livre"}   # renvoi au modèle
        "404":                          # erreur prévue
          description: Livre inconnu
          content:
            application/problem+json:
              schema: {$ref: "#/components/schemas/Probleme"}
components:
  schemas:                              # les modèles réutilisables
    Livre:
      type: object
      required: [id, titre]             # champs toujours présents
      properties:
        id: {type: integer}
        titre: {type: string}
        annee: {type: [integer, "null"]}   # entier, ou null s'il est inconnu
    Probleme:                              # format d'erreur de la RFC 9457
      type: object
      properties:
        title: {type: string}
        status: {type: integer}
        detail: {type: string}
```

Un contrat se contrôle. Ici avec [`openapi-spec-validator`](https://pypi.org/project/openapi-spec-validator/), installé dans un [environnement virtuel](/?c=langages&s=python&p=modules-et-environnements) :

```bash
pip install openapi-spec-validator    # installe l'outil de contrôle
python3 -c "
import yaml                                        # lit le format YAML
from openapi_spec_validator import validate        # contrôle la forme du contrat
validate(yaml.safe_load(open('openapi.yaml')))     # lève une erreur si elle est fausse
print('contrat valide')
"
```

Ce contrôle vérifie la **forme** du fichier, pas que le serveur fait ce qu'il annonce : il faut aussi des tests qui appellent l'API.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Des verbes dans l'adresse (`/supprimerLivre`) | La méthode le dit déjà | Des noms : `DELETE /livres/2` |
| Répondre `200` avec une erreur dans le corps | Les clients et les caches croient au succès | Le bon code de statut |
| Lire un champ sans vérifier son type | Une entrée hostile fait tomber le serveur | Valider chaque corps reçu |
| Identifiants numériques très grands | Arrondis en JavaScript | Les transmettre en texte |
| Contrat écrit à côté du code et jamais testé | Il dérive | Le générer ou le tester |

## Bonnes pratiques

- Renommer ou retirer un champ casse les clients : en ajouter est le changement le moins risqué.
- Plafonner la taille des corps acceptés et des listes renvoyées.
- Un format d'erreur unique pour toute l'API.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Ressource | Un nom à une adresse, manipulé par les méthodes |
| Création | `201` avec `Location` |
| Erreurs | Code juste, corps `application/problem+json` |
| JSON | UTF-8, grands entiers en texte |
| Contrat | OpenAPI, validé et testé |
