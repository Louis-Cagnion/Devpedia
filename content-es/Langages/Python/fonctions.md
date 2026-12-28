---
order: 6
---

# Las funciones

Una función Python se declara con `def`. Las funciones son **objetos de primera clase**: pueden almacenarse en una variable, pasarse como argumento a otra función, o ser devueltas por una función, exactamente igual que cualquier otro valor.

## Declarar y llamar a una función

```python
def suma(a, b):
    return a + b

resultado = suma(2, 3)   # 5
```

## Parámetros por defecto

```python
def saludar(nombre, mensaje="Hola"):
    return f"{mensaje} {nombre}"

saludar("Juan")           # "Hola Juan"
saludar("Juan", "Ey")     # "Ey Juan"
```

> **Trampa clásica: nunca usar un objeto mutable (lista, dict) como valor por defecto.** El valor por defecto se evalúa **una sola vez**, al definir la función, no en cada llamada:

```python
# PELIGRO: esta lista está COMPARTIDA entre todas las llamadas
def agregar_a_lista(elemento, lista=[]):
    lista.append(elemento)
    return lista

agregar_a_lista(1)  # [1]
agregar_a_lista(2)  # [1, 2] -> ¡no [2]! se reutilizó la misma lista por defecto
```

La buena práctica:

```python
def agregar_a_lista(elemento, lista=None):
    if lista is None:
        lista = []   # una NUEVA lista, creada en cada llamada
    lista.append(elemento)
    return lista
```

## `*args` y `**kwargs`: un número variable de argumentos

```python
# *args: agrupa los argumentos posicionales en exceso en una tupla
def suma_variable(*numeros):
    return sum(numeros)

suma_variable(1, 2, 3, 4)   # 10

# **kwargs: agrupa los argumentos con nombre en exceso en un dict
def mostrar_info(**opciones):
    for clave, valor in opciones.items():
        print(f"{clave}: {valor}")

mostrar_info(nombre="Juan", edad=25)
```

Un argumento **posicional** se reconoce por su lugar (`suma(1, 2)`), un argumento **con nombre** por su nombre (`edad=25`). El nombre `args` o `kwargs` es solo una costumbre: solo cuentan los asteriscos.

| Escritura en la definición | Lo que recibe la función | Si no sobra nada |
|---|---|---|
| `*args` | una [tupla](/?c=langages&s=python&p=listes-et-tuples#las-tuplas-listas-inmutables) (secuencia no modificable) de los argumentos posicionales en exceso | `()`, una tupla vacía |
| `**kwargs` | un [diccionario](/?c=langages&s=python&p=dictionnaires-et-ensembles) (pares de nombre y valor) de los argumentos con nombre en exceso | `{}`, un diccionario vacío |

En la llamada, `*` hace el camino inverso con una lista: cada elemento pasa a ser un argumento posicional.

```python
def volumen(largo, ancho, alto):
    # multiplica las tres dimensiones recibidas
    return largo * ancho * alto

dimensiones = [2, 3, 4]   # una lista de tres números
volumen(*dimensiones)     # 24 -> equivale a volumen(2, 3, 4)
```

### Cuándo evitarlos

Si la función espera argumentos conocidos de antemano, escriba sus nombres: Python señala entonces un olvido.

```python
# se olvida la edad en cada una de las dos llamadas
def ficha(**datos):
    return datos                    # devuelve el diccionario recibido, sea cual sea

ficha(nombre="Juan")                # {'nombre': 'Juan'} -> el olvido pasa desapercibido

def ficha_estricta(nombre, edad):
    return {"nombre": nombre, "edad": edad}  # las dos informaciones son obligatorias

# TypeError: missing 1 required positional argument: 'edad' (falta un argumento obligatorio)
ficha_estricta(nombre="Juan")
```

### Desempaquetar un dict existente en una llamada

`**` también funciona al revés: repartir las claves/valores de un dict ORDINARIO (no necesariamente llamado `kwargs`, ni recogido vía `**kwargs`) como argumentos con nombre de una llamada:

```python
def presentar(nombre, edad):
    return f"{nombre} tiene {edad} años"

info = {"nombre": "Alicia", "edad": 30}
presentar(**info)              # equivale a presentar(nombre="Alicia", edad=30)
```

Hay que distinguir bien: `**kwargs` en una **definición** de función RECOGE los argumentos con nombre en exceso en un dict (visto arriba); `**mi_dict` en una **llamada** hace lo contrario, DESEMPAQUETA un dict ya existente para repartirlo en argumentos.

## Argumentos solo por palabra clave

Un `*` solo en la firma obliga a que todo lo que le sigue se pase por nombre, nunca por posición:

```python
def crear_usuario(nombre, *, email, activo=True):
    return {"nombre": nombre, "email": email, "activo": activo}

crear_usuario("Juan", email="juan@ejemplo.com")  # OK
crear_usuario("Juan", "juan@ejemplo.com")        # TypeError: email debe ser nombrado
```

## Las funciones lambda

Una función anónima, limitada a una sola expresión (sin `return` explícito, sin bloque multilínea):

```python
doble = lambda x: x * 2
doble(5)   # 10

# uso típico: como argumento de una función que espera un callback
numeros = [5, 2, 8, 1]
numeros_ordenados = sorted(numeros, key=lambda x: -x)  # orden descendente
```

## El ámbito: dónde existe un nombre

El **ámbito** (*scope*) de un nombre (de una variable) es la parte del programa en la que ese nombre designa esa variable. Un nombre asignado (con `=`, `+=`...) en una función es **local**: solo existe durante la llamada, en esa función. Un nombre asignado fuera de toda función es **global**.

```python
x = 1             # x global, creado fuera de toda función

def probar():
    x = 99        # crea OTRO x, local a probar()

probar()          # ejecuta la función
print(x)          # 1 -> el x de fuera no ha cambiado

def modificar():
    global x      # en esta función, x designa el x global
    x = 99        # modifica por tanto el x de fuera

modificar()       # ejecuta la función
print(x)          # 99
```

Python decide que un nombre es local leyendo **toda** la función antes de ejecutarla. Leerlo antes de asignarlo en la misma función lanza por tanto una [excepción](/?c=langages&s=python&p=gestion-des-erreurs) (un error que interrumpe el programa), `UnboundLocalError` ("variable local sin valor"), incluso si existe fuera un nombre idéntico.

```python
total = 10             # total global

def sumar():
    # UnboundLocalError: "+=" asigna total, así que total es local y aún no tiene valor
    total += 1

sumar()                # el error se produce durante esta llamada
```

| En la función | El nombre designa |
|---|---|
| solo leído, nunca asignado | el nombre encontrado fuera (función englobante, luego global) |
| asignado en algún punto | un nombre local, en toda la función |
| declarado `global x` | el nombre global |
| declarado `nonlocal x` | el nombre de una función englobante (ver más abajo) |

## Closures y `nonlocal`

Una función anidada puede leer las variables de la función que la engloba; para **modificarlas**, `nonlocal` es necesario:

```python
def contador():
    total = 0

    def incrementar():
        # sin esto, "total += 1" crearía una nueva variable LOCAL a incrementar()
        nonlocal total
        total += 1
        return total

    return incrementar

contar = contador()
contar()  # 1
contar()  # 2 -> "total" sí se conservó entre las llamadas
```

Una **closure** es esa función anidada que conserva el acceso a las variables de la función englobante, incluso después de que esta haya terminado. Ver también [Los decoradores](/?c=langages-de-programmation&s=python&p=decorateurs), que se apoya directamente en este mecanismo.

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Un objeto mutable (modificable en el sitio: lista, diccionario) como valor por defecto | Se comparte entre todas las llamadas, no se recrea cada vez | `None` por defecto, objeto creado dentro de la función |
| Asignar un nombre global en una función sin `global` | Se crea un nombre local, el global no cambia | Devolver el valor con `return` |
| Leer un nombre antes de asignarlo en la misma función | `UnboundLocalError` | Pasarlo como parámetro, o declararlo `global` o `nonlocal` |
| `**kwargs` en lugar de argumentos conocidos | Un olvido pasa desapercibido | Nombrar los parámetros |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| `None` como valor por defecto de un parámetro mutable, y crear el objeto dentro de la función | Cada llamada tiene su propio objeto |
| Recibir valores como parámetros y devolverlos con `return`, en lugar de `global` | En la llamada se ve lo que entra y lo que sale |
| Reservar `*args` y `**kwargs` para los casos en que el número de argumentos es realmente variable | Python señala un argumento olvidado |

## Lo que hay que recordar

| | |
|---|---|
| **Para recordar** | Una función Python es un objeto de primera clase (almacenable, pasable como argumento). `*args`/`**kwargs` gestionan un número variable de argumentos (tupla y diccionario); `*lista` y `**diccionario` los desempaquetan en la llamada. Un nombre asignado en una función es local en ella, salvo `global` o `nonlocal`. Una closure conserva el acceso a las variables de su función englobante. |
| **Herramientas utilizables** | Parámetros por defecto, argumentos solo por palabra clave (`*`), lambdas, `global`, `nonlocal`. |
