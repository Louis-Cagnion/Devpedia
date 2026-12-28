---
order: 15
---

# Manipular archivos y carpetas con `pathlib`

[La gestión de errores](/?c=langages-de-programmation&s=python&p=gestion-des-erreurs) ya abre un archivo con `open("datos.txt")`, una simple ruta escrita como cadena de caracteres. El módulo estándar **`pathlib`** representa una ruta como un objeto real, manipulable y portable entre sistemas operativos, sin concatenar nunca cadenas a mano.

## `pathlib.Path`: representar una ruta como un objeto

```python
from pathlib import Path

# "/" construye la ruta, PORTABLE (\ en Windows, / en el resto)
carpeta = Path("informes") / "2026" / "agosto.txt"
print(carpeta)                                      # informes/2026/agosto.txt

carpeta.exists()   # True/False -> ¿existe realmente el archivo/carpeta en el disco?
carpeta.is_file()  # True/False
carpeta.is_dir()   # True/False
```

> **Nota:** el operador `/` está sobrecargado aquí (ver [Métodos reflejados](/?c=langages-de-programmation&s=python&p=poo)): `Path.__truediv__` construye una NUEVA ruta añadiendo un segmento, sin tocar nunca la ruta de origen.

> **Equivalencia:** un objeto `Path` también expone `.open()` como MÉTODO, estrictamente equivalente a la función nativa `open()` (mismos argumentos: modo, `encoding`...): `carpeta.open("a", encoding="utf-8")` evita volver a pasar por `open(str(carpeta), "a", encoding="utf-8")` una vez que ya se tiene un `Path` a mano.

## Abrir un archivo: modos y `with`

`open(ruta, modo)` abre un archivo. El **modo** dice lo que se va a hacer con él, con las mismas letras que [`fopen` en C](/?c=langages&s=c&p=lecture-de-fichiers); la [tabla de modos](/?c=langages&s=python&p=gestion-des-erreurs#los-modos-de-open) los detalla.

| Modo | Efecto sobre un archivo de 3 líneas |
|---|---|
| `"r"` (defecto) | lo lee, conserva sus 3 líneas |
| `"w"` | lo vacía desde la apertura (o lo crea si no existe) |
| `"a"` | escribe después de la 3.ª línea |

```python
# prepara un archivo de 3 líneas ("\n" marca un fin de línea)
Path("notas.txt").write_text("a\nb\nc\n", encoding="utf-8")

# abre en "w" y cierra enseguida, sin escribir nada
with open("notas.txt", "w", encoding="utf-8") as f:
    pass                      # "pass": no hacer nada

# splitlines() divide el texto en líneas, len() las cuenta
len(Path("notas.txt").read_text(encoding="utf-8").splitlines())  # 0
```

`with` [cierra el archivo](/?c=langages&s=python&p=gestion-des-erreurs#el-gestor-de-contexto-with) al salir del bloque, incluso tras un error. El nombre `f` designa el **archivo abierto**, no su contenido: el texto se obtiene con `f.read()`.

## Crear una carpeta: `.mkdir()`

```python
carpeta = Path("informes") / "2026"

# FileNotFoundError si "informes" no existe aún (el padre)
carpeta.mkdir()
# crea también los padres que falten -> ya no hay FileNotFoundError
carpeta.mkdir(parents=True)
# FileExistsError si la carpeta ya existe (sin parents=True)
carpeta.mkdir(exist_ok=True)
# ambos combinados: NUNCA se queja, crea lo que falte
carpeta.mkdir(parents=True, exist_ok=True)
```

`parents=True, exist_ok=True` es el patrón idiomático «crear la carpeta si hace falta»: reemplaza un `if not carpeta.exists(): carpeta.mkdir()` explícito por una sola línea que nunca falla, exista ya la carpeta o no. Uso habitual: crear la carpeta padre de un archivo justo antes de abrirlo en escritura.

```python
ruta_archivo = Path("informes") / "2026" / "agosto.txt"

# crea "informes/2026" antes de escribir el archivo
ruta_archivo.parent.mkdir(parents=True, exist_ok=True)
with ruta_archivo.open("w", encoding="utf-8") as f:
    f.write("terminado")
```

> **Trampa:** olvidar `exist_ok=True` hace que un script relanzado una segunda vez falle sobre una carpeta ya creada en el primer paso (`FileExistsError`), un caso frecuente para una carpeta de salida recreada en cada ejecución.

## Leer/escribir un archivo entero en una línea: `.write_text()`/`.read_text()`

```python
ruta_archivo.write_text("terminado", encoding="utf-8")
# equivale a:
with ruta_archivo.open("w", encoding="utf-8") as f:
    f.write("terminado")

contenido = ruta_archivo.read_text(encoding="utf-8")
# equivale a:
with ruta_archivo.open(encoding="utf-8") as f:
    contenido = f.read()
```

`write_text()`/`read_text()` abren, escriben (o leen) todo el contenido, y cierran el archivo en una sola llamada, sin bloque `with` explícito: práctico para un archivo entero procesado de una vez, no línea por línea o en flujo.

> **Trampa:** usar `write_text()`/`read_text()` en un archivo voluminoso o procesado línea por línea (ver más abajo): estos métodos cargan todo el contenido en memoria de una vez, mientras que un bloque `with` clásico permite iterar sobre las líneas sin cargarlo todo a la vez.

## Descomponer una ruta: `.name`, `.stem`, `.suffix`

```python
informe = Path("informe.txt")

informe.name    # "informe.txt" -> nombre completo del archivo
informe.stem    # "informe"     -> nombre SIN la extensión
informe.suffix  # ".txt"        -> la extensión, con el punto

# Path("borrador.txt") -> reemplaza el nombre entero
informe.with_name("borrador.txt")
# Path("informe.csv")   -> reemplaza solo la extensión
informe.with_suffix(".csv")
# Path("informe.peugeot.txt") -> inserta una palabra en medio
informe.with_name(f"{informe.stem}.peugeot{informe.suffix}")
```

> **Trampa:** `.with_name()` reemplaza el ÚLTIMO segmento de la ruta (el nombre del archivo), a diferencia de `/` que AÑADE uno nuevo: `Path("a/b") / "c"` da `a/b/c`, `Path("a/b").with_name("c")` da `a/c`.

## Eliminar un archivo: `.unlink()`

```python
ruta_archivo.unlink()                 # FileNotFoundError si el archivo ya no existe
ruta_archivo.unlink(missing_ok=True)  # nunca falla, incluso si el archivo ya está ausente
```

`.unlink()` elimina un ARCHIVO, nunca una carpeta (ver `.rmdir()`/`shutil.rmtree()` más abajo para eso). `missing_ok=True` evita un `FileNotFoundError` si el archivo ya fue eliminado: la misma lógica «idempotente, nunca falla si el estado buscado ya está alcanzado» que `exist_ok=True` en `.mkdir()`.

## Eliminar una carpeta no vacía: `shutil.rmtree()`

```python
# OSError si la carpeta no está vacía -> pathlib se niega deliberadamente a eliminar contenido
carpeta.rmdir()

import shutil
# elimina la carpeta Y todo su contenido, recursivamente
shutil.rmtree(carpeta)
# cualquier error (archivo bloqueado...) se ignora, en silencio
shutil.rmtree(carpeta, ignore_errors=True)
```

`shutil` («*shell utilities*», módulo estándar) proporciona operaciones de archivos de más alto nivel que `pathlib`. `shutil.rmtree()` equivale a `rm -rf` en [Bash](/?c=shells&s=bash&p=redirections-et-pipes) o `Remove-Item -Recurse` en [PowerShell](/?c=shells&s=powershell&p=powershell); `shutil.copy()`/`shutil.move()` cubren la copia y el desplazamiento.

> **Trampa:** `ignore_errors=True` hace que un fallo de eliminación sea totalmente silencioso: la carpeta puede permanecer en su sitio sin que ninguna excepción lo señale. Usarlo solo si quien llama vuelve a comprobar después (ej. `carpeta.exists()`) en lugar de suponer que la eliminación tuvo éxito.

## Leer y escribir un archivo CSV

```python
import csv

with open("contactos.csv", newline="", encoding="utf-8") as f:
    lector = csv.reader(f, delimiter=",")
    for fila in lector:
        print(fila)  # ["Juan", "Perez", "25"] -> una simple LISTA, por posición
```

```python
with open("contactos.csv", newline="", encoding="utf-8") as f:
    lector = csv.DictReader(f, delimiter=",")  # usa la primera línea como encabezados
    for fila in lector:
        # {"nombre": "Juan", "apellido": "Perez", "edad": "25"} -> un DICT, por nombre de
        # columna
        print(fila)
        print(fila["nombre"])    # "Juan" -> acceso por nombre, más legible que por índice
```

`csv.reader` devuelve cada fila como una lista posicional; `csv.DictReader` transforma cada fila en un diccionario a partir de la línea de encabezado (ver [hachabilidad y claves de dict](/?c=langages-de-programmation&s=python&p=dictionnaires-et-ensembles)), más legible y más robusto ante un reordenamiento de columnas. `delimiter=";"` (habitual en Francia) reemplaza la coma por defecto. En escritura, `csv.writer`/`csv.DictWriter` siguen la misma lógica inversa.

> **Nota:** `newline=""` en `open()` está recomendado por la documentación del módulo `csv`: sin él, los saltos de línea en medio de un valor entre comillas pueden interpretarse mal según el sistema operativo.

### ¿Por qué no `split(",")`?

`linea.split(",")` corta en **cada** coma. El módulo `csv` entiende las comillas: una coma situada entre ellas forma parte del valor.

```python
import csv

linea = '"Dupont, Jean",12'     # dos valores, el primero contiene una coma
linea.split(",")                # ['"Dupont', ' Jean"', '12'] -> 3 trozos, mal
next(csv.reader([linea]))       # ['Dupont, Jean', '12'] -> next() lee la 1.ª línea

# un valor vacío entre dos comas se conserva con los dos métodos
"a,,b".split(",")               # ['a', '', 'b']
next(csv.reader(["a,,b"]))      # ['a', '', 'b']
```

Todos los valores que lee `csv` con sus ajustes por defecto son **cadenas** (texto): `'12'` no es el número `12`. Convierta antes de calcular, con `int("12")` o `float("9.5")`.

## Leer y escribir JSON

Un CSV estructura datos en tabla (filas/columnas); el módulo estándar [`json`](https://docs.python.org/3/library/json.html) estructura datos arborescentes (dicts y listas anidados) en texto, legible por cualquier lenguaje, no solo Python.

```python
import json

usuario = {"nombre": "Léa", "notas": [15, 12, 18]}   # un dict Python "normal"

# '{"nombre": "Léa", "notas": [15, 12, 18]}' -> texto JSON
texto = json.dumps(usuario, ensure_ascii=False)
# objeto Python, redecodificado desde el texto (== usuario)
objeto = json.loads(texto)
```

| Función | Entrada | Salida |
|---|---|---|
| `json.dumps(obj)` | objeto Python (dict, list...) | texto JSON (`str`) |
| `json.loads(texto)` | texto JSON (`str`) | objeto Python |
| `json.dump(obj, archivo)` | objeto Python + archivo ya abierto | nada: escribe directamente en `archivo` |
| `json.load(archivo)` | archivo ya abierto | objeto Python, leído directamente |

> **Nota:** sin `ensure_ascii=False` (comportamiento por defecto), un carácter acentuado como «é» se escapa en una notación Unicode `\uXXXX` ilegible en el texto JSON producido (`XXXX` siendo su código hexadecimal). `ensure_ascii=False` lo mantiene tal cual; `json.loads()` decodifica ambas formas de manera idéntica.

### El formato «JSON Lines»: añadir entradas sin reescribir todo el archivo

Un archivo JSON clásico contiene un único objeto o array raíz: añadir una entrada obliga a releer todo el archivo, modificarlo en memoria, y luego reescribirlo entero. El formato **JSON Lines** (extensión `.jsonl`) evita este problema: cada LÍNEA del archivo es un objeto JSON completo e independiente, práctico para un archivo que crece a lo largo de la ejecución de un programa (ej. seguimiento del progreso de una tarea).

```python
with open("estados.jsonl", "a", encoding="utf-8") as f:
    # AÑADE una línea, sin tocar el resto del archivo
    f.write(json.dumps({"id": 1, "status": "ok"}, ensure_ascii=False) + "\n")
```

```python
with open("estados.jsonl", encoding="utf-8") as f:
    for linea in f:
        # cada línea se decodifica independientemente de las demás
        entrada = json.loads(linea)
        print(entrada["id"])
```

### Releer solo lo añadido desde la última lectura: `.seek()`/`.tell()`

Un archivo de log crece mientras otro proceso lo alimenta continuamente. Releerlo entero a intervalos regulares para extraer solo las líneas nuevas desperdicia tiempo en un archivo cada vez más voluminoso; recordar la posición ya leída permite releer solo lo escrito desde entonces.

```python
posicion = 0

def leer_lineas_nuevas(ruta):
    global posicion
    with open(ruta, encoding="utf-8") as f:
        f.seek(posicion)              # retoma donde se detuvo la lectura anterior
        lineas_nuevas = f.readlines()
        posicion = f.tell()           # memoriza la posición alcanzada, para la próxima llamada
    return lineas_nuevas
```

`.tell()` devuelve la posición actual del cursor de lectura (en bytes desde el inicio del archivo); `.seek(posicion)` recoloca ahí el cursor antes de leer. Al recordar `posicion` entre llamadas, cada pasada relee solo los bytes escritos desde la anterior, nunca el archivo entero.

> **Nota:** este es el mecanismo subyacente de `tail -f` en [Bash](/?c=shells&s=bash&p=redirections-et-pipes) o `Get-Content -Wait` en [PowerShell](/?c=shells&s=powershell&p=powershell): estos comandos siguen ellos mismos un archivo que crece releyendo solo su contenido añadido, nunca desde el principio.
## Descargar un archivo sin `curl` ni `wget`

[`curl`](https://curl.se) y [`wget`](https://www.gnu.org/software/wget/) son dos programas que descargan un archivo desde la [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). Una máquina **mínima** (instalada con lo estrictamente necesario) puede no tener ni uno ni otro; si tiene Python, su módulo [`urllib.request`](https://docs.python.org/3/library/urllib.request.html) basta. En la terminal, `python3 -c "<programa>"` ejecuta el texto entre comillas como un pequeño programa.

```bash
# urlretrieve(dirección, nombre) descarga la dirección y la guarda con ese nombre
# el ";" separa dos instrucciones Python escritas en la misma línea
python3 -c "import urllib.request as r; r.urlretrieve('https://example.com/', 'pagina.html')"
```

| Elemento | Función |
|---|---|
| `'https://example.com/'` | la [dirección](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) (URL) del archivo a descargar, que debe sustituir por la suya |
| `'pagina.html'` | el nombre del archivo creado en la carpeta actual (aquella en la que está la terminal); un archivo del mismo nombre se reemplaza sin aviso |
| `as r` | da al módulo un nombre más corto |

Si el servidor (la máquina que proporciona el archivo) responde que la página no existe (código 404), el comando falla con `HTTPError` y no crea ningún archivo. La documentación de Python clasifica `urlretrieve` entre las funciones heredadas de una versión antigua, que podrían retirarse algún día.

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Abrir en `"w"` un archivo que se quería completar | Su contenido se borra desde la apertura |
| Dividir un CSV con `split(",")` | Un valor entre comillas que contiene una coma queda cortado en dos |
| Calcular con un valor leído por `csv` sin convertirlo | Es una cadena: `"12" + "1"` da `"121"` |
| Confundir `.with_name()` con `/` | El último segmento de la ruta se reemplaza en lugar de añadirse uno |
| `.mkdir()` sin `exist_ok=True` | Error si la carpeta ya existe |
| `.write_text()`/`.read_text()` en un archivo voluminoso que hay que procesar línea por línea | Todo el contenido se carga en memoria |
| `shutil.rmtree(ignore_errors=True)` | Un fallo queda en silencio |
| Olvidar `newline=""` con `csv` | Los valores de varias líneas entre comillas pueden leerse mal |
| Olvidar `ensure_ascii=False` | Acentos ilegibles en el texto JSON (`json.loads()` lo relee igualmente) |
| Releer un archivo de log entero en cada pasada | Tiempo perdido a medida que crece |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Abrir un archivo con `with` | Se cierra incluso tras un error |
| `carpeta.mkdir(parents=True, exist_ok=True)` (o `ruta_archivo.parent.mkdir(...)`) antes de escribir | Reemplaza un `if not carpeta.exists(): ...` |
| Comprobar `carpeta.exists()` tras `rmtree(ignore_errors=True)` | No suponer el éxito |
| `DictReader`/`DictWriter` en lugar de un acceso por índice cuando el CSV tiene encabezados | Legible e insensible al orden de las columnas |
| JSON Lines para un archivo de estado que crece, JSON clásico para un objeto fijo | Se añade sin reescribirlo todo |
| Memorizar la posición (`.tell()`) y volver a ella (`.seek()`) | Solo se relee el contenido añadido |

## Lo que hay que recordar

| | |
|---|---|
| **Para recordar** | `pathlib.Path` representa una ruta como un objeto manipulable (`/` para construir, `.stem`/`.suffix`/`.with_name()` para descomponer, `.open()` equivalente a `open()`, `.mkdir()` para crear una carpeta). `open()` lee (`"r"`), borra o crea (`"w"`), añade (`"a"`). `shutil.rmtree()` elimina una carpeta no vacía, lo que `Path.rmdir()` rechaza. `csv.DictReader` lee un CSV en dicts nombrados por encabezado, `csv.reader` en listas posicionales; los valores son cadenas. `json.dumps`/`loads` convierten objeto Python y texto JSON en ambos sentidos; el formato JSON Lines (una línea = un objeto) permite añadir entradas sin reescribir todo el archivo. `.seek()`/`.tell()` permiten releer solo lo que un archivo en crecimiento recibió desde la última lectura. |
| **Herramientas utilizables** | `Path()`, `open()`, `with`, `.exists()`/`.is_file()`/`.is_dir()`/`.open()`/`.mkdir()`/`.unlink()`, `.write_text()`/`.read_text()`, `.with_name()`/`.with_suffix()`, `shutil.rmtree()`/`.copy()`/`.move()`, `csv.reader`/`DictReader`/`writer`/`DictWriter`, `json.dumps`/`loads`/`dump`/`load`, `.seek()`/`.tell()`, `urllib.request.urlretrieve()`. |
