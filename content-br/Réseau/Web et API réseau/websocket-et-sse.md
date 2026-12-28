---
order: 9
---

# SSE e WebSocket

No [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) comum, o servidor só fala se for consultado. Duas técnicas permitem receber novidades ao vivo: **SSE** (*Server-Sent Events*) e **WebSocket**.

## Consultar em laço

O cliente pergunta de novo em intervalo fixo (*polling*). É simples e suficiente quando um atraso de algumas dezenas de segundos é aceitável; senão, a maioria das requisições não traz nada. O **long polling** mantém a requisição aberta até haver novidade, depois o cliente lança outra.

```text
 polling      ?  não  ?  não  ?  sim
 long polling ?.............sim  ?...........
 SSE          ?....novidade....novidade....novidade
 WebSocket    <==== os dois sentidos, a qualquer momento ====>
```

## SSE

SSE é uma resposta HTTP que **não termina**: o servidor acrescenta eventos a ela ao longo do tempo. O formato é definido pela [norma HTML](https://html.spec.whatwg.org/multipage/server-sent-events.html), do tipo `text/event-stream`, sempre em UTF-8.

| Linha | Significado |
|---|---|
| `data: texto` | O conteúdo do evento |
| `event: nome` | Seu tipo |
| `id: 7` | Seu número, guardado pelo cliente |
| `retry: 1000` | Tempo antes da reconexão, em milissegundos |
| `: texto` | Comentário ignorado, útil para manter a conexão viva |
| Linha vazia | Fim do evento |

`servidor_sse.py` envia dois eventos e depois fecha de propósito a resposta para provocar uma reconexão:

```python
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

novidades = ["pedido recebido", "pacote preparado", "pacote enviado", "pacote entregue"]


class Fluxo(BaseHTTPRequestHandler):
    def do_GET(self):
        ultimo = int(self.headers.get("Last-Event-ID", 0))      # de onde retomar
        if ultimo >= len(novidades):                            # nada mais a dizer
            self.send_response(204)                             # "não volte"
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")   # o tipo do fluxo
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(b"retry: 1000\n\n")                    # reconexão: 1 000 ms
        for numero in range(ultimo + 1, min(ultimo + 2, len(novidades)) + 1):
            bloco = f"id: {numero}\nevent: rastreio\ndata: {novidades[numero - 1]}\n\n"
            self.wfile.write(bloco.encode())                    # linha vazia: fim
            self.wfile.flush()                                  # envia sem esperar
            time.sleep(0.3)
        # a resposta se fecha aqui: é um corte provocado para o teste


ThreadingHTTPServer(("127.0.0.1", 8488), Fluxo).serve_forever()
```

```bash
curl -sN -i http://127.0.0.1:8488/rastreio   # -N : exibe ao chegar, sem buffer
```

```text
HTTP/1.0 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache

retry: 1000

id: 1
event: rastreio
data: pedido recebido

id: 2
event: rastreio
data: pacote preparado
```

(As linhas `Server` e `Date` foram omitidas.)

## Reconexão

O navegador fornece o objeto `EventSource`, que lê o fluxo e **se reconecta sozinho** enviando o cabeçalho `Last-Event-ID`.

```javascript
const fonte = new EventSource("/rastreio");          // abre o fluxo
fonte.addEventListener("rastreio", (evento) => {     // os eventos chamados "rastreio"
  console.log(evento.lastEventId, evento.data);      // número e conteúdo
});
fonte.onerror = () => console.log("estado", fonte.readyState);   // 0 : reconectando
```

Para que o servidor interrompa essas reconexões, ele responde `204`. `cliente_sse.py` refaz esse trabalho à mão, para vê-lo:

```python
import time
import urllib.request

URL = "http://127.0.0.1:8488/rastreio"
ultimo, intervalo = None, 3.0                    # o que o EventSource guarda

while True:
    cabecalhos = {"Accept": "text/event-stream"}
    if ultimo:
        cabecalhos["Last-Event-ID"] = ultimo     # "eu estava aqui"
    requisicao = urllib.request.Request(URL, headers=cabecalhos)
    with urllib.request.urlopen(requisicao, timeout=5) as fluxo:
        if fluxo.status == 204:                  # o servidor pede para parar
            break
        for linha in fluxo:                      # lê à medida que chega
            campo, _, valor = linha.decode().rstrip("\n").partition(": ")
            if campo == "id":
                ultimo = valor
            elif campo == "retry":
                intervalo = int(valor) / 1000    # milissegundos em segundos
            elif campo == "data":
                print(f"evento {ultimo} : {valor}")
    print(f"conexão fechada, retomada em {intervalo} s")
    time.sleep(intervalo)
print("terminado")
```

```text
evento 1 : pedido recebido
evento 2 : pacote preparado
conexão fechada, retomada em 1.0 s
evento 3 : pacote enviado
evento 4 : pacote entregue
conexão fechada, retomada em 1.0 s
terminado
```

Sem `id` e sem retomada do lado do servidor, os eventos emitidos durante o corte se perdem.

## WebSocket

WebSocket ([RFC 6455](https://www.rfc-editor.org/rfc/rfc6455)) parte de uma requisição HTTP e depois muda de protocolo: a conexão vira um canal de dois sentidos. Seu funcionamento, o Socket.IO e um exemplo de jogo estão em [WebSocket e tempo real](/?c=infrastructure-devops&s=infrastructure&p=websocket-et-temps-reel). Dois pontos próprios da rede:

| Ponto | Detalhe |
|---|---|
| Prova de compreensão | O servidor devolve `Sec-WebSocket-Accept`, calculado a partir da chave enviada pelo cliente: **não** é uma autenticação |
| Mascaramento | Os quadros enviados pelo cliente são mascarados, para proteger intermediários mal projetados |

O cálculo se verifica com o exemplo da RFC:

```python
import base64                                                # codificação em texto
import hashlib                                               # hashes

chave = b"dGhlIHNhbXBsZSBub25jZQ=="                          # Sec-WebSocket-Key do cliente
constante = b"258EAFA5-E914-47DA-95CA-C5AB0DC85B11"          # fixada pela RFC 6455
resumo = hashlib.sha1(chave + constante).digest()            # SHA-1 das duas juntas
print(base64.b64encode(resumo).decode())                     # s3pPLMBiTxaQ9kYGzzhZRbK+xOo=
```

## Escolher

| | SSE | WebSocket |
|---|---|---|
| Sentido | Servidor para cliente | Os dois |
| Protocolo | HTTP comum | Protocolo próprio depois de uma requisição HTTP |
| Conteúdo | Texto | Texto ou binário |
| Reconexão | Integrada ao navegador | A escrever |
| Caso típico | Acompanhamento, notificações, resposta que aparece aos poucos | Mensageria, jogo, edição a várias mãos |

Para enviar dados com SSE, o cliente faz requisições comuns em paralelo. Escolha WebSocket quando os dois lados falam com frequência. Para uma troca de servidor a servidor, veja os [webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks).

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Um [proxy reverso](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit) que coloca a resposta em buffer (retém na memória antes de repassar) | Os eventos chegam em lotes ou muito tarde | Desativar o buffer nessa rota |
| Conexão muda por muito tempo | Um intermediário a corta | Um comentário `:` regular (a norma sugere cerca de 15 s) |
| Um fluxo por aba em HTTP/1.1 | O limite de conexões do navegador se esgota | HTTP/2, ou compartilhar um fluxo |
| `EventSource` com um token em um cabeçalho | Ele não permite acrescentar um | [Cookie](/?c=securite&s=sessions-et-tokens&p=sessions-et-cookies), ou `fetch` (a função de chamada HTTP do navegador) lendo o fluxo |
| Esquecer as mensagens perdidas | A reconexão sozinha não as repete | Numerar e conservar um histórico |

## Boas práticas

- Começar pelo mais simples que atende à necessidade: consulta, depois SSE, depois WebSocket.
- Autenticar na abertura e verificar de novo os direitos a cada mensagem.
- Prever a reconexão com recuo e jitter, como em [toda nova tentativa](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse#tempos-limite-e-novas-tentativas).

## O que reter

| A reter | Detalhe |
|---|---|
| SSE | Fluxo HTTP do servidor para o cliente, reconexão e `Last-Event-ID` |
| WebSocket | Canal bidirecional depois de uma requisição HTTP |
| Parar o SSE | Responder `204` |
| Escolha | Conforme quem precisa falar, e com que frequência |
