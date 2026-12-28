---
order: 14
---

# Construir una CLI con `argparse`

Una **CLI** (*Command-Line Interface*, interfaz de línea de comandos) es un programa que se pilota con comandos escritos en una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), en lugar de con clics: `git`, `ls`, o el script `pdf_parser.py` de este capítulo son ejemplos. Las palabras escritas después del nombre del programa son sus **argumentos**. **[`argparse`](https://docs.python.org/3/library/argparse.html)**, un [módulo](/?c=langages&s=python&p=modules-et-environnements) de la biblioteca estándar (incluida con Python), los lee a partir de una simple descripción de lo que se espera.

## Sin `argparse`: leer `sys.argv` uno mismo

Un script Python recibe las palabras de la línea de comandos en `sys.argv`, una [lista](/?c=langages&s=python&p=listes-et-tuples) de [cadenas](/?c=langages&s=python&p=variables) (texto). El elemento 0 es el nombre del script, como [`argv[0]` en C](/?c=langages&s=c&p=argc-et-argv), y `len(sys.argv)` (el número de elementos) hace el papel de `argc`: Python no tiene un contador aparte.

```python
# argv.py
import sys  # módulo que da acceso a la línea de comandos

print(sys.argv)       # la lista de las palabras recibidas
print(len(sys.argv))  # el número de palabras, nombre del script incluido
```

Se lanza el script con `python3`, el **intérprete** (el programa que lee y ejecuta el código Python):

```bash
python3 argv.py --port 8080  # ['argv.py', '--port', '8080'] y luego 3
python3 argv.py 8080         # ['argv.py', '8080'] y luego 2, sin ningún error
```

Lo que se observa, y lo que la lectura a mano deja por escribir:

| Observación sobre `sys.argv` | Lo que hay que escribir uno mismo |
|---|---|
| Todo sigue siendo una cadena (`'8080'` no es un número) | La conversión |
| Nada vincula `--port` con `8080` | La división en opciones y valores |
| Python acepta cualquier palabra | Los controles y los mensajes de error |
| Ninguna descripción de los argumentos | El texto de ayuda |

La lectura a mano deja todas las decisiones libres; `argparse` hace este trabajo por usted.

## Argumentos posicionales y opcionales

Se crea un **analizador** (`parser`), se le **declaran** los argumentos esperados con `add_argument` y luego se le pide que **lea** la línea de comandos con `parse_args`. El orden importa: `parse_args` solo conoce lo que ya está declarado.

```python
# conversor.py
import argparse  # el módulo que analiza la línea de comandos

parser = argparse.ArgumentParser(prog="conversor")  # el analizador, llamado "conversor"
# posicional: obligatorio, identificado por su posición
parser.add_argument("archivo", help="Ruta del archivo a convertir")
# opcional (una "opción"): identificado por su nombre, "--" delante
parser.add_argument("--formato", default="json", help="Formato de salida")

args = parser.parse_args()  # lee sys.argv y guarda los valores en args
print(args.archivo, args.formato)  # cada valor se lee después de un punto
```

El valor `default=` sirve cuando no se escribe la opción:

```bash
python3 conversor.py informe.csv                # informe.csv json
python3 conversor.py informe.csv --formato=xml  # informe.csv xml
python3 conversor.py informe.csv --formato xml  # informe.csv xml (lo mismo)
```

| | Posicional | Opcional |
|---|---|---|
| Declaración | `add_argument("nombre")` | `add_argument("--nombre")` |
| Identificado por | Su posición en el comando | Su nombre, precedido de `--` |
| ¿Obligatorio por defecto? | Sí | No, salvo `required=True` |
| Lectura | `args.nombre` | `args.nombre` (sin el `--`) |

### Una opción ausente vale `None`

Sin `default=`, una opción no escrita vale [`None`](/?c=langages&s=python&p=variables), el valor que significa "nada": ni `0`, ni una cadena vacía. Y solo se aceptan los argumentos declarados.

```python
# lanza.py
import argparse  # el módulo que analiza la línea de comandos

parser = argparse.ArgumentParser()  # sin prog=: se usa el nombre del script
parser.add_argument("--port")       # declara solo la opción --port
args = parser.parse_args()          # lee la línea de comandos
print(args.port)                    # muestra el valor recibido, o None
```

| Comando | Resultado |
|---|---|
| `python3 lanza.py --port 8080` | Muestra `8080` |
| `python3 lanza.py` | Muestra `None` |
| `python3 lanza.py 8080` | `lanza.py: error: unrecognized arguments: 8080`, código de salida 2 |

El **[código de salida](/?c=langages&s=bash&p=scripts-et-shebang)** es el número que un programa devuelve al terminar (`0` = éxito). Aquí, `8080` solo no se reconoce: no hay ningún argumento posicional declarado. Un cálculo sobre una opción ausente falla con una [excepción](/?c=langages&s=python&p=gestion-des-erreurs) (un error que detiene el programa si nada lo trata):

```python
# calc.py
import argparse  # el módulo que analiza la línea de comandos

parser = argparse.ArgumentParser()        # el analizador
parser.add_argument("--port", type=int)   # convertida a entero si se escribe
args = parser.parse_args()                # sin --port, args.port vale None
print(args.port + 1)                      # None + 1 es imposible
```

Lanzado sin `--port`, el programa muestra en la última línea:

```
TypeError: unsupported operand type(s) for +: 'NoneType' and 'int'
```

Así que hay que dar un `default=`, exigir la opción con `required=True`, o comprobar `if args.port is None` antes del cálculo.

> **Trampa:** `argparse` acepta por defecto el comienzo de un nombre de opción si solo designa una opción: `python3 lanza.py --po 8080` muestra `8080`. `ArgumentParser(allow_abbrev=False)` lo prohíbe.

## Tipos, valores por defecto, banderas booleanas

`type=` indica la [función](/?c=langages&s=python&p=fonctions) que convierte la cadena recibida (`int` para un entero). Una **bandera** es una opción sin valor: solo cuenta su presencia. Da un **booleano** (`True`, verdadero, o `False`, falso).

```python
import argparse  # el módulo que analiza la línea de comandos

parser = argparse.ArgumentParser()  # un nuevo analizador
parser.add_argument("--repeticiones", type=int, default=1)  # convertida a entero
parser.add_argument("--verboso", action="store_true")      # presente: True, ausente: False

# la lista proporcionada sustituye a la línea de comandos
args = parser.parse_args(["--repeticiones", "3", "--verboso"])
print(args.repeticiones, args.verboso)  # 3 True
```

> **Trampa:** sin `type=int`, `args.repeticiones` sigue siendo una **cadena** (`"3"`), aunque "parezca" un número: `args.repeticiones * 2` da `"33"` (repetición de cadena), no `6`.
>
> **Buena práctica:** precisar `type=` en cuanto un argumento espera algo distinto de una cadena. Si la conversión falla (`--repeticiones abc`), `argparse` muestra él mismo `argument --repeticiones: invalid int value: 'abc'`, en lugar de un error confuso más adelante en el programa.

## La ayuda generada automáticamente

`argparse` construye la opción `--help` a partir de los `help=` proporcionados en cada argumento. Para el script `conversor.py`:

```bash
python3 conversor.py --help  # muestra el texto de abajo y se detiene
# usage: conversor [-h] [--formato FORMATO] archivo
#
# positional arguments:
#   archivo             Ruta del archivo a convertir
#
# options:
#   -h, --help          show this help message and exit
#   --formato FORMATO   Formato de salida
```

Los corchetes señalan lo que es facultativo; `-h` es la forma corta de `--help`.

> **Buena práctica:** proporcionar `help=` en cada argumento, incluso los evidentes: es ese texto el que leerá un usuario que descubra la herramienta meses después.

## Los subcomandos: varias acciones en un solo programa

Una herramienta que ofrece varias acciones (`git commit`, `git push`, [`docker run`](/?c=infrastructure-devops&s=docker&p=commandes-essentielles)...) las agrupa en **subcomandos**, cada uno con sus propios argumentos. `add_subparsers` construye esta división:

```python
# pdf_parser.py
import argparse  # el módulo que analiza la línea de comandos

parser = argparse.ArgumentParser(prog="pdf_parser")  # el analizador principal
# el grupo de subcomandos: su nombre se guardará en args.command
subcomandos = parser.add_subparsers(dest="command", required=True)

process_parser = subcomandos.add_parser("process", help="Procesa un PDF")  # "process"
process_parser.add_argument("pdf_path", help="Ruta hacia el PDF a procesar")  # posicional
process_parser.add_argument("--marca", required=True, help="Identificador de la marca")

args = parser.parse_args()  # lee la línea de comandos

if args.command == "process":  # ¿qué subcomando se escribió?
    # f-string: las expresiones entre llaves se sustituyen por su valor
    print(f"Procesando {args.pdf_path} para la marca {args.marca}")
```

Con y sin la opción obligatoria:

```bash
python3 pdf_parser.py process informe.pdf --marca peugeot
# Procesando informe.pdf para la marca peugeot

python3 pdf_parser.py process informe.pdf
# pdf_parser process: error: the following arguments are required: --marca
```

- `dest="command"` nombra el atributo (el valor guardado en `args`, aquí `args.command`) que contiene el nombre del subcomando usado, para comprobarlo después con un [`if`](/?c=langages&s=python&p=conditions).
- Cada subcomando creado por `add_parser(...)` es un `ArgumentParser` de pleno derecho, con sus propios argumentos.

> **Trampa:** omitir `required=True` en `add_subparsers()`. Lanzado sin subcomando, el programa deja entonces `args.command` en `None`, sin error, y continúa hasta fallar más adelante de forma confusa.
>
> **Buena práctica:** declarar `required=True` en cuanto sea necesario un subcomando; `argparse` rechaza entonces el comando con un mensaje explícito.

## Hacer una CLI testeable: no leer `sys.argv` fijo

`parse_args()` sin argumento lee `sys.argv`: práctico en el uso, pero un [test unitario](/?c=tests&p=tests-unitaires) (código que verifica automáticamente una función) tendría entonces que lanzar un programa aparte. El remedio: recibir los argumentos como parámetro, con `None` por defecto para recurrir a `sys.argv`.

```python
# pdf_herramienta.py
import argparse  # el módulo que analiza la línea de comandos
import sys       # proporciona sys.exit

def main(argv: list[str] | None = None) -> int:  # argv: lista de cadenas o None
    parser = argparse.ArgumentParser(prog="pdf_herramienta")  # el analizador
    parser.add_argument("pdf_path")  # un argumento posicional
    # argv=None: argparse lee sys.argv; si no, la lista proporcionada
    args = parser.parse_args(argv)
    print(f"Procesando {args.pdf_path}")  # el trabajo del programa
    return 0  # 0 = éxito

if __name__ == "__main__":  # verdadero si el archivo se lanza, falso si se importa
    sys.exit(main())  # el valor devuelto pasa a ser el código de salida
```

Un test llama entonces a la función directamente, sin terminal, y verifica el valor devuelto:

```python
from pdf_herramienta import main  # importa la función sin lanzar el programa

# assert lanza una excepción si la condición es falsa
assert main(["test.pdf"]) == 0
```

> **Nota:** `sys.exit(x)` lanza la excepción `SystemExit(x)`: escribir `raise SystemExit(x)` tiene el mismo efecto. `raise SystemExit("mensaje")` detiene el programa mostrando el mensaje (código de salida 1), sin tener que importar `sys`.

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Opción sin `default=` no escrita | Vale `None`: un cálculo lanza `TypeError` | `default=`, `required=True` o comprobación `is None` |
| Palabra escrita sin argumento declarado para ella | `unrecognized arguments`, código de salida 2 | Declarar el argumento antes de `parse_args` |
| Argumento numérico sin `type=` | Sigue siendo una cadena (`"3" * 2` da `"33"`) | `type=int` |
| Nombre de opción abreviado | `--po` se acepta como `--port` | `allow_abbrev=False` |
| `add_subparsers()` sin `required=True` | `args.command` puede valer `None` sin error | `required=True` |

## Buenas prácticas

- Proporcionar `help=` en cada argumento.
- Precisar `type=` para todo lo que no sea texto.
- Aceptar `argv` como parámetro de `main()` para poder testearla.

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| `sys.argv` | Lista de cadenas; el elemento 0 es el nombre del script |
| `argparse` | Declarar (`add_argument`) y luego leer (`parse_args`): argumentos posicionales, opcionales, tipados |
| Ajustes de un argumento | `type=`, `default=`, `required=`, `help=`, `action="store_true"` |
| Opción ausente sin `default=` | `None` |
| `--help` | Generado automáticamente |
| Subcomandos | `add_subparsers(dest=..., required=True)` agrupa varias acciones |
