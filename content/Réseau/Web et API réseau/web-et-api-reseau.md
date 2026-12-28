---
order: 5
---

# Web et API réseau

Quand un navigateur affiche une page ou qu'une application interroge un serveur, les deux programmes suivent des règles communes, posées par-dessus le transport. Cette sous-section décrit ces règles, leur protection par chiffrement et les façons de construire une **API** (une porte d'entrée qu'un programme offre à d'autres programmes).

## Du réseau à l'application

Les blocs précédents amènent des octets d'une machine à l'autre : [une adresse IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) désigne la machine, un [port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) désigne le programme, et [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) ou [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) livre les octets dans l'ordre. Reste à dire ce que ces octets signifient : c'est le rôle du **protocole d'application**, ici **HTTP** (*HyperText Transfer Protocol*).

```text
 client 192.168.1.10                               serveur www.exemple.test (203.0.113.10)
 +----------------------+                          +----------------------+
 | API : quoi demander  |  REST, GraphQL, gRPC...  | API                  |
 | HTTP : comment       |  requête  ---------->    | HTTP                 |
 | TLS : chiffrer       |           <----------    | TLS                  |
 | TCP ou QUIC          |  réponse                 | TCP ou QUIC, port 443|
 | IP                   |                          | IP                   |
 +----------------------+                          +----------------------+
```

**TLS** (*Transport Layer Security*) est la couche qui chiffre les échanges ; HTTP protégé par TLS s'appelle **HTTPS**.

## Choisir son style d'API

Une API web s'écrit presque toujours au-dessus de HTTP, mais de plusieurs façons.

| Style | Principe | Qui parle en premier | Cas typique |
|---|---|---|---|
| [REST et JSON](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) | Des ressources à des adresses, manipulées par les méthodes HTTP | Le client | API publique, application web |
| [GraphQL](/?c=reseau&s=web-et-api-reseau&p=graphql) | Une seule adresse ; le client décrit les champs voulus | Le client | Écrans qui combinent beaucoup de données liées |
| [gRPC](/?c=reseau&s=web-et-api-reseau&p=grpc) | Des fonctions appelées à distance, décrites par un contrat | Le client | Services qui se parlent à l'intérieur d'un système |
| [Webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks) | Le fournisseur appelle votre serveur quand un événement survient | Le fournisseur | Paiement confirmé, dépôt de code modifié |
| [SSE et WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse) | Une connexion reste ouverte et transporte des messages | Les deux, selon le protocole | Suivi en direct, messagerie |

## Dans cette sous-section

| Ordre | Chapitre | La question traitée |
|---|---|---|
| 1 | [HTTP : requêtes, réponses et en-têtes](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) | De quoi est fait un échange HTTP ? |
| 2 | [Les versions de HTTP](/?c=reseau&s=web-et-api-reseau&p=versions-de-http) | Qu'est-ce qui change entre HTTP/1.1, 2 et 3 ? |
| 3 | [HTTPS, TLS et certificats](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) | Comment savoir à qui l'on parle, sans être écouté ? |
| 4 | [API REST, JSON et OpenAPI](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) | Comment organiser une API et la décrire ? |
| 5 | [API : authentification, pagination et reprises](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse) | Comment l'API tient-elle face aux pannes ? |
| 6 | [GraphQL](/?c=reseau&s=web-et-api-reseau&p=graphql) | Et si le client choisissait les champs ? |
| 7 | [gRPC](/?c=reseau&s=web-et-api-reseau&p=grpc) | Et si l'on appelait des fonctions à distance ? |
| 8 | [Les webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks) | Et si le serveur appelait le premier ? |
| 9 | [SSE et WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse) | Comment recevoir des nouvelles en direct ? |

Si les notions de requête et de réponse sont nouvelles, [API et HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) en donne une première vue.
