---
order: 5
---

# API: autenticación, paginación y reintentos

Una API real debe saber quién la llama, trocear sus listas grandes y sobrevivir a los cortes: la red pierde respuestas y los servidores a veces están desbordados. Se da por conocida la forma de los [recursos REST](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi).

## Clave, Basic, token

La **autenticación** demuestra quién llama; la [autorización](/?c=securite&s=fondamentaux&p=authentification-vs-autorisation) decide lo que tiene derecho a hacer.

| Medio | Qué se envía | Observación |
|---|---|---|
| **Clave de API** | Una larga cadena secreta, en una cabecera elegida por la API (`X-Api-Key`, por ejemplo) | Identifica a un programa |
| **Basic** ([RFC 7617](https://www.rfc-editor.org/rfc/rfc7617)) | `Authorization: Basic` seguido del nombre y la contraseña codificados en base64 (una codificación, no un cifrado) | [Detalle](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest) |
| **Token portador** ([RFC 6750](https://www.rfc-editor.org/rfc/rfc6750)) | `Authorization: Bearer <token>`: se acepta a quien tenga el token | A menudo temporal: [JWT](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens), [OAuth 2.0](/?c=securite&s=delegation-et-federation-didentite&p=oauth2-et-openid-connect) |

Los tres solo valen bajo [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats). Una petición sin prueba válida recibe `401` con la cabecera `WWW-Authenticate`. Las reglas de conducta están en [la seguridad de las API](/?c=securite&s=cybersecurite&p=securite-api-web).

## El servidor de ejemplo

`api_pedidos.py` exige un token, pagina, falla dos veces en `/inestable` y responde demasiado despacio a ciertos pedidos.

```python
import hmac
import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

TOKEN = "token-de-demostracion"                   # valor de ejemplo, nunca en producción
pedidos = [{"id": n, "articulo": f"libro {n}"} for n in range(1, 6)]
ya_tratadas = {}                                  # clave de idempotencia: respuesta dada
fallos = [503, 503]                               # dos fallos antes de responder


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def enviar(self, estado, datos, extra=()):
        cuerpo = json.dumps(datos).encode()
        self.send_response(estado)
        for nombre, valor in extra:
            self.send_header(nombre, valor)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def autorizado(self):                         # comprueba «Authorization: Bearer ...»
        recibido = self.headers.get("Authorization", "").encode()
        if hmac.compare_digest(recibido, f"Bearer {TOKEN}".encode()):   # duración constante
            return True
        self.enviar(401, {"error": "token ausente o falso"}, [("WWW-Authenticate", "Bearer")])
        return False

    def do_GET(self):
        direccion = urlparse(self.path)
        if direccion.path == "/inestable" and fallos:
            self.enviar(fallos.pop(), {"error": "ocupado"}, [("Retry-After", "1")])
        elif direccion.path == "/inestable":
            self.enviar(200, {"estado": "restablecido"})
        elif self.autorizado():                   # todo lo demás pide el token
            parametros = parse_qs(direccion.query)
            despues = int(parametros.get("despues", ["0"])[0])   # último id ya recibido
            pagina = [p for p in pedidos if p["id"] > despues][:2]    # 2 por página
            siguiente = []
            if pagina and pagina[-1]["id"] < pedidos[-1]["id"]:  # quedan más
                siguiente = [("Link", f'</pedidos?despues={pagina[-1]["id"]}>; rel="next"')]
            self.enviar(200, pagina, siguiente)

    def do_POST(self):
        tamano = int(self.headers.get("Content-Length", 0))
        solicitud = json.loads(self.rfile.read(tamano))
        if not self.autorizado():
            return
        clave = self.headers.get("Idempotency-Key")
        if clave in ya_tratadas:                  # misma solicitud: misma respuesta
            self.enviar(201, ya_tratadas[clave])
            return
        pedido = {"id": len(pedidos) + 1, "articulo": solicitud["articulo"]}
        pedidos.append(pedido)                    # el efecto ocurre aquí
        if clave:
            ya_tratadas[clave] = pedido
        if solicitud["articulo"] == "lento":
            time.sleep(2)                         # respuesta demasiado tardía para el cliente
        try:
            self.enviar(201, pedido)
        except BrokenPipeError:                   # el cliente ya se ha ido
            pass


ThreadingHTTPServer(("127.0.0.1", 8485), Api).serve_forever()
```

`hmac.compare_digest` compara en un tiempo que no depende del primer carácter erróneo, lo que impide [adivinar un secreto cronometrando](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest#comparar-los-secretos-en-tiempo-constante).

## Paginación

La **paginación** devuelve una lista larga por páginas.

| Método | Petición | Límite |
|---|---|---|
| Por **desplazamiento** (*offset*) | `?inicio=20&cantidad=10` | Una inserción al principio desplaza todo: duplicados u omisiones |
| Por **cursor** | `?despues=20`: «después del elemento 20» | No se puede saltar directamente a la página 50 |

Lo que sigue se puede anunciar en la cabecera `Link` ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)):

```text
Link: </pedidos?despues=2>; rel="next"
```

`rel="next"` indica que la dirección es la página siguiente; el cliente la sigue sin fabricarla y se detiene cuando la cabecera desaparece.

## Tiempos de espera y reintentos

Sin **tiempo de espera** (*timeout*), una llamada puede quedarse bloqueada indefinidamente. Tras un fallo **pasajero**, reintentar ayuda; reintentar enseguida y sin fin agrava la avería.

| Fallo | ¿Reintentar? |
|---|---|
| `400`, `401`, `403`, `404` | No: la misma petición fallará |
| `429`, `503` | Sí, tras el plazo de [`Retry-After`](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle#retry-after-vuelve-mas-tarde) si se indica |
| `502`, `504` | Sí, con prudencia |
| Sin respuesta | Solo si la operación es idempotente o está protegida |

El **retroceso exponencial** duplica la espera en cada intento; el **jitter** le añade una parte de azar para que clientes que cayeron juntos no vuelvan juntos.

```text
 intento 1 --fallo--> 0,5 s --intento 2 --fallo--> 1 s --intento 3 --fallo--> 2 s --intento 4
```

## Idempotencia

Cuando la respuesta se pierde, el cliente no sabe si el pedido se ha creado.

```text
 cliente                                   servidor
   |-- POST /pedidos --------------------->|  crea el pedido 6
   |          (respuesta demasiado tardía) |
   |-- POST /pedidos, misma clave -------->|  clave conocida: devuelve el pedido 6
   |<------------------ 201 pedido 6 ------|  ningún segundo pedido
```

La solución: el cliente crea una **clave de idempotencia** única por intención y la repite en cada intento; el servidor guarda la respuesta bajo esa clave. La cabecera `Idempotency-Key` se cita mucho pero sigue siendo un [borrador del IETF](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/) (el organismo que publica las RFC), no una norma: lea la documentación de la API que use.

## El cliente que hace todo esto

`cliente_robusto.py`:

```python
import json
import random
import time
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:8485"
AUTH = {"Authorization": "Bearer token-de-demostracion"}


def llamar(ruta, cabeceras=None, cuerpo=None, intentos=4):
    """Llama a la API y reintenta los fallos pasajeros."""
    for intento in range(1, intentos + 1):
        peticion = urllib.request.Request(BASE + ruta, data=cuerpo, headers=cabeceras or {})
        espera = 0.5 * 2 ** (intento - 1)         # retroceso: 0,5, luego 1, luego 2 segundos
        try:
            with urllib.request.urlopen(peticion, timeout=1) as respuesta:  # 1 s como máximo
                return respuesta.headers, json.load(respuesta)
        except urllib.error.HTTPError as error:   # el servidor respondió con un error
            if error.code not in (429, 502, 503, 504) or intento == intentos:
                raise                             # reintentar no cambiaría nada
            espera = float(error.headers.get("Retry-After", espera))    # en segundos
            causa = f"estado {error.code}"
        except (TimeoutError, urllib.error.URLError):   # sin respuesta a tiempo
            if intento == intentos:
                raise
            causa = "sin respuesta"
        espera += random.uniform(0, 0.2)          # jitter: separa a los clientes entre sí
        print(f"  intento {intento}: {causa}, nuevo intento")
        time.sleep(espera)


print("1. reintentos")
print(" ", llamar("/inestable")[1])

print("2. paginación")
ruta = "/pedidos"
while ruta:                                       # sigue los enlaces rel="next"
    cabeceras, pagina = llamar(ruta, AUTH)
    print(" ", [pedido["id"] for pedido in pagina])
    enlace = cabeceras.get("Link")
    ruta = enlace.split(">")[0].lstrip("<") if enlace else None   # un solo enlace aquí

print("3. idempotencia")
cabeceras = AUTH | {"Idempotency-Key": str(uuid.uuid4())}   # una clave por pedido querido
print(" ", llamar("/pedidos", cabeceras, b'{"articulo": "lento"}')[1])
```

Ejecutado contra el servidor (`python3 api_pedidos.py` y después `python3 cliente_robusto.py`), muestra:

```text
1. reintentos
  intento 1: estado 503, nuevo intento
  intento 2: estado 503, nuevo intento
  {'estado': 'restablecido'}
2. paginación
  [1, 2]
  [3, 4]
  [5]
3. idempotencia
  intento 1: sin respuesta, nuevo intento
  {'id': 6, 'articulo': 'lento'}
```

El pedido 6 existe una sola vez: la última página de la lista termina en él.

```bash
# -H: añade la cabecera del token; despues=4: los pedidos que siguen al 4.º
curl -s -H 'Authorization: Bearer token-de-demostracion' \
    'http://127.0.0.1:8485/pedidos?despues=4'
```

```text
[{"id": 5, "articulo": "libro 5"}, {"id": 6, "articulo": "lento"}]
```

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Ningún tiempo de espera | El programa se queda congelado | Un límite en cada llamada |
| Reintentar un `POST` sin clave | Duplicados: dos pagos | Clave de idempotencia, o no reintentar |
| Reintentar en un bucle apretado | El servidor ya desbordado se hunde | Retroceso, jitter, número de intentos limitado |
| Secreto en la dirección (`?clave=...`) | Acaba en los [registros](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web#los-registros-de-acceso-y-de-errores) | En una cabecera |
| Dos peticiones con la misma clave tratadas a la vez | Ambas pasan el control antes del registro (caso del servidor de ejemplo) | Restricción de unicidad en la base de datos, respuesta `409` a la segunda |
| Misma clave, cuerpo distinto | Se devolvería la respuesta antigua | Rechazar (`422` en el borrador) |

## Buenas prácticas

- Dar a los tokens una duración limitada y solo los permisos estrictamente útiles.
- [Limitar la tasa](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#la-limitacion-de-tasa) en el servidor y anunciar `Retry-After`.
- Conservar las claves de idempotencia al menos tanto tiempo como reintenten los clientes.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Identidad | Clave, Basic o token, siempre bajo HTTPS |
| Paginación | Cursor y `Link: rel="next"` |
| Reintentos | Solo los fallos pasajeros, con retroceso y jitter |
| Idempotencia | Una clave por intención, respuesta memorizada |
