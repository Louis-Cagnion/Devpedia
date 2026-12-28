---
order: 1
---

# HTTP: peticiones, respuestas y cabeceras

**HTTP** es un protocolo (un conjunto de reglas de intercambio) de preguntas y respuestas: un **cliente** envía una **petición** y un **servidor** devuelve una **respuesta**. Este capítulo abre los dos mensajes byte a byte; se supone leída la [primera visión de conjunto](/?c=infrastructure-devops&s=infrastructure&p=api-et-http). La definición oficial es la [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (una *RFC* es un documento que describe una norma de Internet).

## Anatomía de un intercambio

Para ver mensajes de verdad, dos pequeños programas [Python](/?c=langages&s=python&p=python) se ejecutan en la misma máquina, en la dirección `127.0.0.1` (que siempre designa «a mí mismo»). El servidor, en `servidor_http.py`, con el módulo [`http.server`](https://docs.python.org/3/library/http.server.html):

```python
from http.server import BaseHTTPRequestHandler, HTTPServer


class Pagina(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"          # responde en HTTP/1.1 (1.0 por defecto)

    def do_GET(self):                      # se llama con cada petición GET
        cuerpo = "Hola\n".encode()         # el cuerpo, convertido en bytes
        self.send_response(200)            # línea de estado, más Server y Date
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))  # tamaño en bytes
        self.end_headers()                 # la línea vacía que cierra las cabeceras
        self.wfile.write(cuerpo)           # el cuerpo


HTTPServer(("127.0.0.1", 8481), Pagina).serve_forever()   # esta máquina, puerto 8481
```

El cliente, en `cliente_crudo.py`, escribe la petición a mano con un [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#el-socket) (la toma de red de un programa):

```python
import socket

lineas = [
    "GET /hola HTTP/1.1",                 # línea de petición
    "Host: www.exemple.test",             # obligatoria en HTTP/1.1
    "Connection: close",                  # «cierra tras la respuesta»
    "",                                   # línea vacía: fin de las cabeceras
    "",
]
peticion = "\r\n".join(lineas).encode()   # cada línea acaba en CR LF

with socket.create_connection(("127.0.0.1", 8481), timeout=5) as conexion:
    conexion.sendall(peticion)            # envía el texto tal cual
    respuesta = b""                       # acumula los bytes recibidos
    while trozo := conexion.recv(4096):       # vacío: el servidor ha cerrado
        respuesta += trozo

print(repr(peticion))                     # repr: muestra \r y \n
print(respuesta.decode())                 # la respuesta, en claro
```

Se ejecuta `python3 servidor_http.py` y después `python3 cliente_crudo.py` en un segundo terminal. La salida (la fecha y la versión de Python varían):

```text
b'GET /hola HTTP/1.1\r\nHost: www.exemple.test\r\nConnection: close\r\n\r\n'
HTTP/1.1 200 OK
Server: BaseHTTP/0.6 Python/3.12.3
Date: Mon, 28 Dec 2026 09:41:42 GMT
Content-Type: text/plain; charset=utf-8
Content-Length: 5

Hola
```

`CR LF` (escritos `\r\n`) son los dos caracteres «retorno de carro» y «nueva línea» que terminan cada línea en HTTP/1.1 ([RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)).

| Parte de la petición | Ejemplo | Función |
|---|---|---|
| Método | `GET` | Lo que se quiere hacer |
| Destino | `/hola` | El recurso al que se apunta |
| Versión | `HTTP/1.1` | La forma del mensaje |
| Cabeceras | `Host: www.exemple.test` | Información sobre la petición |
| Línea vacía | | Fin de las cabeceras |
| Cuerpo (opcional) | datos enviados | Ausente en un `GET` corriente |

La respuesta tiene la misma forma, con una **línea de estado** (`HTTP/1.1 200 OK`) en lugar de la línea de petición.

## Los métodos: seguros, idempotentes

Dos propiedades dicen lo que se puede hacer sin riesgo ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110), sección 9.2):

- **Seguro**: el método solo pide leer; el cliente no espera ningún cambio en el servidor.
- **Idempotente**: enviar la misma petición varias veces persigue el mismo efecto que enviarla una vez.

| Método | Uso | Seguro | Idempotente |
|---|---|---|---|
| `GET` | Leer un recurso | Sí | Sí |
| `HEAD` | Como `GET`, sin el cuerpo | Sí | Sí |
| `OPTIONS` | Preguntar qué se permite | Sí | Sí |
| `POST` | Someter datos (crear, desencadenar) | No | No |
| `PUT` | Reemplazar el recurso de esa dirección | No | Sí |
| `PATCH` | Modificar una parte ([RFC 5789](https://www.rfc-editor.org/rfc/rfc5789)) | No | No |
| `DELETE` | Eliminar | No | Sí |

Esto decide qué puede **repetir** un programa tras un corte: un `PUT` sin temor, un `POST` solo con una protección ([ver los reintentos](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse)).

El servidor de prueba solo conoce `GET`:

```bash
curl -sS -i -X DELETE http://127.0.0.1:8481/hola   # -i: cabeceras; -X: el método
```

```text
HTTP/1.1 501 Unsupported method ('DELETE')
```

`501` significa que el servidor no sabe tratar ese método. [`curl`](https://curl.se) es una herramienta que envía peticiones desde un terminal; `-sS` oculta la barra de progreso pero conserva los errores.

## Las cabeceras

Una **cabecera** es una línea `Nombre: valor`; las mayúsculas del nombre no cuentan.

| Cabecera | Sentido | Quién la envía |
|---|---|---|
| `Host` | El nombre del sitio pedido, obligatorio en HTTP/1.1 ([RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)) | Cliente |
| `User-Agent` | El programa cliente | Cliente |
| `Accept` | Los formatos que el cliente sabe leer | Cliente |
| `Authorization` | La prueba de identidad | Cliente |
| `Content-Type` | El formato del cuerpo | Ambos |
| `Content-Length` | El tamaño del cuerpo en bytes | Ambos |
| `Location` | La dirección a donde ir (redirección) o la creada | Servidor |
| `Cache-Control` | Cuánto tiempo guardar una copia ([RFC 9111](https://www.rfc-editor.org/rfc/rfc9111)) | Ambos |

Con `-v`, `curl` muestra los dos lados: `>` sale, `<` vuelve.

```bash
# --resolve: «www.exemple.test, puerto 8481» designa 127.0.0.1, solo en esta llamada
curl -v --resolve www.exemple.test:8481:127.0.0.1 http://www.exemple.test:8481/hola
```

```text
> GET /hola HTTP/1.1
> Host: www.exemple.test:8481
> User-Agent: curl/8.5.0
> Accept: */*
>
< HTTP/1.1 200 OK
< Content-Type: text/plain; charset=utf-8
< Content-Length: 5
```

(Extracto: se omiten las líneas `Server` y `Date`.) `*/*` quiere decir «todos los formatos».

## Los códigos de estado

La primera cifra indica la familia.

| Familia | Sentido |
|---|---|
| `1xx` | Información provisional |
| `2xx` | Éxito |
| `3xx` | Hay que ir a otra parte, o la copia del cliente sigue valiendo |
| `4xx` | La petición tiene un problema |
| `5xx` | El servidor ha fallado |

El detalle de cada código, de `Location` y de `Retry-After` está en [códigos de estado y cabeceras de control](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle).

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Modificar datos con `GET` | Una herramienta puede repetirlo por sí sola | `GET` lee, los demás métodos actúan |
| Creer que un mensaje ha terminado con el primer `recv` | [TCP no conserva las fronteras](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#fronteras-de-los-mensajes) | Leer según `Content-Length`, o usar una biblioteca |
| Olvidar la línea vacía tras las cabeceras | El servidor espera el resto | Terminar con `\r\n\r\n` |
| Anunciar un `Content-Length` en caracteres | El tamaño se cuenta en **bytes** | Medir después de codificar |
| Fiarse de una cabecera recibida | El cliente escribe lo que quiere | Verificarla antes de usarla |

## Buenas prácticas

- Elegir el método según el efecto, no según la comodidad.
- Enviar siempre un `Content-Type` con un cuerpo.
- Pasar por una biblioteca HTTP; reservar la petición a mano para el aprendizaje y el diagnóstico.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Petición | Método, destino, versión, cabeceras, línea vacía, cuerpo eventual |
| Respuesta | Línea de estado, cabeceras, línea vacía, cuerpo |
| Seguro | Solo pide leer |
| Idempotente | La repetición persigue el mismo efecto |
| Herramienta | `curl -v` para ver los dos sentidos |
