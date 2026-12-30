---
order: 7
---

# gRPC

**gRPC** permite a un programa llamar a una función que se ejecuta en otra máquina, como si fuera local: es una **llamada a procedimiento remoto** (*RPC*, *Remote Procedure Call*). La [documentación oficial](https://grpc.io/docs/what-is-grpc/core-concepts/) detalla sus nociones.

## Llamada remota

```text
 programa cliente                                   programa servidor
  api.Leer(id=1)                                     def Leer(solicitud): ...
      |                                                    ^
      v                                                    |
  stub (generado) -- mensaje binario sobre HTTP/2 --> código generado
```

El **stub** es el objeto local que transforma la llamada en un mensaje de red. Este código no se escribe a mano: se **genera** a partir de un contrato.

## El contrato `.proto`

gRPC describe los mensajes con **Protocol Buffers** ([protobuf](https://protobuf.dev/programming-guides/proto3/)), un formato binario tipado.

Archivo `libros.proto`:

```protobuf
syntax = "proto3";                           // versión del lenguaje de descripción

service Biblioteca {                         // las llamadas ofrecidas
  rpc Leer (Solicitud) returns (Libro);                // una pregunta, una respuesta
  rpc Listar (Vacio) returns (stream Libro);           // una pregunta, un flujo
}

message Solicitud { int32 id = 1; }          // «= 1»: número del campo en la red
message Vacio {}                             // mensaje sin campos

message Libro {
  int32 id = 1;
  string titulo = 2;
}
```

En la red, un campo se identifica por su **número**, no por su nombre. El número no se reutiliza nunca: un programa antiguo leería el campo equivocado.

Generar el código Python:

```bash
pip install grpcio grpcio-tools    # la biblioteca y el compilador de contratos
# -I.: dónde buscar el .proto; --python_out: los mensajes; --grpc_python_out: el servicio
python3 -m grpc_tools.protoc -I. --python_out=. --grpc_python_out=. libros.proto
```

Aparecen dos archivos: `libros_pb2.py` (mensajes) y `libros_pb2_grpc.py` (servicio).

## Servidor y cliente

`servidor_grpc.py`:

```python
import time
from concurrent import futures

import grpc

import libros_pb2                              # mensajes generados
import libros_pb2_grpc                         # servicio generado

LIBROS = {1: "Las redes", 2: "TCP"}


class Biblioteca(libros_pb2_grpc.BibliotecaServicer):
    def Leer(self, solicitud, contexto):
        if solicitud.id == 99:                 # simula un tratamiento demasiado largo
            time.sleep(2)
        if solicitud.id not in LIBROS:         # error: un código de estado gRPC
            contexto.abort(grpc.StatusCode.NOT_FOUND, "libro desconocido")
        return libros_pb2.Libro(id=solicitud.id, titulo=LIBROS[solicitud.id])

    def Listar(self, solicitud, contexto):
        for numero, titulo in LIBROS.items():
            yield libros_pb2.Libro(id=numero, titulo=titulo)   # un mensaje cada vez


servidor = grpc.server(futures.ThreadPoolExecutor(max_workers=4))   # 4 llamadas a la vez
libros_pb2_grpc.add_BibliotecaServicer_to_server(Biblioteca(), servidor)
servidor.add_insecure_port("127.0.0.1:8486")   # sin TLS: solo para pruebas locales
servidor.start()
servidor.wait_for_termination()
```

`cliente_grpc.py`:

```python
import grpc

import libros_pb2
import libros_pb2_grpc

with grpc.insecure_channel("127.0.0.1:8486") as canal:      # la conexión
    api = libros_pb2_grpc.BibliotecaStub(canal)             # «stub»: el intermediario
    libro = api.Leer(libros_pb2.Solicitud(id=1), timeout=1) # como llamar a una función
    print("Leer:", libro.id, libro.titulo)
    print("bytes en la red:", libro.SerializeToString())

    for libro in api.Listar(libros_pb2.Vacio(), timeout=1):  # flujo del servidor
        print("Listar:", libro.titulo)

    for numero in (7, 99):                                  # desconocido, y demasiado lento
        try:
            api.Leer(libros_pb2.Solicitud(id=numero), timeout=1)
        except grpc.RpcError as error:
            print("error:", error.code().name, "-", error.details())
```

Con el servidor en marcha, el cliente muestra:

```text
Leer: 1 Las redes
bytes en la red: b'\x08\x01\x12\tLas redes'
Listar: Las redes
Listar: TCP
error: NOT_FOUND - libro desconocido
error: DEADLINE_EXCEEDED - Deadline Exceeded
```

El libro pesa 13 bytes, frente a 29 del JSON compacto `{"id":1,"titulo":"Las redes"}`.

## Las cuatro formas de llamada

| Forma | El cliente envía | El servidor devuelve | Ejemplo |
|---|---|---|---|
| Unaria | Un mensaje | Un mensaje | `Leer` |
| Flujo del servidor | Uno | Varios | `Listar` |
| Flujo del cliente | Varios | Uno | Envío de un archivo grande por trozos |
| Flujo bidireccional | Varios | Varios, de forma independiente | Mensajería |

gRPC se apoya en [HTTP/2](/?c=reseau&s=web-et-api-reseau&p=versions-de-http#http-2) ([descripción del protocolo](https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md)).

## Errores y plazos

gRPC tiene sus propios [códigos de estado](https://grpc.io/docs/guides/status-codes/), distintos de los códigos HTTP.

| Código | Sentido |
|---|---|
| `OK` | Éxito |
| `INVALID_ARGUMENT` | Solicitud mal formada |
| `NOT_FOUND` | Objeto ausente |
| `UNAUTHENTICATED`, `PERMISSION_DENIED` | Falta la identidad, falta el permiso |
| `UNAVAILABLE` | Servicio momentáneamente inaccesible: reintentar con retroceso |
| `DEADLINE_EXCEEDED` | Plazo superado |

Por defecto, gRPC no fija **ningún plazo** ([guía](https://grpc.io/docs/guides/deadlines/)): un cliente puede esperar sin fin. Por eso el parámetro `timeout` del ejemplo es importante. `DEADLINE_EXCEEDED` no dice si la operación ha tenido lugar: se aplican las [precauciones de idempotencia](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse#idempotencia).

## REST o gRPC

| | REST y JSON | gRPC |
|---|---|---|
| Mensaje | Texto legible | Binario compacto |
| Contrato | Opcional (OpenAPI) | Obligatorio (`.proto`) |
| Navegador | Directo | Mediante [gRPC-Web](https://grpc.io/docs/platforms/web/basics/) y un proxy (un repetidor) |
| Diagnóstico | Basta `curl` | Herramientas específicas |
| Flujos | Con añadidos ([SSE, WebSocket](/?c=reseau&s=web-et-api-reseau&p=websocket-et-sse)) | Integrados |
| Uso típico | API públicas | Intercambios entre servicios internos |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Sin plazo | Llamadas colgadas | `timeout` en cada llamada |
| Renumerar o reutilizar un campo | Datos mal leídos | Añadir números; marcar los antiguos como `reserved` |
| `add_insecure_port` fuera de las pruebas | Todo circula en claro | Configurar [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) |
| Modificar el código generado | Se sobrescribe en la próxima generación | Modificar el `.proto` |
| Repartir la carga por conexión | Las llamadas comparten una conexión HTTP/2 | Un balanceador que entienda gRPC |

## Buenas prácticas

- Versionar el `.proto` y compartirlo entre equipos.
- Elegir con cuidado los códigos de estado: el cliente decide si reintenta según ellos.
- Para un intercambio público y sencillo, quedarse en REST.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Principio | Llamar a una función remota |
| Contrato | `.proto`, código generado |
| Transporte | HTTP/2, mensajes binarios |
| Flujos | Cuatro formas de llamada |
| Atención | Fijar un plazo, no reutilizar nunca un número |
