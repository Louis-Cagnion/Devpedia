---
order: 5
---

# Web e API de rede

Quando um navegador exibe uma página ou uma aplicação consulta um servidor, os dois programas seguem regras comuns, colocadas por cima do transporte. Esta subseção descreve essas regras, a sua proteção por criptografia e as formas de construir uma **API** (uma porta de entrada que um programa oferece a outros programas).

## Da rede à aplicação

Os blocos anteriores levam octetos de uma máquina à outra: [um endereço IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) designa a máquina, uma [porta](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) designa o programa, e o [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) ou o [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) entregam os octetos em ordem. Falta dizer o que esses octetos significam: esse é o papel do **protocolo de aplicação**, aqui o **HTTP** (*HyperText Transfer Protocol*).

```text
 cliente 192.168.1.10                              servidor www.exemple.test (203.0.113.10)
 +----------------------+                          +----------------------+
 | API : o que pedir    |  REST, GraphQL, gRPC...  | API                  |
 | HTTP : como          |  requisição ---------->  | HTTP                 |
 | TLS : criptografar   |           <----------    | TLS                  |
 | TCP ou QUIC          |  resposta                | TCP ou QUIC, porta 443|
 | IP                   |                          | IP                   |
 +----------------------+                          +----------------------+
```

O **TLS** (*Transport Layer Security*) é a camada que criptografa as trocas; o HTTP protegido por TLS se chama **HTTPS**.

## Escolher o estilo de API

Uma API web quase sempre se escreve sobre HTTP, mas de várias maneiras.

| Estilo | Princípio | Quem fala primeiro | Caso típico |
|---|---|---|---|
| [REST e JSON](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) | Recursos em endereços, manipulados pelos métodos HTTP | O cliente | API pública, aplicação web |
| [GraphQL](/?c=reseau&s=web-et-api-reseau&p=graphql) | Um único endereço; o cliente descreve os campos desejados | O cliente | Telas que combinam muitos dados ligados |
| [gRPC](/?c=reseau&s=web-et-api-reseau&p=grpc) | Funções chamadas à distância, descritas por um contrato | O cliente | Serviços que conversam dentro de um sistema |
| [Webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks) | O fornecedor chama seu servidor quando um evento acontece | O fornecedor | Pagamento confirmado, repositório de código alterado |
| [SSE e WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse) | Uma conexão fica aberta e transporta mensagens | Os dois, conforme o protocolo | Acompanhamento ao vivo, mensageria |

## Nesta subseção

| Ordem | Capítulo | A questão tratada |
|---|---|---|
| 1 | [HTTP: requisições, respostas e cabeçalhos](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) | De que é feita uma troca HTTP? |
| 2 | [As versões do HTTP](/?c=reseau&s=web-et-api-reseau&p=versions-de-http) | O que muda entre HTTP/1.1, 2 e 3? |
| 3 | [HTTPS, TLS e certificados](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) | Como saber com quem se fala, sem ser escutado? |
| 4 | [API REST, JSON e OpenAPI](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) | Como organizar uma API e descrevê-la? |
| 5 | [API: autenticação, paginação e novas tentativas](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse) | Como a API resiste às falhas? |
| 6 | [GraphQL](/?c=reseau&s=web-et-api-reseau&p=graphql) | E se o cliente escolhesse os campos? |
| 7 | [gRPC](/?c=reseau&s=web-et-api-reseau&p=grpc) | E se se chamassem funções à distância? |
| 8 | [Os webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks) | E se o servidor chamasse primeiro? |
| 9 | [SSE e WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse) | Como receber novidades ao vivo? |

Se as noções de requisição e de resposta são novas, [API e HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) dá uma primeira visão.
