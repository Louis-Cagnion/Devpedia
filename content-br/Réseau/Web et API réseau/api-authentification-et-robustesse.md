---
order: 5
---

# API: autenticação, paginação e novas tentativas

Uma API real precisa saber quem a chama, dividir suas listas grandes e sobreviver a cortes: a rede perde respostas e os servidores às vezes ficam sobrecarregados. A forma dos [recursos REST](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) é suposta conhecida.

## Chave, Basic, token

A **autenticação** prova quem chama; a [autorização](/?c=securite&s=fondamentaux&p=authentification-vs-autorisation) decide o que ele tem o direito de fazer.

| Meio | O que é enviado | Observação |
|---|---|---|
| **Chave de API** | Uma longa cadeia secreta, em um cabeçalho escolhido pela API (`X-Api-Key`, por exemplo) | Identifica um programa |
| **Basic** ([RFC 7617](https://www.rfc-editor.org/rfc/rfc7617)) | `Authorization: Basic` seguido do nome e da senha codificados em base64 (uma codificação, não uma criptografia) | [Detalhe](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest) |
| **Token de portador** ([RFC 6750](https://www.rfc-editor.org/rfc/rfc6750)) | `Authorization: Bearer <token>`: quem tiver o token é aceito | Muitas vezes temporário: [JWT](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens), [OAuth 2.0](/?c=securite&s=delegation-et-federation-didentite&p=oauth2-et-openid-connect) |

Os três só valem sob [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats). Uma requisição sem prova válida recebe `401` com o cabeçalho `WWW-Authenticate`. As regras de conduta estão em [a segurança das APIs](/?c=securite&s=cybersecurite&p=securite-api-web).

## O servidor de exemplo

`api_pedidos.py` exige um token, pagina, fica fora do ar duas vezes em `/instavel` e responde devagar demais a alguns pedidos.

```python
import hmac
import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

TOKEN = "token-de-demonstracao"                   # valor de exemplo, nunca em produção
pedidos = [{"id": n, "item": f"livro {n}"} for n in range(1, 6)]
ja_processados = {}                               # chave de idempotência: resposta dada
falhas = [503, 503]                               # dois erros antes de responder


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def enviar(self, status, dados, extra=()):
        corpo = json.dumps(dados).encode()
        self.send_response(status)
        for nome, valor in extra:
            self.send_header(nome, valor)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def autorizado(self):                         # verifica "Authorization: Bearer ..."
        recebido = self.headers.get("Authorization", "").encode()
        if hmac.compare_digest(recebido, f"Bearer {TOKEN}".encode()):   # tempo constante
            return True
        self.enviar(401, {"erro": "token ausente ou errado"}, [("WWW-Authenticate", "Bearer")])
        return False

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/instavel" and falhas:
            self.enviar(falhas.pop(), {"erro": "ocupado"}, [("Retry-After", "1")])
        elif url.path == "/instavel":
            self.enviar(200, {"estado": "recuperado"})
        elif self.autorizado():                   # todo o resto pede o token
            parametros = parse_qs(url.query)
            depois = int(parametros.get("depois", ["0"])[0])   # último id já recebido
            pagina = [p for p in pedidos if p["id"] > depois][:2]   # 2 por página
            seguinte = []
            if pagina and pagina[-1]["id"] < pedidos[-1]["id"]:  # ainda há mais
                seguinte = [("Link", f'</pedidos?depois={pagina[-1]["id"]}>; rel="next"')]
            self.enviar(200, pagina, seguinte)

    def do_POST(self):
        tamanho = int(self.headers.get("Content-Length", 0))
        solicitacao = json.loads(self.rfile.read(tamanho))
        if not self.autorizado():
            return
        chave = self.headers.get("Idempotency-Key")
        if chave in ja_processados:               # mesma solicitação: mesma resposta
            self.enviar(201, ja_processados[chave])
            return
        pedido = {"id": len(pedidos) + 1, "item": solicitacao["item"]}
        pedidos.append(pedido)                    # o efeito acontece aqui
        if chave:
            ja_processados[chave] = pedido
        if solicitacao["item"] == "lento":
            time.sleep(2)                         # resposta tarde demais para o cliente
        try:
            self.enviar(201, pedido)
        except BrokenPipeError:                   # o cliente já foi embora
            pass


ThreadingHTTPServer(("127.0.0.1", 8485), Api).serve_forever()
```

`hmac.compare_digest` compara em um tempo que não depende do primeiro caractere errado, o que impede [adivinhar um segredo cronometrando](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest#comparar-segredos-em-tempo-constante).

## Paginação

A **paginação** devolve uma lista longa por páginas.

| Método | Requisição | Limite |
|---|---|---|
| Por **deslocamento** (*offset*) | `?inicio=20&quantidade=10` | Uma inserção no começo desloca tudo: duplicatas ou omissões |
| Por **cursor** | `?depois=20`: "depois do elemento 20" | Sem salto direto para a página 50 |

A continuação pode ser anunciada no cabeçalho `Link` ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)):

```text
Link: </pedidos?depois=2>; rel="next"
```

`rel="next"` diz que o endereço é a página seguinte; o cliente a segue sem montá-la e para quando o cabeçalho desaparece.

## Tempos limite e novas tentativas

Sem **tempo limite** (*timeout*), uma chamada pode ficar bloqueada indefinidamente. Depois de uma falha **passageira**, tentar de novo ajuda; tentar de novo na hora e sem fim agrava a falha.

| Falha | Tentar de novo? |
|---|---|
| `400`, `401`, `403`, `404` | Não: a mesma requisição vai falhar |
| `429`, `503` | Sim, depois do prazo de [`Retry-After`](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle#retry-after-volte-mais-tarde) se ele for informado |
| `502`, `504` | Sim, com cautela |
| Sem resposta | Somente se a operação for idempotente ou protegida |

O **recuo exponencial** dobra a espera a cada tentativa; o **jitter** acrescenta uma parte de acaso para que clientes que caíram juntos não voltem juntos.

```text
 tentativa 1 --falha--> 0,5 s --tentativa 2 --falha--> 1 s --tentativa 3 --falha--> 2 s --tentativa 4
```

## Idempotência

Quando a resposta se perde, o cliente não sabe se o pedido foi criado.

```text
 cliente                                   servidor
   |-- POST /pedidos --------------------->|  cria o pedido 6
   |          (resposta tarde demais)      |
   |-- POST /pedidos, mesma chave -------->|  chave conhecida: devolve o pedido 6
   |<------------------- 201 pedido 6 -----|  nenhum segundo pedido
```

A saída: o cliente cria uma **chave de idempotência** única por intenção e a repete a cada tentativa; o servidor guarda a resposta sob essa chave. O cabeçalho `Idempotency-Key` é muito citado, mas continua sendo um [rascunho da IETF](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/) (o organismo que publica as RFC), não uma norma: leia a documentação da API visada.

## O cliente que faz tudo isso

`cliente_robusto.py`:

```python
import json
import random
import time
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:8485"
AUTH = {"Authorization": "Bearer token-de-demonstracao"}


def chamar(caminho, cabecalhos=None, corpo=None, tentativas=4):
    """Chama a API e tenta de novo as falhas passageiras."""
    for tentativa in range(1, tentativas + 1):
        requisicao = urllib.request.Request(BASE + caminho, data=corpo, headers=cabecalhos or {})
        espera = 0.5 * 2 ** (tentativa - 1)       # recuo: 0,5 depois 1 depois 2 segundos
        try:
            with urllib.request.urlopen(requisicao, timeout=1) as resposta:  # máx. 1 s
                return resposta.headers, json.load(resposta)
        except urllib.error.HTTPError as erro:    # o servidor respondeu com um erro
            if erro.code not in (429, 502, 503, 504) or tentativa == tentativas:
                raise                             # tentar de novo não mudaria nada
            espera = float(erro.headers.get("Retry-After", espera))  # em segundos
            causa = f"status {erro.code}"
        except (TimeoutError, urllib.error.URLError):   # sem resposta a tempo
            if tentativa == tentativas:
                raise
            causa = "sem resposta"
        espera += random.uniform(0, 0.2)          # jitter: defasa os clientes entre si
        print(f"  tentativa {tentativa} : {causa}, nova tentativa")
        time.sleep(espera)


print("1. novas tentativas")
print(" ", chamar("/instavel")[1])

print("2. paginação")
caminho = "/pedidos"
while caminho:                                    # segue os links rel="next"
    cabecalhos, pagina = chamar(caminho, AUTH)
    print(" ", [pedido["id"] for pedido in pagina])
    link = cabecalhos.get("Link")
    caminho = link.split(">")[0].lstrip("<") if link else None   # um só link aqui

print("3. idempotência")
cabecalhos = AUTH | {"Idempotency-Key": str(uuid.uuid4())}   # uma chave por pedido desejado
print(" ", chamar("/pedidos", cabecalhos, b'{"item": "lento"}')[1])
```

Executado contra o servidor (`python3 api_pedidos.py`, depois `python3 cliente_robusto.py`), ele exibe:

```text
1. novas tentativas
  tentativa 1 : status 503, nova tentativa
  tentativa 2 : status 503, nova tentativa
  {'estado': 'recuperado'}
2. paginação
  [1, 2]
  [3, 4]
  [5]
3. idempotência
  tentativa 1 : sem resposta, nova tentativa
  {'id': 6, 'item': 'lento'}
```

O pedido 6 existe uma única vez: a última página da lista termina nele.

```bash
# -H : acrescenta o cabeçalho do token; depois=4 : os pedidos seguintes ao 4º
curl -s -H 'Authorization: Bearer token-de-demonstracao' \
    'http://127.0.0.1:8485/pedidos?depois=4'
```

```text
[{"id": 5, "item": "livro 5"}, {"id": 6, "item": "lento"}]
```

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Nenhum tempo limite | O programa trava | Um tempo limite em cada chamada |
| Tentar de novo um `POST` sem chave | Duplicatas: dois pagamentos | Chave de idempotência, ou não tentar de novo |
| Tentar de novo em laço apertado | O servidor já sobrecarregado desaba | Recuo, jitter, número de tentativas limitado |
| Segredo no endereço (`?chave=...`) | Ele acaba nos [logs](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web#os-logs-de-acesso-e-de-erro) | Em um cabeçalho |
| Duas requisições com a mesma chave tratadas ao mesmo tempo | As duas passam pela verificação antes do registro (caso do servidor de exemplo) | Restrição de unicidade no banco, resposta `409` à segunda |
| Mesma chave, corpo diferente | A resposta antiga seria devolvida | Recusar (`422` no rascunho) |

## Boas práticas

- Dar aos tokens uma duração limitada e somente os direitos necessários.
- [Limitar a taxa](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#a-limitacao-de-taxa) do lado do servidor e anunciar `Retry-After`.
- Conservar as chaves de idempotência pelo menos pelo tempo em que os clientes tentam de novo.

## O que reter

| A reter | Detalhe |
|---|---|
| Identidade | Chave, Basic ou token, sempre sob HTTPS |
| Paginação | Cursor e `Link: rel="next"` |
| Novas tentativas | Só para falhas passageiras, com recuo e jitter |
| Idempotência | Uma chave por intenção, resposta memorizada |
