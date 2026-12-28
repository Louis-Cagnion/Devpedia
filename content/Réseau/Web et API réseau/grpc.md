---
order: 7
---

# gRPC

**gRPC** permet à un programme d'appeler une fonction qui s'exécute sur une autre machine, comme si elle était locale : c'est un **appel de procédure à distance** (*RPC*, *Remote Procedure Call*). La [documentation officielle](https://grpc.io/docs/what-is-grpc/core-concepts/) détaille ses notions.

## Appel distant

```text
 programme client                                   programme serveur
  api.Lire(id=1)                                     def Lire(demande): ...
      |                                                    ^
      v                                                    |
  stub (engendré) -- message binaire sur HTTP/2 --> code engendré
```

Le **stub** est l'objet local qui transforme l'appel en message réseau. Ce code n'est pas écrit à la main : il est **engendré** à partir d'un contrat.

## Le contrat `.proto`

gRPC décrit les messages avec **Protocol Buffers** ([protobuf](https://protobuf.dev/programming-guides/proto3/)), un format binaire typé.

Fichier `livres.proto` :

```protobuf
syntax = "proto3";                           // version du langage de description

service Bibliotheque {                       // les appels offerts
  rpc Lire (Demande) returns (Livre);                  // une question, une réponse
  rpc Lister (Vide) returns (stream Livre);            // une question, un flux
}

message Demande { int32 id = 1; }            // « = 1 » : numéro du champ sur le fil
message Vide {}                              // message sans champ

message Livre {
  int32 id = 1;
  string titre = 2;
}
```

Sur le réseau, un champ est repéré par son **numéro**, pas par son nom. Le numéro ne se réutilise jamais : un ancien programme lirait le mauvais champ.

Engendrer le code Python :

```bash
pip install grpcio grpcio-tools    # la bibliothèque et le compilateur de contrats
# -I. : où chercher le .proto ; --python_out : les messages ; --grpc_python_out : le service
python3 -m grpc_tools.protoc -I. --python_out=. --grpc_python_out=. livres.proto
```

Deux fichiers apparaissent : `livres_pb2.py` (messages) et `livres_pb2_grpc.py` (service).

## Serveur et client

`serveur_grpc.py` :

```python
import time
from concurrent import futures

import grpc

import livres_pb2                              # messages engendrés
import livres_pb2_grpc                         # service engendré

LIVRES = {1: "Les réseaux", 2: "TCP"}


class Bibliotheque(livres_pb2_grpc.BibliothequeServicer):
    def Lire(self, demande, contexte):
        if demande.id == 99:                   # simule un traitement trop long
            time.sleep(2)
        if demande.id not in LIVRES:           # erreur : un code d'état gRPC
            contexte.abort(grpc.StatusCode.NOT_FOUND, "livre inconnu")
        return livres_pb2.Livre(id=demande.id, titre=LIVRES[demande.id])

    def Lister(self, demande, contexte):
        for numero, titre in LIVRES.items():
            yield livres_pb2.Livre(id=numero, titre=titre)   # un message à la fois


serveur = grpc.server(futures.ThreadPoolExecutor(max_workers=4))   # 4 appels à la fois
livres_pb2_grpc.add_BibliothequeServicer_to_server(Bibliotheque(), serveur)
serveur.add_insecure_port("127.0.0.1:8486")    # sans TLS : essai local seulement
serveur.start()
serveur.wait_for_termination()
```

`client_grpc.py` :

```python
import grpc

import livres_pb2
import livres_pb2_grpc

with grpc.insecure_channel("127.0.0.1:8486") as canal:     # la connexion
    api = livres_pb2_grpc.BibliothequeStub(canal)          # « stub » : le mandataire
    livre = api.Lire(livres_pb2.Demande(id=1), timeout=1)  # comme un appel de fonction
    print("Lire :", livre.id, livre.titre)
    print("octets sur le fil :", livre.SerializeToString())

    for livre in api.Lister(livres_pb2.Vide(), timeout=1):  # flux du serveur
        print("Lister :", livre.titre)

    for numero in (7, 99):                                  # inconnu, puis trop lent
        try:
            api.Lire(livres_pb2.Demande(id=numero), timeout=1)
        except grpc.RpcError as erreur:
            print("erreur :", erreur.code().name, "-", erreur.details())
```

Serveur lancé, le client affiche :

```text
Lire : 1 Les réseaux
octets sur le fil : b'\x08\x01\x12\x0cLes r\xc3\xa9seaux'
Lister : Les réseaux
Lister : TCP
erreur : NOT_FOUND - livre inconnu
erreur : DEADLINE_EXCEEDED - Deadline Exceeded
```

Le livre pèse 16 octets, contre 31 pour le JSON compact `{"id":1,"titre":"Les réseaux"}`.

## Les quatre formes d'appel

| Forme | Client envoie | Serveur renvoie | Exemple |
|---|---|---|---|
| Unaire | Un message | Un message | `Lire` |
| Flux serveur | Un | Plusieurs | `Lister` |
| Flux client | Plusieurs | Un | Envoi d'un gros fichier par morceaux |
| Flux bidirectionnel | Plusieurs | Plusieurs, indépendamment | Messagerie |

gRPC s'appuie sur [HTTP/2](/?c=reseau&s=web-et-api-reseau&p=versions-de-http#http-2) ([description du protocole](https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md)).

## Erreurs et délais

gRPC a ses propres [codes d'état](https://grpc.io/docs/guides/status-codes/), distincts des codes HTTP.

| Code | Sens |
|---|---|
| `OK` | Réussite |
| `INVALID_ARGUMENT` | Demande mal formée |
| `NOT_FOUND` | Objet absent |
| `UNAUTHENTICATED`, `PERMISSION_DENIED` | Identité manquante, droit manquant |
| `UNAVAILABLE` | Service momentanément injoignable : réessayer avec recul |
| `DEADLINE_EXCEEDED` | Délai dépassé |

Par défaut, gRPC ne fixe **aucun délai** ([guide](https://grpc.io/docs/guides/deadlines/)) : un client peut attendre sans fin. Le paramètre `timeout` de l'exemple est donc important. `DEADLINE_EXCEEDED` ne dit pas si l'opération a eu lieu : les [précautions d'idempotence](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse#idempotence) s'appliquent.

## REST ou gRPC

| | REST et JSON | gRPC |
|---|---|---|
| Message | Texte lisible | Binaire compact |
| Contrat | Facultatif (OpenAPI) | Obligatoire (`.proto`) |
| Navigateur | Direct | Via [gRPC-Web](https://grpc.io/docs/platforms/web/basics/) et un proxy (un relais) |
| Diagnostic | `curl` suffit | Outils dédiés |
| Flux | Par ajout ([SSE, WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse)) | Intégrés |
| Usage typique | API publiques | Échanges entre services internes |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Pas de délai | Appels suspendus | `timeout` à chaque appel |
| Renuméroter ou réutiliser un champ | Données mal lues | Ajouter des numéros ; marquer les anciens `reserved` |
| `add_insecure_port` hors essai | Tout circule en clair | Configurer [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) |
| Modifier le code engendré | Écrasé à la prochaine génération | Modifier le `.proto` |
| Répartir la charge par connexion | Les appels partagent une connexion HTTP/2 | Un répartiteur qui comprend gRPC |

## Bonnes pratiques

- Versionner le `.proto` et le partager entre équipes.
- Choisir les codes d'état avec soin : le client décide de réessayer d'après eux.
- Pour un échange public et simple, rester en REST.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Principe | Appeler une fonction distante |
| Contrat | `.proto`, code engendré |
| Transport | HTTP/2, messages binaires |
| Flux | Quatre formes d'appel |
| Vigilance | Fixer un délai, ne jamais réutiliser un numéro |
