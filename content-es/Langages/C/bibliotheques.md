---
order: 13
---

# Las bibliotecas

Una **biblioteca** (*library*) agrupa funciones ya compiladas, reutilizables por cualquier programa sin necesidad de recompilar su código fuente: así es como funciona, por ejemplo, la biblioteca estándar de C (`printf`, `malloc`...). Existen dos formas de enlazar una biblioteca a un programa: de forma estática o dinámica.

Los comandos de este capítulo se escriben en un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) Linux.

## Una biblioteca de varios archivos fuente

Nuestra biblioteca de ejemplo, `calculos`, cabe en dos archivos fuente. Un [header](/?c=langages&s=c&p=headers) anuncia sus funciones, y un programa `main.c` las usa.

```c
/* calculos.h : anuncia las funciones de la biblioteca */
int doblar(int n);                  /* devuelve 2 veces n */
int triplicar(int n);               /* devuelve 3 veces n */
```

```c
/* doble.c : primer archivo de la biblioteca */
#include "calculos.h"               /* retoma los anuncios */

int doblar(int n) { return 2 * n; }
```

```c
/* triple.c : segundo archivo de la biblioteca */
#include "calculos.h"               /* retoma los anuncios */

int triplicar(int n) { return 3 * n; }
```

```c
/* main.c : el programa que usa la biblioteca */
#include <stdio.h>                  /* para printf */
#include "calculos.h"               /* anuncios de la biblioteca */

int main(void)
{
    printf("%d %d\n", doblar(7), triplicar(7));  /* muestra: 14 21 */
    return 0;                                    /* éxito */
}
```

La regla es la misma para los dos tipos de biblioteca: cada `.c` se [compila](/?c=langages&s=c&p=compilation) en un **archivo objeto** (`.o`, código máquina aún no enlazado en un programa), y después **todos** los `.o` se dan a la herramienta que fabrica la biblioteca.

```text
doble.c  ──> doble.o  ──┐
                        ├──> biblioteca (.a o .so) ──┐
triple.c ──> triple.o ──┘                            ├──> programa
main.c ──────────────────────────────────────────────┘
```

## Biblioteca estática (`.a`)

El código de la biblioteca se **copia directamente** en el **ejecutable** final (el archivo del programa que se puede lanzar), en el momento de [la edición de enlaces](/?c=langages&s=c&p=compilation).

```bash
mkdir -p obj lib                         # crea las carpetas de los .o y de las bibliotecas

# 1. compilar cada archivo fuente en .o
gcc -c doble.c -o obj/doble.o            # -c : se detiene en el archivo objeto
gcc -c triple.c -o obj/triple.o

# 2. agrupar todos los .o en un archivo estático
ar rcs lib/libcalculos.a obj/doble.o obj/triple.o

# 3. enlazar el programa con esta biblioteca
gcc main.c lib/libcalculos.a -o programa_estatico

./programa_estatico                      # muestra: 14 21
```

[`ar`](https://sourceware.org/binutils/docs/binutils/ar.html) (*archiver*) reúne uno o varios archivos `.o` en un único **archivo** `.a` (un archivo que contiene otros). Las letras `rcs` son sus ajustes:

| Letra | Efecto |
|---|---|
| `r` | Añade los `.o` al archivo, o sustituye los que ya tienen el mismo nombre |
| `c` | Crea el archivo sin mostrar el mensaje `ar: creating ...` |
| `s` | Escribe el **índice de símbolos**: la lista que dice qué `.o` contiene qué función (un **símbolo** es el nombre de una función o de una variable global en un archivo compilado). La versión GNU de `ar`, la de Linux, lo escribe también sin esta letra |

Un `.o` olvidado en el comando `ar` falta en la biblioteca: el programa que llama a sus funciones no se puede construir. Con solo `doble.o` en el archivo, `gcc` se detiene en ``undefined reference to `triplicar'`` (referencia a `triplicar` no definida).

| Ventaja | Inconveniente |
|---|---|
| Ejecutable autónomo: la biblioteca no tiene que instalarse al lado | Mayor tamaño del ejecutable |
| Sin riesgo de que una versión diferente de la biblioteca rompa el programa más adelante | Una actualización de la biblioteca obliga a recompilar el programa |

## Biblioteca dinámica (`.so` en Linux, `.dll` en Windows)

El código de la biblioteca permanece en un archivo **separado**, cargado en memoria al lanzar el programa (o incluso durante su ejecución). Varios programas pueden entonces compartir una sola copia de la biblioteca en memoria. También se llama **biblioteca compartida** (*shared object*, de ahí `.so`).

```bash
# 1. compilar cada fuente en código reubicable, con un nombre distinto
gcc -fPIC -c doble.c -o obj/doble.pic.o
gcc -fPIC -c triple.c -o obj/triple.pic.o

# 2. agrupar todos los .o en una biblioteca compartida
gcc -shared obj/doble.pic.o obj/triple.pic.o -o lib/libcalculos.so

# 3. enlazar el programa: -L dice dónde buscar, -l dice qué buscar
gcc main.c -Llib -lcalculos -o programa_dinamico

# 4. al lanzar, decir al sistema dónde encontrar libcalculos.so
LD_LIBRARY_PATH=lib ./programa_dinamico      # muestra: 14 21
```

| Elemento | Función |
|---|---|
| `-fPIC` (*Position Independent Code*) | Genera código capaz de funcionar sea cual sea la dirección de memoria en la que se cargue: necesario para una biblioteca compartida, cargada en un lugar distinto según el programa |
| `-shared` | Pide a [`gcc`](https://gcc.gnu.org) una biblioteca compartida en lugar de un programa |
| `-Llib` | Busca también las bibliotecas en la carpeta `lib` (`-L.` designa la carpeta actual) |
| `-lcalculos` | Enlaza la biblioteca `calculos`: el prefijo `lib` y el sufijo (`.so` o `.a`) se sobreentienden |
| `LD_LIBRARY_PATH=lib` | [Variable de entorno](/?c=langages&s=bash&p=variables-denvironnement) que añade la carpeta `lib` a las que se revisan al lanzar, aquí solo para este comando |

Los `.o` de la versión estática se compilan sin `-fPIC`, los de la versión compartida con él: llevan nombres distintos (`doble.o` y `doble.pic.o`). Con el mismo nombre, uno sobrescribiría al otro. En un [makefile](/?c=langages&s=c&p=makefiles), dos reglas escribirían entonces el mismo archivo, y `make -j` (varios comandos en paralelo) podría lanzarlas a la vez.

Sin `LD_LIBRARY_PATH` (o una instalación en un directorio del sistema estándar como `/usr/lib`), el sistema no sabe dónde buscar `libcalculos.so` al lanzar, y el programa se niega a arrancar:

```text
./programa_dinamico: error while loading shared libraries: libcalculos.so:
cannot open shared object file: No such file or directory
```

| Ventaja | Inconveniente |
|---|---|
| Ejecutable más ligero | Dependencia externa: la biblioteca debe estar presente en la máquina que ejecuta el programa |
| Una biblioteca compartida por varios programas ahorra memoria | Una actualización incompatible de la biblioteca puede romper un programa sin recompilación |

## `-l` cuando existen tanto el `.a` como el `.so`

`-lcalculos` no designa necesariamente el `.a`. El enlazador recorre las carpetas de `-L` en orden y se detiene en la primera que contiene la biblioteca: toma en ella `libcalculos.so` si existe, y si no `libcalculos.a`.

| Comando (los dos archivos están en `lib`) | Versión enlazada |
|---|---|
| `gcc main.c -Llib -lcalculos -o programa` | La compartida (`.so`): el programa depende de ella en cada lanzamiento |
| `gcc main.c lib/libcalculos.a -o programa` | La estática (`.a`): para obtenerla, se da la **ruta del archivo** en lugar de `-l` |

## Ver las bibliotecas de un programa: `ldd`

Al lanzar, un pequeño programa del sistema, el **cargador dinámico** (*dynamic loader*), busca las bibliotecas compartidas que necesita el ejecutable y las coloca en memoria. El comando [`ldd`](https://man7.org/linux/man-pages/man1/ldd.1.html) muestra esta lista y el archivo encontrado para cada una.

```bash
ldd programa_dinamico                      # sin indicar carpeta
LD_LIBRARY_PATH=lib ldd programa_dinamico  # con la carpeta lib
ldd programa_estatico                      # la versión enlazada al .a
```

```text
# 1.er comando: no se encuentra la biblioteca
libcalculos.so => not found
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)

# 2.º comando: se encuentra en lib
libcalculos.so => lib/libcalculos.so (0x...)
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)

# 3.er comando: libcalculos no aparece, su código está en el programa
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)
```

Son extractos: `ldd` añade dos líneas (`linux-vdso`, proporcionada por el núcleo, y `ld-linux`, el propio cargador). `libc.so.6` es la biblioteca estándar de C, y `0x...` sustituye una dirección de memoria que cambia de un lanzamiento a otro.

## Leer lo que ofrece una biblioteca: `nm`

[`nm`](https://sourceware.org/binutils/docs/binutils/nm.html) enumera los símbolos de un archivo compilado. Es un control independiente del programa que usa la biblioteca.

```bash
nm lib/libcalculos.a       # símbolos de cada .o del archivo
nm -D lib/libcalculos.so   # -D : símbolos que la biblioteca compartida pone a disposición
```

```text
# nm lib/libcalculos.a
doble.o:                   # un bloque por cada .o del archivo
0000000000000000 T doblar

triple.o:
0000000000000000 T triplicar

# nm -D lib/libcalculos.so (extracto)
00000000000010f9 T doblar
000000000000110b T triplicar
```

| Elemento | Significado |
|---|---|
| Primera columna | Posición de la función en el archivo (varía según la máquina) |
| `T` | Función **definida** aquí: su código está en el archivo |
| `U` (*undefined*) | Función usada pero definida en otro sitio: `nm programa_dinamico` muestra `U doblar`, `nm programa_estatico` muestra `T doblar` |
| `w` | Líneas añadidas por `gcc` en la salida de `nm -D`: se pueden ignorar aquí |

## Actualizar una biblioteca sin recompilar el programa

Prueba: una función `version()` devuelve 1. Se construyen las dos bibliotecas y los dos programas, y luego solo se rehacen **las bibliotecas** con la versión 2. Una **huella** (un resumen de tamaño fijo calculado a partir del contenido de un archivo, véase [el hash](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage)) demuestra que los programas no han cambiado.

```c
/* version.c : la biblioteca, en versión 1 */
int version(void) { return 1; }
```

```c
/* muestra.c : el programa que interroga a la biblioteca */
#include <stdio.h>                              /* para printf */

int version(void);                              /* anuncia la función */

int main(void)
{
    printf("version %d\n", version());          /* muestra la versión vista */
    return 0;                                   /* éxito */
}
```

```bash
# construye las dos bibliotecas en versión 1
gcc -c version.c -o version.o
ar rcs libversion.a version.o
gcc -fPIC -c version.c -o version.pic.o
gcc -shared version.pic.o -o libversion.so

# construye los dos programas
gcc muestra.c libversion.a -o muestra_estatico
gcc muestra.c -L. -lversion -o muestra_dinamico

# anota la huella de los dos programas
sha256sum muestra_estatico muestra_dinamico > huellas.txt

# pasa la fuente a la versión 2 (sed sustituye texto en el archivo)
sed -i 's/return 1/return 2/' version.c

# rehace solo las bibliotecas
gcc -c version.c -o version.o
ar rcs libversion.a version.o
gcc -fPIC -c version.c -o version.pic.o
gcc -shared version.pic.o -o libversion.so

sha256sum -c huellas.txt                   # OK para los dos programas
./muestra_estatico                         # muestra: version 1
LD_LIBRARY_PATH=. ./muestra_dinamico       # muestra: version 2
```

[`sha256sum`](https://www.gnu.org/software/coreutils/manual/html_node/sha2-utilities.html) calcula la huella, y `-c` vuelve a compararla; [`sed`](/?c=langages&s=bash&p=traitement-de-texte) modifica la fuente. Los dos programas han quedado idénticos, byte a byte. El estático lleva su copia de la función antigua; el dinámico lee la nueva en el `.so`.

## API y ABI: lo que puede romperse al actualizar

| Sigla | Lo que designa | Ejemplos |
|---|---|---|
| **API** (*Application Programming Interface*, interfaz de programación) | Lo que promete el **código fuente** | Nombres de las funciones, tipos de los parámetros, nombres de los campos |
| **ABI** (*Application Binary Interface*, interfaz binaria) | Lo que da por hecho el **binario compilado** | Posición de cada campo de una [estructura](/?c=langages&s=c&p=variables) (en bytes desde su principio), tamaños de los tipos, **convención de llamada** (la regla que dice dónde colocar los argumentos y el resultado, en particular en qué [registros](/?c=securite&s=securite-offensive&p=bas-niveau-execution-dun-programme) del procesador) |

Ejemplo: una biblioteca `rectangulo` devuelve el ancho de un rectángulo.

```c
/* rectangulo.h, versión 1 */
struct Rectangulo {
    int ancho;                                  /* al principio de la estructura */
    int alto;                                   /* justo después */
};
int ancho_de(const struct Rectangulo *r);       /* devuelve el ancho */
```

```c
/* rectangulo.c : la biblioteca */
#include "rectangulo.h"

int ancho_de(const struct Rectangulo *r) { return r->ancho; }
```

```c
/* plano.c : el programa */
#include <stdio.h>                              /* para printf */
#include "rectangulo.h"

int main(void)
{
    /* cada campo se rellena por su nombre: 7 de ancho, 3 de alto */
    struct Rectangulo r = { .ancho = 7, .alto = 3 };

    printf("ancho : %d\n", ancho_de(&r));       /* pregunta a la biblioteca */
    return 0;                                   /* éxito */
}
```

La versión 2 añade un campo `margen` antes de `ancho` en `rectangulo.h`. Solo se reconstruye la biblioteca:

```bash
gcc -shared -fPIC rectangulo.c -o librectangulo.so   # biblioteca, versión 1
# -Wall -Wextra : activa las advertencias
gcc -Wall -Wextra plano.c -L. -lrectangulo -o plano  # programa
LD_LIBRARY_PATH=. ./plano                            # muestra: ancho : 7

# añade "int margen;" en una línea antes de "int ancho;" en el header
sed -i 's/^    int ancho;/    int margen;\n    int ancho;/' rectangulo.h

gcc -Wall -Wextra -shared -fPIC rectangulo.c -o librectangulo.so   # versión 2
LD_LIBRARY_PATH=. ./plano                            # muestra: ancho : 3
```

El programa guardó el ancho al principio de la estructura; la nueva biblioteca lo busca 4 bytes más lejos (el tamaño de `margen`), donde guardó el alto. La API no se ha roto: `plano.c` recompilado muestra de nuevo 7. La ABI sí se ha roto: el programa sin recompilar da un resultado falso, **sin ningún error** ni advertencia.

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Olvidar `LD_LIBRARY_PATH` (o una instalación del sistema) | El programa se niega a arrancar, al no encontrar la biblioteca dinámica | Comprobar con `ldd` |
| Creer que `-lcalculos` toma el `.a` | El programa depende del `.so` si está en la misma carpeta | Dar la ruta del `.a` |
| Olvidar un `.o` en `ar` o `gcc -shared` | Falta una función (`undefined reference`) | Dar todos los `.o`, controlar con `nm` |
| Mismo nombre de `.o` con y sin `-fPIC` | Uno sobrescribe al otro | `doble.o` y `doble.pic.o` |
| Añadir un campo a una estructura pública de un `.so` | Resultados falsos en los programas sin recompilar, sin mensaje | Recompilar los programas que la usan |
| Lanzar `ldd` sobre un ejecutable de origen dudoso | Según el [manual de `ldd`](https://man7.org/linux/man-pages/man1/ldd.1.html), puede ejecutarse código de ese archivo | `objdump -p archivo \| grep NEEDED` ([`objdump`](https://sourceware.org/binutils/docs/binutils/objdump.html) muestra el contenido de un binario, [`grep`](/?c=langages&s=bash&p=traitement-de-texte) conserva las líneas de las bibliotecas pedidas) |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Elegir estática para un ejecutable autónomo sin dependencia que gestionar | No hay nada que instalar junto al programa |
| Elegir dinámica cuando varios programas comparten la misma biblioteca | Ahorra memoria y tamaño de los ejecutables |
| Controlar la biblioteca con `nm` y el programa con `ldd` | Se ve lo que se ofrece y lo que se pide |
| Tras un cambio de estructura o de firma (tipos de los parámetros y del resultado), recompilar todo lo que use la biblioteca | La ABI puede haber cambiado sin que nada lo señale |

## Lo que hay que recordar

| | Estática (`.a`) | Dinámica (`.so`) |
|---|---|---|
| ¿Copiada en el ejecutable? | Sí | No (cargada por separado, y compartible entre programas) |
| ¿Cuándo se enlaza? | En la compilación (edición de enlaces) | Al lanzar el programa (o durante su ejecución) |
| Actualización de la biblioteca | Requiere recompilar el programa | El programa se beneficia de la actualización sin recompilar, si la ABI no cambia |
| Fabricación | `gcc -c` y luego `ar rcs` | `gcc -fPIC -c` y luego `gcc -shared` |

Para enlazar: `-L` indica la carpeta, `-l` el nombre de la biblioteca. `ldd` enumera las bibliotecas compartidas de un programa, `nm` los símbolos de un archivo compilado. La API es la promesa del código fuente, la ABI la del binario.
