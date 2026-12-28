---
order: 1
---

# HTTP: requisições, respostas e cabeçalhos

**HTTP** é um protocolo (um conjunto de regras de troca) de perguntas e respostas: um **cliente** envia uma **requisição**, um **servidor** devolve uma **resposta**. Este capítulo abre as duas mensagens octeto por octeto; a [primeira visão geral](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) é suposta lida. A definição oficial é a [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (uma *RFC* é um documento que descreve uma norma da Internet).

## Anatomia de uma troca

Para ver mensagens de verdade, dois pequenos programas [Python](/?c=langages&s=python&p=python) rodam na mesma máquina, no endereço `127.0.0.1` (que sempre designa "eu mesmo"). O servidor, em `servidor_http.py`, com o módulo [`http.server`](https://docs.python.org/3/library/http.server.html):

```python
from http.server import BaseHTTPRequestHandler, HTTPServer


class Pagina(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"          # responde em HTTP/1.1 (1.0 por padrão)

    def do_GET(self):                      # chamada a cada requisição GET
        corpo = "Bom dia\n".encode()       # o corpo, convertido em octetos
        self.send_response(200)            # linha de status, mais Server e Date
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))   # tamanho em octetos
        self.end_headers()                 # a linha vazia que fecha os cabeçalhos
        self.wfile.write(corpo)            # o corpo


HTTPServer(("127.0.0.1", 8481), Pagina).serve_forever()   # esta máquina, porta 8481
```

O cliente, em `cliente_bruto.py`, escreve a requisição à mão com uma [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#a-socket) (a tomada de rede de um programa):

```python
import socket

linhas = [
    "GET /bom-dia HTTP/1.1",              # linha de requisição
    "Host: www.exemple.test",             # obrigatório em HTTP/1.1
    "Connection: close",                  # "feche depois da resposta"
    "",                                   # linha vazia: fim dos cabeçalhos
    "",
]
requisicao = "\r\n".join(linhas).encode()    # cada linha termina com CR LF

with socket.create_connection(("127.0.0.1", 8481), timeout=5) as conexao:
    conexao.sendall(requisicao)           # envia o texto tal qual
    resposta = b""                        # acumula os octetos recebidos
    while pedaco := conexao.recv(4096):   # vazio: o servidor fechou
        resposta += pedaco

print(repr(requisicao))                   # repr: mostra \r e \n
print(resposta.decode())                  # a resposta, em texto
```

Executa-se `python3 servidor_http.py` e depois `python3 cliente_bruto.py` em um segundo terminal. A saída (a data e a versão do Python variam):

```text
b'GET /bom-dia HTTP/1.1\r\nHost: www.exemple.test\r\nConnection: close\r\n\r\n'
HTTP/1.1 200 OK
Server: BaseHTTP/0.6 Python/3.12.3
Date: Mon, 28 Dec 2026 09:41:42 GMT
Content-Type: text/plain; charset=utf-8
Content-Length: 8

Bom dia
```

`CR LF` (escritos `\r\n`) são os dois caracteres "retorno de carro" e "nova linha" que terminam cada linha em HTTP/1.1 ([RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)).

| Parte da requisição | Exemplo | Função |
|---|---|---|
| Método | `GET` | O que se quer fazer |
| Alvo | `/bom-dia` | O recurso visado |
| Versão | `HTTP/1.1` | A forma da mensagem |
| Cabeçalhos | `Host: www.exemple.test` | Informações sobre a requisição |
| Linha vazia | | Fim dos cabeçalhos |
| Corpo (opcional) | dados enviados | Ausente em um `GET` comum |

A resposta tem a mesma forma, com uma **linha de status** (`HTTP/1.1 200 OK`) no lugar da linha de requisição.

## Os métodos: seguros, idempotentes

Duas propriedades dizem o que se tem o direito de fazer sem risco ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110), seção 9.2):

- **Seguro**: o método só pede para ler; o cliente não espera nenhuma mudança no servidor.
- **Idempotente**: enviar a mesma requisição várias vezes visa o mesmo efeito que enviá-la uma vez.

| Método | Uso | Seguro | Idempotente |
|---|---|---|---|
| `GET` | Ler um recurso | Sim | Sim |
| `HEAD` | Como `GET`, sem o corpo | Sim | Sim |
| `OPTIONS` | Perguntar o que é permitido | Sim | Sim |
| `POST` | Submeter dados (criar, disparar) | Não | Não |
| `PUT` | Substituir o recurso neste endereço | Não | Sim |
| `PATCH` | Modificar uma parte ([RFC 5789](https://www.rfc-editor.org/rfc/rfc5789)) | Não | Não |
| `DELETE` | Excluir | Não | Sim |

Isso decide o que um programa pode **repetir** depois de um corte: um `PUT` sem receio, um `POST` somente com uma proteção ([veja as novas tentativas](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse)).

O servidor de teste só conhece `GET`:

```bash
curl -sS -i -X DELETE http://127.0.0.1:8481/bom-dia   # -i : cabeçalhos ; -X : o método
```

```text
HTTP/1.1 501 Unsupported method ('DELETE')
```

`501` significa que o servidor não sabe tratar esse método. O [`curl`](https://curl.se) é uma ferramenta que envia requisições a partir de um terminal; `-sS` esconde a barra de progresso mas mantém os erros.

## Os cabeçalhos

Um **cabeçalho** é uma linha `Nome: valor`; maiúsculas e minúsculas no nome não importam.

| Cabeçalho | Significado | Quem o envia |
|---|---|---|
| `Host` | O nome do site pedido, obrigatório em HTTP/1.1 ([RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)) | Cliente |
| `User-Agent` | O software cliente | Cliente |
| `Accept` | Os formatos que o cliente sabe ler | Cliente |
| `Authorization` | A prova de identidade | Cliente |
| `Content-Type` | O formato do corpo | Os dois |
| `Content-Length` | O tamanho do corpo em octetos | Os dois |
| `Location` | O endereço para onde ir (redirecionamento) ou criado | Servidor |
| `Cache-Control` | Por quanto tempo guardar uma cópia ([RFC 9111](https://www.rfc-editor.org/rfc/rfc9111)) | Os dois |

Com `-v`, o `curl` mostra os dois lados: `>` sai, `<` volta.

```bash
# --resolve : "www.exemple.test, porta 8481" designa 127.0.0.1, só nesta chamada
curl -v --resolve www.exemple.test:8481:127.0.0.1 http://www.exemple.test:8481/bom-dia
```

```text
> GET /bom-dia HTTP/1.1
> Host: www.exemple.test:8481
> User-Agent: curl/8.5.0
> Accept: */*
>
< HTTP/1.1 200 OK
< Content-Type: text/plain; charset=utf-8
< Content-Length: 8
```

(Trecho: as linhas `Server` e `Date` foram omitidas.) `*/*` quer dizer "todos os formatos".

## Os códigos de status

O primeiro algarismo dá a família.

| Família | Significado |
|---|---|
| `1xx` | Informação provisória |
| `2xx` | Sucesso |
| `3xx` | É preciso ir a outro lugar, ou a cópia do cliente continua boa |
| `4xx` | A requisição tem um problema |
| `5xx` | O servidor falhou |

O detalhe de cada código, de `Location` e de `Retry-After` está em [códigos de status e cabeçalhos de controle](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle).

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Alterar dados com `GET` | Uma ferramenta pode repeti-lo sozinha | `GET` lê, os outros métodos agem |
| Achar que uma mensagem terminou no primeiro `recv` | [O TCP não mantém as fronteiras](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#fronteiras-das-mensagens) | Ler conforme o `Content-Length`, ou usar uma biblioteca |
| Esquecer a linha vazia depois dos cabeçalhos | O servidor espera o resto | Terminar com `\r\n\r\n` |
| Anunciar um `Content-Length` em caracteres | O tamanho se conta em **octetos** | Medir depois de codificar |
| Confiar em um cabeçalho recebido | O cliente escreve o que quiser | Verificá-lo antes de usá-lo |

## Boas práticas

- Escolher o método conforme o efeito, não conforme a comodidade.
- Sempre enviar um `Content-Type` junto com um corpo.
- Passar por uma biblioteca HTTP; reservar a requisição à mão para aprendizado e diagnóstico.

## O que reter

| A reter | Detalhe |
|---|---|
| Requisição | Método, alvo, versão, cabeçalhos, linha vazia, corpo eventual |
| Resposta | Linha de status, cabeçalhos, linha vazia, corpo |
| Seguro | Só pede para ler |
| Idempotente | A repetição visa o mesmo efeito |
| Ferramenta | `curl -v` para ver os dois sentidos |
