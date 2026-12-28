---
order: 1
---

# Los intercambios de datos: API y HTTP

Dos programas que corren en máquinas diferentes (un teléfono y un servidor remoto, por ejemplo) no comparten ni memoria ni archivos: para intercambiar una información, deben enviar mensajes por una red, según reglas comunes que ambos entiendan. **HTTP** (*HyperText Transfer Protocol*) es el conjunto de reglas más usado para estos intercambios.

> **Analogía:** pedir en un restaurante. El cliente (la sala) envía un pedido preciso a la cocina; la cocina responde con un plato, o con un mensaje si el pedido no puede atenderse ("sin stock"). Ninguna de las dos partes necesita saber cómo funciona la otra por dentro, solo cómo formular el pedido y leer la respuesta.

## Cliente y servidor: quién pide, quién responde

```text
Cliente (navegador, aplicación, script...)          Servidor (máquina remota)

        ------------- peticion ------------->
        <------------ respuesta -------------
```

El **cliente** es quien inicia el intercambio (una petición); el **servidor** es quien la recibe y la responde. Un mismo programa puede ser cliente en un intercambio y servidor en otro.

## Una petición: un método, una dirección, a veces datos

Cada petición HTTP precisa un **método** (lo que se quiere hacer) y una dirección (el recurso concernido):

| Método | Papel | Ejemplo |
|---|---|---|
| `GET` | Recuperar una información, sin modificarla | Cargar una página web, leer la lista de productos de una tienda |
| `POST` | Enviar un nuevo dato, generalmente para crearlo | Enviar un formulario, crear una cuenta de usuario |
| `PUT` | Reemplazar un dato existente | Actualizar la información de un perfil |
| `DELETE` | Eliminar un dato | Eliminar un mensaje |

> **Trampa:** usar `GET` para una acción que modifica un dato (por ejemplo, eliminar un elemento vía una simple dirección clicable). Se supone que un `GET` puede repetirse sin consecuencia (recargar una página no debería cambiar nada); numerosas herramientas (aspiradoras de sitios, vistas previas de enlaces) disparan `GET` automáticamente, sin intención del usuario.
>
> **Buena práctica:** reservar `GET` solo para la lectura, y usar `POST`/`PUT`/`DELETE` para toda acción que realmente modifique un dato.

## La respuesta: un código de estado, a veces datos

El servidor siempre responde con un **código de estado** (un número que indica si la petición tuvo éxito, y si no, por qué):

| Código | Categoría | Ejemplo |
|---|---|---|
| `200` | Éxito | La petición se procesó correctamente |
| `301` / `302` | Redirección | El recurso pedido se encuentra en otra dirección |
| `404` | Error del lado del cliente | El recurso pedido no existe |
| `500` | Error del lado del servidor | El servidor encontró un problema interno al procesar la petición |

> **Trampa:** ignorar el código de estado y suponer que una petición tuvo éxito simplemente porque llegó una respuesta. Un servidor en error (`500`) de todos modos devuelve una respuesta, a menudo con un contenido que se parece engañosamente a una respuesta normal si no se verifica el código.
>
> **Buena práctica:** verificar siempre el código de estado de una respuesta antes de usar su contenido, y prever explícitamente un tratamiento para los casos de error en lugar de programar solo el camino de éxito.

## Una API: un servidor pensado para un programa, no para un humano

Una **API** (*Application Programming Interface*) designa, en este contexto, un servidor que responde con datos estructurados destinados a ser leídos por un programa, en lugar de con una página web destinada a mostrarse en un navegador (ver el formato más común para estos datos, [JSON](/?c=infrastructure&p=json)):

```text
Peticion:  GET https://api.ejemplo.com/tiempo?ciudad=Lyon

Respuesta (estado 200):
{
  "ciudad": "Lyon",
  "temperatura": 18,
  "condiciones": "nublado"
}
```

Un programa puede entonces leer directamente `temperatura` o `condiciones`, sin tener que extraer esta información de una página web diseñada para la visualización.

> **Trampa:** confundir "el servidor no responde" (tiempo agotado, red cortada) y "el servidor responde con un error" (código `4xx`/`5xx`); ambos requieren un tratamiento diferente, pero parecen un fallo similar desde el punto de vista del llamador si ambos casos no se distinguen explícitamente en el código.
>
> **Buena práctica:** distinguir explícitamente, en el código que llama a una API, la ausencia de respuesta (timeout) del rechazo explícito de la petición (código de error); ambos requieren reacciones diferentes (reintentar, o corregir la petición).

## El mismo contrato que una API en C

Una API no está reservada a la web. Una **biblioteca** (un conjunto de funciones ya escritas, reutilizables por otros programas) también tiene una API: lo que se puede llamar, y cómo. Una **función** es un fragmento de programa al que se llama por su nombre, con valores de entrada (los argumentos), y que devuelve un resultado.

El contrato es el mismo en ambos lados, solo cambia el canal. Aquí, una función `triple`, que multiplica un número por 3:

| Contrato | [API en C](/?c=langages&s=c&p=api-abi-et-lecture-d-un-binaire) | API web |
|---|---|---|
| Canal | llamada a función, en el mismo programa en ejecución | petición HTTP, a través de la red |
| Nombre | `triple` | la ruta `/triple` |
| Argumento | `triple(14)` | `GET /triple?n=14` |
| Resultado | el valor `42` | `{"resultado": 42}` en JSON, estado `200` |
| Caso de error | un valor o una señal convenidos | estado `400` (petición mal formada), con un mensaje |

Lo que sigue al `?` en la dirección es un **parámetro**: un nombre y un valor (`n=14`).

Este es el servidor en Python, con su módulo [`http.server`](https://docs.python.org/3/library/http.server.html), en un archivo `servidor.py`:

```python
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse


def triple(n):
    """La función que la API pone a disposición."""
    return 3 * n


class Api(BaseHTTPRequestHandler):
    def do_GET(self):                                # llamada en cada petición GET
        direccion = urlparse(self.path)              # separa la ruta de los parámetros
        n = parse_qs(direccion.query).get("n", [""])[0]
        if direccion.path != "/triple":
            self.responder(404, {"error": "ruta desconocida"})
        elif not n.isdecimal():
            self.responder(400, {"error": "n debe ser un número entero positivo"})
        else:
            self.responder(200, {"resultado": triple(int(n))})

    def responder(self, estado, datos):
        self.send_response(estado)                   # el código de estado
        self.send_header("Content-Type", "application/json")   # el formato del cuerpo
        self.end_headers()                           # fin de las cabeceras
        texto = json.dumps(datos, ensure_ascii=False) + "\n"
        self.wfile.write(texto.encode())             # el cuerpo de la respuesta


# escucha solo en esta máquina, en el puerto 8000
HTTPServer(("127.0.0.1", 8000), Api).serve_forever()
```

Una **cabecera** es una línea de información colocada antes del contenido de la respuesta (el **cuerpo**). Se lanza `python3 servidor.py` y luego, en un segundo terminal, se interroga al servidor con [`curl`](https://curl.se), una herramienta que envía peticiones desde la línea de comandos:

```bash
curl -i 'http://127.0.0.1:8000/triple?n=14'   # -i : muestra también estado y cabeceras
curl -i 'http://127.0.0.1:8000/triple'        # sin parámetro: estado 400
```

La primera respuesta es la siguiente (las líneas `Server` y `Date` varían):

```text
HTTP/1.0 200 OK
Server: BaseHTTP/0.6 Python/3.12.3
Date: Mon, 28 Dec 2026 08:49:20 GMT
Content-Type: application/json

{"resultado": 42}
```

### Dónde leer el contrato

| API | Documentación |
|---|---|
| Función C, por ejemplo `atoi` | la página de manual `man 3 atoi` y el [archivo de cabecera](/?c=langages&s=c&p=headers) `.h` |
| API web | el sitio de su proveedor, un archivo [OpenAPI](/?c=ia&s=nlp-llm&p=openapi) (descripción legible por un programa), a veces la dirección raíz de la API |

### Dos API una sobre otra

[libcurl](https://curl.se/libcurl/) es la biblioteca C sobre la que se apoya `curl`. Un programa C llama a su API (`curl_easy_init`, `curl_easy_setopt`, `curl_easy_perform`), y libcurl llama a su vez a la API web del servidor. Aquí está `cliente.c`:

```c
#include <curl/curl.h>   /* la API C de libcurl */
#include <stdio.h>       /* para printf */

int main(void)
{
    CURL *peticion = curl_easy_init();                /* prepara una petición */
    long estado = 0;

    if (peticion == NULL)                             /* preparación imposible */
        return 1;
    curl_easy_setopt(peticion, CURLOPT_URL, "http://127.0.0.1:8000/triple?n=14");
    CURLcode resultado = curl_easy_perform(peticion); /* envía; muestra el cuerpo */
    if (resultado == CURLE_OK)                        /* ha llegado una respuesta */
    {
        curl_easy_getinfo(peticion, CURLINFO_RESPONSE_CODE, &estado);
        printf("estado HTTP : %ld\n", estado);
    }
    else                                              /* ninguna respuesta */
        printf("sin respuesta : %s\n", curl_easy_strerror(resultado));
    curl_easy_cleanup(peticion);                      /* libera la petición */
    return resultado == CURLE_OK ? 0 : 1;
}
```

La compilación necesita los archivos de desarrollo de libcurl (paquete `libcurl4-openssl-dev` en Ubuntu). La opción `-lcurl` enlaza el programa con la [biblioteca compartida](/?c=langages&s=c&p=bibliotheques) `libcurl.so`.

```bash
gcc -Wall -Wextra cliente.c -o cliente -lcurl   # compila y enlaza con libcurl
./cliente                                       # el servidor debe estar en marcha
```

```text
{"resultado": 42}
estado HTTP : 200
```

Con el servidor parado, el mismo programa muestra `sin respuesta : Couldn't connect to server`.

### Romper el contrato

Si el servidor renombra el campo `resultado` a `valor`, sigue respondiendo `200`, pero un cliente que lea `resultado` falla: en Python, con `KeyError: 'resultado'`. Es el equivalente web de una ruptura de [ABI](/?c=langages&s=c&p=bibliotheques#api-y-abi-lo-que-puede-romperse-al-actualizar) (el contrato entre programas ya compilados): los que dependían de la forma antigua dejan de funcionar. La protección de una API web contra los abusos se trata en [la seguridad de las API](/?c=securite&s=cybersecurite&p=securite-api-web).

## Enrutar una petición hacia la regla correcta: la correspondencia de prefijo más largo

Un servidor web suele configurar varias reglas según la ruta de la petición (`/`, `/api`, `/uploads`...) para una misma dirección. Para elegir cuál se aplica a una petición dada, el servidor compara su ruta con el inicio de cada regla configurada, y se queda con aquella cuyo prefijo coincidente sea el **más largo**:

```text
Reglas configuradas: "/", "/uploads", "/uploads/images"
Peticion: "/uploads/images/foto.png"

Todas las reglas coinciden al inicio de la ruta ("/" coincide con todo),
pero "/uploads/images" es la mas larga -> es la que se aplica.
```

Esta **correspondencia de prefijo más largo** (*longest prefix match*) es el mismo principio algorítmico que una [tabla de enrutamiento IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) al elegir la ruta más específica entre varias que coinciden con una misma dirección: aquí aplicado a rutas de URL en lugar de a subredes.

> **Buena práctica:** ordenar o comparar las reglas por longitud de prefijo (o una estructura dedicada como un *trie*) en lugar de detenerse en la primera regla que coincide según el orden en que fue declarada: el orden de declaración nunca debería influir en qué regla se aplica.

## Lo que hay que recordar

| | |
|---|---|
| **Para recordar** | HTTP es el protocolo más común para intercambiar datos entre un cliente y un servidor. Una petición precisa un método (`GET`/`POST`/`PUT`/`DELETE`); una respuesta siempre lleva un código de estado. Una API es un servidor pensado para ser usado por un programa en lugar de un humano; como la de una biblioteca C, es un contrato (nombre, argumentos, resultado, errores). |
| **Herramientas utilizables** | Un navegador (para un `GET` simple), o una herramienta dedicada ([`curl`](https://curl.se), [Postman](https://www.postman.com), una biblioteca HTTP en el lenguaje de tu elección) para construir una petición completa. La correspondencia de prefijo más largo para enrutar una petición hacia la regla configurada correcta. |
| **Trampas a evitar** | Usar `GET` para una acción que modifica un dato. Ignorar el código de estado de una respuesta. Confundir una ausencia de respuesta y una respuesta de error explícita. Renombrar un campo de una respuesta sin avisar a los clientes. |
| **Buenas prácticas** | Reservar `GET` solo para lectura. Verificar sistemáticamente el código de estado antes de usar el contenido de una respuesta. Tratar explícitamente los casos de error, no solo el caso de éxito. |
