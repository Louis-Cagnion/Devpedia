---
order: 5
---

# Web y API de red

Cuando un navegador muestra una página o una aplicación consulta un servidor, los dos programas siguen reglas comunes, colocadas por encima del transporte. Esta subsección describe esas reglas, su protección mediante cifrado y las formas de construir una **API** (una puerta de entrada que un programa ofrece a otros programas).

## De la red a la aplicación

Los bloques anteriores llevan bytes de una máquina a otra: [una dirección IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) designa la máquina, un [puerto](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) designa el programa, y [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) o [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) entregan los bytes en orden. Queda decir qué significan esos bytes: es el papel del **protocolo de aplicación**, aquí **HTTP** (*HyperText Transfer Protocol*).

```text
 cliente 192.168.1.10                              servidor www.exemple.test (203.0.113.10)
 +----------------------+                          +----------------------+
 | API: qué pedir       |  REST, GraphQL, gRPC...  | API                  |
 | HTTP: cómo           |  petición  ---------->   | HTTP                 |
 | TLS: cifrar          |           <----------    | TLS                  |
 | TCP o QUIC           |  respuesta               | TCP o QUIC, puerto 443|
 | IP                   |                          | IP                   |
 +----------------------+                          +----------------------+
```

**TLS** (*Transport Layer Security*) es la capa que cifra los intercambios; HTTP protegido por TLS se llama **HTTPS**.

## Elegir el estilo de la API

Una API web se escribe casi siempre sobre HTTP, pero de varias maneras.

| Estilo | Principio | Quién habla primero | Caso típico |
|---|---|---|---|
| [REST y JSON](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) | Recursos en direcciones, manipulados con los métodos HTTP | El cliente | API pública, aplicación web |
| [GraphQL](/?c=reseau&s=web-et-api-reseau&p=graphql) | Una sola dirección; el cliente describe los campos que quiere | El cliente | Pantallas que combinan muchos datos relacionados |
| [gRPC](/?c=reseau&s=web-et-api-reseau&p=grpc) | Funciones llamadas a distancia, descritas por un contrato | El cliente | Servicios que se hablan dentro de un sistema |
| [Webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks) | El proveedor llama a su servidor cuando ocurre un suceso | El proveedor | Pago confirmado, repositorio de código modificado |
| [SSE y WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse) | Una conexión permanece abierta y transporta mensajes | Los dos, según el protocolo | Seguimiento en directo, mensajería |

## En esta subsección

| Orden | Capítulo | La pregunta que trata |
|---|---|---|
| 1 | [HTTP: peticiones, respuestas y cabeceras](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) | ¿De qué está hecho un intercambio HTTP? |
| 2 | [Las versiones de HTTP](/?c=reseau&s=web-et-api-reseau&p=versions-de-http) | ¿Qué cambia entre HTTP/1.1, 2 y 3? |
| 3 | [HTTPS, TLS y certificados](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) | ¿Cómo saber con quién se habla, sin ser escuchado? |
| 4 | [API REST, JSON y OpenAPI](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) | ¿Cómo organizar una API y describirla? |
| 5 | [API: autenticación, paginación y reintentos](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse) | ¿Cómo aguanta la API ante las averías? |
| 6 | [GraphQL](/?c=reseau&s=web-et-api-reseau&p=graphql) | ¿Y si el cliente eligiera los campos? |
| 7 | [gRPC](/?c=reseau&s=web-et-api-reseau&p=grpc) | ¿Y si se llamaran funciones a distancia? |
| 8 | [Los webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks) | ¿Y si el servidor llamara primero? |
| 9 | [SSE y WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse) | ¿Cómo recibir novedades en directo? |

Si las nociones de petición y respuesta son nuevas, [API y HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) ofrece una primera visión.
