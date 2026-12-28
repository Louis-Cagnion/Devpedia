---
order: 7
---

# gRPC

O **gRPC** permite que um programa chame uma função que roda em outra máquina, como se fosse local: é uma **chamada de procedimento remoto** (*RPC*, *Remote Procedure Call*). A [documentação oficial](https://grpc.io/docs/what-is-grpc/core-concepts/) detalha suas noções.

## Chamada remota

```text
 programa cliente                                   programa servidor
  api.Ler(id=1)                                      def Ler(pedido): ...
      |                                                    ^
      v                                                    |
  stub (gerado) ----- mensagem binária sobre HTTP/2 --> código gerado
```

O **stub** é o objeto local que transforma a chamada em mensagem de rede. Esse código não é escrito à mão: ele é **gerado** a partir de um contrato.

## O contrato `.proto`

O gRPC descreve as mensagens com **Protocol Buffers** ([protobuf](https://protobuf.dev/programming-guides/proto3/)), um formato binário tipado.

Arquivo `livros.proto`:

```protobuf
syntax = "proto3";                           // versão da linguagem de descrição

service Biblioteca {                         // as chamadas oferecidas
  rpc Ler (Pedido) returns (Livro);                    // uma pergunta, uma resposta
  rpc Listar (Vazio) returns (stream Livro);           // uma pergunta, um fluxo
}

message Pedido { int32 id = 1; }             // « = 1 » : número do campo no fio
message Vazio {}                             // mensagem sem campo

message Livro {
  int32 id = 1;
  string titulo = 2;
}
```

Na rede, um campo é identificado pelo **número**, não pelo nome. O número nunca é reutilizado: um programa antigo leria o campo errado.

Gerar o código Python:

```bash
pip install grpcio grpcio-tools    # a biblioteca e o compilador de contratos
# -I. : onde procurar o .proto ; --python_out : as mensagens ; --grpc_python_out : o serviço
python3 -m grpc_tools.protoc -I. --python_out=. --grpc_python_out=. livros.proto
```

Aparecem dois arquivos: `livros_pb2.py` (mensagens) e `livros_pb2_grpc.py` (serviço).

## Servidor e cliente

`servidor_grpc.py`:

```python
import time
from concurrent import futures

import grpc

import livros_pb2                              # mensagens geradas
import livros_pb2_grpc                         # serviço gerado

LIVROS = {1: "As redes", 2: "TCP"}


class Biblioteca(livros_pb2_grpc.BibliotecaServicer):
    def Ler(self, pedido, contexto):
        if pedido.id == 99:                    # simula um processamento longo demais
            time.sleep(2)
        if pedido.id not in LIVROS:            # erro: um código de status gRPC
            contexto.abort(grpc.StatusCode.NOT_FOUND, "livro desconhecido")
        return livros_pb2.Livro(id=pedido.id, titulo=LIVROS[pedido.id])

    def Listar(self, pedido, contexto):
        for numero, titulo in LIVROS.items():
            yield livros_pb2.Livro(id=numero, titulo=titulo)   # uma mensagem por vez


servidor = grpc.server(futures.ThreadPoolExecutor(max_workers=4))   # 4 chamadas por vez
livros_pb2_grpc.add_BibliotecaServicer_to_server(Biblioteca(), servidor)
servidor.add_insecure_port("127.0.0.1:8486")   # sem TLS: só para teste local
servidor.start()
servidor.wait_for_termination()
```

`cliente_grpc.py`:

```python
import grpc

import livros_pb2
import livros_pb2_grpc

with grpc.insecure_channel("127.0.0.1:8486") as canal:     # a conexão
    api = livros_pb2_grpc.BibliotecaStub(canal)            # "stub": o representante
    livro = api.Ler(livros_pb2.Pedido(id=1), timeout=1)    # como uma chamada de função
    print("Ler :", livro.id, livro.titulo)
    print("octetos no fio :", livro.SerializeToString())

    for livro in api.Listar(livros_pb2.Vazio(), timeout=1):  # fluxo do servidor
        print("Listar :", livro.titulo)

    for numero in (7, 99):                                  # desconhecido, depois lento
        try:
            api.Ler(livros_pb2.Pedido(id=numero), timeout=1)
        except grpc.RpcError as erro:
            print("erro :", erro.code().name, "-", erro.details())
```

Com o servidor rodando, o cliente exibe:

```text
Ler : 1 As redes
octetos no fio : b'\x08\x01\x12\x08As redes'
Listar : As redes
Listar : TCP
erro : NOT_FOUND - livro desconhecido
erro : DEADLINE_EXCEEDED - Deadline Exceeded
```

O livro pesa 12 octetos, contra 28 para o JSON compacto `{"id":1,"titulo":"As redes"}`.

## As quatro formas de chamada

| Forma | O cliente envia | O servidor devolve | Exemplo |
|---|---|---|---|
| Unária | Uma mensagem | Uma mensagem | `Ler` |
| Fluxo do servidor | Uma | Várias | `Listar` |
| Fluxo do cliente | Várias | Uma | Envio de um arquivo grande em pedaços |
| Fluxo bidirecional | Várias | Várias, independentemente | Mensageria |

O gRPC se apoia no [HTTP/2](/?c=reseau&s=web-et-api-reseau&p=versions-de-http#http-2) ([descrição do protocolo](https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md)).

## Erros e tempos limite

O gRPC tem seus próprios [códigos de status](https://grpc.io/docs/guides/status-codes/), distintos dos códigos HTTP.

| Código | Significado |
|---|---|
| `OK` | Sucesso |
| `INVALID_ARGUMENT` | Pedido mal formado |
| `NOT_FOUND` | Objeto ausente |
| `UNAUTHENTICATED`, `PERMISSION_DENIED` | Identidade faltando, direito faltando |
| `UNAVAILABLE` | Serviço momentaneamente inalcançável: tentar de novo com recuo |
| `DEADLINE_EXCEEDED` | Prazo esgotado |

Por padrão, o gRPC **não define nenhum prazo** ([guia](https://grpc.io/docs/guides/deadlines/)): um cliente pode esperar sem fim. Por isso o parâmetro `timeout` do exemplo é importante. `DEADLINE_EXCEEDED` não diz se a operação aconteceu: valem as [precauções de idempotência](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse#idempotencia).

## REST ou gRPC

| | REST e JSON | gRPC |
|---|---|---|
| Mensagem | Texto legível | Binário compacto |
| Contrato | Opcional (OpenAPI) | Obrigatório (`.proto`) |
| Navegador | Direto | Via [gRPC-Web](https://grpc.io/docs/platforms/web/basics/) e um proxy (um intermediário) |
| Diagnóstico | `curl` basta | Ferramentas dedicadas |
| Fluxos | Por acréscimo ([SSE, WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse)) | Integrados |
| Uso típico | APIs públicas | Trocas entre serviços internos |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Sem prazo | Chamadas suspensas | `timeout` em cada chamada |
| Renumerar ou reutilizar um campo | Dados mal lidos | Acrescentar números; marcar os antigos como `reserved` |
| `add_insecure_port` fora de teste | Tudo circula em texto puro | Configurar [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) |
| Modificar o código gerado | Sobrescrito na próxima geração | Modificar o `.proto` |
| Distribuir a carga por conexão | As chamadas compartilham uma conexão HTTP/2 | Um balanceador que entenda gRPC |

## Boas práticas

- Versionar o `.proto` e compartilhá-lo entre as equipes.
- Escolher os códigos de status com cuidado: o cliente decide se tenta de novo com base neles.
- Para uma troca pública e simples, continuar em REST.

## O que reter

| A reter | Detalhe |
|---|---|
| Princípio | Chamar uma função remota |
| Contrato | `.proto`, código gerado |
| Transporte | HTTP/2, mensagens binárias |
| Fluxos | Quatro formas de chamada |
| Atenção | Definir um prazo, nunca reutilizar um número |
