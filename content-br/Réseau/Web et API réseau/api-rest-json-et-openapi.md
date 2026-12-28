---
order: 4
---

# API REST, JSON e OpenAPI

Uma **API REST** organiza seus dados em **recursos**, cada um em um endereço, que são manipulados com os [métodos HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses#os-metodos-seguros-idempotentes). Esse estilo vem da [tese de Roy Fielding](https://roy.gbiv.com/pubs/dissertation/rest_arch_style.htm); a noção de recurso é detalhada [aqui](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest#o-que-e-um-recurso-rest). Os dados viajam na maioria das vezes em [JSON](/?c=infrastructure-devops&s=infrastructure&p=json).

## Recursos, verbos e códigos

Exemplo: uma biblioteca. O endereço designa a coisa (um substantivo), o método a ação.

| Requisição | Efeito | Código de sucesso |
|---|---|---|
| `GET /livros` | Ler a coleção | `200` |
| `GET /livros/1` | Ler um elemento | `200` |
| `POST /livros` | Criar; o servidor escolhe o número | `201`, com `Location` |
| `PUT /livros/2` | Substituir o elemento inteiro | `200` |
| `DELETE /livros/2` | Excluir | `204`, sem corpo |

Os [códigos de erro](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle) fazem parte do contrato: `400` para um corpo inválido, `404` para um recurso ausente.

## Um servidor de exemplo

`api_livros.py`, com a biblioteca padrão do Python; os dados vivem na memória e somem quando ele para.

```python
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

livros = {1: {"id": 1, "titulo": "As redes", "ano": 2024}}   # dados na memória


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def enviar(self, status, dados=None, tipo="application/json", extra=()):
        corpo = b"" if dados is None else json.dumps(dados, ensure_ascii=False).encode()
        self.send_response(status)
        for nome, valor in extra:                 # cabeçalhos próprios deste caso
            self.send_header(nome, valor)
        if dados is not None:
            self.send_header("Content-Type", tipo)
        if status != 204:                         # 204: resposta sem corpo
            self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def erro(self, status, titulo, detalhe):      # formato de erro da RFC 9457
        problema = {"title": titulo, "status": status, "detail": detalhe}
        self.enviar(status, problema, "application/problem+json")

    def numero(self):                             # /livros/7 dá 7, senão None
        partes = self.path.strip("/").split("/")
        if len(partes) == 2 and partes[0] == "livros" and partes[1].isdecimal():
            return int(partes[1])
        return None

    def ler_livro(self):                          # corpo JSON verificado, ou None
        tamanho = int(self.headers.get("Content-Length", 0))
        try:
            livro = json.loads(self.rfile.read(tamanho))
        except ValueError:                        # texto que não é JSON
            return None
        if not isinstance(livro, dict) or not isinstance(livro.get("titulo"), str):
            return None
        return {"titulo": livro["titulo"], "ano": livro.get("ano")}

    def do_GET(self):
        if self.path == "/livros":                # a coleção
            self.enviar(200, list(livros.values()))
        elif self.numero() in livros:             # um elemento
            self.enviar(200, livros[self.numero()])
        else:
            self.erro(404, "Livro não encontrado", f"{self.path} não existe")

    def do_POST(self):
        livro = self.ler_livro()
        if self.path != "/livros":
            self.erro(404, "Caminho desconhecido", self.path)
        elif livro is None:
            self.erro(400, "Corpo inválido", "esperado um objeto JSON com um titulo")
        else:
            numero = max(livros, default=0) + 1   # o servidor escolhe o número
            livros[numero] = {"id": numero, **livro}
            endereco = [("Location", f"/livros/{numero}")]
            self.enviar(201, livros[numero], extra=endereco)

    def do_PUT(self):
        numero, livro = self.numero(), self.ler_livro()
        if numero not in livros:
            self.erro(404, "Livro não encontrado", f"{self.path} não existe")
        elif livro is None:
            self.erro(400, "Corpo inválido", "esperado um objeto JSON com um titulo")
        else:
            livros[numero] = {"id": numero, **livro}      # substitui o elemento todo
            self.enviar(200, livros[numero])

    def do_DELETE(self):
        if livros.pop(self.numero(), None) is None:
            self.erro(404, "Livro não encontrado", f"{self.path} não existe")
        else:
            self.enviar(204)


HTTPServer(("127.0.0.1", 8484), Api).serve_forever()
```

## Os erros

A [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) dá um formato comum, `application/problem+json`, para que o cliente não precise adivinhar.

| Campo | Conteúdo |
|---|---|
| `type` | Um endereço que identifica o tipo de erro (ausente: `about:blank`) |
| `title` | Resumo legível do tipo de erro |
| `status` | O código HTTP, repetido |
| `detail` | Explicação própria deste caso |

```bash
B=http://127.0.0.1:8484   # atalho: o endereço do servidor
curl -s -i $B/livros/1                                  # ler
curl -s -i -X POST $B/livros -H 'Content-Type: application/json' \
    -d '{"titulo": "TCP", "ano": 2025}'                 # criar (-d : o corpo enviado)
curl -s -i -X PUT $B/livros/2 -H 'Content-Type: application/json' \
    -d '{"titulo": "TCP e UDP"}'                        # substituir
curl -s -i -X DELETE $B/livros/2                        # excluir
curl -s -i -X DELETE $B/livros/2                        # excluir de novo
```

Trechos das cinco respostas (as linhas `Server`, `Date` e os comprimentos foram omitidas):

```text
HTTP/1.1 200 OK
{"id": 1, "titulo": "As redes", "ano": 2024}

HTTP/1.1 201 Created
Location: /livros/2
{"id": 2, "titulo": "TCP", "ano": 2025}

HTTP/1.1 200 OK
{"id": 2, "titulo": "TCP e UDP", "ano": null}

HTTP/1.1 204 No Content

HTTP/1.1 404 Not Found
Content-Type: application/problem+json
{"title": "Livro não encontrado", "status": 404, "detail": "/livros/2 não existe"}
```

Duas observações:

- O `PUT` sem `ano` o coloca em `null`: ele **substitui**, não mescla.
- O segundo `DELETE` responde `404`: a resposta difere, mas o estado do servidor é o mesmo. A idempotência diz respeito ao efeito.

## JSON: os limites a conhecer

A [sintaxe](/?c=infrastructure-devops&s=infrastructure&p=json) é suposta conhecida. A [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259) especifica o que importa entre dois programas:

| Regra | Consequência |
|---|---|
| Texto trocado entre sistemas codificado em **UTF-8** (a codificação universal de caracteres) | Nenhuma outra codificação na rede |
| Os nomes de um objeto **deveriam** ser únicos | Senão o resultado depende do leitor: o Python guarda o último |
| Os inteiros acima de 2^53 não são lidos com exatidão em todo lugar | Enviar os identificadores grandes **como texto** |

O último ponto, verificado: o JavaScript lê `9007199254740993` como `9007199254740992`.

```bash
# node -e executa o texto; JSON.parse transforma o JSON em objeto
node -e 'console.log(JSON.parse("{\"id\": 9007199254740993}").id)'
```

## Um contrato OpenAPI concreto

O [OpenAPI](/?c=ia&s=nlp-llm&p=openapi) descreve uma API HTTP em um arquivo, legível por um humano e por ferramentas ([especificação](https://spec.openapis.org/oas/latest.html)). Trecho para `GET /livros/{id}`, no formato **YAML** (um formato de dados em que o recuo marca o aninhamento), a salvar como `openapi.yaml`:

```yaml
openapi: 3.1.0                          # versão da especificação OpenAPI
info:
  title: Biblioteca de exemplo          # nome da API
  version: 1.0.0                        # versão DESTE contrato
paths:                                  # os caminhos atendidos
  /livros/{id}:                         # {id} : parte variável do caminho
    get:                                # o método descrito
      parameters:
        - name: id                      # descreve a parte variável
          in: path                      # ela está no caminho
          required: true                # obrigatória
          schema: {type: integer}       # um número inteiro
      responses:
        "200":                          # sucesso
          description: O livro pedido
          content:
            application/json:           # formato do corpo
              schema: {$ref: "#/components/schemas/Livro"}   # remete ao modelo
        "404":                          # erro previsto
          description: Livro desconhecido
          content:
            application/problem+json:
              schema: {$ref: "#/components/schemas/Problema"}
components:
  schemas:                              # os modelos reutilizáveis
    Livro:
      type: object
      required: [id, titulo]            # campos sempre presentes
      properties:
        id: {type: integer}
        titulo: {type: string}
        ano: {type: [integer, "null"]}  # inteiro, ou null se desconhecido
    Problema:                           # formato de erro da RFC 9457
      type: object
      properties:
        title: {type: string}
        status: {type: integer}
        detail: {type: string}
```

Um contrato se verifica. Aqui com o [`openapi-spec-validator`](https://pypi.org/project/openapi-spec-validator/), instalado em um [ambiente virtual](/?c=langages&s=python&p=modules-et-environnements):

```bash
pip install openapi-spec-validator    # instala a ferramenta de verificação
python3 -c "
import yaml                                        # lê o formato YAML
from openapi_spec_validator import validate        # verifica a forma do contrato
validate(yaml.safe_load(open('openapi.yaml')))     # levanta um erro se estiver errada
print('contrato válido')
"
```

Essa verificação confere a **forma** do arquivo, não que o servidor faz o que anuncia: também são necessários testes que chamem a API.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Verbos no endereço (`/excluirLivro`) | O método já diz isso | Substantivos: `DELETE /livros/2` |
| Responder `200` com um erro no corpo | Os clientes e os caches acham que deu certo | O código de status correto |
| Ler um campo sem verificar o tipo | Uma entrada hostil derruba o servidor | Validar cada corpo recebido |
| Identificadores numéricos muito grandes | Arredondados em JavaScript | Transmiti-los como texto |
| Contrato escrito ao lado do código e nunca testado | Ele diverge | Gerá-lo ou testá-lo |

## Boas práticas

- Renomear ou retirar um campo quebra os clientes: acrescentar é a mudança menos arriscada.
- Limitar o tamanho dos corpos aceitos e das listas devolvidas.
- Um formato de erro único para toda a API.

## O que reter

| A reter | Detalhe |
|---|---|
| Recurso | Um substantivo em um endereço, manipulado pelos métodos |
| Criação | `201` com `Location` |
| Erros | Código certo, corpo `application/problem+json` |
| JSON | UTF-8, inteiros grandes como texto |
| Contrato | OpenAPI, validado e testado |
