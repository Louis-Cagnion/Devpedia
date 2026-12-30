---
order: 9
---

# Redirecciones y pipes

Cada comando Unix se comunica por defecto vía tres flujos: la **entrada estándar** (`stdin`, lo que lee), la **salida estándar** (`stdout`, lo que muestra normalmente) y la **salida de error** (`stderr`, adonde van los mensajes de error). Las redirecciones y los pipes permiten redirigir estos flujos hacia un archivo o hacia otro comando, en lugar de hacia la terminal.

> **Nota:** estos "flujos" son en realidad **descriptores de archivo** numerados (`0`, `1`, `2`): ver [el capítulo sobre llamadas al sistema y descriptores de archivo](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs) (sección C) para lo que ocurre realmente a nivel del sistema operativo cuando se redirigen.

## Redirigir la salida a un archivo

```bash
echo "Hola" > archivo.txt       # sobrescribe archivo.txt (o lo crea) con este contenido
echo "Otra vez" >> archivo.txt  # añade al final de archivo.txt, sin sobrescribir
```

> **Nota:** `>` sobrescribe silenciosamente el contenido existente del archivo destino: un error clásico es usar `>` donde se quería `>>`, perdiendo el contenido anterior sin aviso.

## Redirigir la entrada desde un archivo

```bash
# lee lista.txt como entrada estándar de "sort", en lugar de esperar entrada de teclado
sort < lista.txt
```

### La trampa: leer y escribir el mismo archivo

Con `comando < f > f`, el shell (el programa que lee y ejecuta los comandos) prepara las redirecciones **antes** de lanzar el comando. Por tanto, `> f` vacía `f`, y el comando lee un archivo vacío: el contenido se pierde, sin mensaje de error.

```bash
sort < lista.txt > lista.txt     # lista.txt se vacía antes de leerlo: queda vacío
sort < lista.txt > ordenada.txt  # correcto: el resultado va a OTRO archivo
mv ordenada.txt lista.txt        # después "mv" (renombrar) sustituye al original
```

`sort` ordena líneas (véase [el procesamiento de texto](/?c=langages&s=bash&p=traitement-de-texte)).

## Redirigir la salida de error

Los flujos están numerados: `0` = entrada estándar, `1` = salida estándar, `2` = salida de error.

```bash
comando_que_falla 2> errores.log        # solo la salida de error va a errores.log
comando 1> salida.log 2> errores.log    # separa salida normal y errores en dos archivos
# redirige stdout a todo.log, LUEGO stderr hacia donde va stdout
comando > todo.log 2>&1
comando &> todo.log                     # atajo Bash equivalente a "> todo.log 2>&1"
```

> **Nota:** el orden importa para `2>&1`. `2>&1 > archivo` **no** funciona como se espera: en ese momento, `2` sigue redirigido a la terminal (la salida estándar de entonces), y solo `1` va después a `archivo`. Hay que escribir `> archivo 2>&1`: primero redirigir `1` a `archivo`, luego hacer que `2` apunte al mismo destino que `1` **en ese instante preciso**.

## `/dev/null`: ignorar una salida

Un archivo especial que "se traga" todo lo que se le escribe, sin almacenar nunca nada: útil para suprimir un flujo que no se necesita:

```bash
comando_ruidoso > /dev/null 2>&1   # ignora toda salida normal Y todo error
```

## Los pipes (`|`): encadenar comandos

Un pipe conecta la salida estándar de un comando con la entrada estándar del siguiente:

```bash
ls -l | grep ".txt"               # conserva solo las líneas que contienen ".txt"
grep "404" access.log | wc -l     # cuenta las líneas que contienen "404" en el archivo
ps aux | sort -k 3 -nr | head -5  # los 5 procesos que más CPU consumen
```

Cada comando de un pipe se ejecuta simultáneamente, alimentando la salida de uno la entrada del siguiente sobre la marcha: no es una ejecución secuencial con almacenamiento intermedio.

### Un pipe transmite lo que se escribe, no lo que se lee

Un pipe (en español, «tubería») transmite al comando de la derecha el texto que el de la izquierda ha **escrito**, nunca los datos que ha **leído**. La redirección `<` se coloca, por tanto, en el comando que debe leer el archivo.

La trampa aparece con una **suma de comprobación**: una corta secuencia de caracteres calculada a partir de un contenido (una [huella por hash](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage)), que cambia si el contenido cambia. El comando [`sha1sum`](https://www.gnu.org/software/coreutils/manual/html_node/sha1sum-invocation.html) la calcula; con `-c` (*check*, comprobar), la vuelve a calcular y la compara con la anotada en un archivo.

```bash
echo "contenido a proteger" > datos.bin        # crea un pequeño archivo de ejemplo
sha1sum < datos.bin > suma.sha1                # anota su suma en suma.sha1
sha1sum -c suma.sha1 < datos.bin               # OK: sha1sum lee el archivo
sha1sum < datos.bin | sha1sum -c suma.sha1     # FAILED: recibe el texto de la suma
```

| Detalle de `sha1sum -c` | Consecuencia |
|---|---|
| En un archivo de sumas, el nombre `-` designa la entrada estándar | Sin redirección ni pipe, `sha1sum -c suma.sha1` espera una entrada por teclado |
| Cada nombre dado tras `-c` es un archivo que **enumera sumas** | `sha1sum -c datos.bin` falla: `datos.bin` no contiene ninguna suma que comprobar |

La tercera línea muestra `-: OK` y la cuarta `-: FAILED` (el texto varía según el idioma del sistema). En la cuarta, el segundo `sha1sum` calcula la suma de la línea escrita por el primero, y no la del archivo.

## Encadenar comandos según su resultado: `;`, `&&`, `||`

Un pipe hace circular **datos**. Estos tres operadores, en cambio, controlan la **ejecución**: deciden si el comando siguiente se lanza, según el código de salida del anterior (`0` = éxito, ver [Escribir y ejecutar un script Bash](/?c=shells&s=bash&p=scripts-et-shebang)).

```bash
comando1 ; comando2   # lanza comando2 en cualquier caso
comando1 && comando2  # lanza comando2 SOLO si comando1 tuvo éxito
comando1 || comando2  # lanza comando2 SOLO si comando1 falló
```

En la práctica:

```bash
mkdir -p build && cd build                 # solo entra en la carpeta si se creó correctamente
./configure && make && make install        # la cadena se detiene en cuanto un paso falla
grep -q "TODO" *.md || echo "ningún TODO"  # mensaje de repliegue si grep no encuentra nada
```

Se habla de evaluación en **cortocircuito** (*short-circuit*): `&&` solo ejecuta lo siguiente si es necesario, exactamente como los operadores lógicos de otros lenguajes.

> No confundas estos `&&`/`||` con los vistos en el capítulo sobre condiciones. Dentro de `[[ ... ]]`, son operadores **lógicos** que combinan dos pruebas. Entre dos comandos, son operadores de **control de flujo** basados en los códigos de salida. La grafía es idéntica, el papel es diferente.

### La trampa del `&& ... || ...`

Escribir un "si/si no" en una línea es tentador, pero no se comporta como un `if/else`:

```bash
comando && echo "OK" || echo "FALLO"
```

Si `comando` tiene éxito pero `echo "OK"` falla (caso raro pero posible, por ejemplo si la salida está cerrada), entonces el `||` se dispara y `FALLO` se muestra **también**. Para una lógica condicional real, un `if` explícito es más seguro:

```bash
if comando; then echo "OK"; else echo "FALLO"; fi
```

### Atención con `set -e`

Un comando colocado a la izquierda de un `&&` o un `||` se considera "probado": su fallo **no interrumpe** el script incluso bajo `set -e`. Esto es lo que permite escribir `grep patron archivo || true` para neutralizar voluntariamente un fallo esperado, pero también es una fuente de sorpresa si se creía que `set -e` protegía toda la línea.

## Mezclar salida y errores en un tubo: el búfer de 4 KB

`2>&1` envía los errores (stderr) al mismo sitio que la salida normal (stdout). Hacia una terminal, el orden de visualización es el del programa. Hacia un tubo (`|`) o un archivo, ya no es cierto: un programa en C guarda su salida normal en memoria en un **búfer** (una zona de espera) de 4096 bytes, que solo escribe cuando está lleno, mientras que escribe sus errores de inmediato.

```c
#include <stdio.h>

int main(void)
{
    for (int i = 1; i <= 300; i++) {
        printf("linea %03d: una linea de texto lo bastante larga para llenar el bufer\n", i);
        if (i == 150)
            fprintf(stderr, "ERROR: problema en la línea 150\n");
    }
    return 0;
}
```

```bash
./programa 2>&1 | grep -B1 -A1 ERROR             # salida normal con búfer por bloques
stdbuf -oL ./programa 2>&1 | grep -B1 -A1 ERROR  # búfer por línea
```

El programa escribe 300 líneas de 69 bytes y un error después de la línea 150. En un tubo, el error llega **por adelantado** (se cuela tras los bloques de 4096 bytes ya escritos, antes de las líneas que siguen en el búfer) y **corta una línea en dos**:

```text
linea 118: una linea de texto lo bastante larga para llenar el bufer
linea 119: una linea de texto lo bastante larga paERROR: problema en la línea 150
ra llenar el bufer
```

Con un búfer por línea, el orden es el del programa:

```text
linea 150: una linea de texto lo bastante larga para llenar el bufer
ERROR: problema en la línea 150
linea 151: una linea de texto lo bastante larga para llenar el bufer
```

| Salida hacia | Búfer de stdout | Error y salida normal |
|---|---|---|
| Terminal | Por línea | En el orden del programa |
| Tubo o archivo | Por bloques de 4096 bytes | Error por adelantado, línea cortada en dos |

| Remedio | Efecto |
|---|---|
| `stdbuf -oL comando` | Fuerza el búfer por línea sin tocar el programa; solo vale para programas en C enlazados dinámicamente a la biblioteca estándar ([manual de `stdbuf`](https://www.gnu.org/software/coreutils/manual/html_node/stdbuf-invocation.html)) |
| `setvbuf(stdout, NULL, _IOLBF, 0)` al principio del programa | Búfer por línea (probado: salida en orden) |
| `fflush(stdout)` antes de escribir en `stderr` | Vacía primero el búfer |
| `python3 -u` | Python sin búfer |

> **Trampa:** el defecto no se ve en pantalla, solo en un archivo de registro, una salida de pipeline o un `| tee`: un diagnóstico hecho a mano en una terminal no lo reproduce.
>
> **Trampa:** un búfer sin vaciar se **pierde** si el programa falla. Probado: un programa que escribe un mensaje y luego llama a `abort()` no envía **ninguna línea** a un tubo, mientras que el mismo mensaje aparece en una terminal. Los últimos mensajes antes del incidente, los más útiles, desaparecen.
>
> **Buena práctica:** para toda salida leída en directo (registro, integración continua), pedir un búfer por línea; y comprobar el orden de los errores en un archivo, no solo en pantalla.

## `tee`: redirigir conservando la visualización

`tee` escribe su salida a la vez en un archivo **y** hacia la salida estándar (útil para ver un resultado mientras se guarda):

```bash
ls -l | tee resultados.txt   # muestra el resultado en pantalla Y lo guarda en resultados.txt
```

## Resumen de símbolos

| Símbolo | Efecto |
|---|---|
| `>` | Redirige la salida estándar, sobrescribe el archivo |
| `>>` | Redirige la salida estándar, añade al final |
| `<` | Redirige la entrada estándar desde un archivo |
| `2>` | Redirige la salida de error |
| `&>` | Redirige salida estándar Y error hacia el mismo destino |
| `\|` | Conecta la salida de un comando con la entrada del siguiente |
| `;` | Encadena dos comandos, sin condición |
| `&&` | Ejecuta el siguiente solo si el anterior tuvo éxito |
| `\|\|` | Ejecuta el siguiente solo si el anterior falló |

## Las trampas

| Trampa | Por qué es un problema |
|---|---|
| `>` en lugar de `>>` | `>` sobrescribe silenciosamente el contenido de un archivo existente |
| `comando < f > f` | `f` se vacía antes de leerlo: su contenido se pierde |
| `2>&1 > archivo` | La salida de error se queda en la terminal: el orden de las redirecciones importa |
| `2>&1` hacia un pipe o un archivo | Con el búfer por bloques: error por adelantado, línea cortada |
| Fallo con un búfer sin vaciar | Se pierden los últimos mensajes |
| `... \| sha1sum -c suma.sha1` | La suma se calcula sobre el texto recibido, no sobre el archivo leído a la izquierda |
| `comando && ... \|\| ...` | No es un `if/else`: pueden mostrarse los dos mensajes |
| `&&` o `\|\|` bajo `set -e` | El fallo del comando de la izquierda no interrumpe el script |

## Buenas prácticas

| Buena práctica | Efecto |
|---|---|
| Escribir `> archivo 2>&1`, nunca al revés | La salida normal y los errores van los dos al archivo |
| Escribir el resultado en un archivo distinto del leído | El original queda intacto durante la lectura |
| Colocar `<` en el comando que debe leer el archivo | Recibe los datos, no el texto de otro comando |
| Preferir un `if` explícito a `&& ... \|\| ...` | La lógica importante se comporta como se espera |
| Pedir un búfer por línea (`stdbuf -oL`, `setvbuf`) | Una salida leída en directo queda en orden |

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| `>`, `>>`, `<`, `2>` | Unen los flujos `stdin`, `stdout` y `stderr` con archivos |
| `\|` | Conecta la salida de un comando con la entrada del siguiente |
| `;`, `&&`, `\|\|` | Encadenan comandos, sin condición o según el código de salida |
| `2>&1` | Fusiona `stderr` en `stdout` |
| `/dev/null` | Ignora una salida |
| `tee` | Muestra y guarda a la vez |