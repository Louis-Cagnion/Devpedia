---
order: 4
---

# API REST, JSON y OpenAPI

Una **API REST** organiza sus datos en **recursos**, cada uno en una dirección, que se manipulan con los [métodos HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses#los-metodos-seguros-idempotentes). Este estilo viene de la [tesis de Roy Fielding](https://roy.gbiv.com/pubs/dissertation/rest_arch_style.htm); la noción de recurso se detalla [aquí](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest#que-es-un-recurso-rest). Los datos suelen viajar en [JSON](/?c=infrastructure-devops&s=infrastructure&p=json).

## Recursos, verbos y códigos

Ejemplo: una biblioteca. La dirección designa la cosa (un nombre) y el método la acción.

| Petición | Efecto | Código de éxito |
|---|---|---|
| `GET /libros` | Leer la colección | `200` |
| `GET /libros/1` | Leer un elemento | `200` |
| `POST /libros` | Crear; el servidor elige el número | `201`, con `Location` |
| `PUT /libros/2` | Reemplazar el elemento entero | `200` |
| `DELETE /libros/2` | Eliminar | `204`, sin cuerpo |

Los [códigos de error](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle) forman parte del contrato: `400` para un cuerpo no válido, `404` para un recurso ausente.

## Un servidor de ejemplo

`api_libros.py`, con la biblioteca estándar de Python; los datos viven en memoria y desaparecen al detenerlo.

```python
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

libros = {1: {"id": 1, "titulo": "Las redes", "anio": 2024}}   # datos en memoria


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def enviar(self, estado, datos=None, tipo="application/json", extra=()):
        cuerpo = b"" if datos is None else json.dumps(datos, ensure_ascii=False).encode()
        self.send_response(estado)
        for nombre, valor in extra:               # cabeceras propias de este caso
            self.send_header(nombre, valor)
        if datos is not None:
            self.send_header("Content-Type", tipo)
        if estado != 204:                         # 204: respuesta sin cuerpo
            self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def error(self, estado, titulo, detalle):     # formato de error de la RFC 9457
        problema = {"title": titulo, "status": estado, "detail": detalle}
        self.enviar(estado, problema, "application/problem+json")

    def numero(self):                             # /libros/7 da 7; si no, None
        partes = self.path.strip("/").split("/")
        if len(partes) == 2 and partes[0] == "libros" and partes[1].isdecimal():
            return int(partes[1])
        return None

    def leer_libro(self):                         # cuerpo JSON comprobado, o None
        tamano = int(self.headers.get("Content-Length", 0))
        try:
            libro = json.loads(self.rfile.read(tamano))
        except ValueError:                        # texto que no es JSON
            return None
        if not isinstance(libro, dict) or not isinstance(libro.get("titulo"), str):
            return None
        return {"titulo": libro["titulo"], "anio": libro.get("anio")}

    def do_GET(self):
        if self.path == "/libros":                # la colección
            self.enviar(200, list(libros.values()))
        elif self.numero() in libros:             # un elemento
            self.enviar(200, libros[self.numero()])
        else:
            self.error(404, "Libro no encontrado", f"{self.path} no existe")

    def do_POST(self):
        libro = self.leer_libro()
        if self.path != "/libros":
            self.error(404, "Ruta desconocida", self.path)
        elif libro is None:
            self.error(400, "Cuerpo no válido", "se esperaba un objeto JSON con un título")
        else:
            numero = max(libros, default=0) + 1   # el servidor elige el número
            libros[numero] = {"id": numero, **libro}
            direccion = [("Location", f"/libros/{numero}")]
            self.enviar(201, libros[numero], extra=direccion)

    def do_PUT(self):
        numero, libro = self.numero(), self.leer_libro()
        if numero not in libros:
            self.error(404, "Libro no encontrado", f"{self.path} no existe")
        elif libro is None:
            self.error(400, "Cuerpo no válido", "se esperaba un objeto JSON con un título")
        else:
            libros[numero] = {"id": numero, **libro}      # reemplaza todo el elemento
            self.enviar(200, libros[numero])

    def do_DELETE(self):
        if libros.pop(self.numero(), None) is None:
            self.error(404, "Libro no encontrado", f"{self.path} no existe")
        else:
            self.enviar(204)


HTTPServer(("127.0.0.1", 8484), Api).serve_forever()
```

## Los errores

La [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) da un formato común, `application/problem+json`, para que el cliente no tenga que adivinar.

| Campo | Contenido |
|---|---|
| `type` | Una dirección que identifica el tipo de error (ausente: `about:blank`) |
| `title` | Resumen legible del tipo de error |
| `status` | El código HTTP, repetido |
| `detail` | Explicación propia de este caso |

```bash
B=http://127.0.0.1:8484   # atajo: la dirección del servidor
curl -s -i $B/libros/1                                  # leer
curl -s -i -X POST $B/libros -H 'Content-Type: application/json' \
    -d '{"titulo": "TCP", "anio": 2025}'                # crear (-d: el cuerpo enviado)
curl -s -i -X PUT $B/libros/2 -H 'Content-Type: application/json' \
    -d '{"titulo": "TCP y UDP"}'                        # reemplazar
curl -s -i -X DELETE $B/libros/2                        # eliminar
curl -s -i -X DELETE $B/libros/2                        # eliminar otra vez
```

Extractos de las cinco respuestas (se omiten las líneas `Server`, `Date` y las longitudes):

```text
HTTP/1.1 200 OK
{"id": 1, "titulo": "Las redes", "anio": 2024}

HTTP/1.1 201 Created
Location: /libros/2
{"id": 2, "titulo": "TCP", "anio": 2025}

HTTP/1.1 200 OK
{"id": 2, "titulo": "TCP y UDP", "anio": null}

HTTP/1.1 204 No Content

HTTP/1.1 404 Not Found
Content-Type: application/problem+json
{"title": "Libro no encontrado", "status": 404, "detail": "/libros/2 no existe"}
```

Dos observaciones:

- El `PUT` sin `anio` lo pone a `null`: **reemplaza**, no fusiona.
- El segundo `DELETE` responde `404`: la respuesta difiere, pero el estado del servidor es el mismo. La idempotencia se refiere al efecto.

## JSON: los límites que conocer

Se da por conocida la [sintaxis](/?c=infrastructure-devops&s=infrastructure&p=json). La [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259) precisa lo que cuenta entre dos programas:

| Regla | Consecuencia |
|---|---|
| Texto intercambiado entre sistemas codificado en **UTF-8** (la codificación universal de caracteres) | Ninguna otra codificación en la red |
| Los nombres de un objeto **deberían** ser únicos | Si no, el resultado depende del lector: Python conserva el último |
| Los enteros mayores que 2^53 no se leen exactamente en todas partes | Enviar los identificadores grandes **como texto** |

El último punto, comprobado: JavaScript lee `9007199254740993` como `9007199254740992`.

```bash
# node -e ejecuta el texto; JSON.parse convierte el JSON en objeto
node -e 'console.log(JSON.parse("{\"id\": 9007199254740993}").id)'
```

## Un contrato OpenAPI concreto

[OpenAPI](/?c=ia&s=nlp-llm&p=openapi) describe una API HTTP en un archivo, legible por una persona y por herramientas ([especificación](https://spec.openapis.org/oas/latest.html)). Extracto para `GET /libros/{id}`, en formato **YAML** (un formato de datos en el que la sangría marca el anidamiento), que se guarda como `openapi.yaml`:

```yaml
openapi: 3.1.0                          # versión de la especificación OpenAPI
info:
  title: Biblioteca de ejemplo          # nombre de la API
  version: 1.0.0                        # versión de ESTE contrato
paths:                                  # las rutas servidas
  /libros/{id}:                         # {id}: parte variable de la ruta
    get:                                # el método descrito
      parameters:
        - name: id                      # describe la parte variable
          in: path                      # está en la ruta
          required: true                # obligatorio
          schema: {type: integer}       # un número entero
      responses:
        "200":                          # éxito
          description: El libro pedido
          content:
            application/json:           # formato del cuerpo
              schema: {$ref: "#/components/schemas/Libro"}   # remite al modelo
        "404":                          # error previsto
          description: Libro desconocido
          content:
            application/problem+json:
              schema: {$ref: "#/components/schemas/Problema"}
components:
  schemas:                              # los modelos reutilizables
    Libro:
      type: object
      required: [id, titulo]            # campos siempre presentes
      properties:
        id: {type: integer}
        titulo: {type: string}
        anio: {type: [integer, "null"]}    # entero, o null si se desconoce
    Problema:                              # formato de error de la RFC 9457
      type: object
      properties:
        title: {type: string}
        status: {type: integer}
        detail: {type: string}
```

Un contrato se puede controlar. Aquí con [`openapi-spec-validator`](https://pypi.org/project/openapi-spec-validator/), instalado en un [entorno virtual](/?c=langages&s=python&p=modules-et-environnements):

```bash
pip install openapi-spec-validator    # instala la herramienta de control
python3 -c "
import yaml                                        # lee el formato YAML
from openapi_spec_validator import validate        # controla la forma del contrato
validate(yaml.safe_load(open('openapi.yaml')))     # lanza un error si es incorrecta
print('contrato válido')
"
```

Este control comprueba la **forma** del archivo, no que el servidor haga lo que anuncia: hacen falta además pruebas que llamen a la API.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Verbos en la dirección (`/eliminarLibro`) | El método ya lo dice | Nombres: `DELETE /libros/2` |
| Responder `200` con un error en el cuerpo | Los clientes y las cachés creen que hubo éxito | El código de estado correcto |
| Leer un campo sin comprobar su tipo | Una entrada hostil tumba el servidor | Validar cada cuerpo recibido |
| Identificadores numéricos muy grandes | Se redondean en JavaScript | Transmitirlos como texto |
| Contrato escrito junto al código y nunca probado | Se desvía | Generarlo o probarlo |

## Buenas prácticas

- Renombrar o retirar un campo rompe los clientes: añadir es el cambio menos arriesgado.
- Limitar el tamaño de los cuerpos aceptados y de las listas devueltas.
- Un formato de error único para toda la API.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Recurso | Un nombre en una dirección, manipulado con los métodos |
| Creación | `201` con `Location` |
| Errores | Código correcto, cuerpo `application/problem+json` |
| JSON | UTF-8, enteros grandes como texto |
| Contrato | OpenAPI, validado y probado |
