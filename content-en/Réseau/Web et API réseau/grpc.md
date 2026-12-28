---
order: 7
---

# gRPC

**gRPC** lets a program call a function that runs on another machine, as if it were local: this is a **remote procedure call** (*RPC*). The [official documentation](https://grpc.io/docs/what-is-grpc/core-concepts/) details its notions.

## Remote call

```text
 client program                                     server program
  api.Get(id=1)                                      def Get(request): ...
      |                                                    ^
      v                                                    |
  stub (generated) -- binary message over HTTP/2 -->  generated code
```

The **stub** is the local object that turns the call into a network message. This code is not written by hand: it is **generated** from a contract.

## The `.proto` contract

gRPC describes messages with **Protocol Buffers** ([protobuf](https://protobuf.dev/programming-guides/proto3/)), a typed binary format.

File `books.proto`:

```protobuf
syntax = "proto3";                           // version of the description language

service Library {                            // the calls offered
  rpc Get (Request) returns (Book);                    // one question, one answer
  rpc List (Empty) returns (stream Book);              // one question, one stream
}

message Request { int32 id = 1; }            // "= 1": field number on the wire
message Empty {}                             // message with no field

message Book {
  int32 id = 1;
  string title = 2;
}
```

On the network, a field is identified by its **number**, not its name. The number is never reused: an old program would read the wrong field.

Generating the Python code:

```bash
pip install grpcio grpcio-tools    # the library and the contract compiler
# -I.: where to look for the .proto; --python_out: messages; --grpc_python_out: service
python3 -m grpc_tools.protoc -I. --python_out=. --grpc_python_out=. books.proto
```

Two files appear: `books_pb2.py` (messages) and `books_pb2_grpc.py` (service).

## Server and client

`grpc_server.py`:

```python
import time
from concurrent import futures

import grpc

import books_pb2                               # generated messages
import books_pb2_grpc                          # generated service

BOOKS = {1: "Networks", 2: "TCP"}


class Library(books_pb2_grpc.LibraryServicer):
    def Get(self, request, context):
        if request.id == 99:                   # simulates too long a processing
            time.sleep(2)
        if request.id not in BOOKS:            # error: a gRPC status code
            context.abort(grpc.StatusCode.NOT_FOUND, "unknown book")
        return books_pb2.Book(id=request.id, title=BOOKS[request.id])

    def List(self, request, context):
        for number, title in BOOKS.items():
            yield books_pb2.Book(id=number, title=title)     # one message at a time


server = grpc.server(futures.ThreadPoolExecutor(max_workers=4))    # 4 calls at once
books_pb2_grpc.add_LibraryServicer_to_server(Library(), server)
server.add_insecure_port("127.0.0.1:8486")     # without TLS: local test only
server.start()
server.wait_for_termination()
```

`grpc_client.py`:

```python
import grpc

import books_pb2
import books_pb2_grpc

with grpc.insecure_channel("127.0.0.1:8486") as channel:   # the connection
    api = books_pb2_grpc.LibraryStub(channel)              # "stub": the proxy object
    book = api.Get(books_pb2.Request(id=1), timeout=1)     # like a function call
    print("Get:", book.id, book.title)
    print("bytes on the wire:", book.SerializeToString())

    for book in api.List(books_pb2.Empty(), timeout=1):    # server stream
        print("List:", book.title)

    for number in (7, 99):                                  # unknown, then too slow
        try:
            api.Get(books_pb2.Request(id=number), timeout=1)
        except grpc.RpcError as error:
            print("error:", error.code().name, "-", error.details())
```

With the server running, the client displays:

```text
Get: 1 Networks
bytes on the wire: b'\x08\x01\x12\x08Networks'
List: Networks
List: TCP
error: NOT_FOUND - unknown book
error: DEADLINE_EXCEEDED - Deadline Exceeded
```

The book weighs 12 bytes, against 27 for the compact JSON `{"id":1,"title":"Networks"}`.

## The four call shapes

| Shape | Client sends | Server returns | Example |
|---|---|---|---|
| Unary | One message | One message | `Get` |
| Server streaming | One | Several | `List` |
| Client streaming | Several | One | Sending a large file in chunks |
| Bidirectional streaming | Several | Several, independently | Messaging |

gRPC relies on [HTTP/2](/?c=reseau&s=web-et-api-reseau&p=versions-de-http#http-2) ([protocol description](https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md)).

## Errors and deadlines

gRPC has its own [status codes](https://grpc.io/docs/guides/status-codes/), distinct from HTTP codes.

| Code | Meaning |
|---|---|
| `OK` | Success |
| `INVALID_ARGUMENT` | Malformed request |
| `NOT_FOUND` | Missing object |
| `UNAUTHENTICATED`, `PERMISSION_DENIED` | Missing identity, missing right |
| `UNAVAILABLE` | Service momentarily unreachable: retry with backoff |
| `DEADLINE_EXCEEDED` | Deadline passed |

By default, gRPC sets **no deadline** ([guide](https://grpc.io/docs/guides/deadlines/)): a client can wait forever. The `timeout` parameter of the example is therefore important. `DEADLINE_EXCEEDED` does not say whether the operation took place: the [idempotency precautions](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse#idempotency) apply.

## REST or gRPC

| | REST and JSON | gRPC |
|---|---|---|
| Message | Readable text | Compact binary |
| Contract | Optional (OpenAPI) | Mandatory (`.proto`) |
| Browser | Direct | Via [gRPC-Web](https://grpc.io/docs/platforms/web/basics/) and a proxy (a relay) |
| Diagnosis | `curl` is enough | Dedicated tools |
| Streaming | By addition ([SSE, WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse)) | Built in |
| Typical use | Public APIs | Exchanges between internal services |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| No deadline | Hanging calls | `timeout` on every call |
| Renumbering or reusing a field | Data misread | Add numbers; mark old ones `reserved` |
| `add_insecure_port` outside tests | Everything travels in clear | Configure [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) |
| Editing generated code | Overwritten at the next generation | Edit the `.proto` |
| Load balancing per connection | Calls share one HTTP/2 connection | A balancer that understands gRPC |

## Best practices

- Version the `.proto` and share it between teams.
- Choose status codes carefully: the client decides to retry based on them.
- For a public and simple exchange, stay with REST.

## Key Takeaways

| To remember | Detail |
|---|---|
| Principle | Calling a remote function |
| Contract | `.proto`, generated code |
| Transport | HTTP/2, binary messages |
| Streaming | Four call shapes |
| Watch out | Set a deadline, never reuse a number |
