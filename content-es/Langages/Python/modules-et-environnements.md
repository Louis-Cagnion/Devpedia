---
order: 13
---

# Módulos, pip y entornos virtuales

Un proyecto Python rara vez se queda mucho tiempo en un solo archivo: este capítulo cubre cómo organizar código en varios archivos (módulos), instalar bibliotecas externas (`pip`), y aislar las dependencias de un proyecto a otro (entornos virtuales).

## Importar un módulo

```python
# archivo calculos.py
def suma(a, b):
    return a + b
```

```python
# archivo main.py
import calculos

print(calculos.suma(2, 3))   # 5, acceso vía el nombre del módulo

from calculos import suma     # importa directamente la función, sin prefijo
print(suma(2, 3))

import calculos as c          # renombra el módulo importado
print(c.suma(2, 3))
```

### `from ... import` carga igualmente todo el módulo

Un **módulo** es un archivo de código Python (o un componente incluido con Python, como `math`, las funciones matemáticas) del que se pueden importar los nombres. `from math import sqrt` ejecuta el módulo entero; solo cambia la lista de nombres añadidos al archivo. El diccionario `sys.modules` (del módulo `sys`, que da acceso a los ajustes del Python en ejecución) lista los módulos ya cargados:

```python
import sys

print("math" in sys.modules)   # False: math aún no está cargado
from math import sqrt          # carga math, pero solo añade el nombre sqrt

print("math" in sys.modules)   # True: el módulo entero está en memoria
print(math.floor(2.5))         # NameError: el nombre math no existe en este archivo
```

### Un nombre importado y luego redefinido

`from math import sqrt` y `def sqrt(...)` hacen lo mismo: asocian un valor al nombre `sqrt` del archivo. El archivo se ejecuta de arriba abajo y un nombre solo designa un valor a la vez: gana la última instrucción ejecutada.

```python
from math import sqrt


def sqrt(x):                 # el nombre sqrt designa ahora esta función
    return "mi función"


print(sqrt(16))              # mi función
print(sqrt)                  # <function sqrt at 0x...>: la función del archivo
```

En el orden inverso, la que queda es la función de `math`:

```python
def sqrt(x):
    return "mi función"


from math import sqrt        # el import viene después: reemplaza la función

print(sqrt(16))              # 4.0: la raíz cuadrada de math
print(sqrt)                  # <built-in function sqrt>: la función de math
```

`print(sqrt)` muestra lo que designa el nombre: `built-in` señala una función integrada en el intérprete (el programa que ejecuta Python); `0x...` es su dirección en memoria, que puede cambiar de una ejecución a otra.

Python no emite ni error ni advertencia, a diferencia del [C compilado](/?c=langages&s=c&p=compilation), donde dos definiciones de `f` en un mismo archivo dan `error: redefinition of 'f'`. Se puede por tanto reemplazar una función importada sin verlo.

Una **herramienta de control del código** (un programa que relee el código sin ejecutarlo) lo detecta. Con `pyflakes` (que se instala con `pip`, presentado más abajo), sobre el primer ejemplo guardado en `main.py`:

```bash
python -m pyflakes main.py   # main.py:4:1: redefinition of unused 'sqrt' from line 1
```

No señala nada si el primer `sqrt` se ha usado antes de ser reemplazado.

### `from math import *`

El asterisco añade al archivo todos los nombres públicos del módulo (por defecto, los que no empiezan por `_`), utilizables sin prefijo. Puede sobrescribir un nombre existente sin que la línea de import lo muestre:

```python
print(pow(2, 3))     # 8: la función pow que proporciona Python
from math import *   # añade sqrt, floor... y otro pow

print(sqrt(16))      # 4.0
print(pow(2, 3))     # 8.0: ahora es math.pow, que devuelve un número decimal
```

## Dónde busca `import` un módulo: `sys.path`

`import` recibe un **nombre de módulo**, no una ruta: `import herramientas/calculos` es un `SyntaxError`. Python busca ese nombre en las carpetas de la lista `sys.path`, en orden (salvo un módulo ya cargado o integrado en el intérprete, como `sys`). Con `python main.py`, la primera de esas carpetas es la de `main.py`.

### Cargar un módulo por la ruta de su archivo

El módulo `importlib.util` carga un archivo situado fuera de `sys.path`, aquí `herramientas/calculos.py`, que contiene la función `suma`:

```python
import importlib.util
import sys

# describe el módulo a cargar: el nombre que se le da y luego su archivo
spec = importlib.util.spec_from_file_location("calculos", "herramientas/calculos.py")
calculos = importlib.util.module_from_spec(spec)   # crea el módulo, aún vacío
sys.modules["calculos"] = calculos                 # lo registra entre los módulos cargados
spec.loader.exec_module(calculos)                  # ejecuta el archivo en ese módulo

print(calculos.suma(2, 3))                         # 5
```

La ruta `herramientas/calculos.py` es relativa: parte de la carpeta desde la que se lanza el comando.

## `if __name__ == "__main__":`

Cada archivo Python tiene una variable especial `__name__`: vale `"__main__"` únicamente si el archivo se **ejecuta directamente**, y el nombre del módulo si se **importa** desde otro archivo.

```python
# calculos.py
def suma(a, b):
    return a + b

if __name__ == "__main__":
    # se ejecuta SOLO si se lanza "python calculos.py" directamente
    print("Prueba rápida:", suma(2, 3))
```

> **Nota:** este resguardo permite que un archivo sirva a la vez de módulo reutilizable (importado sin ejecutar nada inesperado) y de script autónomo (probable directamente), sin que ambos usos interfieran.

## `pip`: instalar bibliotecas externas

```bash
pip install requests          # instala una biblioteca
pip install requests==2.31.0  # instala una versión precisa
pip uninstall requests        # desinstala
pip list                      # lista las bibliotecas instaladas
```

Un **paquete** es una biblioteca tal como `pip` la descarga y la instala. `pip` la guarda en la carpeta `site-packages` del Python al que pertenece, que no es forzosamente el que lanza el comando `python`. Para saberlo:

```bash
python3 -m pip --version   # pip X from /ruta/.../site-packages/pip (python 3.x)
```

Escribir `python -m pip install requests` (o `python3 -m pip`) garantiza que el paquete va al Python nombrado al principio del comando.

> **Trampa:** `pip` instala el nombre escrito, tal cual: una errata puede instalar un paquete imitador, con un nombre parecido al de un paquete conocido (ver [El typosquatting de paquetes](/?c=securite&s=cybersecurite&p=securite-des-dependances#el-typosquatting-de-paquetes)).

## `requirements.txt`: fijar las dependencias de un proyecto

```text
requests==2.31.0
numpy==1.26.0
```

```bash
pip freeze > requirements.txt    # genera este archivo desde el entorno actual
pip install -r requirements.txt  # reinstala exactamente las mismas versiones en otro lugar
```

## Los entornos virtuales

Sin aislamiento, `pip install` instala las bibliotecas **globalmente** en la máquina: dos proyectos que necesitan versiones diferentes de una misma biblioteca entran entonces en conflicto. Un **entorno virtual** crea una instalación Python aislada, propia de un proyecto:

```bashpython -m venv .venv             # crea un entorno virtual en la carpeta .venv

source .venv/bin/activate        # activa el entorno (Linux/macOS)
# Windows, en lugar de la línea anterior: .venv\Scripts\activate

pip install requests             # instala ÚNICAMENTE en este entorno

deactivate                       # sale del entorno virtual
```

En Windows, en [PowerShell](/?c=langages&s=powershell&p=variables-denvironnement) (un programa en el que se escriben comandos), el script de activación se escribe:

```powershell
.venv\Scripts\Activate.ps1   # activa el entorno
```

> **Nota:** una vez activado, `pip install` y `python` apuntan a los ejecutables **del entorno virtual**, no a los instalados globalmente en el sistema: esto es lo que garantiza el aislamiento. La carpeta `.venv/` nunca debe versionarse con [Git](/?c=git&p=git) (ver [El archivo .gitignore](/?c=git&p=gitignore)): se regenera por completo a partir de `requirements.txt`.

### Por qué un entorno por proyecto

Sin entorno virtual, `pip install` guarda el paquete en un `site-packages` de la máquina (el del Python o el del usuario), común a todos los proyectos. Esa carpeta solo conserva una versión de un paquete: si el proyecto A exige la versión 1 y el proyecto B la versión 2, instalar una reemplaza la otra. `pip list` muestra la diferencia:

```bash
python3 -m pip list          # fuera del entorno: los paquetes del Python de la máquina
source .venv/bin/activate    # activa un entorno recién creado
pip list                     # solo pip
deactivate                   # sale del entorno
```

> **Nota:** algunas distribuciones Linux (versiones de Linux, como Ubuntu) rechazan `pip install` fuera de un entorno virtual, con el error `externally-managed-environment`: en ellas el Python de la máquina está reservado al sistema.

### Qué contiene la carpeta `.venv`

| Contenido | Windows | Linux |
|---|---|---|
| Los programas del entorno (Python, `pip`, activación) | `Scripts`: `python.exe`, `pip.exe`, `Activate.ps1` | `bin`: `python`, `pip`, `activate` |
| Los paquetes instalados (solo `pip` al principio) | `Lib\site-packages` | `lib/pythonX.Y/site-packages` (`X.Y`: versión de Python) |
| La configuración, incluida la línea `home` | `pyvenv.cfg` | `pyvenv.cfg` |

La línea `home` de `pyvenv.cfg` indica la carpeta del Python de la máquina que sirvió para crear el entorno. En Linux, `bin/python` es un enlace simbólico (un archivo que remite a otro) que lleva a ese Python.

### Qué hace la activación

[`PATH`](/?c=langages&s=bash&p=variables-denvironnement#path-como-encuentra-el-shell-un-comando) es la lista de carpetas en las que el shell (el programa que lee los comandos escritos) busca un comando. La activación coloca `bin` (o `Scripts`) **al principio** de `PATH`: el shell toma el primer `python` que encuentra, es decir, el del entorno. `deactivate` retira esa carpeta. Para comprobarlo en Linux (`command -v` muestra la ruta del programa que se lanzaría):

```bash
command -v python          # antes: el Python de la máquina, ej. /usr/bin/python
source .venv/bin/activate  # activa el entorno
command -v python          # después: .../.venv/bin/python
deactivate                 # sale del entorno
command -v python          # de nuevo el de la máquina
```

En Windows PowerShell, la misma comprobación se escribe:

```powershell
(Get-Command python).Source   # ruta del python.exe que se lanzaría
```

### Por qué `.venv` no se copia

Un entorno virtual contiene rutas propias de la máquina y de su ubicación:

- **Windows**: la línea `home` de `pyvenv.cfg` designa el Python de la máquina. Un `.venv` copiado al que le falte esa ruta no arranca: probado con Python 3.14.10, `did not find executable at '…\python.exe'`, código de salida (el número que un programa devuelve al terminar) 103.
- **Linux**: los scripts `activate` y `pip` contienen la ruta completa de la carpeta de origen. Activar una copia hecha en la misma máquina sigue lanzando por tanto el Python del original.

En su lugar se versiona `requirements.txt`, se vuelve a crear el entorno y se lanza `pip install -r requirements.txt`. `pip freeze` no inscribe en él al propio `pip`.

## `os.environ`: las variables de entorno del proceso

> **Nota:** no confundir con el entorno virtual visto justo arriba: este aísla las **bibliotecas** instaladas, mientras que `os.environ` da acceso a las **variables de entorno** del sistema (pares clave/valor definidos fuera de Python, ej. `PATH`, una clave de API secreta...) -- dos nociones distintas que solo comparten la palabra "entorno".

`os.environ` se comporta como un [diccionario](/?c=langages-de-programmation&s=python&p=dictionnaires-et-ensembles): lectura, escritura y eliminación siguen exactamente las mismas reglas.

```python
import os

os.environ["RUTA_CONFIG"]                     # lanza un KeyError si la variable no existe
os.environ.get("RUTA_CONFIG")                 # None si está ausente, sin error
os.environ.get("RUTA_CONFIG", "/etc/config")  # valor por defecto si está ausente

os.environ["NUEVA_VAR"] = "valor"  # crea o modifica una variable
os.environ.pop("NUEVA_VAR", None)  # elimina sin error si ya está ausente (a diferencia de del)
```

> **Trampa:** modificar `os.environ` solo cambia el proceso Python actual, y los procesos hijos lanzados **después** (vía [subprocess](/?c=langages-de-programmation&s=python&p=sous-processus-et-flux-standard)), que heredan una copia del entorno en el momento de su creación -- nunca la shell que lanzó el script, ni el resto del sistema. Cerrar el script y volver a abrir una terminal nunca mostrará por tanto una variable añadida mediante `os.environ[...] = ...`.

> **Trampa:** el valor por defecto de `os.environ.get(clave, defecto)` solo se aplica si la clave está ausente, nunca si su valor es una cadena vacía. Una variable declarada por error con un valor vacío (ej. en la configuración de una herramienta externa, un secreto faltante) sigue estando presente para `os.environ.get`, que entonces devuelve `""`, no el valor por defecto:
>
> ```python
> os.environ["UMBRAL"] = ""
> os.environ.get("UMBRAL", "50")  # -> "", NO "50": la clave existe, aunque vacia
> int(os.environ.get("UMBRAL", "50"))  # ValueError: invalid literal for int() with base 10: ''
> ```
>
> **Buena práctica:** ante una variable que puede declararse vacía en vez de ausente, usar `os.environ.get(clave) or defecto` (el operador `or` recurre a `defecto` para cualquier valor "falso" en Python, incluida una cadena vacía), no `os.environ.get(clave, defecto)` solo.

## Organizar un proyecto en paquete

```text
mi_proyecto/
├── mi_paquete/
│   ├── __init__.py     # hace la carpeta importable como un paquete
│   ├── calculos.py
│   └── utils.py
└── main.py
```

```python
from mi_paquete import calculos
from mi_paquete.utils import una_funcion
```

Un simple archivo `__init__.py` (aunque esté vacío) basta para convertir una carpeta en un **paquete** importable, que agrupa varios módulos bajo un mismo espacio de nombres.

> **Nota:** desde Python 3.3, `__init__.py` ya no es obligatorio para que una carpeta sea importable: sin él, Python la trata como un **namespace package** ([PEP 420](https://peps.python.org/pep-0420/)). La diferencia es visible en la práctica: en un paquete clásico (con `__init__.py`), `mi_paquete.__file__` apunta a ese archivo; en un namespace package, `__file__` vale `None` y `__path__` se convierte en un objeto especial en lugar de una simple lista. Una carpeta sin `__init__.py` sigue siendo importable, pero no se comporta exactamente como un paquete clásico para todo el código que inspecciona estos atributos.

## `pyproject.toml`: el packaging moderno

`requirements.txt` fija versiones, pero no describe el proyecto en sí (su nombre, cómo instalarlo, sus metadatos): `pyproject.toml` centraliza esta descripción en un formato estándar, reconocido por las herramientas de packaging modernas (`setuptools`, `poetry`...):

```toml
[project]
name = "mi-proyecto"
version = "0.1.0"
dependencies = ["requests==2.31.0"]

[tool.setuptools.packages.find]
where = ["."]
```

`[tool.setuptools.packages.find]` detecta por defecto los paquetes clásicos (con `__init__.py`) y también los namespace packages (carpetas sin `__init__.py`); la línea `namespaces = false` limita la búsqueda a los paquetes clásicos. La función `find_namespace_packages` se usa en el antiguo archivo de configuración `setup.py`, donde `find_packages` ignora las carpetas sin `__init__.py`.

```bash
pip install -e .   # instalación "editable"
```

La instalación **editable** (`pip install -e .`) instala el proyecto sin copiar sus archivos al entorno virtual: en su lugar crea un archivo `.pth` que apunta a la carpeta fuente. Modificar el código fuente surte efecto inmediatamente, sin reinstalación, lo que hace que este comando sea indispensable en desarrollo activo de una biblioteca.

## El Python "portable" (*embeddable*) y el archivo `._pth`

Una instalación Python clásica añade automáticamente la carpeta del script lanzado a `sys.path` (la lista de carpetas donde `import` busca un módulo). El **Python embebido** (distribución ZIP mínima de [python.org](https://docs.python.org/3/using/windows.html#the-embeddable-package), sin necesitar derechos de administrador, usada por ejemplo para distribuir una herramienta sin depender de una instalación del sistema) funciona de forma diferente:

```text
python-3.12.0-embed-amd64/
├── python.exe
├── python312.zip     # la biblioteca estándar, comprimida
├── python312._pth    # la lista CONGELADA de carpetas de sys.path
└── mi_script.py
```

```text
# python312._pth
python312.zip
.
#import site          # comentado: site-packages desactivado, instalación más ligera
```

El archivo `._pth` **congela** por completo `sys.path` a esta lista: a diferencia de una instalación clásica, la carpeta del script lanzado NO se añade automáticamente.

```python
# mi_script.py, ubicado en la misma carpeta
import sys
sys.path.insert(0, ".")  # sin esto, un paquete vecino no listado en ._pth queda ilocalizable

import mi_paquete
```

> **Trampa:** un proyecto que funciona sin problema con una instalación Python clásica puede fallar con `ModuleNotFoundError` una vez desplegado en un Python embebido, por falta de este `sys.path.insert(0, ...)` manual antes de importar cualquier paquete vecino.
## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Instalar bibliotecas globalmente | Conflictos de versiones entre proyectos | Un entorno virtual por proyecto |
| Redefinir un nombre importado, o importar un nombre ya definido | Gana la última instrucción ejecutada, sin error | Elegir otro nombre; controlar con `pyflakes` |
| `from module import *` | Se pueden sobrescribir nombres existentes | Importar los nombres deseados, o el módulo |
| Errata en `pip install` | Se puede instalar un paquete imitador | Copiar el nombre desde la documentación |
| Copiar una carpeta `.venv` | Depende de las rutas de origen | Volver a crearla a partir de `requirements.txt` |
| Creer que modificar `os.environ` alcanza a la shell padre o al sistema | Solo lo ven el proceso actual y sus futuros hijos | Definir la variable fuera de Python si debe durar |
| `os.environ.get(clave, defecto)` con un valor vacío | Se devuelve la cadena vacía: el valor por defecto solo se aplica si la clave está ausente | `os.environ.get(clave) or defecto` |
| Python embebido: paquete vecino fuera de `._pth` | `ModuleNotFoundError` | `sys.path.insert(0, ...)` antes del import |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Un entorno virtual por proyecto | Cada proyecto tiene sus propias versiones |
| Versionar `requirements.txt`, nunca `.venv/` | El entorno se vuelve a crear a partir del archivo |
| `python -m pip install` | El Python de destino se nombra en el comando |
| `pip install -e .` en desarrollo activo de una biblioteca | Los cambios del código surten efecto sin reinstalar |

## Lo que hay que recordar

| | |
|---|---|
| **Para recordar** | `import` carga un módulo, buscado por su nombre en `sys.path`; `from ... import` carga también el módulo entero. Un nombre solo designa un valor a la vez: gana la última instrucción ejecutada. `if __name__ == "__main__":` distingue ejecución directa e import. `pip` instala bibliotecas, un entorno virtual aísla las dependencias de un proyecto: no confundir con `os.environ`, que da acceso a las variables de entorno del sistema. Activar un entorno coloca sus programas al principio de `PATH`. `pyproject.toml` describe el proyecto en sí, más allá de las versiones fijadas por `requirements.txt`. |
| **Herramientas utilizables** | `pip install`/`freeze`/`list`, `requirements.txt`, `python -m venv`, `importlib.util`, `pyflakes`, `os.environ` (lectura/escritura/eliminación como un dict), `__init__.py` para un paquete clásico, `pyproject.toml` y `pip install -e .` para el packaging moderno. |
