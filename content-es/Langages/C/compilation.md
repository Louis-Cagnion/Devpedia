---
order: 11
---

# El proceso de compilación

A diferencia de [PHP](/?c=langages-de-programmation&s=php&p=php) o [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), que se interpretan directamente en la ejecución, un programa en C debe **traducirse a código máquina** antes de poder ejecutarse. Esta traducción se desarrolla en cuatro etapas distintas, generalmente invisibles detrás de un único comando ([`gcc`](https://gcc.gnu.org) `main.c -o programa`), pero que conviene saber distinguir para comprender ciertos errores.

## Las cuatro etapas

```text
main.c --[1. preprocesador]--> main.i --[2. compilación]--> main.s --[3. ensamblado]--> main.o --[4. enlazado]--> programa
```

### 1. El preprocesador

Procesa todo lo que empieza por `#` **antes** de que el compilador vea el código: sustituye los `#include` por el contenido real del archivo incluido, sustituye las macros `#define` y resuelve los `#ifdef`/`#ifndef`. El resultado es un único archivo fuente, "aplanado", sin ninguna directiva `#`.

```bash
gcc -E main.c -o main.i
```

### 2. La compilación propiamente dicha

Traduce el código fuente (C) a **ensamblador**, un lenguaje aún legible por un humano pero muy cercano a las instrucciones del procesador.

```bash
gcc -S main.i -o main.s
```

### 3. El ensamblado

Traduce el ensamblador a **código máquina binario**, agrupado en un archivo objeto (`.o`). Este archivo ya contiene instrucciones ejecutables, pero todavía no es un programa completo: las llamadas a funciones externas (como `printf`) aún no están resueltas.

```bash
gcc -c main.s -o main.o
```

### 4. El enlazado (*linking*)

Une uno o varios archivos `.o` entre sí, y resuelve las referencias a funciones definidas en otro lugar (en otros archivos `.o`, o en [bibliotecas](/?c=langages-de-programmation&s=c&p=bibliotheques)) para producir un ejecutable final completo.

```bash
gcc main.o -o programa
```

## Por qué separar compilación y enlazado

Un proyecto con varios archivos fuente puede compilar cada `.c` en `.o` de forma independiente, y luego enlazar (*link*) solo los archivos que hayan cambiado: más rápido que una recompilación completa a cada modificación. Es exactamente lo que automatiza un [**Makefile**](/?c=langages-de-programmation&s=c&p=makefiles):

```bash
gcc -c archivo1.c -o archivo1.o
gcc -c archivo2.c -o archivo2.o
gcc archivo1.o archivo2.o -o programa
```

### Varios fuentes en un comando `-c`

`gcc -c` acepta varios `.c` a la vez y escribe un `.o` por fuente en la carpeta actual. La opción `-o`, que solo nombra un archivo de salida, se rechaza entonces.

```bash
gcc -c archivo1.c archivo2.c            # escribe archivo1.o y archivo2.o
gcc -c archivo1.c archivo2.c -o x.o     # rechazado: un solo nombre para dos archivos objeto
```

```text
gcc: fatal error: cannot specify '-o' with '-c', '-S' or '-E' with multiple files
```

Para guardar los `.o` en una carpeta, se escribe un comando por fuente con `-o`, o se compila todo de una vez y después se mueven los `.o`. En ambos casos la carpeta debe existir antes: `gcc` no la crea.

```bash
mkdir -p obj                            # crea la carpeta (sin error si ya existe)
gcc -c archivo1.c -o obj/archivo1.o     # un comando por fuente
gcc -c archivo2.c -o obj/archivo2.o
```

## Elegir el compilador y la norma: `cc`, `CC`, `-std`

`gcc` y [Clang](https://clang.llvm.org) (comando `clang`) son dos compiladores distintos: comparten lo esencial de sus opciones, pero no siempre juzgan un código del mismo modo. `cc` no es un tercer compilador: es un nombre genérico, un **enlace** (un atajo hacia otro archivo) que designa uno de los dos según el sistema.

```bash
# command -v cc : la ruta de cc ; readlink -f : sigue los enlaces hasta el archivo real
# $(...) : sustituye el paréntesis por la salida del comando que contiene
readlink -f "$(command -v cc)"
```

```text
/usr/bin/x86_64-linux-gnu-gcc-12
```

Aquí (una máquina Ubuntu), `cc` es, por tanto, `gcc`.

### La variable `CC`

Por convención, las herramientas de construcción leen el nombre del compilador en la variable `CC`. [`make`](/?c=langages&s=c&p=makefiles) le da por defecto el valor `cc`. Un script [`configure`](/?c=langages&s=bash&p=commandes-de-base#entender-un-fallo-de-configure-config-log) también la lee; sin ella, prueba con un compilador de su elección, que puede faltar en una máquina con pocas herramientas instaladas.

```bash
CC=gcc ./configure             # CC vale gcc solo para este comando
CC='gcc -std=c99' ./configure  # las comillas simples mantienen la opción con el nombre
make CC=clang                  # sustituye el CC del Makefile, para este lanzamiento
```

Un nombre de compilador ausente de la máquina da un mensaje que lo cita, como `make: c99: No such file or directory`: se elige entonces con `CC` un compilador instalado.

### La norma del lenguaje: `-std`

El lenguaje C está definido por **normas** sucesivas (C90, C99, C11, C17, C23): cada una fija lo que un programa puede escribir. La opción `-std=` elige la que aplica el compilador. Sin ella, sigue su norma por defecto, que depende de su versión: un código aceptado en una máquina puede ser rechazado en otra.

```c
/* bucle.c : i se declara en el for, lo que C99 permite y C90 no */
#include <stdio.h>

int main(void)
{
    for (int i = 0; i < 3; i++)        /* muestra 0, 1 y 2 */
        printf("%d\n", i);
    return 0;
}
```

```bash
gcc -std=c99 -c bucle.c      # aceptado
gcc -std=c90 -c bucle.c      # error: declaración prohibida antes de C99
clang -std=c90 -c bucle.c    # simple advertencia: se produce el archivo objeto
```

| Escritura | Lo que se aplica |
|---|---|
| `-std=c99` | La norma C99 |
| `-std=gnu99` | C99 más las **extensiones GNU** (añadidos propios de GCC, fuera de la norma) |
| Ninguna opción | La norma por defecto del compilador, con las extensiones GNU |

La norma por defecto se lee en la macro `__STDC_VERSION__`, que define el propio compilador.

```bash
# -dM -E : enumera las macros definidas ; "-" : lee la entrada estándar, aquí vacía gracias a echo
echo | gcc -dM -E -x c - | grep STDC_VERSION
```

```text
#define __STDC_VERSION__ 201710L
```

`201710L` designa C17 (`199901L` designa C99). La norma elegida también puede **rechazar** un código aceptado sin opción, y al revés, porque la lista de palabras reservadas (las que no se pueden usar como nombre) cambia con ella.

| Línea de código | Aceptada por | Rechazada por |
|---|---|---|
| `int true = 1;` | `clang` sin opción | `clang -std=c2x` (C23, con el nombre que lleva en esta versión): `true` está reservado |
| `int asm = 1;` | `gcc -std=c99` | `gcc` sin opción: `asm` es una palabra reservada de las extensiones GNU |

> **Trampa:** `-std=c99` retira también las funciones que no forman parte de la norma C. `strdup` (copia de un texto) deja entonces de estar declarada por `<string.h>`: `gcc` advierte `implicit declaration of function 'strdup'`. `-std=gnu99` la conserva.

## Al lanzar: el cargador dinámico

Un programa enlazado con [bibliotecas dinámicas](/?c=langages&s=c&p=bibliotheques) necesita, en cada lanzamiento, el **cargador dinámico** (`ld.so`), que las coloca en memoria: véase [la quinta etapa](/?c=langages&s=c&p=api-abi-et-lecture-d-un-binaire#la-quinta-etapa-la-carga). Es un programa corriente: el [núcleo](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage) (el programa central del sistema) lo lanza según la ruta escrita en el ejecutable, y también se puede llamar a mano.

```bash
# -l : muestra el plano del ejecutable ; grep conserva la línea del cargador
readelf -l programa | grep -i interpr
/lib64/ld-linux-x86-64.so.2 ./programa   # lanza programa llamando uno mismo al cargador
```

```text
      [Requesting program interpreter: /lib64/ld-linux-x86-64.so.2]
```

Hay que distinguir tres mecanismos de nombres o funciones parecidos.

| Mecanismo | Cuándo | Qué encuentra o carga |
|---|---|---|
| Cargador dinámico (`ld.so`) | En cada lanzamiento de un programa | Las bibliotecas reclamadas |
| [Cargador de arranque](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage#del-boton-al-nucleo) (GRUB) | Una vez, al encender la máquina, lanzado por la BIOS o la UEFI | El núcleo |
| Variable [`PATH`](/?c=langages&s=bash&p=variables-denvironnement#path-como-encuentra-el-shell-un-comando) | Cuando se escribe un comando | El programa que hay que lanzar, **nunca** sus bibliotecas |

Por tanto, añadir al `PATH` la carpeta de un `.so` no cambia nada: para las bibliotecas, la variable es `LD_LIBRARY_PATH`.

## Los niveles de optimización (`-O0` a `-O3`, `-Os`)

Una vez que el programa compila, `gcc`/[Clang](https://clang.llvm.org) pueden reescribir el código máquina producido en la etapa 2 para hacerlo más rápido, sin cambiar su comportamiento observable. Este ajuste se hace con la opción `-O`:

| Nivel | Efecto |
|---|---|
| `-O0` | Sin optimización (comportamiento por defecto): compilación rápida, código máquina que sigue el código fuente paso a paso -- el más fácil de seguir en un depurador |
| `-O1` | Optimizaciones básicas, ganancia modesta, compilación aún rápida |
| `-O2` | Nivel recomendado en producción: inlining, eliminación de código muerto, desenrollado de bucles (véase más abajo), sin disparar el tamaño del binario |
| `-O3` | Lleva `-O2` más lejos (vectorización agresiva, inlining más amplio): ganancia a veces marginal según el programa, binario más grande, compilación más larga |
| `-Os` | Optimiza el tamaño del binario en lugar de la velocidad (útil en entornos embebidos, con espacio en disco limitado) |

Tres técnicas comunes explican la ganancia:

- **Inlining**: el cuerpo de una función pequeña se copia directamente en cada lugar donde se la llama, evitando el coste de una llamada real (guardar contexto, salto, retorno).
- **Eliminación de código muerto**: cualquier cálculo cuyo resultado nunca se usa se retira del binario final.
- **Desenrollado de bucles** (*loop unrolling*): el cuerpo de un bucle se duplica varias veces para reducir el número de iteraciones (y por tanto de comprobaciones de condición), a costa de un binario más grande.

```bash
gcc -O2 main.c -o programa
```

> **Trampa:** el inlining puede hacer aparecer un aviso invisible en `-O0`. Ejemplo: una función que devuelve `-1` en caso de error, cuyo resultado se usa después para calcular un tamaño pasado a `malloc()`. En `-O0`, el compilador ve dos funciones separadas y no puede relacionar ambos valores. Una vez inlineada por `-O2`, ve el cálculo completo de una vez y puede detectar que `malloc()` recibiría un tamaño negativo (por tanto gigantesco al convertirlo a `size_t`) -- señalado por `-Walloc-size-larger-than=` (incluido en `-Wall -Wextra`, véase [Los Makefiles](/?c=langages-de-programmation&s=c&p=makefiles)), que se convierte en error bloqueante si `-Werror` está activo. Un código sin avisos en `-O0` puede por tanto fallar al compilar en `-O2`: siempre probar la compilación en el nivel de optimización realmente usado en producción, no solo en `-O0`.

## Apuntar al procesador (`-march=native`) y compilar con hilos (`-pthread`)

Por defecto, el compilador produce un programa que funciona en **todos** los procesadores de la misma familia, incluidos los más antiguos: se prohíbe las instrucciones recientes. `-march=native` le permite usar todas las instrucciones del procesador **de la máquina que compila**.

```bash
gcc -O2 -march=native -c contar.c    # contar.c: return __builtin_popcount(x);
```

| Compilación | Código producido para `__builtin_popcount(x)` (comprobado con `objdump -d`) |
|---|---|
| `gcc -O2` | Una llamada a una función auxiliar que cuenta los bits en varios pasos |
| `gcc -O2 -march=native` | Una sola instrucción del procesador, `popcnt` |

> **Trampa:** un programa compilado con `-march=native` puede detenerse con el error `Illegal instruction` en una máquina con un procesador más antiguo. Reservarlo a los programas que se ejecutan en la máquina donde se compilan (cálculo, mediciones), nunca a un ejecutable distribuido.

Para un programa que usa [hilos](/?c=langages&s=c&p=threads), se pasa `-pthread` **en la compilación y en el enlazado**:

```bash
gcc -Wall -pthread -o programa programa.c
```

| Opción | Efecto |
|---|---|
| `-pthread` | Define los ajustes que necesitan los hilos (la macro `_REENTRANT`) **y** añade la biblioteca de hilos en el enlazado |
| `-lpthread` | Solo añade la biblioteca, sin los ajustes de compilación |

Desde la versión 2.34 de la biblioteca C de Linux (glibc), las funciones de hilos forman parte de la propia biblioteca C: un programa a menudo se enlaza incluso sin opción. `-pthread` sigue siendo la forma portable de compilar, válida también en sistemas más antiguos.

## Varios archivos e inlining: unidad de traducción, `static inline`, `-flto`

Una **unidad de traducción** es un archivo `.c` tal como lo ve la etapa 2: su propio código, más todo lo que sus `#include` copiaron en él en la etapa 1. El compilador trata **una sola unidad a la vez**: nunca ve el contenido de los demás `.c` del proyecto.

Consecuencia directa para el [inlining](#los-niveles-de-optimizacion-o0-a-o3-os): el compilador solo puede copiar el cuerpo de una función si lo ve. Una función definida en otro `.c` sigue siendo una llamada real, incluso en `-O3`.

```c
/* cuadrado.h */
int cuadrado(int x);                    // solo la declaración: el cuerpo está en otra parte

/* cuadrado.c */
#include "cuadrado.h"
int cuadrado(int x) { return x * x; }   // la definición, en otra unidad

/* main.c */
#include <stdio.h>
#include "cuadrado.h"
int main(void) {
    long suma = 0;
    for (int i = 0; i < 1000; i++)
        suma += cuadrado(i);            // main.c solo ve la declaración
    printf("%ld\n", suma);              // muestra 332833500
    return 0;
}
```

Tres formas de obtener el inlining pese a la división en archivos, comprobadas con [`objdump -d`](https://sourceware.org/binutils/docs/binutils/objdump.html) sobre el ejecutable final:

| Forma de compilar | ¿`call cuadrado` en `main`? | Principio |
|---|---|---|
| `cuadrado.c` y `main.c` compilados por separado (`-O2`) | Sí | Cada unidad se optimiza sola: la llamada se queda |
| `static inline int cuadrado(int x) { return x * x; }` escrito en `cuadrado.h` | No | El cuerpo se copia en cada unidad que incluye el [archivo de cabecera](/?c=langages&s=c&p=headers) |
| `-flto` en la compilación **y** en el enlazado | No | *Link-Time Optimization*: los `.o` conservan una forma intermedia del código, y el enlazado optimiza todo el programa de una vez |
| `-flto` olvidado solo para `main.c` | Sí | Una unidad compilada sin `-flto` solo contiene código máquina: nada que reoptimizar |

```bash
gcc -O2 -flto -c main.c -o main.o           # -flto al compilar CADA archivo
gcc -O2 -flto -c cuadrado.c -o cuadrado.o
gcc -O2 -flto main.o cuadrado.o -o prog     # ... y al enlazar
```

| Método | Ventaja | Inconveniente |
|---|---|---|
| Todo en un solo `.c` | Ninguna opción que recordar | Archivo largo, difícil de leer |
| `static inline` en un archivo de cabecera | Funciona con cualquier compilación | Reservado a funciones pequeñas; una copia por unidad que la usa |
| `-flto` | Inlining entre todos los archivos, sin cambiar el código | Enlazado más lento; olvidarlo en un solo archivo pasa desapercibido |

> **Trampa:** una función ordinaria (sin `static`) definida en un archivo de cabecera incluido por dos `.c` provoca el error `multiple definition of 'cuadrado'` en el enlazado: cada unidad contiene una copia pública. E `inline` solo, sin `static`, sigue en C reglas sutiles (hace falta además una definición no `inline` en un único `.c`): `static inline` es la forma segura.

**Lo que cambia en la práctica.** El [solucionador SAT](/?c=fondamentaux&s=algorithmes&p=solveurs-sat-et-cdcl) del proyecto del que proceden estas mediciones pasó de un único archivo de 1 424 líneas a 7 archivos `.c`. Las funciones llamadas en cada paso del cálculo (cientos de millones de veces por cuadrícula) se quedaron todas en la misma unidad, o pasaron a `static inline` en los archivos de cabecera. Resultado: ninguna ralentización (incluso un 2,7 % más rápido), y `-flto` no aportó nada más (+0,9 % respecto al archivo único, e incluso un 3,8 % más lento que la división sola). Dividir un programa no cuesta nada, siempre que se mantenga junto lo que se llama muy a menudo: [medir](/?c=qualite-performance-et-outils&s=performance&p=mesurer-avant-d-optimiser) antes y después de la división.

## La optimización guiada por perfil (PGO)

Al compilar, `gcc` no sabe qué ramas de un `if` se tomarán más a menudo: lo adivina. La **optimización guiada por perfil** (*Profile-Guided Optimization*, PGO) sustituye esa suposición por recuentos reales, medidos en una ejecución de prueba, para ordenar mejor el código: los caminos frecuentes de una pieza, los caminos raros apartados.

```text
rama.c --[gcc -fprofile-generate]--> rama (instrumentado, cuenta sus pasos)
rama   --[ejecución de entrenamiento]--> rama.gcda (el perfil: los recuentos)
rama.c + rama.gcda --[gcc -fprofile-use]--> rama (optimizado según los recuentos)
```

```c
#include <stdio.h>
#include <stdlib.h>
int main(int argc, char **argv) {
    int n = argc > 1 ? atoi(argv[1]) : 1000, pequenos = 0, grandes = 0;
    for (int i = 0; i < n; i++) {
        if (i % 100 == 0) grandes++;    // rama rara: 1 vez de cada 100
        else pequenos++;                // rama frecuente
    }
    printf("%d pequeños, %d grandes\n", pequenos, grandes);
    return 0;
}
```

```bash
gcc -O2 -fprofile-generate rama.c -o rama   # 1. versión instrumentada
./rama 1000000                              # 2. entrenamiento: escribe rama.gcda al salir
gcc -O2 -fprofile-use rama.c -o rama        # 3. recompilación según el perfil
```

Las opciones se describen en la [documentación de GCC](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html). En el solucionador SAT citado arriba, la PGO ganó un 3,4 %, con exactamente el mismo trabajo realizado (mismos contadores de cálculo): una ganancia modesta, pero gratuita una vez automatizada en un [Makefile](/?c=langages&s=c&p=makefiles).

| Trampa | Lo que pasa | Solución |
|---|---|---|
| Nombre de salida distinto entre las etapas 1 y 3 (`-o rama_instr`, luego `-o rama`) | El perfil se llama `rama_instr-rama.gcda`, la etapa 3 busca `rama.gcda`: un simple **aviso** `profile count data file not found`, y el programa se compila **sin** PGO | Mismo nombre de salida (o mismos archivos `.o`) en las dos etapas, y comprobar la ausencia de ese aviso |
| Fuentes modificadas después del entrenamiento | Error `coverage-mismatch`: el perfil ya no corresponde al código | Rehacer las tres etapas tras cada modificación |
| Programa terminado por `_exit()`, matado por una señal, o proceso hijo que sale por `_exit()` | Ningún `.gcda` escrito: el perfil lo guarda la salida normal ([`exit()` o `return` en `main`](/?c=langages&s=c&p=exit-et-codes-de-retour)), que `_exit()` se salta | Entrenar con una ejecución que termine normalmente (en el solucionador: en un solo proceso, sin los [procesos hijos](/?c=langages&s=c&p=processus) del modo paralelo) |
| Entrenar con los mismos datos que la medición de velocidad | El programa se optimiza para la propia prueba: ganancia sobrestimada | Entrenar con entradas distintas de las de la medición |

## El canario de pila (`-fstack-protector`)

Un [desbordamiento de búfer](/?c=securite&s=securite-offensive&p=corruption-memoire#el-buffer-overflow-escribir-mas-alla-del-espacio-reservado) en la pila puede sobrescribir la dirección a la que la función debe volver. El **canario** es un valor secreto que el compilador coloca entre los arrays locales y esa dirección, y comprueba justo antes de volver: si ha cambiado, el programa se detiene en el acto (el nombre viene de los canarios que los mineros llevaban para detectar el gas antes de que fuera demasiado tarde).

```c
#include <stdio.h>
__attribute__((noinline)) static void copiar(const char *texto) {
    char bufer[8];                      // 8 bytes reservados en la pila
    for (int i = 0; texto[i]; i++)      // copia sin comprobar la longitud
        bufer[i] = texto[i];
    printf("copiado: %.8s\n", bufer);
}
int main(int argc, char **argv) {
    copiar(argc > 1 ? argv[1] : "corto");
    return 0;
}
```

Con un argumento de 40 caracteres (el búfer solo admite 8):

| Compilación | Salida | Código de salida |
|---|---|---|
| `gcc -O2` (ajuste por defecto del GCC de Ubuntu: `-fstack-protector-strong`) | `copiado: AAAAAAAA` y después `*** stack smashing detected ***: terminated` | 134: parada voluntaria ([señal](/?c=langages&s=c&p=signaux-unix#las-senales-comunes) `SIGABRT`, 128 + 6) |
| `gcc -O2 -fno-stack-protector` | `copiado: AAAAAAAA` y después un fallo | 139: violación de segmento (`SIGSEGV`, 128 + 11), más tarde y de forma menos clara |

El coste: unas pocas instrucciones en cada función que tiene un array local (`objdump -d` muestra la lectura del valor secreto, `mov %fs:0x28`, su comparación al volver y la llamada a `__stack_chk_fail`). En el solucionador SAT, `-fno-stack-protector` ganó alrededor de un 1 %.

> **Trampa:** con `strcpy()` en lugar del bucle, el mensaje pasa a ser `*** buffer overflow detected ***`, incluso con `-fno-stack-protector`. Es **otra** protección de Ubuntu, [`_FORTIFY_SOURCE`](https://man7.org/linux/man-pages/man7/feature_test_macros.7.html), que en `-O2` sustituye las funciones de copia conocidas por versiones comprobadas. Quitar el canario no quita por tanto todas las protecciones, y una copia escrita a mano solo la cubre el canario.

| Situación | Canario |
|---|---|
| Programa que lee datos externos (archivos recibidos, red, entrada de un usuario) | Mantenerlo, siempre |
| Programa de cálculo con entradas ya validadas, en el que cada punto porcentual cuenta | Quitarlo es aceptable, **después** de medir la ganancia |

## Verificar en la compilación: `_Static_assert`

Un control ordinario (`if`, `assert`) se ejecuta **cuando el programa funciona**: un valor incoherente se descubre tarde, a veces nunca. `_Static_assert(condición, "mensaje");` (C11) verifica una condición **durante la compilación**: si es falsa, la compilación se detiene con el mensaje y no se produce ningún programa. No cuesta nada en la ejecución, ya que no genera ningún código.

| Herramienta | Verifica | Condición sobre | Si la condición es falsa |
|---|---|---|---|
| `if` + mensaje de error | en la ejecución | cualesquiera valores | mensaje, camino de fallo previsto por el programa |
| `assert(c)` (`<assert.h>`) | en la ejecución, retirado por la opción `-DNDEBUG` (explicada más abajo) | cualesquiera valores | parada brusca del programa |
| `_Static_assert(c, "m")` | en la compilación | solo **constantes** | compilación rechazada |

La condición debe ser una **expresión constante entera**: calculable por el compilador sin ejecutar el programa (números escritos, `sizeof`, constantes `#define`).

**Caso típico: constantes modificables con `-D`.** La opción `-DNOMBRE=valor` de `gcc` define una macro como si el archivo empezara con `#define NOMBRE valor`. Un proyecto la usa para ajustar límites sin tocar el código; un `#ifndef` («si no está definido») da el valor por defecto. Nada garantiza entonces que los valores proporcionados sigan siendo coherentes entre sí:

```c
#ifndef ZOOM_MIN                  /* si la línea de comandos no lo ha definido... */
# define ZOOM_MIN 1               /* ...valor por defecto */
#endif
#ifndef ZOOM_MAX
# define ZOOM_MAX 10
#endif

_Static_assert(ZOOM_MIN < ZOOM_MAX, "ZOOM_MIN debe ser menor que ZOOM_MAX");
```

```text
$ gcc -std=c11 -DZOOM_MIN=20 main.c
main.c:10:1: error: static assertion failed: "ZOOM_MIN debe ser menor que ZOOM_MAX"
```

Sin esta verificación, nada señala el error: un `clamp` (acotar un valor entre un mínimo y un máximo) escrito `fminf(fmaxf(x, ZOOM_MIN), ZOOM_MAX)` con un mínimo de 20 y un máximo de 10 devuelve **siempre 10**, sea cual sea `x` (medido con `x = 5`). El mensaje nombra la constante defectuosa y la relación esperada.

`_Static_assert` sirve también para verificar una hipótesis sobre la máquina, por ejemplo `_Static_assert(sizeof(int) >= 4, "int demasiado pequeno");`, para que un programa compilado en una plataforma inesperada falle en la compilación y no en la ejecución. En C11 existe también `static_assert` (sin el guion bajo inicial), mediante `#include <assert.h>`; desde C23 (`-std=c2x` en `gcc` 13), es una palabra clave y el mensaje es opcional.

**Constantes de coma flotante: una advertencia que silenciar solo en ese lugar.** Una comparación de `float` (`NEAR_PLANE < FAR_PLANE`) no es una expresión constante *entera*: `gcc` la acepta, pero la opción `-Wpedantic` («pedante»: advertir de todo lo que la norma C no permite estrictamente) la señala:

```text
warning: expression in static assertion is not an integer constant expression [-Wpedantic]
```

Una directiva `#pragma` es una instrucción dada al compilador (como `#pragma once`, véase [Los archivos de cabecera](/?c=langages-de-programmation&s=c&p=headers)). Tres líneas `#pragma GCC diagnostic` limitan el silencio a la aserción:

```c
#pragma GCC diagnostic push                       /* guarda el estado de las advertencias */
#pragma GCC diagnostic ignored "-Wpedantic"       /* desactiva esta a partir de aquí */
_Static_assert(NEAR_PLANE > 0.0f && NEAR_PLANE < FAR_PLANE, "planos near/far incoherentes");
#pragma GCC diagnostic pop                        /* restaura: el resto del archivo sigue controlado */
```

`push` y `pop` enmarcan el silencio: desactivar `-Wpedantic` para todo el archivo ocultaría problemas reales en otros lugares. Estas directivas las reconocen `gcc` y `clang` (no el compilador de Microsoft, que tiene su propia sintaxis).

> **Trampa:** `_Static_assert` no puede probar un valor leído en la ejecución (argumento de función, variable, entrada del usuario): para esos, sigue haciendo falta un `if` con un mensaje de error.

## Cuando un `snprintf` puede truncar: `-Wformat-truncation`

`snprintf(búfer, tamaño, formato, ...)` nunca escribe más de `tamaño` bytes: no desborda, pero **trunca en silencio** si el resultado es más largo. El compilador suele poder predecirlo: la advertencia `-Wformat-truncation` (nivel 1, incluida en `-Wall`) se activa cuando demuestra que el resultado **puede** superar el búfer. Conoce la longitud máxima de un `%s` cuando una **precisión** la acota: `%.200s` escribe como máximo 200 caracteres.

```c
#include <stdio.h>

int main(int argc, char **argv)
{
	char path[64];                                  /* 64 bytes, '\0' incluido */

	if (argc < 3)
		return 1;
	snprintf(path, sizeof path, "%.200s/shaders/%.200s", argv[1], argv[2]);
	puts(path);
	return 0;
}
```

```text
$ gcc -Wall -c main.c
main.c:9:38: warning: '%.200s' directive output may be truncated writing up to 200 bytes into a region of size 64 [-Wformat-truncation=]
note: '__builtin___snprintf_chk' output between 10 and 410 bytes into a destination of size 64
```

Con dos argumentos de 100 caracteres, el programa solo conserva 63 caracteres de la ruta (el byte 64 es el `\0` final): sin la advertencia nada lo señala, y el programa abre luego un archivo que no es el pedido. La advertencia cifra el peor caso: `200 + 9 + 200` caracteres más el `\0`, es decir 410 bytes para un búfer de 64.

**Dimensionar el búfer para el peor caso, no para el caso habitual.** El tamaño se calcula sumando los máximos de cada campo (cada uno acotado por su precisión), el texto fijo y 1 para el `\0`:

| Parte del formato | Bytes como máximo |
|---|---|
| `%.200s` (directorio) | 200 |
| `/shaders/` (texto fijo) | 9 |
| `%.200s` (nombre) | 200 |
| `\0` final | 1 |
| **Total** | **410** |

```c
#define DIR_MAX 200
#define NAME_MAX_LEN 200

/* tamaño del peor caso: 200 + 9 + 200 + '\0' */
char path[DIR_MAX + sizeof "/shaders/" + NAME_MAX_LEN];

snprintf(path, sizeof path, "%.*s/shaders/%.*s", DIR_MAX, argv[1], NAME_MAX_LEN, argv[2]);
```

`sizeof "/shaders/"` vale 10: ya cuenta el `\0`. Las constantes con nombre sirven a la vez para el búfer y para las precisiones (`%.*s` recibe la precisión como argumento), así que ya no pueden desincronizarse. El mismo programa deja entonces de producir advertencias.

| Qué no hacer | Por qué |
|---|---|
| Añadir `-Wno-format-truncation` para callar la advertencia | El truncamiento sigue: solo desaparece la señal |
| Agrandar el búfer «al azar» (`char path[256]`) | Nada prueba que 256 baste: rehacer la suma de los máximos |
| Ignorar el valor devuelto por `snprintf` | Da la longitud que se habría escrito: `n >= sizeof path` significa truncado |

Cuando las longitudes no están acotadas en compilación (una ruta leída del exterior), la advertencia no puede demostrar nada: comprobar el retorno (`n < 0 || (size_t)n >= sizeof path`) y rechazar con un mensaje que nombre el valor demasiado largo. El nivel 2 (`-Wformat-truncation=2`, véase la [documentación de GCC](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)) extiende el análisis a los casos de longitud desconocida; es más ruidoso. Para `snprintf` en sí, véase [La gestión de la memoria](/?c=langages-de-programmation&s=c&p=memoire).

## Errores de compilación frente a errores de enlazado

Saber en qué etapa se produce un error ayuda a diagnosticarlo:

| Mensaje típico | Etapa implicada | Causa frecuente |
|---|---|---|
| `error: expected ';' before...` | Compilación | Error de sintaxis en el código fuente |
| `fatal error: xxx.h: No such file or directory` | Preprocesador | Archivo de cabecera no encontrado (véase [Los archivos de cabecera](/?c=langages-de-programmation&s=c&p=headers)) |
| `undefined reference to 'mi_funcion'` | Enlazado | Función declarada pero nunca definida/enlazada (archivo `.o` o biblioteca faltante) |

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Confundir un error de compilación con un error de enlazado (`undefined reference`) | Se busca una falta de sintaxis cuando una función nunca se enlaza | Leer el mensaje: indica la etapa implicada |
| Probar solo en `-O0` | Un aviso oculto por funciones no inlineadas aparece en `-O2`, y bloquea la compilación con `-Werror` | Compilar en el nivel de optimización de producción |
| Olvidar `-flto` en un solo archivo | La optimización desaparece para él, sin error | Pasar `-flto` en cada compilación y en el enlazado |
| Cambiar el nombre de salida entre las dos compilaciones de la PGO | Programa compilado sin PGO, con un simple aviso | Mantener el mismo nombre de salida |
| Quitar el canario de un programa que lee datos externos | Un desbordamiento ya no lo detiene esta protección | Mantenerlo |
| Dejar constantes modificables con `-D` sin verificar su coherencia | Un `clamp` cuyo mínimo supera al máximo devuelve siempre el máximo | `_Static_assert` |
| Desactivar `-Wpedantic` para todo un archivo | Se ocultan problemas reales | `push` y `pop` solo alrededor de las líneas afectadas |
| Probar con `_Static_assert` un valor conocido solo en la ejecución | La condición no es una constante | Un `if` con un mensaje de error |
| Contar con la norma por defecto del compilador | El mismo código pasa aquí y falla en otro sitio | Escribir `-std=` |
| Poner la carpeta de un `.so` en `PATH` | La biblioteca sigue sin encontrarse | `LD_LIBRARY_PATH`, `-rpath` o instalación del sistema |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Compilar cada `.c` en `.o` por separado en un proyecto con varios archivos | Solo se recompila lo que ha cambiado antes de enlazar |
| Escribir `-std=` en los comandos de compilación | La norma aplicada ya no depende de la máquina |
| Probar en el nivel de optimización realmente usado en producción | Algunos avisos solo aparecen en ese nivel |
| Mantener en una misma unidad (o en `static inline`) las funciones llamadas muy a menudo | El inlining sigue siendo posible |
| Medir antes y después de cualquier división o cambio de opción | La ganancia o la pérdida no se adivina |
| Verificar en la compilación las constantes y las hipótesis sobre la máquina, con un mensaje que nombre la constante defectuosa | El error aparece antes del primer lanzamiento |
| Limitar un `#pragma GCC diagnostic ignored` con `push` y `pop` | El resto del archivo sigue controlado |

## Lo que hay que recordar

| Noción | Para saber |
|---|---|
| Cuatro etapas | Preprocesador, compilación (ensamblador), ensamblado (código máquina, `.o`), enlazado (ejecutable); `gcc -E`, `-S` y `-c` las muestran una a una |
| Compilador y norma | `cc` designa `gcc` o `clang`; la variable `CC` lo elige; `-std=` fija la norma de C |
| Carga | `ld.so`, lanzado con el programa, carga las bibliotecas; `PATH` no le afecta |
| Optimización | `-O0` a `-O3` y `-Os`, en la etapa de compilación; `-march=native` apunta al procesador de la máquina que compila |
| Hilos | `-pthread`, en la compilación y en el enlazado |
| Unidad de traducción | Se ve una sola a la vez: sin `static inline` ni `-flto`, una función de otro `.c` nunca se inlinea |
| PGO | `-fprofile-generate`, ejecución de prueba y luego `-fprofile-use` |
| Canario de pila | Detiene un programa cuyo búfer local se ha desbordado |
| `_Static_assert(condición, "mensaje")` | Verifica una condición constante en la compilación (C11), sin coste en la ejecución; `-DNOMBRE=valor` ajusta la constante |
| Advertencias locales | `#pragma GCC diagnostic push`, `ignored`, `pop` |
| Comprobar el código producido | `objdump -d` |
