---
order: 7
---

# La gestión de errores

Python señala un error lanzando una **excepción**, que interrumpe la ejecución normal del programa salvo que sea interceptada por un bloque `try`/`except`, un mecanismo similar a las excepciones [PHP](/?c=langages-de-programmation&s=php&p=php) modernas (`throw`/`catch`).

## Leer una traza de llamadas

Cuando una excepción no se intercepta, Python se detiene y muestra una **traza de llamadas** (*traceback*): la lista de las llamadas a funciones que llevaron al error.

```python
def media(notas):
    # divide la suma de las notas entre su número
    return sum(notas) / len(notas)

def mostrar(notas):
    print(media(notas))      # llama a media()

mostrar([])                  # lista vacía: len() vale 0
```

Salida obtenida (la ruta depende de su máquina):

```text
Traceback (most recent call last):          <- "la llamada más reciente al final"
  File "/home/alice/medias.py", line 8, in <module>       <- 1.ª llamada, fuera de toda función
    mostrar([])                  # lista vacía: len() vale 0
    ^^^^^^^^^^^
  File "/home/alice/medias.py", line 6, in mostrar        <- luego en mostrar()
    print(media(notas))      # llama a media()
          ^^^^^^^^^^^^                                    <- la parte en cuestión
  File "/home/alice/medias.py", line 3, in media          <- llamada más reciente
    return sum(notas) / len(notas)                        <- la línea que falló
           ~~~~~~~~~~~^~~~~~~~~~~~
ZeroDivisionError: division by zero                       <- tipo y mensaje de la excepción
```

Las flechas `<-` son anotaciones añadidas aquí, Python no las muestra.

| Qué leer, en este orden | Qué se encuentra |
|---|---|
| La última línea | El tipo de la excepción y su mensaje |
| El bloque `File` justo encima | El archivo, el número y el texto de la línea que falló |
| Los bloques anteriores, subiendo | Quién llamó a esa función, y luego quién llamó al que llamó |

## `try` / `except`

```python
try:
    resultado = 10 / 0
except ZeroDivisionError:
    print("Imposible dividir por cero")
```

## Interceptar varios tipos de excepciones

```python
try:
    numero = int(input("Introduce un número: "))
    resultado = 10 / numero
except ValueError:
    print("Eso no es un número válido")
except ZeroDivisionError:
    print("Imposible dividir por cero")
except Exception as error:   # atrapa todo lo demás -> colocar al FINAL
    print(f"Error inesperado: {error}")
```

> **Nota:** interceptar `Exception` de forma demasiado amplia (o peor, un `except:` desnudo, sin tipo) enmascara errores de programación que deberían más bien hacer fallar el programa para ser corregidos, hay que reservarlo para los casos donde el fallo está realmente esperado y ya gestionado justo después.

## `else` y `finally`

```python
try:
    archivo = open("datos.txt")
except FileNotFoundError:
    print("Archivo no encontrado")
else:
    print("Archivo abierto con éxito")   # ejecutado SOLO si no ocurrió ninguna excepción
    archivo.close()
finally:
    print("Intento terminado")            # ejecutado EN TODOS LOS CASOS, excepción o no
```

`finally` sirve típicamente para liberar un recurso (cerrar un archivo, una conexión...) haya habido error o no.

## Los modos de `open()`

`open(ruta)` (visto arriba) abre por defecto en **lectura**. Un segundo argumento precisa el modo de apertura:

| Modo | Significa | Si el archivo ya existe |
|---|---|---|
| `"r"` | Lectura (defecto) | Lee su contenido |
| `"w"` | Escritura | **SOBRESCRIBE** todo el contenido existente |
| `"a"` | Añadir (*append*) | Escribe a CONTINUACIÓN, sin borrar nada |
| `"x"` | Creación exclusiva | Falla con `FileExistsError` |

```python
with open("log.txt", "a", encoding="utf-8") as f:
    f.write("Nueva línea\n")   # se añade al final, el contenido anterior permanece intacto
```

> **Trampa:** confundir `"w"` y `"a"` hace perder silenciosamente el contenido existente de un archivo (`"w"` lo sobrescribe desde la apertura, antes incluso de escribir nada). Reservar `"w"` para un archivo que se quiera reemplazar deliberadamente.

> **Nota:** un archivo abierto con `"a"` para permanecer abierto durante toda la duración de un programa (ej. un archivo de log) suele prescindir de `with`, ya que el recurso NO debe liberarse tras un solo bloque: `with` sigue siendo preferible en todos los demás casos.

## Lanzar tus propias excepciones

```python
def calcular_edad(anio_nacimiento):
    if anio_nacimiento > 2026:
        raise ValueError("El año de nacimiento no puede estar en el futuro")
    return 2026 - anio_nacimiento
```

## Crear una excepción personalizada

```python
class SaldoInsuficienteError(Exception):
    pass

def retirar(saldo, monto):
    if monto > saldo:        mensaje = f"Saldo de {saldo}€ insuficiente para retirar {monto}€"
        raise SaldoInsuficienteError(mensaje)
    return saldo - monto

try:
    retirar(100, 150)
except SaldoInsuficienteError as error:
    print(error)
```

Una excepción personalizada hereda de `Exception` (o de una subclase más precisa), lo que permite distinguirla de las demás en un `except` específico, en lugar de apoyarse en un mensaje de error genérico.

## Encadenar una excepción con `raise ... from`

Cuando una función intercepta una excepción técnica y lanza otra más significativa para quien la llama (un error "de negocio"), `raise ... from` conserva un rastro de la causa original:

```python
class ConfigurationError(Exception):
    pass

def cargar_configuracion(ruta):
    try:
        with open(ruta) as archivo:
            return archivo.read()
    except FileNotFoundError as error:
        raise ConfigurationError(f"Configuración no encontrada: {ruta}") from error

try:
    cargar_configuracion("config.ini")
except ConfigurationError as error:
    print(error)              # mensaje de negocio, legible por quien llama
    print(error.__cause__)    # FileNotFoundError original, sigue accesible
```

Quien llama puede interceptar solo `ConfigurationError` (sin conocer `FileNotFoundError`), conservando, vía `__cause__`, la excepción técnica completa para depuración.

| Forma | Qué se conserva | Mensaje mostrado en la traza |
|---|---|---|
| `raise Nueva(...)` (sin `from`, dentro de un `except`) | Encadenamiento implícito (`__context__`) | "During handling of the above exception, another exception occurred" |
| `raise Nueva(...) from error` | Encadenamiento explícito (`__cause__`) | "The above exception was the direct cause of the following exception" |
| `raise Nueva(...) from None` | Nada: la causa original se borra | Ninguna traza de la excepción original |

> **Trampa:** `raise ... from None` hace desaparecer la excepción original de la traza, incluso en los logs. Reservarlo para los casos donde el detalle técnico realmente no aporta nada a quien llama; en caso de duda, mantener `from error` en vez de cortar la traza.

## Verificar una hipótesis con `assert`

`assert condición, mensaje` no hace nada si la condición es verdadera, y lanza `AssertionError` con el mensaje si es falsa. Sirve para verificar lo que el programa supone siempre verdadero (una **hipótesis interna**) y para escribir [tests](/?c=tests&p=tests-unitaires).

```python
def media(notas):
    # hipótesis: el código que llama nunca proporciona una lista vacía
    assert len(notas) > 0, "lista de notas vacía"
    return sum(notas) / len(notas)

media([])   # AssertionError: lista de notas vacía
```

**Nunca para controlar una entrada externa** (tecleo, archivo, red): Python lanzado con la opción `-O` ("optimizar"), o con la [variable de entorno](/?c=langages&s=python&p=modules-et-environnements) `PYTHONOPTIMIZE=1` (un ajuste que el sistema transmite al programa), **suprime** todos los `assert`. La constante `__debug__` vale entonces `False`, frente a `True` de ordinario.

```bash
python3 programa.py                    # los assert se ejecutan
python3 -O programa.py                 # los assert se suprimen
# mismo efecto que -O, solo para este comando
PYTHONOPTIMIZE=1 python3 programa.py
```

Para una entrada, se escribe una comprobación que permanece siempre activa:

```python
def leer_edad(texto):
    edad = int(texto)         # ValueError si el texto no es un número
    if edad < 0:              # control conservado incluso con -O
        raise ValueError("la edad no puede ser negativa")
    return edad               # la edad es válida
```

## El gestor de contexto `with`

`with` garantiza que un recurso se libere correctamente, **incluso en caso de excepción**: un archivo abierto con `with` siempre se cierra automáticamente al salir del bloque:

```python
with open("datos.txt") as archivo:
    contenido = archivo.read()
# archivo.close() se llama automáticamente aquí, haya salido todo bien o no
```

> **Nota:** esto se apoya en los métodos especiales `__enter__`/`__exit__` (ver [La programación orientada a objetos](/?c=langages-de-programmation&s=python&p=poo)); cualquier clase personalizada puede definir estos dos métodos para volverse utilizable con `with` (ej. gestionar la apertura/cierre de una conexión de red o de base de datos).
## Las trampas

| Trampa | Consecuencia |
|---|---|
| Interceptar `Exception` (o un `except:` desnudo) demasiado ampliamente | Los errores de programación se enmascaran en lugar de hacer fallar el programa para corregirlos |
| Abrir en `"w"` en lugar de `"a"` | Se pierde el contenido existente |
| `raise ... from None` | La excepción original desaparece de la traza |
| Controlar una entrada externa con `assert` | El control desaparece con `-O` o `PYTHONOPTIMIZE=1` |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Interceptar el tipo de excepción más preciso posible | Los demás errores siguen siendo visibles |
| Usar `with` para todo recurso que deba cerrarse o liberarse | Se hace incluso tras un error |
| Encadenar con `raise ... from error` para convertir un error técnico en error de negocio (significativo para el dominio del programa) | Se conserva la causa original |
| Leer la traza empezando por la última línea | Nombra el error |
| `assert` para las hipótesis internas y los tests, `if ... raise ValueError(...)` para las entradas | El control de las entradas permanece siempre activo |

## Lo que hay que recordar

| | |
|---|---|
| **Para recordar** | `try`/`except`/`else`/`finally` estructura la gestión de errores. `with` garantiza que un recurso se libere incluso en caso de excepción, vía `__enter__`/`__exit__`. Una traza de llamadas va de la llamada más antigua a la más reciente y termina con el tipo y el mensaje de la excepción. `assert` puede ser suprimido por `-O`. |
| **Herramientas utilizables** | Excepciones personalizadas (heredan de `Exception`), `with`, `raise`, `assert`. |
