---
order: 8
---

# Os webhooks

Um **webhook** inverte os papéis: em vez de consultar um serviço em laço para saber se algo aconteceu, você lhe dá um endereço, e ele o chama com uma requisição [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) quando o evento acontece.

## O servidor chama

```text
 consultar em laço                     webhook
 você ----> "paga?" ----> não          você                    serviço de pagamento
 você ----> "paga?" ----> não            |   (você declarou seu endereço)
 você ----> "paga?" ----> sim            |<---- POST "pedido pago" ---------|
                                         |----- 204 "recebido" ------------>|
```

| | Consulta | Webhook |
|---|---|---|
| Quem inicia | Você | O serviço |
| Tempo até saber | Até um intervalo | Assim que é enviado |
| Requisições inúteis | Muitas | Nenhuma |
| Exigência | Um acesso de saída | Um endereço alcançável a partir do serviço |

## Receber

Um receptor faz quatro coisas, nesta ordem.

| Etapa | Por quê |
|---|---|
| 1. Verificar a **assinatura** | Qualquer um pode chamar um endereço público |
| 2. Identificar uma duplicata pelo identificador do evento | Um mesmo evento pode chegar várias vezes |
| 3. Registrar o trabalho | Para não perdê-lo |
| 4. Responder `2xx` depressa | Senão o serviço acha que falhou e recomeça |

A assinatura é um **HMAC** (um cálculo com chave secreta) do corpo: o princípio, as comparações seguras e a repetição (*replay*) estão em [a segurança dos webhooks](/?c=securite&s=cybersecurite&p=securite-des-webhooks).

`receptor.py`:

```python
import hashlib
import hmac
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

SEGREDO = b"segredo-de-demonstracao"            # compartilhado com o emissor
vistos = set()                                  # identificadores de eventos já tratados


class Receptor(BaseHTTPRequestHandler):
    def do_POST(self):
        corpo = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        esperada = hmac.new(SEGREDO, corpo, hashlib.sha256).hexdigest()
        recebida = self.headers.get("X-Signature", "")
        if not hmac.compare_digest(recebida.encode(), esperada.encode()):
            self.responder(401)                 # assinatura falsa: nada é tratado
            return
        evento = json.loads(corpo)              # lido DEPOIS da verificação
        if evento["id"] in vistos:              # já recebido: confirmar sem refazer
            print("duplicata ignorada :", evento["id"], flush=True)
        else:
            vistos.add(evento["id"])
            print("tratado :", evento["id"], evento["type"], flush=True)
        self.responder(204)                     # "recebido"

    def responder(self, status):
        self.send_response(status)
        self.end_headers()

    def log_message(self, *args):               # desliga o log padrão
        pass


HTTPServer(("127.0.0.1", 8487), Receptor).serve_forever()
```

## Reenvios e duplicatas

Se a resposta não volta, o emissor não sabe se o evento chegou: ele o reenvia. O número de tentativas e o intervalo entre elas dependem de cada serviço, a consultar na documentação dele.

```text
 emissor                                receptor
   |---- evt-1 -------------------------->|  tratado
   |         (resposta perdida)           |
   |---- evt-1 (reenvio) ---------------->|  duplicata: ignorada, "204" mesmo assim
```

A ordem de chegada também não é garantida: um evento reenviado pode passar depois de um mais recente.

`emissor.py`, que faz o papel do serviço:

```python
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request

URL = "http://127.0.0.1:8487/webhooks/pedidos"


def entregar(evento, segredo=b"segredo-de-demonstracao", tentativas=3):
    """Envia o evento; tenta de novo enquanto nenhum 2xx for recebido."""
    corpo = json.dumps(evento).encode()
    assinatura = hmac.new(segredo, corpo, hashlib.sha256).hexdigest()
    cabecalhos = {"Content-Type": "application/json", "X-Signature": assinatura}
    for tentativa in range(1, tentativas + 1):
        requisicao = urllib.request.Request(URL, data=corpo, headers=cabecalhos)
        try:
            with urllib.request.urlopen(requisicao, timeout=2) as resposta:
                print(f"  {evento['id']} tentativa {tentativa} : {resposta.status}")
                return
        except urllib.error.HTTPError as erro:         # resposta 4xx ou 5xx
            print(f"  {evento['id']} tentativa {tentativa} : {erro.code}")
        except urllib.error.URLError:                  # receptor inalcançável
            print(f"  {evento['id']} tentativa {tentativa} : inalcançável")
        time.sleep(tentativa)                          # espera 1 s e depois 2 s


pagamento = {"id": "evt-1", "type": "pedido.pago"}
entregar(pagamento)                                    # primeira entrega
entregar(pagamento)                                    # a mesma, reenviada
entregar({"id": "evt-2", "type": "pedido.pago"}, segredo=b"errado", tentativas=1)
```

Com `receptor.py` em execução, `python3 emissor.py` exibe:

```text
  evt-1 tentativa 1 : 204
  evt-1 tentativa 1 : 204
  evt-2 tentativa 1 : 401
```

e o receptor:

```text
tratado : evt-1 pedido.pago
duplicata ignorada : evt-1
```

O `evt-2`, assinado com um segredo errado, é recusado sem ser tratado. Com o receptor parado, o emissor exibe `inalcançável` e tenta três vezes.

## Testar sem endereço público

Um serviço externo não consegue alcançar `127.0.0.1`, nem uma máquina atrás de um [roteador que traduz os endereços](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). Durante o desenvolvimento, simular o emissor como acima basta para a lógica; para um teste real, implante em um servidor alcançável em HTTPS.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Não verificar a assinatura | Eventos falsos | Verificá-la antes de ler o corpo |
| Assinar ou verificar um JSON reescrito | Um espaço de diferença muda o HMAC | Calcular sobre os **octetos recebidos** |
| Processar por muito tempo antes de responder | Reenvios em cascata | Responder e depois processar em segundo plano |
| Guardar os identificadores vistos só na memória | Perdidos na reinicialização | Registrá-los no banco, com restrição de unicidade |
| Confiar na ordem de chegada | Não garantida | Em caso de dúvida, pedir o estado atual à API |

## Boas práticas

- Expor o receptor somente em HTTPS.
- Registrar em log cada evento recebido com seu identificador.
- Prever uma recuperação (consultar a API) para os eventos definitivamente perdidos.

## O que reter

| A reter | Detalhe |
|---|---|
| Sentido | O serviço chama você |
| Segurança | Assinatura HMAC sobre o corpo bruto |
| Confiabilidade | Reenvios: tratar de forma idempotente |
| Resposta | `2xx` rapidamente |
