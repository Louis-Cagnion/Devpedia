---
order: 9
---

# SSE y WebSocket

En [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) corriente, el servidor solo habla si se le pregunta. Dos técnicas permiten recibir novedades en directo: **SSE** (*Server-Sent Events*) y **WebSocket**.

## Interrogar en bucle

El cliente vuelve a preguntar a intervalos fijos (*polling*). Es sencillo y suficiente cuando un retraso de unas decenas de segundos es aceptable; si no, la mayoría de las peticiones no traen nada. El **long polling** mantiene la petición abierta hasta que hay algo nuevo, y entonces el cliente lanza otra.

```text
 polling      ?  no    ?  no    ?  sí
 long polling ?.............sí   ?...........
 SSE          ?....novedad.....novedad.....novedad
 WebSocket    <==== los dos sentidos, en cualquier momento ====>
```

## SSE

SSE es una respuesta HTTP que **no termina**: el servidor le va añadiendo sucesos. El formato lo define la [norma HTML](https://html.spec.whatwg.org/multipage/server-sent-events.html), de tipo `text/event-stream`, siempre en UTF-8.

| Línea | Sentido |
|---|---|
| `data: texto` | El contenido del suceso |
| `event: nombre` | Su clase |
| `id: 7` | Su número, que el cliente retiene |
| `retry: 1000` | Plazo antes de reconectar, en milisegundos |
| `: texto` | Comentario ignorado, útil para mantener viva la conexión |
| Línea vacía | Fin del suceso |

`servidor_sse.py` envía dos sucesos y después cierra a propósito la respuesta para provocar una reconexión:

```python
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

novedades = ["pedido recibido", "paquete preparado", "paquete enviado", "paquete entregado"]


class Flujo(BaseHTTPRequestHandler):
    def do_GET(self):
        ultimo = int(self.headers.get("Last-Event-ID", 0))      # dónde retomar
        if ultimo >= len(novedades):                            # nada más que decir
            self.send_response(204)                             # «no vuelvas»
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")   # el tipo del flujo
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(b"retry: 1000\n\n")                    # reconexión: 1000 ms
        for numero in range(ultimo + 1, min(ultimo + 2, len(novedades)) + 1):
            bloque = f"id: {numero}\nevent: seguimiento\ndata: {novedades[numero - 1]}\n\n"
            self.wfile.write(bloque.encode())                   # línea vacía: fin
            self.wfile.flush()                                  # envía sin esperar
            time.sleep(0.3)
        # la respuesta se cierra aquí: es un corte provocado para la prueba


ThreadingHTTPServer(("127.0.0.1", 8488), Flujo).serve_forever()
```

```bash
curl -sN -i http://127.0.0.1:8488/seguimiento   # -N: muestra al llegar, sin búfer
```

```text
HTTP/1.0 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache

retry: 1000

id: 1
event: seguimiento
data: pedido recibido

id: 2
event: seguimiento
data: paquete preparado
```

(Se omiten las líneas `Server` y `Date`.)

## Reconexión

El navegador proporciona el objeto `EventSource`, que lee el flujo y **se reconecta solo** enviando la cabecera `Last-Event-ID`.

```javascript
const fuente = new EventSource("/seguimiento");        // abre el flujo
fuente.addEventListener("seguimiento", (suceso) => {   // sucesos llamados «seguimiento»
  console.log(suceso.lastEventId, suceso.data);        // número y contenido
});
fuente.onerror = () => console.log("estado", fuente.readyState);   // 0: está reconectando
```

Para que el servidor detenga estas reconexiones, responde `204`. `cliente_sse.py` rehace este trabajo a mano, para verlo:

```python
import time
import urllib.request

URL = "http://127.0.0.1:8488/seguimiento"
ultimo, plazo = None, 3.0                        # lo que EventSource retiene

while True:
    cabeceras = {"Accept": "text/event-stream"}
    if ultimo:
        cabeceras["Last-Event-ID"] = ultimo      # «me quedé ahí»
    peticion = urllib.request.Request(URL, headers=cabeceras)
    with urllib.request.urlopen(peticion, timeout=5) as flujo:
        if flujo.status == 204:                  # el servidor pide parar
            break
        for linea in flujo:                      # lee según llega
            campo, _, valor = linea.decode().rstrip("\n").partition(": ")
            if campo == "id":
                ultimo = valor
            elif campo == "retry":
                plazo = int(valor) / 1000        # milisegundos a segundos
            elif campo == "data":
                print(f"suceso {ultimo}: {valor}")
    print(f"conexión cerrada, se retoma en {plazo} s")
    time.sleep(plazo)
print("terminado")
```

```text
suceso 1: pedido recibido
suceso 2: paquete preparado
conexión cerrada, se retoma en 1.0 s
suceso 3: paquete enviado
suceso 4: paquete entregado
conexión cerrada, se retoma en 1.0 s
terminado
```

Sin `id` y sin recuperación en el servidor, los sucesos emitidos durante el corte se pierden.

## WebSocket

WebSocket ([RFC 6455](https://www.rfc-editor.org/rfc/rfc6455)) parte de una petición HTTP y luego cambia de protocolo: la conexión se convierte en un canal de dos sentidos. Su funcionamiento, Socket.IO y un ejemplo de juego están en [WebSocket y tiempo real](/?c=infrastructure-devops&s=infrastructure&p=websocket-et-temps-reel). Dos puntos propios de la red:

| Punto | Detalle |
|---|---|
| Prueba de comprensión | El servidor devuelve `Sec-WebSocket-Accept`, calculado a partir de la clave enviada por el cliente: **no** es una autenticación |
| Enmascaramiento | Las tramas enviadas por el cliente van enmascaradas, para proteger a los intermediarios mal diseñados |

El cálculo se comprueba con el ejemplo de la RFC:

```python
import base64                                                # codificación en texto
import hashlib                                               # huellas

clave = b"dGhlIHNhbXBsZSBub25jZQ=="                          # Sec-WebSocket-Key del cliente
constante = b"258EAFA5-E914-47DA-95CA-C5AB0DC85B11"          # fijada por la RFC 6455
huella = hashlib.sha1(clave + constante).digest()            # SHA-1 de las dos pegadas
print(base64.b64encode(huella).decode())                     # s3pPLMBiTxaQ9kYGzzhZRbK+xOo=
```

## Elegir

| | SSE | WebSocket |
|---|---|---|
| Sentido | Del servidor al cliente | Los dos |
| Protocolo | HTTP corriente | Protocolo propio tras una petición HTTP |
| Contenido | Texto | Texto o binario |
| Reconexión | Integrada en el navegador | Hay que escribirla |
| Caso típico | Seguimiento, notificaciones, respuesta que aparece poco a poco | Mensajería, juegos, edición entre varios |

Para enviar datos con SSE, el cliente hace aparte peticiones corrientes. Elegir WebSocket cuando los dos lados hablan a menudo. Para un intercambio de servidor a servidor, ver los [webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks).

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Un [proxy inverso](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit) que pone la respuesta en búfer (la retiene en memoria antes de transmitirla) | Los sucesos llegan a bloques o muy tarde | Desactivar el búfer en esa ruta |
| Conexión muda durante mucho tiempo | Un intermediario la corta | Un comentario `:` periódico (la norma sugiere unos 15 s) |
| Un flujo por pestaña en HTTP/1.1 | Se agota el límite de conexiones del navegador | HTTP/2, o compartir un flujo |
| `EventSource` con un token en una cabecera | No permite añadirla | [Cookie](/?c=securite&s=sessions-et-tokens&p=sessions-et-cookies), o `fetch` (la función de llamada HTTP del navegador) leyendo el flujo |
| Olvidar los mensajes perdidos | La reconexión por sí sola no los repite | Numerar y conservar un historial |

## Buenas prácticas

- Empezar por lo más sencillo que cubra la necesidad: interrogación, después SSE y después WebSocket.
- Autenticar al abrir y volver a comprobar los permisos en cada mensaje.
- Prever la reconexión con retroceso y jitter, como en [cualquier reintento](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse#tiempos-de-espera-y-reintentos).

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| SSE | Flujo HTTP del servidor al cliente, reconexión y `Last-Event-ID` |
| WebSocket | Canal bidireccional tras una petición HTTP |
| Detener SSE | Responder `204` |
| Elección | Según quién deba hablar y con qué frecuencia |
