---
order: 14
---

# Leer los resultados de una gran suite de pruebas

Una **suite de pruebas** es un conjunto de pequeños programas que comprueban que un programa hace lo que debe (ver las [pruebas unitarias](/?c=tests&p=tests-unitaires) para la forma más sencilla). En un proyecto antiguo, tiene miles o incluso cientos de miles de comprobaciones, y casi nunca termina sin un fallo. La pregunta ya no es «¿pasa todo?», sino «¿son preocupantes los fallos que veo?».

Los ejemplos proceden de dos programas construidos desde sus fuentes siguiendo [Linux From Scratch](https://www.linuxfromscratch.org/) (LFS, un libro que hace fabricar un sistema Linux pieza a pieza):

| Programa | Función | Ejecución de su suite |
|---|---|---|
| **Glibc** | la [biblioteca C](/?c=infrastructure-devops&s=systemes-d-exploitation&p=chaine-d-outils-et-paquets), las funciones básicas que usan casi todos los programas | `make check` |
| **GCC** | un [compilador](/?c=langages&s=c&p=compilation), que traduce código fuente a programa | `make -k check` |

[`make`](/?c=langages&s=c&p=makefiles) ejecuta los comandos descritos por el proyecto, y `check` es el nombre que se da aquí a la tarea «probar». La opción `-k` (*keep going*) le pide que continúe tras un error en lugar de detenerse en el primero. Estos comandos se ejecutan en la **carpeta de construcción**, aquella donde se compiló el programa.

## Los estados de una prueba

Cada comprobación recibe un **estado**, una palabra en mayúsculas.

| Estado | Significado | ¿Preocupante? |
|---|---|---|
| `PASS` | superada | no |
| `FAIL` | fallida cuando debía superarse | hay que examinarla |
| `XFAIL` | fallo **esperado**: un defecto ya conocido, anunciado por los autores | no |
| `XPASS` | superada cuando se esperaba un fallo | no, pero sorprende |
| `UNSUPPORTED` | prueba no aplicable a esta máquina (hardware ausente, memoria insuficiente...) | en general no |
| `UNRESOLVED` | imposible concluir, debe mirarla una persona | hay que examinarla |
| `ERROR` | el propio banco de pruebas ha encontrado un error | hay que examinarla |

Un **banco de pruebas** es el programa que lanza las pruebas una a una, asigna los estados y las cuenta.

### `FAIL` frente a `ERROR`

| | `FAIL` | `ERROR` |
|---|---|---|
| ¿Qué ha fallado? | el programa probado da un resultado erróneo | el banco no ha podido leer o lanzar una prueba |
| ¿Cuenta en el resumen? | sí (`unexpected failures` en GCC) | no |
| ¿Quién es responsable? | el programa, la prueba o la máquina | el archivo de prueba o el banco |

Lo que hay que retener: un resumen sin ningún fallo puede ocultar `ERROR`. Hay que buscarlos aparte.

## DejaGnu, el banco de pruebas de GCC

La suite de GCC está escrita con [DejaGnu](https://www.gnu.org/software/dejagnu/), un banco de pruebas gobernado por archivos escritos en [Tcl](https://www.tcl-lang.org/) (un lenguaje de script). Basta una pequeña prueba para ver aparecer todos los estados.

```text
demo/                        la carpeta de prueba
└── testsuite/               las pruebas
    └── demo.test/           lo anterior al punto es el nombre de la herramienta (demo)
        └── ejemplo.exp      un archivo de prueba (extensión .exp)
```

```tcl
pass "suma"                            ;# la prueba se ha superado
fail "resta"                           ;# la prueba ha fallado
setup_xfail "*-*-*"                    ;# la siguiente prueba debe fallar, en toda máquina
fail "división por cero"               ;# falla: estaba previsto
setup_xfail "*-*-*"                    ;# mismo anuncio para la prueba siguiente
pass "antiguo error"                   ;# se supera cuando se esperaba un fallo
unsupported "tarjeta gráfica ausente"  ;# nada que probar en esta máquina
unresolved "respuesta ilegible"        ;# imposible concluir
error "directiva ilegible"             ;# error en el propio archivo de prueba
```

`runtest` es el comando de DejaGnu. `--tool demo` indica qué se prueba.

```bash
cd demo                # situarse en la carpeta de prueba
runtest --tool demo    # lanza las pruebas; escribe demo.sum y demo.log
```

El archivo `demo.sum` (*summary*, resumen) da una línea por resultado. Estas son sus líneas de estado, sin el detalle del error de Tcl ni las líneas `ERROR` repetidas al final del archivo:

```text
PASS: suma
FAIL: resta
XFAIL: división por cero
XPASS: antiguo error
UNSUPPORTED: tarjeta gráfica ausente
UNRESOLVED: respuesta ilegible
ERROR: tcl error sourcing ./testsuite/demo.test/ejemplo.exp.
ERROR: tcl error code NONE
ERROR: directiva ilegible
UNRESOLVED: testcase './testsuite/demo.test/ejemplo.exp' aborted due to Tcl error

		=== demo Summary ===

# of expected passes		1
# of unexpected failures	1
# of unexpected successes	1
# of expected failures		1
# of unresolved testcases	2
# of unsupported tests		1
```

| Contador del resumen | Estado contado |
|---|---|
| `expected passes` | `PASS` |
| `unexpected failures` | `FAIL` |
| `unexpected successes` | `XPASS` |
| `expected failures` | `XFAIL` |
| `unresolved testcases` | `UNRESOLVED` |
| `unsupported tests` | `UNSUPPORTED` |
| ninguno | `ERROR` |

El error también ha detenido la lectura del archivo, de ahí el segundo `UNRESOLVED`.

### Las directivas en los archivos de GCC

En GCC, un archivo de prueba suele ser un programa C cuyos comentarios contienen **directivas**, instrucciones que lee el banco.

```c
/* { dg-do compile } */                        // instrucción: compilar sin ejecutar
/* { dg-options "-O2" } */                     // con la optimización -O2
int duplicar(int x) { return x * 2; }          // la función que compilar
/* { dg-final { scan-assembler-not "imul" } } */  // superada si «imul» no aparece
```

El **ensamblador** es la forma legible de las instrucciones del procesador, que el compilador produce antes del programa final. `imul` es una instrucción de multiplicación: esta prueba comprueba que el compilador ha encontrado algo más sencillo para duplicar un número.

| Directiva | Función |
|---|---|
| `dg-do` | dice hasta dónde llegar: `preprocess`, `compile`, `run`... |
| `dg-options` | añade opciones al compilador |
| `dg-final` | comprueba algo una vez hecha la compilación |
| `scan-assembler` | (dentro de `dg-final`) el ensamblador producido debe contener este motivo |

La [lista de directivas](https://gcc.gnu.org/onlinedocs/gccint/Directives.html) está en la documentación interna de GCC. Una directiva que el banco no sabe evaluar produce un `ERROR`. Ejemplo real, acortado con los puntos suspensivos: `syntax error for " dg-do-if ... sse2_runtime ... sse4_runtime "`.

## Leer un resumen

El **resumen** es el bloque de contadores que se muestra al final.

### Glibc

```text
=== Summary of results ===
   4 FAIL
6452 PASS
 632 UNSUPPORTED
  16 XFAIL
   4 XPASS
```

`make check` termina con error en cuanto una prueba tiene un estado distinto de `PASS`, `XPASS`, `XFAIL` o `UNSUPPORTED`: aquí bastan los 4 `FAIL`. Por tanto, un error al final del comando (un [código de salida](/?c=langages&s=c&p=exit-et-codes-de-retour) distinto de 0) no dice si el problema es grave.

Justo antes de los contadores, Glibc muestra las líneas que no son ni `PASS` ni `XFAIL`, pero los pocos `FAIL` quedan ahogados entre cientos de `UNSUPPORTED`. La lista completa está en el archivo `tests.sum` de la carpeta de construcción. El comando [`grep`](/?c=langages&s=bash&p=traitement-de-texte) solo muestra las líneas que corresponden a un **patrón** (un modelo de texto buscado).

```bash
# ^ = inicio de línea, (a|b) = a o b: conserva solo los estados que examinar
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED)" tests.sum
```

La salida de cada prueba, lo que escribió mientras se ejecutaba, se conserva en un archivo `.out` con su nombre, por ejemplo `io/tst-lchmod.out`.

### GCC

GCC prueba varios **componentes** (el compilador C, el de C++, bibliotecas...) y muestra un resumen para cada uno. El script `test_summary`, incluido con las fuentes, los reúne. El signo `|` envía la salida de un comando al siguiente (ver las [redirecciones y pipes](/?c=langages&s=bash&p=redirections-et-pipes)).

```bash
# -A7: muestra cada línea que contiene «Summ» y las 7 líneas siguientes
../contrib/test_summary | grep -A7 Summ

# la lista detallada de un componente, aquí el compilador C
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED)" gcc/testsuite/gcc/gcc.sum
```

## Una prueba que supera su plazo

Una prueba bloqueada no debe bloquear toda la suite: el banco la detiene al cabo de un **plazo**. En Glibc es de 20 segundos por defecto (algunas pruebas fijan el suyo), multiplicado por la [variable de entorno](/?c=langages&s=bash&p=variables-denvironnement) `TIMEOUTFACTOR` (un ajuste con nombre, transmitido al programa lanzado). El valor es un número entero.

El archivo `.out` de la prueba contiene entonces:

```text
Timed out: killed the child process
```

Le siguen dos **marcas de tiempo** (fechas con precisión de segundo o mejor):

| Línea del `.out` | Qué fecha |
|---|---|
| `Termination time` | el momento en que el banco detuvo la prueba |
| `Last write to standard output` | la última vez que la prueba escribió algo |

Si la prueba no ha escrito nada desde que arrancó, la diferencia entre las dos vale aproximadamente el plazo. Ejemplo observado: 14:27:58 y 14:28:18, es decir, 20 segundos.

Una máquina lenta, cargada o [virtual](/?c=infrastructure-devops&s=administration-systeme&p=virtualisation-et-choix-dos) (un ordenador simulado por otro) puede superar el plazo sin que el programa tenga el menor defecto. Se vuelve a lanzar solo esa prueba con un plazo más largo.

```bash
# desde la carpeta de construcción
# $(...) se sustituye por la salida de find: todos los archivos .out bajo esta carpeta
# \* transmite el asterisco a find sin que el shell (el que lee los comandos) lo sustituya
grep "Timed out" $(find -name \*.out)

# vuelve a lanzar una sola prueba, con un plazo diez veces mayor
TIMEOUTFACTOR=10 make test t=stdlib/test-bz22786
```

```text
una prueba está en FAIL
  │
  v
leer su archivo .out: ¿contiene «Timed out»?
  │
  ├── no ──> buscar la causa (mensaje de error del .out)
  │
  └── sí ──> volver a lanzar con un TIMEOUTFACTOR mayor
                │
                ├── PASS ──> máquina demasiado lenta para el plazo
                │
                └── FAIL ──> buscar la causa
```

La prueba `stdlib/test-bz22786`, que construye una ruta de más de 2 GiB (unos 2000 millones de bytes), es un ejemplo de prueba larga.

## Comparar con registros de referencia

Un número de fallos no quiere decir nada por sí solo. Hace falta un punto de comparación: un **registro de referencia**, la grabación de la misma suite lanzada por alguien cuya construcción se da por buena.

| Fuente | Contenido |
|---|---|
| El libro LFS | los [registros de sus propias construcciones](https://www.linuxfromscratch.org/lfs/build-logs/12.4/), en dos máquinas nombradas según su procesador (Ultra5-125H e i7-14700K), en una subcarpeta `test-logs/` |
| El proyecto GCC | los resultados enviados a la lista de correo [gcc-testresults](https://gcc.gnu.org/ml/gcc-testresults/) (correos públicos, que reciben todos los suscriptores), como aconseja su [página sobre las pruebas](https://gcc.gnu.org/install/test.html) |

### Glibc: los totales

Estas cifras proceden de Glibc 2.42, construida según el libro LFS 12.4: una construcción en una máquina virtual y los dos registros del libro.

| Estado | Máquina virtual | i7-14700K | Ultra5-125H |
|---|---|---|---|
| `PASS` | 6452 | 6563 | 6564 |
| `UNSUPPORTED` | 632 | 521 | 521 |
| `XFAIL` | 16 | 16 | 16 |
| `XPASS` | 4 | 4 | 4 |
| `FAIL` | 4 | 4 | 3 |
| **Total** | 7108 | 7108 | 7108 |

El total es el mismo en todas partes. La máquina virtual tiene un centenar menos de `PASS` y otros tantos `UNSUPPORTED` de más. Los registros de referencia también contienen `FAIL`: el libro considera normales algunos fallos que dependen de la máquina y [cita los más frecuentes](https://www.linuxfromscratch.org/lfs/view/12.4/chapter08/glibc.html).

### GCC: las listas, no solo los totales

Para GCC 15.2.0, el bloque del compilador C da lo siguiente.

| Contador | Máquina virtual | Las dos referencias |
|---|---|---|
| `expected passes` | 211 195 | 211 470 |
| `unexpected failures` | 6 | 4 |
| `expected failures` | 1476 | 1476 |

Seis frente a cuatro: solo los nombres permiten saber cuáles son nuevos.

| Lo que se encuentra | Máquina virtual | Referencias | Conclusión |
|---|---|---|---|
| 4 fallos en `pr90579.c` | sí | sí | conocidos, anunciados por el libro |
| 2 fallos en `vect-pr114375.c` | sí | no | propios de esta máquina |
| 16 líneas `ERROR`, en 4 archivos | sí | no | propios de esta máquina |

La [regla del libro](https://www.linuxfromscratch.org/lfs/view/12.4/chapter08/gcc.html): algunos fallos inesperados son a veces inevitables, algunos dependen del hardware, y mientras los resultados no difieran mucho de los de los registros, se puede continuar.

### Comparar las listas automáticamente

| Comando | Función aquí |
|---|---|
| [`curl`](https://curl.se/docs/manpage.html) | descarga un archivo desde una dirección web |
| `tr -d '\\'` | elimina todas las barras invertidas `\` |
| `sort -u` | ordena las líneas y elimina los duplicados |
| `comm -23 a b` | muestra las líneas presentes en `a` pero no en `b` (archivos ordenados) |

El `tr` evita una trampa: un registro puede escribir la misma prueba dos veces, con un número distinto de barras `\` (en las dos referencias, 8 líneas `FAIL` para 4 fallos). Sin esta limpieza, `sort -u` las cuenta como líneas distintas.

```bash
# dirección del registro de GCC de una de las dos máquinas del libro
base=https://www.linuxfromscratch.org/lfs/build-logs/12.4/i7-14700K/test-logs
# descarga ese registro con el nombre referencia.log
# -f: falla si el servidor responde con un error; -sS: solo muestra los errores
# -L: sigue las redirecciones a otra dirección; -o: nombre del archivo escrito
curl -fsSL -o referencia.log "$base/827-gcc-15.2.0"

# los estados que examinar en casa, sin \ y sin duplicados
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED):" gcc/testsuite/gcc/gcc.sum |
  tr -d '\\' | sort -u > mis-fallos.txt
# los mismos en la referencia (-a: trata el registro como texto)
grep -aE "^(FAIL|XPASS|ERROR|UNRESOLVED):" referencia.log |
  tr -d '\\' | sort -u > fallos-referencia.txt

# lo que solo me pasa a mí
comm -23 mis-fallos.txt fallos-referencia.txt
```

Una lista vacía significa que todos sus fallos existen también en la referencia. Cada línea mostrada es una prueba que examinar.

## Las trampas

| Trampa | Consecuencia | Alternativa |
|---|---|---|
| Juzgar por el código de salida de `make check` | uno se atasca en fallos que la referencia también tiene | leer el resumen y después la lista |
| Leer solo el resumen | se ignora qué pruebas han fallado y los `ERROR` de DejaGnu | buscar en los archivos `.sum` |
| Comparar solo los totales | un fallo nuevo puede compensar un fallo desaparecido | comparar los nombres de las pruebas |
| Ignorar un `FAIL` «porque siempre hay alguno» | un defecto real pasa inadvertido | leer su salida y buscar la causa |
| Concluir que hay un error ante un «Timed out» | tiempo perdido en una máquina simplemente lenta | volver a lanzar con un plazo mayor |
| Contar las líneas de un registro | una misma prueba puede figurar dos veces | quitar duplicados, o leer el resumen |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Guardar toda la salida en un archivo (`make -k check 2>&1 \| tee registro.log`: [`2>&1`](/?c=langages&s=bash&p=redirections-et-pipes) conserva también los errores, `tee` muestra y escribe) | la suite puede ser larga y no se relanza para releer una línea |
| Listar los `FAIL`, `XPASS`, `ERROR` y `UNRESOLVED` | son los únicos que examinar |
| Comparar con una referencia de la **misma versión** del programa | las pruebas cambian de una versión a otra |
| Relanzar una sola prueba, no toda la suite | más rápido y legible |
| Anotar la causa de cada fallo aceptado | la próxima construcción se compara en unos minutos |

## Lo que hay que recordar

| Noción | A recordar |
|---|---|
| Estados | `FAIL`, `UNRESOLVED` y `ERROR` hay que examinarlos; `XFAIL` está previsto, `UNSUPPORTED` no es aplicable |
| Resumen | cuenta; los archivos `.sum` nombran las pruebas y los `.out` (Glibc) dan su salida |
| Plazo superado | relanzar con `TIMEOUTFACTOR` antes de sospechar del programa |
| Referencia | comparar las listas de pruebas, no solo los totales |
| Decisión | unos pocos fallos conocidos no bloquean; una diferencia importante o inexplicada, sí |
