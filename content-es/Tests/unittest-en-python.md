---
order: 15
---

# Probar en Python sin red: unittest y los mocks

¿Cómo probar una función que no está para devolver un valor, sino para mostrar texto o consultar un servidor? Python ofrece con qué capturar lo que se muestra y sustituir la red por una respuesta falsa, sin instalar nada.

Este capítulo da por conocidos [el terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) (la ventana donde se escriben comandos), [las funciones](/?c=langages&s=python&p=fonctions), [los módulos](/?c=langages&s=python&p=modules-et-environnements) (un archivo `.py` del que se importan nombres), [las clases](/?c=langages&s=python&p=poo) y [las excepciones y `with`](/?c=langages&s=python&p=gestion-des-erreurs). Las [pruebas unitarias](/?c=tests&p=tests-unitaires) (verificar una función sola, sin dependencias externas) explican qué es una buena prueba.

## `unittest`: el banco de pruebas de Python

[`unittest`](https://docs.python.org/es/3/library/unittest.html) viene incluido con Python. Encuentra las pruebas, las ejecuta y muestra un informe. Esta es una primera función que probar: **muestra** y no devuelve nada.

```python
# archivo libros.py
def mostrar_retrasos(nombres):
    """Muestra una línea por cada persona con retraso."""
    for nombre in nombres:                # una persona cada vez
        print(f"Retraso: {nombre}")       # muestra, y no devuelve nada
```

| Regla | Detalle |
|---|---|
| Nombre del archivo de pruebas | empieza por `test`, por ejemplo `test_libros.py` |
| Grupo de pruebas | una clase que hereda de `unittest.TestCase` |
| Prueba | un método (función de una clase) cuyo nombre empieza por `test_` |
| `self` | el primer parámetro de cada método: el propio objeto de prueba |
| Comprobación | `self.assertEqual(obtenido, esperado)`: la prueba falla si los dos difieren |

## Capturar lo que una función muestra

`print` escribe en la **salida estándar**, el canal de texto que normalmente llega a la pantalla (ver [los flujos estándar](/?c=langages&s=python&p=sous-processus-et-flux-standard)). Como la función no devuelve nada, la prueba desvía ese canal hacia la memoria.

```python
# archivo test_libros.py
import contextlib                          # herramientas en torno a "with"
import io                                  # flujos de texto o de bytes en memoria
import unittest                            # banco de pruebas incluido con Python

from libros import mostrar_retrasos        # la función que probar


class TestMostrarRetrasos(unittest.TestCase):    # un grupo de pruebas
    def test_una_linea_por_persona(self):        # "test_" al principio: una prueba
        salida = io.StringIO()                   # pantalla falsa, en memoria
        with contextlib.redirect_stdout(salida): # print escribe en "salida"
            mostrar_retrasos(["Ana", "Leo"])     # llamada a la función probada
        # compara todo el texto recibido con el esperado, saltos de línea incluidos
        self.assertEqual(salida.getvalue(), "Retraso: Ana\nRetraso: Leo\n")
```

| Elemento | Función |
|---|---|
| [`io.StringIO()`](https://docs.python.org/es/3/library/io.html#io.StringIO) | un «archivo» de texto que vive en memoria |
| [`contextlib.redirect_stdout(salida)`](https://docs.python.org/es/3/library/contextlib.html#contextlib.redirect_stdout) | mientras dura el `with`, la salida estándar se sustituye por `salida` |
| `salida.getvalue()` | todo el texto escrito, en una sola cadena |
| `\n` | el **salto de línea**; `print` añade uno tras cada llamada, así que hay que escribirlo en el texto esperado |

La redirección no captura ni la salida de errores (el segundo canal, reservado a los mensajes de error) ni lo que muestre otro programa lanzado por la función.

## Lanzar las pruebas

En el terminal, desde la carpeta de los archivos:

```bash
python3 -m unittest        # busca los archivos test*.py y ejecuta sus pruebas
python3 -m unittest -v     # igual, con una línea por prueba (v de "verbose", detallado)
```

`-m` pide a Python que ejecute un módulo por su nombre. El éxito se anuncia con `OK`; un fallo muestra `FAIL`, los dos valores comparados, y da un [código de retorno](/?c=langages&s=python&p=sous-processus-et-flux-standard) (el número que el programa deja al terminar) distinto de `0`.

## El problema de la red

La función siguiente consulta una **API**, un servidor que responde a programas (ver [API y HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http)). La dirección es ficticia. El servidor responde en **JSON** (datos escritos en forma de texto, ver [leer y escribir JSON](/?c=langages&s=python&p=manipuler-des-fichiers-et-dossiers#leer-y-escribir-json)) y por **páginas**: se piden los libros 0 y 1, luego el 2 y el 3, hasta recibir una página vacía. Es la **paginación**.

```python
# archivo catalogo.py
import json                                  # conversión texto JSON <-> objetos Python
import urllib.request                        # peticiones HTTP, incluido con Python

DIRECCION = "https://exemple.invalid/libros" # dirección ficticia, que no existe
TAMANO = 2                                   # número de libros por página


def leer_titulos():
    """Devuelve los títulos de todas las páginas del catálogo."""
    titulos = []                             # resultado, que se llena página a página
    inicio = 0                               # posición del primer libro pedido
    while True:                              # se detiene en el "return" de más abajo
        direccion = f"{DIRECCION}?inicio={inicio}&tamano={TAMANO}"
        peticion = urllib.request.Request(direccion)     # describe la petición
        with urllib.request.urlopen(peticion) as respuesta:  # la envía
            libros = json.load(respuesta)["libros"]      # lee el JSON recibido
        if not libros:                       # página vacía: ya no queda nada
            return titulos
        for libro in libros:
            titulos.append(libro["titulo"])  # conserva solo el título
        inicio += TAMANO                     # pasa a la página siguiente


def anadir_libro(titulo):
    """Envía un libro al catálogo y devuelve su número."""
    cuerpo = json.dumps({"titulo": titulo}).encode("utf-8")  # texto convertido en bytes
    peticion = urllib.request.Request(DIRECCION, data=cuerpo)  # con data: un POST
    with urllib.request.urlopen(peticion) as respuesta:
        return json.load(respuesta)["id"]
```

| Elemento | Sentido |
|---|---|
| `?inicio=0&tamano=2` | los **parámetros** de la dirección: ajustes `nombre=valor` separados por `&` |
| [`urlopen`](https://docs.python.org/es/3/library/urllib.request.html) | la función que envía la petición y devuelve la respuesta del servidor |
| `.encode("utf-8")` | convierte un texto en **bytes** (los números que circulan por la red) |
| `POST` | el método HTTP que envía un dato; sin `data`, la petición es un `GET` (lectura) |

Llamar al servidor real en una prueba la haría lenta, dependiente de la red y añadiría libros de verdad.

## `patch`: sustituir `urlopen` durante una prueba

Un **mock** es un objeto falso que sustituye a uno real y anota cómo se le llama (ver [mocks, stubs y fakes](/?c=tests&p=mocks-stubs-et-fakes-en-detail)). [`patch`](https://docs.python.org/es/3/library/unittest.mock.html#patch), del módulo `unittest.mock`, pone ese falso en lugar del nombre indicado y vuelve a poner el real al salir del `with`.

```text
   prueba               función probada              urlopen falsa
    |                          |                            |
    |--- anadir_libro() ------>|                            |
    |                          |--- urlopen(peticion) ----->|  anota la llamada
    |                          |<------ respuesta falsa ----|
    |<----- número 7 ----------|                            |
    |--- relee las notas del falso (call_count, call_args) ->|
```

La prueba no llama **nunca** ella misma a la función falsa: lo hace la función probada.

```python
# archivo test_alta.py
import io
import json
import unittest
from unittest.mock import patch              # sustituye un objeto durante una prueba

from catalogo import anadir_libro


class TestAnadirLibro(unittest.TestCase):
    def test_envia_el_titulo_y_devuelve_el_numero(self):
        respuesta_falsa = io.BytesIO(b'{"id": 7}')       # lo que enviaría el servidor
        with patch("urllib.request.urlopen") as falsa:   # urlopen queda sustituida
            falsa.return_value = respuesta_falsa         # lo que devuelve la falsa
            numero = anadir_libro("Dune")                # la función llama a la falsa
        # tras el "with", la urlopen real ha vuelto; "falsa" conserva sus notas
        self.assertEqual(numero, 7)
        self.assertEqual(falsa.call_count, 1)            # una sola llamada
        peticion = falsa.call_args.args[0]               # 1.er argumento recibido
        self.assertEqual(peticion.full_url, "https://exemple.invalid/libros")
        self.assertEqual(json.loads(peticion.data), {"titulo": "Dune"})
        self.assertEqual(peticion.get_method(), "POST")
```

| Elemento | Función |
|---|---|
| `io.BytesIO(b'...')` | bytes en memoria; como una respuesta real, tiene `read()` (leer el contenido) y se usa con `with` |
| `b'...'` | una cadena de bytes; solo admite caracteres sin acento (si no, `"é".encode("utf-8")`) |
| `return_value` | el valor que la función falsa devuelve en cada llamada |
| `call_count` | el número de llamadas recibidas |
| `call_args.args[0]` | el primer argumento de la **última** llamada: aquí el objeto `Request` |
| `.full_url`, `.data` | la dirección completa y los datos enviados, leídos en ese objeto |

El texto que se da a `patch` es la ruta del nombre **que usa el código probado**. Aquí el código escribe `urllib.request.urlopen`. Si hubiera escrito `from urllib.request import urlopen` en `catalogo.py`, habría que sustituir `"catalogo.urlopen"`: sustituir `"urllib.request.urlopen"` dejaría la copia importada en su sitio y la prueba saldría a la red (ver [dónde sustituir](https://docs.python.org/es/3/library/unittest.mock.html#where-to-patch)).

## Varias llamadas: `side_effect`

`leer_titulos` llama a `urlopen` una vez por página. Un solo `return_value` no basta: el `with` cierra la respuesta tras la primera lectura, y la segunda falla con `ValueError: I/O operation on closed file`. [`side_effect`](https://docs.python.org/es/3/library/unittest.mock.html#unittest.mock.Mock.side_effect) recibe una **lista**: cada llamada devuelve el elemento siguiente.

```python
# archivo test_paginas.py
import io
import json
import unittest
from unittest.mock import patch

from catalogo import leer_titulos


def respuesta_falsa(contenido):
    """Fabrica una respuesta: el JSON de "contenido", en forma de bytes."""
    return io.BytesIO(json.dumps(contenido).encode("utf-8"))


class TestLeerTitulos(unittest.TestCase):
    def test_reune_todas_las_paginas(self):
        paginas = [                             # una respuesta por llamada esperada
            respuesta_falsa({"libros": [{"titulo": "Dune"}, {"titulo": "Emma"}]}),
            respuesta_falsa({"libros": [{"titulo": "Ubik"}]}),
            respuesta_falsa({"libros": []}),    # página vacía: fin del catálogo
        ]
        with patch("urllib.request.urlopen", side_effect=paginas) as falsa:
            titulos = leer_titulos()
        self.assertEqual(titulos, ["Dune", "Emma", "Ubik"])
        self.assertEqual(falsa.call_count, 3)
        # dirección pedida en cada una de las tres llamadas, en orden
        direcciones = [llamada.args[0].full_url for llamada in falsa.call_args_list]
        self.assertEqual(direcciones, [
            "https://exemple.invalid/libros?inicio=0&tamano=2",
            "https://exemple.invalid/libros?inicio=2&tamano=2",
            "https://exemple.invalid/libros?inicio=4&tamano=2",
        ])
```

| Situación | Qué ocurre |
|---|---|
| Una llamada, elemento disponible | la falsa devuelve el elemento siguiente de la lista |
| Lista agotada, nueva llamada | excepción [`StopIteration`](/?c=langages&s=python&p=iterateurs-et-generateurs) («no queda nada que dar») |
| `call_args_list` | la lista de todas las llamadas, mientras que `call_args` solo conserva la última |

Un error `StopIteration` en una prueba así significa que la función ha llamado más veces de las previstas: página vacía olvidada en la lista, o bucle que no se detiene.

## Demostrar que una prueba sirve: devolver el error

Una prueba que nunca ha fallado no ha demostrado nada. Sustituya `inicio += TAMANO` por `inicio += 0` (la posición deja de avanzar) y vuelva a lanzarla.

| Prueba | Resultado con el error |
|---|---|
| Solo controla los títulos y `call_count` | **se supera**: la `urlopen` falsa acepta cualquier dirección y sirve las páginas en orden |
| Controla además las direcciones (`test_paginas.py` de arriba) | **falla**: `AssertionError: Lists differ`, con tres veces `inicio=0` |

Después vuelva a poner `inicio += TAMANO`.

## Las trampas

| Trampa | Qué ocurre | Qué hacer |
|---|---|---|
| Dar a la respuesta falsa la forma del **resultado** (`["Dune"]`) en lugar de la del servidor (`{"libros": [...]}`) | `TypeError: list indices must be integers or slices, not str` | copiar la forma descrita en la documentación de la API |
| Escribir el JSON falso a mano con apóstrofos (`{'titulo': 'Dune'}`) | `JSONDecodeError`: JSON solo admite comillas dobles | fabricar el texto con `json.dumps` |
| Calcular el valor esperado con el mismo código que la función probada | la prueba siempre está de acuerdo con ella, error incluido | escribir el valor esperado tal cual |
| No controlar la dirección pedida | un desplazamiento de página que no avanza pasa inadvertido | comprobar `full_url` en cada llamada |
| Sustituir el nombre equivocado | la función real sale a la red | apuntar al nombre que usa el código probado |

```python
# Valor esperado copiado del código probado: un defecto común pasa inadvertido
esperado = "".join(f"Retraso: {nombre}\n" for nombre in nombres)

# Valor esperado escrito a mano: la prueba tiene su propia referencia
esperado = "Retraso: Ana\nRetraso: Leo\n"
```

Una respuesta falsa tampoco demuestra que el servidor real acepte la petición: ver [lo que una respuesta falsa nunca verifica](/?c=tests&p=mocks-stubs-et-fakes-en-detail#lo-que-una-respuesta-falsa-nunca-verifica).

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| `patch` dentro de un `with` | la `urlopen` real vuelve, aunque la prueba falle |
| Una lista `side_effect` con la longitud exacta de las llamadas esperadas | se señala una llamada de más |
| Controlar la dirección y los datos enviados, no solo el resultado | la función falsa lo acepta todo |
| Devolver el error y ver fallar la prueba | prueba de que la prueba lo detecta |

## Lo que hay que recordar

| | |
|---|---|
| **A recordar** | `unittest` ejecuta los métodos `test_*` de una clase `TestCase`. `redirect_stdout` captura lo que se muestra. `patch` sustituye una función mientras dura un `with`; la función probada llama a la falsa. |
| **Herramientas utilizables** | `io.StringIO`, `io.BytesIO`, `contextlib.redirect_stdout`, `unittest.mock.patch` con `return_value`, `side_effect`, `call_args`, `call_args_list`, `call_count`. |
| **Trampas que evitar** | Una respuesta falsa con la forma equivocada. Un valor esperado calculado como el código probado. Una dirección nunca controlada. |
| **Buenas prácticas** | Escribir a mano los valores esperados, controlar lo que se envía, comprobar que la prueba falla cuando está el error. |
