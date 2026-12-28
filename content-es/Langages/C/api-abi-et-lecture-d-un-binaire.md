---
order: 32
---

# API frente a ABI y lectura de un binario

Un programa compilado no vuelve a leer nunca el código fuente: sigue decisiones escritas en sus **bytes** (un byte es un grupo de 8 bits, cada uno con valor 0 o 1). Este capítulo muestra lo que esas decisiones imponen cuando cambia una [biblioteca](/?c=langages&s=c&p=bibliotheques) y luego cómo leerlas en un archivo compilado (un **binario**).

Los comandos se escriben en una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) Linux. Las salidas proceden de una máquina x86-64 (el procesador habitual de los PC) con [GCC](https://gcc.gnu.org): las direcciones y algunas instrucciones pueden ser distintas en su caso.

## Dos contratos: la API y la ABI

El capítulo de las bibliotecas [presenta API y ABI](/?c=langages&s=c&p=bibliotheques#api-y-abi-lo-que-puede-romperse-al-actualizar). La **API** es el contrato del **texto** C, escrito en el [archivo de cabecera](/?c=langages&s=c&p=headers) (`.h`). La **ABI** es el contrato de los **bytes**, entre dos piezas ya compiladas.

Tomemos `int triple(int n);`. Un **registro** es una casilla de almacenamiento con nombre, dentro del procesador.

| Pregunta | Respuesta de la API (el `.h`) | Respuesta de la ABI (los bytes) |
|---|---|---|
| ¿Cómo designar la función? | El nombre `triple` | El **símbolo** `triple`, el nombre registrado en el archivo compilado |
| ¿Dónde pasar el argumento? | Entre los paréntesis | En el registro `edi` |
| ¿Dónde leer el resultado? | El valor de la expresión `triple(14)` | En el registro `eax` |
| ¿Qué es un `int`? | Un número entero | 4 bytes |
| ¿Dónde está un campo de una [`struct`](/?c=langages&s=c&p=variables)? | En su nombre: `p.x` | A un número fijo de bytes desde el principio de la estructura |

Los registros y los tamaños de la columna de la derecha son los de Linux en x86-64, fijados por un documento llamado [psABI](https://gitlab.com/x86-psABIs/x86-64-ABI). Otro sistema u otro procesador eligen otros.

## Intercambiar dos campos: un resultado falso, sin mensaje

Una pequeña biblioteca lee el campo `x` de un punto. Es **dinámica** (`.so`): su código se queda en un archivo aparte, que se carga al lanzar el programa.

```c
/* punto.h, versión 1 */
struct Punto {
    int x;                              /* primer campo: bytes 0 a 3 */
    int y;                              /* segundo campo: bytes 4 a 7 */
};
int leer_x(const struct Punto *p);      /* devuelve el campo x */
```

```c
/* punto.c: la biblioteca */
#include "punto.h"                      /* retoma la estructura */

int leer_x(const struct Punto *p) { return p->x; }   /* p->x: campo x del punto apuntado */
```

El `*` indica que `p` es un [puntero](/?c=langages&s=c&p=pointeurs): contiene la dirección (el número de casilla de memoria) del punto.

```c
/* main.c: el programa */
#include <stdio.h>                               /* para printf */
#include "punto.h"

int main(void)
{
    struct Punto p = { .x = 10, .y = 20 };       /* campos rellenados por su nombre */

    printf("x = %d\n", leer_x(&p));              /* &p: la dirección de p */
    return 0;                                    /* éxito */
}
```

Se construye, se lanza y se anota la [huella](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage) del programa (un resumen de su contenido, que cambia si cambia un solo byte).

```bash
gcc -Wall -Wextra -fPIC -shared punto.c -o libpunto.so   # la biblioteca, versión 1
gcc -Wall -Wextra main.c -L. -lpunto -o prog             # el programa
LD_LIBRARY_PATH=. ./prog                                 # muestra: x = 10
sha256sum prog > huella.txt                              # anota la huella
```

`-Wall -Wextra` pide las advertencias; las demás opciones se explican en [las bibliotecas](/?c=langages&s=c&p=bibliotheques#biblioteca-dinamica-so-en-linux-dll-en-windows). La versión 2 solo intercambia el orden de los dos campos.

```c
/* punto.h, versión 2 */
struct Punto {
    int y;                              /* ahora en los bytes 0 a 3 */
    int x;                              /* ahora en los bytes 4 a 7 */
};
int leer_x(const struct Punto *p);      /* prototipo idéntico */
```

Se rehace **solo la biblioteca** y, en un segundo momento, el programa.

```bash
gcc -Wall -Wextra -fPIC -shared punto.c -o libpunto.so   # la biblioteca, versión 2
LD_LIBRARY_PATH=. ./prog                                 # muestra: x = 20 (falso)
sha256sum -c huella.txt                                  # prog: La suma coincide (sin cambios)

gcc -Wall -Wextra main.c -L. -lpunto -o prog             # mismo main.c, nuevo punto.h
LD_LIBRARY_PATH=. ./prog                                 # muestra: x = 10
```

Ninguno de estos comandos muestra errores ni advertencias. Los bytes explican por qué: [`objdump`](https://sourceware.org/binutils/docs/binutils/objdump.html) (detallado más abajo) muestra las instrucciones que contiene el programa, y [`grep`](/?c=langages&s=bash&p=traitement-de-texte) filtra las líneas.

```bash
# instrucciones de main que guardan los dos valores (DWORD = 4 bytes)
# el signo | envía la salida a grep, que conserva solo las líneas con DWORD
objdump -M intel --disassemble=main prog | grep DWORD
```

```text
# programa compilado con punto.h versión 1
    11a4:  c7 45 f0 0a 00 00 00   mov    DWORD PTR [rbp-0x10],0xa
    11ab:  c7 45 f4 14 00 00 00   mov    DWORD PTR [rbp-0xc],0x14

# programa recompilado con punto.h versión 2
    11a4:  c7 45 f0 14 00 00 00   mov    DWORD PTR [rbp-0x10],0x14
    11ab:  c7 45 f4 0a 00 00 00   mov    DWORD PTR [rbp-0xc],0xa
```

`0x` anuncia un número **hexadecimal** (en base 16, con las cifras `0` a `9` y luego `a` a `f`): `0xa` vale 10 y `0x14` vale 20. `[rbp-0x10]` designa la casilla de memoria situada 16 bytes por debajo de un punto de referencia (`rbp`) de la función, es decir, el principio de `p`.

| Versión de los bytes | En el byte 0 de `p` | En el byte 4 de `p` | La biblioteca lee `x` |
|---|---|---|---|
| Programa v1, biblioteca v1 | 10 | 20 | en el byte 0: 10, correcto |
| Programa v1, biblioteca v2 | 10 | 20 | en el byte 4: **20**, falso |
| Programa recompilado, biblioteca v2 | 20 | 10 | en el byte 4: 10, correcto |

El `.h` no solo sirve para comprobar el texto: **cambia los bytes escritos**. Véase también [la alineación y el relleno de las estructuras](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire), que también deciden la posición de los campos.

## Actualizar: `.so`, `.a` y número de versión

Sustituir un `.so` por una versión con el **mismo contrato** cambia el resultado del programa sin tocar su archivo: [la prueba completa](/?c=langages&s=c&p=bibliotheques#actualizar-una-biblioteca-sin-recompilar-el-programa) lo demuestra con una huella. Una biblioteca **estática** (`.a`), en cambio, se copia dentro del programa. Protege el programa ya construido, no la siguiente construcción.

Se vuelve a partir de `punto.h` versión 1, y esta vez se conserva el archivo objeto `main.o` (el código de `main.c` compilado pero todavía sin enlazar, producido por `gcc -c`).

```bash
# con punto.h en versión 1
gcc -c main.c -o main.o                    # main.o se compiló con la versión 1
gcc -c punto.c -o punto.o                  # la biblioteca
ar rcs libpunto.a punto.o                  # guardada en un archivo estático
gcc main.o libpunto.a -o prog_estatico     # enlazado: el código se copia
./prog_estatico                            # muestra: x = 10

# se pasa punto.h a la versión 2 y se rehace solo la biblioteca
gcc -c punto.c -o punto.o
ar rcs libpunto.a punto.o
./prog_estatico                            # muestra: x = 10 (su copia está intacta)

gcc main.o libpunto.a -o prog_estatico     # enlaza el ANTIGUO main.o con el NUEVO .a
./prog_estatico                            # muestra: x = 20 (falso)

gcc -c main.c -o main.o                    # recompila con el nuevo punto.h
gcc main.o libpunto.a -o prog_estatico
./prog_estatico                            # muestra: x = 10
```

El **enlazado** (la última etapa de [la compilación](/?c=langages&s=c&p=compilation)) junta símbolos, sin comprobar la disposición de las estructuras. Por eso un [makefile](/?c=langages&s=c&p=makefiles) debe recompilar los `.o` cuando cambia un `.h`.

### El número de versión: `libx.so.N`

Por convención, el `N` de `libpunto.so.N` es un **número de versión de la ABI**: se aumenta cuando la ABI se rompe. La opción [`-soname`](https://sourceware.org/binutils/docs/ld/Options.html) escribe ese nombre **dentro** de la biblioteca, y el programa lo copia.

```bash
# -Wl,a,b transmite "a b" al enlazador; soname: nombre oficial de la biblioteca
gcc -fPIC -shared punto.c -Wl,-soname,libpunto.so.1 -o libpunto.so.1
ln -sf libpunto.so.1 libpunto.so           # acceso directo (enlace) que -lpunto encontrará
gcc main.c -L. -lpunto -o prog
readelf -d prog | grep NEEDED              # las bibliotecas que pide prog
```

```text
 0x0000000000000001 (NEEDED)             Biblioteca compartida: [libpunto.so.1]
 0x0000000000000001 (NEEDED)             Biblioteca compartida: [libc.so.6]
```

Una versión incompatible se instala entonces con el nombre `libpunto.so.2`. El programa antiguo sigue pidiendo `libpunto.so.1`: sin ese archivo se niega a arrancar, en lugar de calcular mal.

| Actualización | Programa sin recompilar |
|---|---|
| `.so`, misma ABI | Aprovecha el código nuevo |
| `.so`, ABI rota con el mismo nombre | Puede dar un resultado falso o fallar |
| `.so`, ABI rota y número aumentado (se conserva el `.so` antiguo) | Sigue con la versión antigua |
| `.a`, sea cual sea la versión | Sin cambios: lleva su copia |

## La quinta etapa: la carga

[La compilación](/?c=langages&s=c&p=compilation) tiene cuatro etapas. Un programa enlazado con un `.so` pasa por una quinta **en cada lanzamiento**: el **cargador dinámico** (un pequeño programa del sistema, [`ld.so`](https://man7.org/linux/man-pages/man8/ld.so.8.html)) busca las bibliotecas pedidas y las coloca en memoria.

```text
compilación (una vez)                         lanzamiento (cada vez)
gcc main.c -Llib -ltriple -o prog             ./prog
        │                                        │
        ▼                                        ▼
   ld lee lib/libtriple.so        ──>    el cargador lee NEEDED: libtriple.so
   y anota el NOMBRE en prog             y lo busca (sin conocer -Llib)
```

La biblioteca de ejemplo:

```c
/* triple.h */
int triple(int n);                  /* devuelve 3 veces n */
```

```c
/* triple.c: la biblioteca */
#include "triple.h"

int triple(int n)
{
    return n * 3;                   /* el triple de n */
}
```

```c
/* main.c: el programa */
#include <stdio.h>                  /* para printf */
#include "triple.h"

int main(void)
{
    printf("%d\n", triple(14));     /* muestra: 42 */
    return 0;                       /* éxito */
}
```

`-Llib` solo sirve al enlazador (`ld`), durante la compilación. El programa solo conserva el **nombre** de la biblioteca, sin la carpeta. El comando [`readelf -d`](https://sourceware.org/binutils/docs/binutils/readelf.html) muestra la información destinada al cargador.

```bash
mkdir -p lib                                        # carpeta de la biblioteca
gcc -fPIC -shared triple.c -o lib/libtriple.so      # la biblioteca
gcc main.c -Llib -ltriple -o prog                   # funciona: ld ha encontrado el archivo
readelf -d prog | grep NEEDED                       # el nombre anotado, sin "lib/"
./prog                                              # falla: y sin embargo el archivo existe
echo $?                                             # código de salida del lanzamiento: 127
ldd prog                                            # libtriple.so => not found
LD_LIBRARY_PATH=lib ./prog                          # muestra: 42
```

```text
# readelf
 0x0000000000000001 (NEEDED)             Biblioteca compartida: [libtriple.so]
 0x0000000000000001 (NEEDED)             Biblioteca compartida: [libc.so.6]

# ./prog (una sola línea, cortada aquí)
./prog: error while loading shared libraries: libtriple.so:
cannot open shared object file: No such file or directory

# ldd (extracto)
	libtriple.so => not found
```

El **código de salida** es [el número que un programa devuelve al terminar](/?c=langages&s=c&p=exit-et-codes-de-retour). `LD_LIBRARY_PATH` es una [variable de entorno](/?c=langages&s=bash&p=variables-denvironnement) que añade carpetas a las del sistema (`/lib`, `/usr/lib` y las declaradas en su configuración). Véase también [`ldd`](/?c=langages&s=c&p=bibliotheques#ver-las-bibliotecas-de-un-programa-ldd).

También se puede escribir en el programa una carpeta de búsqueda, con la opción `-rpath`. `$ORIGIN` designa ahí la carpeta del propio programa; el [shell](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) es el programa que lee los comandos escritos.

```bash
# las comillas simples impiden que el shell sustituya $ORIGIN
gcc main.c -Llib -ltriple -Wl,-rpath,'$ORIGIN/lib' -o prog2
./prog2                                             # muestra: 42, sin LD_LIBRARY_PATH
```

### El principio del mensaje dice la etapa

Esta tabla completa [la de los errores de compilación y de enlazado](/?c=langages&s=c&p=compilation#errores-de-compilacion-frente-a-errores-de-enlazado). Una parte de los mensajes se traduce según el idioma del sistema.

| El mensaje empieza por o contiene | Etapa | Causa frecuente |
|---|---|---|
| `a.c:1:10: fatal error: absent.h: No existe el archivo o el directorio` | 1, [preprocesador](/?c=langages&s=c&p=compilation#1-el-preprocesador) | no se encuentra el `.h` |
| `b.c:1:26: error: expected ‘;’ before ‘}’ token` | 2, compilación | Error en el texto C |
| `referencia a «triple» sin definir` y después `ld returned 1 exit status` | 4, enlazado | Función nunca proporcionada |
| `/usr/bin/ld: no se puede encontrar -ltriple` | 4, enlazado | Falta la carpeta `-L` |
| `./prog: error while loading shared libraries: ... cannot open shared object file` | 5, carga | no se encuentra el `.so` al lanzar, aunque exista |

Un principio `archivo.c:línea:columna` viene del compilador o del preprocesador, `/usr/bin/ld` del enlazador y `./nombre_del_programa:` del cargador.

## Leer un binario: `nm`

[`nm`](https://sourceware.org/binutils/docs/binutils/nm.html) lista los símbolos (nombres de funciones y variables) de un archivo compilado. Dice lo que el archivo **contiene** y lo que **queda por enlazar**. Sus dos primeras letras, `T` y `U`, [se presentan con las bibliotecas](/?c=langages&s=c&p=bibliotheques#leer-lo-que-ofrece-una-biblioteca-nm).

```bash
gcc -c triple.c -o triple.o                    # el archivo objeto de la función
gcc -c main.c -o main.o                        # el archivo objeto del que llama
nm triple.o                                    # lo que contiene triple.o
nm main.o                                      # lo que contiene main.o
gcc main.o triple.o -o prog_estatico           # código de triple copiado en el programa
gcc main.o -Llib -ltriple -o prog_dinamico     # código de triple dejado en el .so
# conserva solo los tres símbolos que nos interesan
nm prog_estatico | grep -E ' (main|triple|printf.*)$'
nm prog_dinamico | grep -E ' (main|triple|printf.*)$'
```

```text
# nm triple.o
0000000000000000 T triple

# nm main.o
0000000000000000 T main
                 U printf
                 U triple

# prog_estatico
0000000000001149 T main
                 U printf@GLIBC_2.2.5
0000000000001178 T triple

# prog_dinamico
0000000000001169 T main
                 U printf@GLIBC_2.2.5
                 U triple
```

`U triple` en el que llama y `T triple` en la biblioteca: el enlazador empareja los dos. El sufijo `@GLIBC_2.2.5` indica la versión que se pide a la biblioteca C del sistema (la **libc**), donde está `printf`.

| Letra | El símbolo es | Detalle |
|---|---|---|
| `T` | una función definida aquí | Su código está en el archivo (sección `.text`) |
| `U` | usado pero definido en otro sitio | Queda por enlazar o por cargar |
| `D` | una variable global con valor | Sección `.data` |
| `B` | una variable global sin valor (o que vale 0) | Sección `.bss` |
| `R` | una constante global | Sección `.rodata`, de solo lectura |
| `d` | como `D`, pero privado del archivo | Por ejemplo una variable `static` |

Una **sección** es una parte con nombre de un archivo compilado, que agrupa bytes de la misma naturaleza. Una mayúscula señala un símbolo visible desde otros archivos; una minúscula (`t`, `d`, `b`, `r`), un símbolo privado de su archivo.

## Releer el código máquina: `objdump`

| Término | Qué es | Ejemplo |
|---|---|---|
| **Código máquina** | Los bytes que ejecuta el procesador | `01 c0` |
| **Ensamblador** | El texto legible que corresponde a esos bytes, una línea por instrucción | `add eax,eax` |
| **Instrucción** | Una orden elemental del procesador | Copiar, sumar |

**Desensamblar** (*disassemble*) es recuperar el ensamblador a partir de los bytes: eso hace `objdump -d`. La opción `-M intel` elige la escritura Intel, en la que el destino va primero.

```bash
objdump -d -M intel triple.o      # desensambla las instrucciones de triple.o
```

```text
0000000000000000 <triple>:
   0:	f3 0f 1e fa          	endbr64
   4:	55                   	push   rbp
   5:	48 89 e5             	mov    rbp,rsp
   8:	89 7d fc             	mov    DWORD PTR [rbp-0x4],edi
   b:	8b 55 fc             	mov    edx,DWORD PTR [rbp-0x4]
   e:	89 d0                	mov    eax,edx
  10:	01 c0                	add    eax,eax
  12:	01 d0                	add    eax,edx
  14:	5d                   	pop    rbp
  15:	c3                   	ret
```

Las tres columnas son la posición en el archivo, el código máquina y el ensamblador. El comando `gcc -S -masm=intel triple.c` también escribe el ensamblador, directamente desde el C, antes de que se convierta en bytes.

### Registros y casillas de memoria

| | Registro | Casilla de memoria |
|---|---|---|
| Dónde | En el procesador | En la memoria RAM |
| Se designa con | Un nombre (`edi`, `eax`, `edx`) | Un número, su **dirección** |
| Cantidad | Unas decenas | Miles de millones |

`edi`, `eax` y `edx` contienen 4 bytes. `rbp` y `rsp` contienen 8: señalan la zona de la [pila](/?c=securite&s=securite-offensive&p=bas-niveau-execution-dun-programme) (la memoria de trabajo de las llamadas a funciones) que usa la función.

### Seguir `triple(14)` instrucción a instrucción

En `main`, la llamada se escribe `mov edi,0xe` (guarda 14 en `edi`) y luego `call` (salta a `triple` anotando adónde volver). Después:

| Instrucción | Lo que hace | `edi` | `edx` | `eax` |
|---|---|---|---|---|
| `endbr64` | Marca de protección [añadida por GCC](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html), sin efecto en el cálculo | 14 | ? | ? |
| `push rbp` | Guarda el punto de referencia de `main` | 14 | ? | ? |
| `mov rbp,rsp` | Fija el punto de referencia de `triple` | 14 | ? | ? |
| `mov DWORD PTR [rbp-0x4],edi` | Copia `n` en memoria | 14 | ? | ? |
| `mov edx,DWORD PTR [rbp-0x4]` | Vuelve a leer `n` en `edx` | 14 | 14 | ? |
| `mov eax,edx` | Copia `edx` en `eax` | 14 | 14 | 14 |
| `add eax,eax` | `eax` = `eax` + `eax` | 14 | 14 | 28 |
| `add eax,edx` | `eax` = `eax` + `edx` | 14 | 14 | **42** |
| `pop rbp` | Restaura el punto de referencia de `main` | 14 | 14 | 42 |
| `ret` | Vuelve a `main`, que lee el resultado en `eax` | 14 | 14 | 42 |

`?` designa un valor cualquiera, dejado por el código anterior. Sin opción de optimización (`-O0`, el [ajuste por defecto](/?c=langages&s=c&p=compilation#los-niveles-de-optimizacion-o0-a-o3-os)), el compilador ha escrito `n * 3` como `n + n + n`. Con `gcc -O2 -c triple.c`, las mismas tres sumas caben en una instrucción.

```text
   4:	8d 04 7f             	lea    eax,[rdi+rdi*2]
   7:	c3                   	ret
```

`lea` calcula `rdi + rdi*2` y guarda el resultado en `eax` (`rdi` es el registro de 8 bytes del que `edi` es la mitad baja). Para ir más allá: [las bases de la ingeniería inversa](/?c=securite&s=securite-offensive&p=bases-retro-ingenierie).

## Cuándo existe un valor

El valor de una variable puede estar escrito en el archivo compilado o fabricarse durante la ejecución. El criterio es **el lugar donde vive la variable**, no la palabra `static` o `const`.

```c
/* valores.c */
#define UMBRAL 100                /* sustituido en la etapa 1, no es una variable */

int contador = 5;                 /* global con valor */
const int maximo = 7;             /* global constante */
int total;                        /* global sin valor */

int siguiente(void)
{
    static int llamadas = 9;      /* local static: vive tanto como el programa */
    const int paso = 3;           /* local corriente, aunque sea const */

    llamadas += paso;             /* suma paso a llamadas */
    return llamadas + UMBRAL;     /* el preprocesador escribe aquí: llamadas + 100 */
}
```

Una variable **global** se declara fuera de toda función; una **local**, dentro. El [`static` de una variable local](/?c=langages&s=c&p=headers#static-en-una-variable-local-duracion-de-almacenamiento-estatica) la hace durar de una llamada a otra.

```bash
gcc -c valores.c -o valores.o                      # compila sin enlazar
nm valores.o                                       # los símbolos y su sección
objdump -s -j .data -j .rodata valores.o           # -s: los bytes; -j: qué sección
```

```text
# nm
0000000000000004 d llamadas.0
0000000000000000 D contador
0000000000000000 R maximo
0000000000000000 T siguiente
0000000000000000 B total

# objdump -s
Contenido de la sección .data:
 0000 05000000 09000000                    ........        
Contenido de la sección .rodata:
 0000 07000000                             ....            
```

`05000000` es el número 5 en 4 bytes, [con el byte menos significativo primero](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire#el-orden-de-los-bytes-endianness); `09000000` es 9. El sufijo de `llamadas.0` lo añade el compilador. `paso` y `UMBRAL` no aparecen en ninguna lista: se encuentran en las instrucciones.

```bash
# conserva las líneas que terminan ($) en los valores 3 (0x3) o (|) 100 (0x64)
objdump -d -M intel valores.o | grep -E '0x3$|0x64$'
```

```text
   8:	c7 45 fc 03 00 00 00 	mov    DWORD PTR [rbp-0x4],0x3
  26:	83 c0 64             	add    eax,0x64
```

| Escritura | Dónde vive el valor | ¿Cuándo existe? | `nm` |
|---|---|---|---|
| Global o `static` con valor constante | `.data`, bytes escritos en el archivo | Desde la compilación | `D` o `d` |
| `const` global | `.rodata`, solo lectura | Desde la compilación | `R` |
| Global o `static` sin valor | `.bss`, puesta a cero al lanzar | Al lanzar | `B` o `b` |
| Local, aunque sea `const` | Pila o registro | Cuando el programa ejecuta la línea | ausente |
| `#define` | En ningún sitio como variable: texto sustituido | En la etapa 1 | ausente |

Para `.bss`, el archivo solo anota el **tamaño**. Un array de un millón de `int` lo muestra.

```bash
printf 'int grande[1000000];\n' > a.c          # sin valor: .bss
printf 'int grande[1000000] = {1};\n' > b.c    # con valor: .data
gcc -c a.c && gcc -c b.c                       # compila los dos (&&: si el primero funciona)
wc -c a.o b.o                                  # tamaño de cada archivo, en bytes
```

```text
    960 a.o
4000960 b.o
4001920 total
```

### Por qué se rechaza `static int s = atoi("5");`

[`atoi`](/?c=langages&s=c&p=variables#convertir-una-cadena-en-numero-atof-atoi) convierte un texto en número, pero solo cuando el programa lo ejecuta. Ahora bien, el valor de una `static` debe estar escrito en el archivo y, por tanto, conocerse al compilar.

```c
/* rechazo.c */
#include <stdlib.h>              /* declara atoi */

static int s = atoi("5");        /* rechazado: llamada a función */

int main(void)
{
    return s;
}
```

```text
$ gcc rechazo.c
rechazo.c:4:16: error: initializer element is not constant
    4 | static int s = atoi("5");        /* rechazado: llamada a función */
      |                ^~~~
```

Dentro de una función, `int s = atoi("5");` (sin `static`) se acepta: la local se calcula durante la ejecución.

### El código de una función de la libc no está en su programa

La etapa 1 solo copia de `stdlib.h` el **prototipo** de `atoi` (la línea que declara su nombre y sus tipos). Su código está en la biblioteca C, `libc.so.6`.

```c
/* numero.c */
#include <stdlib.h>                                  /* prototipo de atoi */

int main(int argc, char **argv)                      /* argumentos de la línea de comandos */
{
    return argc > 1 ? atoi(argv[1]) : 0;             /* convierte el argumento si existe */
}
```

```bash
gcc -E numero.c | grep 'int atoi'                    # lo que ha copiado la etapa 1
gcc numero.c -o numero                               # construye el programa
nm numero | grep atoi                                # U: el código está en otro sitio
nm -D /lib/x86_64-linux-gnu/libc.so.6 | grep ' atoi@'   # T: está en la libc
```

```text
extern int atoi (const char *__nptr)
                 U atoi@GLIBC_2.2.5
0000000000046690 T atoi@@GLIBC_2.2.5
```

`extern` señala un nombre definido en otro sitio. Por eso el comando «ir a la definición» de un editor de código se detiene en el prototipo de `stdlib.h` cuando solo están instalados la biblioteca compilada y sus `.h`.

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Creer que un programa que arranca es compatible | Campos desplazados: resultado falso sin mensaje | Recompilar, o cambiar el número del `soname` |
| Enlazar un `.o` antiguo con un `.a` más reciente | ABI rota a pesar del enlazado estático | Recompilar todos los `.o` tras cambiar un `.h` |
| Creer que `-L` vale al lanzar | `cannot open shared object file` | `LD_LIBRARY_PATH`, `-rpath` o instalación en el sistema |
| Fijar `LD_LIBRARY_PATH` de forma permanente | Una biblioteca con el mismo nombre ocupa el sitio de la buena en todos los programas | Limitarlo a un comando |
| Confundir `U` con «falta» | Falsa alarma en un programa dinámico | `U` se resuelve al cargar; revisar con `ldd` |
| Inicializar una `static` con una llamada a función | Error `initializer element is not constant` | Asignar dentro de una función |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Añadir los campos nuevos al final de una estructura pública | Los antiguos conservan su posición (aunque el tamaño cambia) |
| Mostrar en el `.h` solo el tipo, sin los campos (tipo **opaco**: `struct Punto;`) | El programa ya no depende de la disposición |
| Aumentar el `N` de `libx.so.N` cuando la ABI se rompe | El programa antiguo no carga la versión nueva |
| Leer el principio de un mensaje de error antes de corregir | Señala la etapa que falla |
| Revisar con `nm` y `readelf -d` | Dicen lo que el archivo contiene y pide |

## Lo que hay que recordar

| Noción | Para saber |
|---|---|
| API | Contrato del texto C: nombres y tipos del `.h` |
| ABI | Contrato de los bytes: registros, tamaños, posiciones de los campos, símbolos |
| Carga | El programa solo conserva el nombre de la biblioteca (`NEEDED`); el cargador la busca |
| `nm` | `T` definido, `U` en otro sitio, `D` `.data`, `B` `.bss`, `R` `.rodata` |
| `objdump -d -M intel` | Relee el código máquina como ensamblador |
| `eax` y `edi` | En Linux x86-64: resultado y primer argumento entero |
| Valores | Globales y `static`: preparados en el archivo; locales: calculados durante la ejecución |
