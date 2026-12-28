---
order: 17
---

# Subprocesos y redirección de los flujos estándar

Un programa Python puede lanzar OTRO programa (módulo `subprocess`) y cambiar el destino de su propia salida (`sys.stdout`/`sys.stderr`). Un **[proceso](/?c=langages&s=bash&p=gestion-des-processus)** es un programa en ejecución; el que un proceso lanza es su **subproceso**, o **hijo**, y él mismo es su **padre**.

Cada proceso dispone de tres **flujos estándar**, canales por los que el texto entra y sale:

| Flujo | Nombre en Python | Función | Por defecto |
|---|---|---|---|
| Entrada estándar | `sys.stdin` | Lo que el programa lee | El teclado |
| Salida estándar | `sys.stdout` | Lo que el programa muestra (`print`) | La pantalla |
| Salida de error | `sys.stderr` | Los mensajes de error | La pantalla |

## Lanzar un programa externo: `subprocess`

[`subprocess.run()`](https://docs.python.org/3/library/subprocess.html) lanza un programa y espera a que termine: la llamada es **bloqueante**. El ejemplo usa `ls -la`, el comando de Linux y macOS que lista una carpeta.

```python
import subprocess  # el módulo que lanza otros programas

# capture_output: recoge la salida; text: la da como texto, no como bytes
resultado = subprocess.run(["ls", "-la"], capture_output=True, text=True)  # BLOQUEANTE
print(resultado.returncode)  # código de salida: 0 = éxito, otro valor = fallo
print(resultado.stdout)      # lo que el programa mostró
```

`subprocess.Popen()` lanza el programa y devuelve el control inmediatamente (**no bloqueante**):

```python
import subprocess  # el módulo que lanza otros programas

proceso = subprocess.Popen(["ls", "-la"])  # arranca sin esperar
# ... hacer otra cosa mientras "proceso" se ejecuta ...
proceso.poll()  # None si sigue en curso, si no el código de salida
proceso.wait()  # espera a que termine
```

| Función | ¿Espera a que termine? | Uso |
|---|---|---|
| `subprocess.run()` | Sí | El caso habitual: un programa y luego lo siguiente |
| `subprocess.Popen()` | No | Lanzar VARIOS programas sin esperar a cada uno |

> **Trampa:** un hijo terminado cuyo padre no ha leído el código de salida queda como **zombi**: ya no se ejecuta, pero su entrada permanece en la lista de [procesos](/?c=langages&s=c&p=processus) del sistema mientras viva el padre. Llamar a `.wait()` (o a `.poll()` tras el final) lo libera.

### La lista: un elemento por palabra

Cuando se pasa una lista, cada elemento se convierte en una palabra que recibe el programa lanzado. Un script Python las encuentra en su [`sys.argv`](/?c=langages&s=python&p=cli-avec-argparse), sin el nombre del intérprete (`python3`).

```python
# servidor.py
import sys  # da acceso a las palabras recibidas

print(sys.argv)  # muestra la lista de las palabras recibidas
```

Una bandera (`--port`) y su valor son dos palabras, por tanto dos elementos:

```python
import subprocess  # el módulo que lanza otros programas

# muestra: ['servidor.py', '--port', '8001']
subprocess.run(["python3", "servidor.py", "--port", "8001"])
# muestra: ['servidor.py', '--port 8001'] (una sola palabra, espacio incluido)
subprocess.run(["python3", "servidor.py", "--port 8001"])
# str() convierte un número en texto
subprocess.run(["python3", "servidor.py", "--port", str(8002)])
```

| Lo que se pone en la lista | Efecto |
|---|---|
| `"--port", "8001"` | Dos palabras: correcto |
| `"--port 8001"` | Una sola palabra: un script que usa `argparse` con `--port` responde `unrecognized arguments: --port 8001` |
| `8001` (un número) | `TypeError: expected str, bytes or os.PathLike object, not int` |

Para dar un valor distinto a cada hijo, se escribe una lista por hijo (8001 para uno, 8002 para el otro).

### La cadena de comando y `shell=True`

Un **[shell](/?c=langages&s=bash&p=architecture-dun-shell)** es el programa que interpreta los comandos escritos en una terminal. Con `shell=True`, `subprocess` entrega una cadena a un shell (en Linux, `/bin/sh`), y es el shell, no Python, quien la divide en palabras.

```python
import subprocess  # el módulo que lanza otros programas

# el shell divide: ['servidor.py', '--port', '8001']
subprocess.run("python3 servidor.py --port 8001", shell=True)
# sin shell=True, la cadena ENTERA se busca como nombre de un programa:
# FileNotFoundError
subprocess.run("python3 servidor.py --port 8001")
```

Un nombre de archivo que contiene un espacio muestra la diferencia:

```python
import subprocess  # el módulo que lanza otros programas

# el shell corta en dos: python3 no encuentra el archivo "mi"
subprocess.run("python3 mi servidor.py", shell=True)
# la lista conserva el nombre entero: se lanza el archivo "mi servidor.py"
subprocess.run(["python3", "mi servidor.py"])
```

| Forma | Ventaja | Inconveniente |
|---|---|---|
| Lista | Cada valor sigue siendo una sola palabra | Más larga de escribir |
| Cadena con `shell=True` | Corta; [tuberías y redirecciones](/?c=langages&s=bash&p=redirections-et-pipes) del shell | División por el shell, posible inyección |

Una **tubería** (`|`) envía la salida de un programa a la entrada de otro; una **redirección** (`>`) la envía a un archivo. La **[inyección de comandos](/?c=securite&s=cybersecurite&p=injections-au-dela-du-sql)** ocurre cuando un valor venido del exterior, colocado en la cadena, se ejecuta como un comando: con `"echo " + valor` y el valor `a; echo INYECTADO`, el shell lanza dos comandos.

## `sys.executable`: la ruta del intérprete en curso

`sys.executable` contiene la ruta completa del **intérprete**, el programa que ejecuta el código Python en curso.

```python
import subprocess  # el módulo que lanza otros programas
import sys         # proporciona sys.executable

print(sys.executable)  # ej. /usr/bin/python3 o C:\...\python.exe
# relanza un script con el MISMO intérprete ("otro_script.py": su archivo)
subprocess.run([sys.executable, "otro_script.py"])
```

> **Buena práctica:** usar `sys.executable` en lugar de `"python"` escrito fijo: ese nombre puede designar otra instalación (versión equivocada, [entorno virtual](/?c=langages&s=python&p=modules-et-environnements) equivocado) según la máquina.

## Redirigir `sys.stdout`/`sys.stderr`: el patrón «Tee»

**Tee** designa aquí la duplicación de un flujo hacia dos destinos, como el comando Unix [`tee`](/?c=langages&s=bash&p=redirections-et-pipes) (o [su equivalente en PowerShell](/?c=langages&s=powershell&p=redirections-et-pipes)). En Python, se reemplaza `sys.stderr` por un objeto de una [clase](/?c=langages&s=python&p=poo) que escribe en dos sitios.

```python
import sys  # proporciona sys.stderr

class FlujoDoble:  # duplica cada escritura hacia dos destinos
    def __init__(self, original, archivo_log):  # llamada al crear el objeto
        self.original = original        # el flujo de partida (la pantalla)
        self.archivo_log = archivo_log  # el archivo de registro

    def write(self, texto):  # llamada por print para escribir
        self.original.write(texto)      # sigue escribiendo en pantalla
        self.archivo_log.write(texto)   # Y en el archivo

    def flush(self):  # vacía los búferes (el texto pendiente de escribir)
        self.original.flush()
        self.archivo_log.flush()

# abre el registro en modo añadir ("a"); with lo cierra al final del bloque
with open("ejecucion.log", "a", encoding="utf-8") as log:
    flujo_doble = FlujoDoble(sys.stderr, log)  # construye el doble
    sys.stderr = flujo_doble  # reemplaza el flujo de error
    try:  # finally se ejecuta aunque el bloque falle
        print("Error", file=sys.stderr)  # en pantalla Y en ejecucion.log
    finally:
        sys.stderr = flujo_doble.original  # restaura el flujo original
```

`sys.stdout`/`sys.stderr` son simples objetos, reemplazables: un objeto que ofrezca `.write()` y `.flush()` intercepta todos los `print(..., file=sys.stderr)` del programa (y `print()` solo para `sys.stdout`).

> **Trampa:** el reemplazo vale para TODO el programa, código de bibliotecas incluido. Restaurar el objeto original evita que persista, por ejemplo cuando otro archivo importa este.
>
> **Trampa:** un subproceso no usa este objeto Python: lo que muestra no llega al registro. Y `subprocess.run(..., stderr=sys.stderr)` falla con `AttributeError`, porque `FlujoDoble` no tiene el método `fileno()` que da al sistema el número del flujo. Para registrar a un hijo, capturar su salida (`capture_output=True`) y luego escribirla.

## Lanzar varios programas en paralelo, con un presupuesto de tiempo

Para cronometrar un programa externo en muchos casos (un banco de medidas), vuelven dos necesidades: **detener** un caso que supera su presupuesto, y **lanzar varios a la vez**. Un **hilo** (*thread*) es un hilo de ejecución dentro de un programa: varios hilos avanzan a la vez.

| Necesidad | Herramienta |
|---|---|
| Detener un programa demasiado largo | `subprocess.run(..., timeout=segundos)`: pasado ese tiempo, el programa se mata y se lanza la excepción `subprocess.TimeoutExpired` |
| Lanzar varios programas a la vez | [`concurrent.futures.ThreadPoolExecutor`](https://docs.python.org/3/library/concurrent.futures.html): un grupo de hilos que ejecutan cada uno una función |
| Cronometrar | `time.perf_counter()`, un reloj que nunca retrocede |

Aquí bastan **hilos**, aunque Python solo ejecuta un hilo de código Python a la vez (el [GIL](https://docs.python.org/3/glossary.html#term-global-interpreter-lock), cerrojo global del intérprete): mientras el programa externo se ejecuta, el hilo solo espera, y la espera no ocupa el GIL. Para un cálculo hecho en el propio Python, harían falta procesos (ver [El paralelismo](/?c=qualite-performance-et-outils&s=performance&p=parallelisme)).

```python
import subprocess  # lanza los programas
import time        # cronometra
from concurrent.futures import ThreadPoolExecutor  # el grupo de hilos

def lanzar(duracion):
    """Lanza `sleep duracion` con 1 s de presupuesto; devuelve (duración, tiempo, estado)."""
    inicio = time.perf_counter()  # hora de salida
    try:  # intenta el lanzamiento
        # sleep espera `duracion` segundos; check=True: excepción si el código no es 0
        subprocess.run(["sleep", str(duracion)], timeout=1, check=True)
        estado = "OK"
    except subprocess.TimeoutExpired:  # presupuesto superado
        estado = "DEMASIADO LARGO"  # sleep se mató al cabo de un segundo
    return duracion, time.perf_counter() - inicio, estado

inicio = time.perf_counter()  # salida del conjunto
with ThreadPoolExecutor(max_workers=4) as pool:  # 4 hilos como máximo
    # map llama a lanzar una vez por cada valor de la lista
    for duracion, tiempo, estado in pool.map(lanzar, [0.5, 2, 0.2, 0.8]):
        print(f"sleep {duracion}: {tiempo:.1f} s {estado}")  # .1f: un decimal
print(f"total: {time.perf_counter() - inicio:.1f} s")  # duración total
```

Salida medida: los cuatro comandos se ejecutan a la vez, el total vale 1,0 s y `pool.map` devuelve los resultados **en el orden de las entradas**, sea cual sea el orden en que terminan los comandos:

```
sleep 0.5: 0.5 s OK
sleep 2: 1.0 s DEMASIADO LARGO
sleep 0.2: 0.2 s OK
sleep 0.8: 0.8 s OK
total: 1.0 s
```

> **Trampa:** si se supera el tiempo, `subprocess.run` solo mata el programa lanzado, **no los procesos que ese programa creó a su vez**. Para un programa que lanza subprocesos, hay que agruparlos (`start_new_session=True` con `subprocess.Popen`) y matar todo el grupo (`os.killpg`). Del lado de C, ver [los procesos huérfanos](/?c=langages&s=c&p=processus#cuando-el-padre-muere-antes-que-sus-hijos-los-procesos-huerfanos).

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| `Popen()` nunca esperado | Un hijo terminado queda zombi mientras viva el padre | Llamar a `.wait()` |
| Bandera y valor en un mismo elemento | El programa recibe una sola palabra | Un elemento por palabra |
| Número en la lista | `TypeError` | `str()` |
| Cadena de comando sin `shell=True` | `FileNotFoundError` | Pasar una lista |
| `shell=True` con un valor externo | Inyección de comandos; espacios que cortan los nombres | Pasar una lista |
| `sys.stderr` reemplazado sin restaurarlo | Todo el código ejecutado después se ve afectado | Restaurar con `try`/`finally` |
| Tee y subprocesos | La salida del hijo falta en el registro | Capturar y luego escribir |
| `timeout` en un programa que lanza otros | Los nietos sobreviven | Agrupar y luego `os.killpg` |

## Buenas prácticas

- Pasar los comandos en forma de lista.
- Usar `sys.executable` en lugar de `"python"` para relanzar un script.
- Restaurar `sys.stdout`/`sys.stderr` tras un Tee.
- Dar un `timeout` a un programa que corre el riesgo de no terminar.

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| `subprocess.run()` | Lanza y espera; `.returncode`, `.stdout` |
| `subprocess.Popen()` | Lanza sin esperar; `.poll()`, `.wait()` |
| Lista o cadena | Lista: un elemento por palabra; cadena: dividida por el shell con `shell=True` |
| `sys.executable` | Ruta del intérprete en curso |
| Patrón Tee | Un objeto `write()`/`flush()` asignado a `sys.stdout`/`sys.stderr` |
| Presupuesto y paralelismo | `timeout`, `subprocess.TimeoutExpired`, `ThreadPoolExecutor` |
