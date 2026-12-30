---
order: 6
---

# GraphQL

**GraphQL** es un lenguaje de consulta para las API: el cliente escribe la lista de los campos que quiere y recibe exactamente esa forma ([especificación](https://spec.graphql.org/October2021/)). Se compara con las [API REST](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi).

## La necesidad

Una pantalla muestra una lista de libros con el nombre de cada autor.

| Con recursos REST | Problema | Con GraphQL |
|---|---|---|
| `GET /libros`, luego `GET /autores/a`, `GET /autores/b`... | Varias idas y vueltas | Una petición |
| Cada libro devuelve todos sus campos | Datos inútiles | Solo los campos pedidos |

```text
 consulta                         respuesta (misma forma)
 { libros {                       {"data": {"libros": [
     titulo                           {"titulo": "...",
     autor { nombre }                  "autor": {"nombre": "..."}}
 } }                              ]}}
```

## Esquema, consulta, resolutor

| Término | Función |
|---|---|
| **Esquema** | El contrato: los tipos y sus campos |
| **Tipo** | Una forma de dato (`Libro`); `String`, `Int`, `ID` son tipos básicos |
| **Query** | El tipo de las lecturas; las escrituras pasan por `Mutation` |
| **Resolutor** | La función del servidor que proporciona el valor de un campo |

El ejemplo usa [`graphql-core`](https://pypi.org/project/graphql-core/) (`pip install graphql-core`), una biblioteca de Python; todo se ejecuta en un solo programa, sin red, para centrarse en el lenguaje. Archivo `demo_graphql.py`:

```python
import json

from graphql import build_schema, graphql_sync

esquema = build_schema("""
  type Autor { nombre: String! }                # !: nunca ausente
  type Libro { id: ID!, titulo: String!, anio: Int, stock: Int, autor: Autor! }
  type Query { libros: [Libro!]!, libro(id: ID!): Libro }    # puntos de entrada
""")

libros = [
    {"id": "1", "titulo": "Las redes", "anio": 2024, "autor_id": "a"},
    {"id": "2", "titulo": "TCP", "anio": 2025, "autor_id": "b"},
    {"id": "3", "titulo": "DNS", "anio": 2026, "autor_id": "a"},
]
autores = {"a": {"nombre": "Ada"}, "b": {"nombre": "Blaise"}}
lecturas_autor = []                              # traza los accesos a los autores


def leer_autor(libro, info):                     # «resolutor» del campo autor
    lecturas_autor.append(libro["autor_id"])     # una lectura más
    return autores[libro["autor_id"]]


def leer_libro(raiz, info, id):                  # resolutor de libro(id:)
    return next((l for l in libros if l["id"] == id), None)


def leer_stock(libro, info):                     # simula un servicio caído
    raise ValueError("stock no disponible")


esquema.query_type.fields["libros"].resolve = lambda raiz, info: libros
esquema.query_type.fields["libro"].resolve = leer_libro
esquema.type_map["Libro"].fields["autor"].resolve = leer_autor
esquema.type_map["Libro"].fields["stock"].resolve = leer_stock


def consultar(consulta):                         # ejecuta y muestra la respuesta JSON
    resultado = graphql_sync(esquema, consulta)
    print(json.dumps(resultado.formatted, ensure_ascii=False))


consultar('{ libro(id: "1") { titulo } }')           # solo el título
consultar('{ libro(id: "9") { titulo } }')           # libro desconocido: null
consultar('{ libro(id: "1") { titulo precio } }')    # campo ausente del esquema
consultar('{ libro(id: "1") { titulo stock } }')     # un campo que falla
consultar("{ libros { titulo autor { nombre } } }")  # datos relacionados
print("lecturas de autor:", len(lecturas_autor))
```

`python3 demo_graphql.py` muestra (las líneas largas están cortadas aquí):

```text
{"data": {"libro": {"titulo": "Las redes"}}}
{"data": {"libro": null}}
{"data": null, "errors": [{"message": "Cannot query field 'precio' on type 'Libro'.",
    "locations": [{"line": 1, "column": 27}]}]}
{"data": {"libro": {"titulo": "Las redes", "stock": null}},
    "errors": [{"message": "stock no disponible",
        "locations": [{"line": 1, "column": 27}], "path": ["libro", "stock"]}]}
{"data": {"libros": [{"titulo": "Las redes", "autor": {"nombre": "Ada"}},
    {"titulo": "TCP", "autor": {"nombre": "Blaise"}},
    {"titulo": "DNS", "autor": {"nombre": "Ada"}}]}}
lecturas de autor: 3
```

## En la red

El servidor expone en general **una sola dirección** (a menudo `/graphql`). El cliente envía un `POST` cuyo cuerpo JSON lleva la consulta:

```json
{"query": "{ libro(id: \"1\") { titulo } }"}
```

La especificación del lenguaje no impone ningún transporte; la [guía oficial](https://graphql.org/learn/serving-over-http/) describe el uso de HTTP.

## Los errores

La respuesta tiene dos campos: `data` y `errors`.

| Caso | Respuesta | Ejemplo anterior |
|---|---|---|
| La consulta no respeta el esquema | Un error, no se ejecuta nada | Campo `precio` |
| Un campo falla durante la ejecución | Ese campo vale `null`, el resto se devuelve, `path` dice dónde | `stock` |
| El elemento pedido no existe | `null`, sin error (elección del esquema) | `libro(id: "9")` |

Un campo marcado con `!` no puede valer `null`: si falla, el `null` sube al campo padre.

Un resultado parcial puede llegar con el código HTTP `200`: hay que leer `errors`, nunca solo el código de estado.

## El coste de las consultas

El resolutor `autor` se llama **una vez por libro**: tres lecturas para dos autores. Con mil libros, mil lecturas en la base de datos: es el problema llamado **N+1** (una consulta para la lista y luego N para sus elementos). La solución es agrupar o memorizar las lecturas durante una consulta.

Archivo `demo_lote.py`:

```python
from graphql import graphql_sync

from demo_graphql import autores, lecturas_autor, esquema


def leer_autor_memorizado(libro, info):
    clave = libro["autor_id"]
    if clave not in info.context:                # aún no leído en ESTA consulta
        lecturas_autor.append(clave)             # única lectura real
        info.context[clave] = autores[clave]
    return info.context[clave]


esquema.type_map["Libro"].fields["autor"].resolve = leer_autor_memorizado
lecturas_autor.clear()                           # pone el contador a cero
graphql_sync(esquema, "{ libros { autor { nombre } } }", context_value={})   # memoria vacía
print("lecturas de autor:", len(lecturas_autor))
```

`python3 demo_lote.py` muestra, después de las líneas del ejemplo importado:

```text
lecturas de autor: 2
```

El cliente elige la forma, así que puede elegir una forma ruinosa. La [guía de seguridad](https://graphql.org/learn/security/) cita estos límites:

| Protección | Principio |
|---|---|
| Profundidad máxima | Rechazar anidamientos demasiado largos |
| Listas paginadas | Limitar el número de elementos por campo |
| Anchura y alias | Limitar el número de campos raíz y de **alias** (un campo pedido otra vez con otro nombre) |
| Documentos de confianza | Aceptar solo consultas registradas de antemano |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Ningún límite de coste | Una consulta puede saturar el servidor | Profundidad, paginación, tasa |
| Comprobar solo el código HTTP | `200` con errores | Leer `errors` |
| Controlar los permisos solo en la entrada | Una consulta atraviesa los tipos | Comprobarlos en los resolutores |
| Esperar la caché HTTP de una API REST | Un `POST` a una sola dirección no se presta a la caché | Lecturas en `GET`, o una caché de aplicación |
| Creer que basta con ocultar el esquema (**introspección**, que permite pedirlo) | Solo es un estorbo | Autorización real |

## Buenas prácticas

- Añadir campos en lugar de modificar los existentes.
- Agrupar las lecturas (el modelo *DataLoader*, [biblioteca de referencia](https://github.com/graphql/dataloader)).
- No elegir GraphQL para una API pequeña de necesidades estables: REST basta.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Principio | El cliente elige los campos, el esquema dice cuáles existen |
| Transporte | A menudo un `POST` a una dirección única |
| Errores | `data` y `errors` pueden coexistir |
| Coste | N+1 y consultas gigantes: limitar |
