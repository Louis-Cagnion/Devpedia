---
order: 8
---

# Los webhooks

Un **webhook** invierte los papeles: en lugar de interrogar en bucle a un servicio para saber si ha pasado algo, se le da una dirección y él lo llama con una petición [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) cuando ocurre el suceso.

## El servidor llama

```text
 interrogar en bucle                   webhook
 usted ---> «¿pagado?» ---> no         usted                   servicio de pago
 usted ---> «¿pagado?» ---> no           |   (ha declarado su dirección)
 usted ---> «¿pagado?» ---> sí           |<---- POST «pedido pagado» ------|
                                         |----- 204 «recibido» ----------->|
```

| | Interrogación | Webhook |
|---|---|---|
| Quién inicia | Usted | El servicio |
| Tiempo hasta saberlo | Hasta un intervalo | Desde el envío |
| Peticiones inútiles | Muchas | Ninguna |
| Requisito | Un acceso saliente | Una dirección accesible desde el servicio |

## Recibir

Un receptor hace cuatro cosas, en este orden.

| Paso | Por qué |
|---|---|
| 1. Verificar la **firma** | Cualquiera puede llamar a una dirección pública |
| 2. Detectar un duplicado por el identificador del suceso | Un mismo suceso puede llegar varias veces |
| 3. Registrar el trabajo | Para no perderlo |
| 4. Responder `2xx` pronto | Si no, el servicio cree que ha fallado y vuelve a empezar |

La firma es un **HMAC** (un cálculo con clave secreta) del cuerpo: el principio, las comparaciones seguras y la repetición están en [la seguridad de los webhooks](/?c=securite&s=cybersecurite&p=securite-des-webhooks).

`receptor.py`:

```python
import hashlib
import hmac
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

SECRETO = b"secreto-de-demostracion"            # compartido con el emisor
vistos = set()                                  # identificadores de sucesos ya tratados


class Receptor(BaseHTTPRequestHandler):
    def do_POST(self):
        cuerpo = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        esperada = hmac.new(SECRETO, cuerpo, hashlib.sha256).hexdigest()
        recibida = self.headers.get("X-Signature", "")
        if not hmac.compare_digest(recibida.encode(), esperada.encode()):
            self.responder(401)                 # firma falsa: no se trata nada
            return
        suceso = json.loads(cuerpo)             # leído DESPUÉS de verificar
        if suceso["id"] in vistos:              # ya recibido: se acusa, sin rehacer
            print("duplicado ignorado:", suceso["id"], flush=True)
        else:
            vistos.add(suceso["id"])
            print("tratado:", suceso["id"], suceso["type"], flush=True)
        self.responder(204)                     # «recibido»

    def responder(self, estado):
        self.send_response(estado)
        self.end_headers()

    def log_message(self, *args):               # corta el registro por defecto
        pass


HTTPServer(("127.0.0.1", 8487), Receptor).serve_forever()
```

## Reenvíos y duplicados

Si la respuesta no vuelve, el emisor no sabe si el suceso ha llegado: lo reenvía. El número de intentos y su separación dependen de cada servicio; hay que leerlo en su documentación.

```text
 emisor                                 receptor
   |---- evt-1 -------------------------->|  tratado
   |         (respuesta perdida)          |
   |---- evt-1 (reenvío) ---------------->|  duplicado: ignorado, «204» igualmente
```

El orden de llegada tampoco está garantizado: un suceso reenviado puede llegar después de otro más reciente.

`emisor.py`, que hace de servicio:

```python
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request

URL = "http://127.0.0.1:8487/webhooks/pedidos"


def entregar(suceso, secreto=b"secreto-de-demostracion", intentos=3):
    """Envía el suceso; reintenta mientras no reciba ningún 2xx."""
    cuerpo = json.dumps(suceso).encode()
    firma = hmac.new(secreto, cuerpo, hashlib.sha256).hexdigest()
    cabeceras = {"Content-Type": "application/json", "X-Signature": firma}
    for intento in range(1, intentos + 1):
        peticion = urllib.request.Request(URL, data=cuerpo, headers=cabeceras)
        try:
            with urllib.request.urlopen(peticion, timeout=2) as respuesta:
                print(f"  {suceso['id']} intento {intento}: {respuesta.status}")
                return
        except urllib.error.HTTPError as error:        # respuesta 4xx o 5xx
            print(f"  {suceso['id']} intento {intento}: {error.code}")
        except urllib.error.URLError:                  # receptor inaccesible
            print(f"  {suceso['id']} intento {intento}: inaccesible")
        time.sleep(intento)                            # espera 1 s, luego 2 s


pago = {"id": "evt-1", "type": "pedido.pagado"}
entregar(pago)                                         # primera entrega
entregar(pago)                                         # la misma, reenviada
entregar({"id": "evt-2", "type": "pedido.pagado"}, secreto=b"incorrecto", intentos=1)
```

Con `receptor.py` en marcha, `python3 emisor.py` muestra:

```text
  evt-1 intento 1: 204
  evt-1 intento 1: 204
  evt-2 intento 1: 401
```

y el receptor:

```text
tratado: evt-1 pedido.pagado
duplicado ignorado: evt-1
```

El `evt-2`, firmado con un secreto incorrecto, se rechaza sin tratarlo. Con el receptor parado, el emisor muestra `inaccesible` y lo intenta tres veces.

## Probar sin dirección pública

Un servicio externo no puede alcanzar `127.0.0.1`, ni una máquina situada detrás de un [router que traduce las direcciones](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). Durante el desarrollo, simular el emisor como arriba basta para la lógica; para una prueba real, desplegar en un servidor accesible por HTTPS.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| No verificar la firma | Sucesos falsos | Verificarla antes de leer el cuerpo |
| Firmar o verificar un JSON reescrito | Un espacio de diferencia cambia el HMAC | Calcular sobre los **bytes recibidos** |
| Tratar durante mucho tiempo antes de responder | Reenvíos en cascada | Responder y después tratar en segundo plano |
| Guardar los identificadores vistos solo en memoria | Se pierden al reiniciar | Registrarlos en la base de datos, con una restricción de unicidad |
| Fiarse del orden de llegada | No está garantizado | Volver a pedir el estado actual a la API en caso de duda |

## Buenas prácticas

- Exponer el receptor únicamente en HTTPS.
- Registrar cada suceso recibido con su identificador.
- Prever una recuperación (interrogar a la API) para los sucesos perdidos definitivamente.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Sentido | El servicio lo llama |
| Seguridad | Firma HMAC sobre el cuerpo en bruto |
| Fiabilidad | Reenvíos: tratar de forma idempotente |
| Respuesta | `2xx` rápidamente |
