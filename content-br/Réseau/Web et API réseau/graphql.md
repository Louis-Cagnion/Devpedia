---
order: 6
---

# GraphQL

**GraphQL** é uma linguagem de consulta para APIs: o cliente escreve a lista dos campos que quer e recebe exatamente essa forma ([especificação](https://spec.graphql.org/October2021/)). Ele se compara às [APIs REST](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi).

## A necessidade

Uma tela exibe uma lista de livros com o nome de cada autor.

| Com recursos REST | Problema | Com GraphQL |
|---|---|---|
| `GET /livros`, depois `GET /autores/a`, `GET /autores/b`... | Várias idas e voltas | Uma consulta |
| Cada livro devolve todos os campos | Dados inúteis | Somente os campos pedidos |

```text
 consulta                         resposta (mesma forma)
 { livros {                       {"data": {"livros": [
     titulo                           {"titulo": "...",
     autor { nome }                    "autor": {"nome": "..."}}
 } }                              ]}}
```

## Esquema, consulta, resolver

| Termo | Função |
|---|---|
| **Esquema** | O contrato: os tipos e seus campos |
| **Tipo** | Uma forma de dado (`Livro`); `String`, `Int`, `ID` são tipos básicos |
| **Query** | O tipo das leituras; as escritas passam por `Mutation` |
| **Resolver** | A função do servidor que fornece o valor de um campo |

O exemplo usa o [`graphql-core`](https://pypi.org/project/graphql-core/) (`pip install graphql-core`), uma biblioteca Python; tudo roda em um único programa, sem rede, para se concentrar na linguagem. Arquivo `demo_graphql.py`:

```python
import json

from graphql import build_schema, graphql_sync

esquema = build_schema("""
  type Autor { nome: String! }                  # ! : nunca ausente
  type Livro { id: ID!, titulo: String!, ano: Int, estoque: Int, autor: Autor! }
  type Query { livros: [Livro!]!, livro(id: ID!): Livro }     # pontos de entrada
""")

livros = [
    {"id": "1", "titulo": "As redes", "ano": 2024, "autor_id": "a"},
    {"id": "2", "titulo": "TCP", "ano": 2025, "autor_id": "b"},
    {"id": "3", "titulo": "DNS", "ano": 2026, "autor_id": "a"},
]
autores = {"a": {"nome": "Ada"}, "b": {"nome": "Blaise"}}
leituras_autor = []                              # registra os acessos aos autores


def ler_autor(livro, info):                      # "resolver" do campo autor
    leituras_autor.append(livro["autor_id"])     # mais uma leitura
    return autores[livro["autor_id"]]


def ler_livro(raiz, info, id):                   # resolver de livro(id:)
    return next((l for l in livros if l["id"] == id), None)


def ler_estoque(livro, info):                    # simula um serviço fora do ar
    raise ValueError("estoque indisponível")


esquema.query_type.fields["livros"].resolve = lambda raiz, info: livros
esquema.query_type.fields["livro"].resolve = ler_livro
esquema.type_map["Livro"].fields["autor"].resolve = ler_autor
esquema.type_map["Livro"].fields["estoque"].resolve = ler_estoque


def perguntar(consulta):                         # executa e exibe a resposta JSON
    resultado = graphql_sync(esquema, consulta)
    print(json.dumps(resultado.formatted, ensure_ascii=False))


perguntar('{ livro(id: "1") { titulo } }')       # somente o título
perguntar('{ livro(id: "9") { titulo } }')       # livro desconhecido: null
perguntar('{ livro(id: "1") { titulo preco } }')     # campo ausente do esquema
perguntar('{ livro(id: "1") { titulo estoque } }')   # um campo que falha
perguntar("{ livros { titulo autor { nome } } }")    # dados ligados
print("leituras de autor :", len(leituras_autor))
```

`python3 demo_graphql.py` exibe (as linhas longas foram cortadas aqui):

```text
{"data": {"livro": {"titulo": "As redes"}}}
{"data": {"livro": null}}
{"data": null, "errors": [{"message": "Cannot query field 'preco' on type 'Livro'.",
    "locations": [{"line": 1, "column": 27}]}]}
{"data": {"livro": {"titulo": "As redes", "estoque": null}},
    "errors": [{"message": "estoque indisponível",
        "locations": [{"line": 1, "column": 27}], "path": ["livro", "estoque"]}]}
{"data": {"livros": [{"titulo": "As redes", "autor": {"nome": "Ada"}},
    {"titulo": "TCP", "autor": {"nome": "Blaise"}},
    {"titulo": "DNS", "autor": {"nome": "Ada"}}]}}
leituras de autor : 3
```

## Na rede

O servidor expõe em geral **um único endereço** (muitas vezes `/graphql`). O cliente envia um `POST` cujo corpo JSON leva a consulta:

```json
{"query": "{ livro(id: \"1\") { titulo } }"}
```

A especificação da linguagem não impõe um transporte; o [guia oficial](https://graphql.org/learn/serving-over-http/) descreve o uso de HTTP.

## Os erros

A resposta tem dois campos: `data` e `errors`.

| Caso | Resposta | Exemplo acima |
|---|---|---|
| A consulta não respeita o esquema | Um erro, nada é executado | Campo `preco` |
| Um campo falha durante a execução | Esse campo vale `null`, o resto é devolvido, `path` diz onde | `estoque` |
| O elemento pedido não existe | `null`, sem erro (escolha do esquema) | `livro(id: "9")` |

Um campo marcado com `!` não pode valer `null`: se falhar, o `null` sobe para o campo pai.

Um resultado parcial pode chegar com o código HTTP `200`: leia `errors`, nunca só o código de status.

## O custo das consultas

O resolver `autor` é chamado **uma vez por livro**: três leituras para dois autores. Com mil livros, mil leituras no banco: é o problema chamado **N+1** (uma consulta para a lista, depois N para os elementos). A saída é agrupar ou memorizar as leituras durante uma consulta.

Arquivo `demo_lote.py`:

```python
from graphql import graphql_sync

from demo_graphql import autores, esquema, leituras_autor


def ler_autor_memorizado(livro, info):
    chave = livro["autor_id"]
    if chave not in info.context:                # ainda não lido NESTA consulta
        leituras_autor.append(chave)             # única leitura de verdade
        info.context[chave] = autores[chave]
    return info.context[chave]


esquema.type_map["Livro"].fields["autor"].resolve = ler_autor_memorizado
leituras_autor.clear()                           # zera o contador
graphql_sync(esquema, "{ livros { autor { nome } } }", context_value={})   # memória vazia
print("leituras de autor :", len(leituras_autor))
```

`python3 demo_lote.py` exibe, depois das linhas do exemplo importado:

```text
leituras de autor : 2
```

O cliente escolhe a forma, portanto pode escolher uma forma ruinosa. O [guia de segurança](https://graphql.org/learn/security/) cita estes limites:

| Proteção | Princípio |
|---|---|
| Profundidade máxima | Recusar aninhamentos longos demais |
| Listas paginadas | Limitar o número de elementos por campo |
| Largura e aliases | Limitar o número de campos raiz e de **aliases** (um campo pedido de novo com outro nome) |
| Documentos confiáveis | Aceitar somente consultas registradas com antecedência |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Nenhum limite de custo | Uma consulta pode saturar o servidor | Profundidade, paginação, taxa |
| Testar só o código HTTP | `200` com erros | Ler `errors` |
| Verificar os direitos só na entrada | Uma consulta atravessa os tipos | Verificar nos resolvers |
| Esperar o cache HTTP de uma API REST | Um `POST` para um único endereço não se presta ao cache | Leituras em `GET`, ou um cache na aplicação |
| Achar que esconder o esquema basta (**introspecção**, que permite pedi-lo) | É só um incômodo | Autorização de verdade |

## Boas práticas

- Acrescentar campos em vez de modificar os existentes.
- Agrupar as leituras (o padrão *DataLoader*, [biblioteca de referência](https://github.com/graphql/dataloader)).
- Não escolher GraphQL para uma API pequena com necessidades estáveis: REST basta.

## O que reter

| A reter | Detalhe |
|---|---|
| Princípio | O cliente escolhe os campos, o esquema diz quais existem |
| Transporte | Muitas vezes um `POST` em um endereço único |
| Erros | `data` e `errors` podem coexistir |
| Custo | N+1 e consultas gigantes: limitar |
