---
order: 5
---

# Web and network APIs

When a browser displays a page or an application queries a server, both programs follow shared rules, laid on top of the transport. This subsection describes those rules, how encryption protects them, and the ways to build an **API** (an entry point that a program offers to other programs).

## From network to application

The previous blocks bring bytes from one machine to another: [an IP address](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) designates the machine, a [port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) designates the program, and [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) or [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) delivers the bytes in order. It remains to say what those bytes mean: that is the role of the **application protocol**, here **HTTP** (*HyperText Transfer Protocol*).

```text
 client 192.168.1.10                               server www.example.test (203.0.113.10)
 +----------------------+                          +----------------------+
 | API: what to ask     |  REST, GraphQL, gRPC...  | API                  |
 | HTTP: how            |  request  ---------->    | HTTP                 |
 | TLS: encrypt         |           <----------    | TLS                  |
 | TCP or QUIC          |  response                | TCP or QUIC, port 443|
 | IP                   |                          | IP                   |
 +----------------------+                          +----------------------+
```

**TLS** (*Transport Layer Security*) is the layer that encrypts exchanges; HTTP protected by TLS is called **HTTPS**.

## Choosing your API style

A web API is almost always written on top of HTTP, but in several ways.

| Style | Principle | Who speaks first | Typical case |
|---|---|---|---|
| [REST and JSON](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) | Resources at addresses, handled by HTTP methods | The client | Public API, web application |
| [GraphQL](/?c=reseau&s=web-et-api-reseau&p=graphql) | A single address; the client describes the fields it wants | The client | Screens combining much related data |
| [gRPC](/?c=reseau&s=web-et-api-reseau&p=grpc) | Functions called remotely, described by a contract | The client | Services talking to each other inside a system |
| [Webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks) | The provider calls your server when an event occurs | The provider | Payment confirmed, code repository changed |
| [SSE and WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse) | A connection stays open and carries messages | Both, depending on the protocol | Live tracking, messaging |

## In this subsection

| Order | Chapter | The question addressed |
|---|---|---|
| 1 | [HTTP: requests, responses and headers](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) | What is an HTTP exchange made of? |
| 2 | [HTTP versions](/?c=reseau&s=web-et-api-reseau&p=versions-de-http) | What changes between HTTP/1.1, 2 and 3? |
| 3 | [HTTPS, TLS and certificates](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) | How to know whom you are talking to, without being listened to? |
| 4 | [REST APIs, JSON and OpenAPI](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) | How to organize an API and describe it? |
| 5 | [APIs: authentication, pagination and retries](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse) | How does the API hold up against failures? |
| 6 | [GraphQL](/?c=reseau&s=web-et-api-reseau&p=graphql) | What if the client chose the fields? |
| 7 | [gRPC](/?c=reseau&s=web-et-api-reseau&p=grpc) | What if we called functions remotely? |
| 8 | [Webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks) | What if the server called first? |
| 9 | [SSE and WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse) | How to receive news live? |

If the notions of request and response are new to you, [APIs and HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) gives a first view.
