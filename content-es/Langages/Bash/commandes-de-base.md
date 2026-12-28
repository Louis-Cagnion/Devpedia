---
order: 1
---

# Comandos básicos

Este capítulo asume ya adquirido lo que es una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) y una [ruta de archivo](/?c=fondamentaux&s=bases-de-l-informatique&p=arborescence-et-chemins): cubre los primerísimos comandos de Bash usados en una terminal, incluso antes de escribir el menor script.

## Moverse: `cd` y `pwd`

```bash
pwd           # muestra la carpeta actual (Print Working Directory)
cd Documentos # se mueve a la subcarpeta "Documentos"
cd ..         # sube un nivel
cd -          # vuelve a la carpeta anterior
```

> **Trampa:** `cd` sin argumento no "no hace nada": te lleva directamente a la carpeta personal (`$HOME`), lo que sorprende a quien esperaba quedarse en el mismo sitio.
>
> **Buena práctica:** comprobar tu posición con `pwd` después de un `cd` sin argumento, en lugar de suponer que te quedaste en el mismo lugar.

## Listar una carpeta: `ls`

Un **archivo oculto** es un archivo corriente cuyo nombre empieza por un punto (`.env`, `.gitconfig`): `ls` no lo muestra si no se le pide.

```bash
ls     # lista el contenido de la carpeta actual, sin los archivos ocultos
ls -a  # todo, incluidos los ocultos y las dos entradas "." y ".."
ls -A  # todos los ocultos, pero sin "." ni ".."
ls -l  # muestra los detalles (permisos, tamaño, fecha) en lugar de solo los nombres
```

`.` designa la propia carpeta y `..` su carpeta padre (la que la contiene).

| Opción | Efecto |
|---|---|
| `-a` (*all*, todo) | Muestra también los archivos/carpetas ocultos, más `.` y `..` |
| `-A` (*almost all*, casi todo) | Muestra los ocultos sin `.` ni `..`: la lista más legible en el día a día |
| `-l` (*long*) | Formato detallado (una línea por archivo, con [permisos](/?c=langages&s=bash&p=permissions-et-fichiers#leer-los-permisos-con-ls-l) y tamaño) |
| `-la` | `-l` y `-a` combinadas: el orden de las letras no importa |
| `-d` (*directory*, carpeta) | Lista la carpeta misma, sin entrar en ella |

`ls -la` tiene la ventaja de mostrar `.` y `..`: su línea da los permisos, el propietario y la fecha de la propia carpeta y de su padre.

Un archivo oculto se designa por su nombre, sin ninguna opción. El punto es solo una convención de visualización, nunca una protección: son los permisos los que deciden el acceso.

```bash
ls -l .gitconfig  # muestra la línea detallada de ese archivo oculto
```

### `-d`: la carpeta y no su contenido

Dar una carpeta a `ls` muestra lo que **contiene**. `-d` pide la línea de la carpeta **misma**, por ejemplo para leer sus permisos.

```bash
ls -ld proyecto  # permisos, propietario y fecha de la carpeta "proyecto"
ls -l proyecto   # para comparar: las líneas de los archivos guardados en "proyecto"
ls -d gcc*       # los nombres que empiezan por "gcc", sin listar el interior de las carpetas
```

El asterisco `*` sustituye a cualquier secuencia de caracteres (véanse [los comodines](/?c=langages&s=bash&p=expansion-et-jokers)). Sin `-d`, `ls gcc*` mostraría el contenido de cada carpeta encontrada.

## Leer el contenido de un archivo: `cat`

```bash
cat archivo.txt   # muestra todo el contenido del archivo en la terminal
cat a.txt b.txt   # muestra a.txt y después b.txt a continuación
```

Este segundo uso da nombre al comando: `cat` abrevia *concatenate*, «poner uno detrás de otro».

> **Nota:** para un archivo demasiado largo para caber en una pantalla, ver el capítulo sobre procesamiento de texto (`less`, `head`, `tail`); `cat` muestra todo de golpe, sin paginación.

> **Trampa:** usar `cat` sobre un archivo binario (una imagen, un ejecutable) en lugar de un archivo de texto. La terminal intenta mostrar bytes que no son texto válido, lo que puede dejarla visualmente corrupta (caracteres extraños, colores que persisten), sin haber roto nada realmente.
>
> **Buena práctica:** reservar `cat` solo para archivos de texto conocidos. Si la terminal queda mostrada de forma incoherente tras este tipo de error, el comando `reset` (o cerrar/reabrir la terminal) la devuelve a un estado limpio.

## Escribir un archivo pequeño: `echo` y `>`

`echo` muestra el texto que se le da. El signo `>` envía esa salida a un archivo en lugar de a la terminal (es una [redirección](/?c=langages&s=bash&p=redirections-et-pipes#redirigir-la-salida-a-un-archivo)): así se crea un archivo sin abrir un editor de texto.

```bash
echo 'Precio : $5 *' > nota.txt  # escribe exactamente ese texto en nota.txt
cat nota.txt                     # muestra: Precio : $5 *
```

El **shell** es el programa que lee la línea escrita (aquí Bash). Entre comillas simples `'...'`, no interpreta nada: `$` y `*` siguen siendo simples caracteres. Si `nota.txt` ya existía, se **vacía antes de escribir**: su contenido anterior se pierde.

## Crear, copiar, mover, eliminar

Estos comandos se cubren junto con el sistema de permisos, en el capítulo siguiente: [Permisos y manipulación de archivos](/?c=langages&s=bash&p=permissions-et-fichiers#comandos-basicos-sobre-archivos).

### `rmdir`: eliminar solo una carpeta vacía

`rmdir` (*remove directory*) elimina una carpeta vacía y **rechaza** una carpeta que contenga algo, aunque sea un archivo oculto.

```bash
mkdir borrador          # crea una carpeta vacía
rmdir borrador          # la elimina, sin mostrar nada
mkdir llena             # crea una segunda carpeta
touch llena/notas.txt   # crea en ella un archivo vacío
rmdir llena             # rechazado: "El directorio no está vacío", no se elimina nada
```

Es más seguro que `rm -rf`, que elimina una carpeta y todo su contenido sin confirmación. La diferencia importa sobre todo cuando el nombre viene de una [variable](/?c=langages&s=bash&p=variables) (un valor guardado bajo un nombre): si designa la carpeta equivocada, `rmdir` no destruye ningún archivo.

## Crear un acceso directo: `ln -s`

Un **enlace simbólico** es un pequeño archivo que contiene la ruta de otro archivo o carpeta, como un acceso directo. `ln` (*link*, enlace) lo crea con la opción `-s`. Primero va el destino, después el nombre del enlace.

```bash
mkdir -p backups/ene backups/feb  # crea dos carpetas (-p crea también "backups")
ln -s backups/ene latest          # crea el enlace "latest", que lleva a backups/ene
ls -ld latest                     # la línea termina en: latest -> backups/ene
```

Sin `-s`, `ln` crea un **enlace físico**: un segundo nombre para el mismo contenido, imposible para una carpeta.

### Cambiar el destino de un enlace a una carpeta

Si el nombre pedido ya es un enlace a una carpeta, `ln` lo sigue y coloca el nuevo enlace **dentro** de esa carpeta, con un éxito aparente y sin mensaje.

```bash
ln -s backups/feb latest    # ningún mensaje, pero crea backups/ene/feb
readlink latest             # muestra el destino del enlace: backups/ene, sin cambios
rm backups/ene/feb          # elimina el enlace creado por error
ln -sfn backups/feb latest  # sustituye el propio enlace
readlink latest             # muestra: backups/feb
```

| Opción de `ln` | Sentido | Efecto |
|---|---|---|
| `-s` | *symbolic* | Crea un enlace simbólico |
| `-f` | *force* | Sustituye un nombre que ya existe |
| `-n` | *no-dereference*, no seguir | Trata un enlace a una carpeta como un archivo corriente, sin entrar en él |

`-f` solo no basta: `ln -sf` sigue escribiendo en `backups/ene`. Y `-n` solo afecta a los enlaces: si `latest` es una carpeta real, el enlace se crea dentro.

## Comprobar que los archivos están intactos: `md5sum -c`

Una **huella** es una secuencia de caracteres calculada a partir del contenido de un archivo: si el contenido cambia, la huella cambia. `md5sum` la calcula con el método de cálculo MD5; `md5sum -c` (*check*, comprobar) vuelve a leer un archivo de huellas y controla cada archivo listado.

```bash
md5sum a.txt b.txt > huellas.md5     # anota la huella de cada archivo
md5sum -c huellas.md5                # a.txt: OK, luego b.txt: OK
echo 'añadido' >> b.txt              # ">>" añade una línea al final de b.txt
md5sum -c huellas.md5                # a.txt: OK, luego b.txt: FAILED
```

| Situación | Lo que muestra `md5sum -c` (texto según el idioma del sistema) |
|---|---|
| Contenido idéntico | `OK` |
| Contenido modificado | `FAILED`, y luego una advertencia final |
| Archivo listado pero ausente | `FAILED open or read` |

MD5 detecta una descarga dañada, no una falsificación voluntaria: se pueden fabricar dos contenidos distintos con la misma huella. Cuando el autor publique una huella SHA-256 (un método de cálculo más seguro), usa `sha256sum -c` (véase [descargar y verificar un archivo](/?c=infrastructure-devops&s=docker&p=dockerfile#descargar-un-archivo-y-verificarlo)). Documentación: [`md5sum`](https://www.gnu.org/software/coreutils/manual/html_node/md5sum-invocation.html).

## Saber qué programa responde: `command -v`

Para lanzar un programa, el shell lo busca en las carpetas de [la variable `PATH`](/?c=langages&s=bash&p=variables-denvironnement#path-como-encuentra-el-shell-un-comando). `command -v NOMBRE` muestra la ruta del primero que encuentra.

```bash
command -v ls               # muestra, por ejemplo: /usr/bin/ls
command -v comando-ausente  # no muestra nada
command -v cd               # muestra: cd (comando interno de Bash, sin ruta)
```

Cuando el nombre no existe, el [código de salida](/?c=langages&s=bash&p=scripts-et-shebang#codigos-de-salida-exit) (el número que señala éxito o fracaso) vale 1. Para un alias (un atajo de comando), se muestra su definición. Un uso en un Makefile (el archivo que describe cómo construir un programa) se muestra en [comprobar la presencia de una herramienta](/?c=langages&s=c&p=makefiles#comprobar-la-presencia-de-una-herramienta-o-de-una-biblioteca).

## Conocer el espacio libre: `df -h`

`df` (*disk free*) muestra el espacio total, usado y disponible en el disco. `-h` (*human-readable*) escribe los tamaños con unidades legibles (`G` para gigabytes, unos miles de millones de bytes). Se pueden dar varias rutas a la vez.

```bash
df -h / /dev/shm  # una línea por cada ruta dada
```

```text
S.ficheros     Tamaño Usados  Disp Uso% Montado en
/dev/nvme0n1p2   468G   344G  100G  78% /
tmpfs            7,5G   199M  7,3G   3% /dev/shm
```

Cada línea describe el **sistema de archivos** (un espacio de almacenamiento, por ejemplo una parte del disco) que contiene la ruta. La columna «Montado en» indica la carpeta por la que se accede a él. Dos rutas situadas en el mismo espacio dan dos líneas idénticas.

## Entender un fallo de `configure`: `config.log`

Muchos programas distribuidos en código fuente contienen un script (un archivo de comandos) llamado `configure`. Comprueba que la máquina tiene las herramientas necesarias antes de la [compilación](/?c=langages&s=c&p=compilation) (la transformación del código en programa). Lo produce la herramienta [Autoconf](https://www.gnu.org/software/autoconf/) y anota el detalle de sus pruebas en el archivo `config.log`, creado en la carpeta actual.

```bash
./configure                  # lanza las comprobaciones; "./" : el script de esta carpeta
grep -n 'PATH:' config.log   # las carpetas donde se buscan los programas
grep -n 'error' config.log   # las líneas de error, con su número
```

`grep` muestra las líneas que contienen un texto (véase [procesamiento de texto](/?c=langages&s=bash&p=traitement-de-texte)), y `-n` añade su número.

| Búsqueda | Qué permite ver |
|---|---|
| `PATH:` | Una herramienta instalada sigue sin encontrarse si su carpeta falta en esta lista |
| `error` | El mensaje de fallo; las líneas anteriores muestran la prueba que no funcionó |

## Obtener ayuda: `man` y `--help`

```bash
man ls     # abre el manual completo del comando ls (q para salir)
ls --help  # resumen más corto, directamente en la terminal
```

### El manual está dividido en varias secciones

`man` no cubre solo los comandos de terminal: es el manual de todo el sistema, dividido en **secciones numeradas**, cada una dedicada a una categoría diferente de tema.

| Sección | Contenido |
|---|---|
| 1 | Comandos de usuario (los que se escriben en una terminal: `ls`, `cd`, `grep`...) |
| 2 | Llamadas al sistema (funciones proporcionadas directamente por el kernel de Linux) |
| 3 | Funciones de biblioteca del lenguaje C (`printf`, `malloc`...) |
| 5 | Formatos de archivo y convenciones (ej. la estructura de `/etc/passwd`) |
| 7 | Varios: convenciones generales, protocolos |
| 8 | Comandos de administración del sistema (generalmente reservados a root) |

Esto se vuelve concreto en cuanto un mismo nombre existe en **varias** secciones a la vez: `printf` es a la vez un comando de terminal (sección 1) y una función del lenguaje C (sección 3, cf. [capítulo C dedicado](/?c=langages&s=c&p=fonctions-variadiques)), y son dos páginas de manual completamente diferentes:

```bash
man printf    # sin precisar, abre la sección más baja encontrada: aquí, la 1 (comando)
man 3 printf  # fuerza la apertura de la sección 3: la función C, no el comando
```

Para saber en qué secciones existe un nombre antes de elegir:

```bash
man -f printf  # lista todas las secciones donde "printf" tiene una página de manual
whatis printf  # equivalente, con una descripción de una línea para cada una
```

### Trampa: `man cd` no funciona como se espera

```bash
man cd
# No manual entry for cd
```

`cd` no es un programa separado en el disco: es un **comando interno** (*builtin*), ejecutado directamente por Bash mismo en lugar de lanzado como un proceso aparte (ver [Ejecutar un comando: builtin vs externo](/?c=langages&s=bash&p=architecture-dun-shell) para saber por qué `cd` debe funcionar obligatoriamente así). `man` busca una página dedicada a un ejecutable: no la hay para un builtin. El comando correcto en este caso es `help`:

```bash
help cd   # documentación del builtin cd, proporcionada por Bash mismo
# alternativa: todos los builtins también están documentados ahí, en la sección "SHELL BUILTIN
# COMMANDS"
man bash
```

## Recordar el sentido de los nombres

Los nombres de los comandos suelen abreviar una palabra inglesa: conocerla ayuda a recordarlos.

| Comando | Palabra de origen | Sentido |
|---|---|---|
| `cd` | *change directory* | Cambiar de carpeta |
| `pwd` | *print working directory* | Mostrar la carpeta actual |
| `ls` | *list* | Listar |
| `cat` | *concatenate* | Poner uno detrás de otro |
| `echo` | *echo* | Eco: repetir el texto recibido |
| `rm` | *remove* | Eliminar |
| `rmdir` | *remove directory* | Eliminar una carpeta |
| `ln` | *link* | Crear un enlace |
| `find` | *find* | Encontrar (véase [buscar archivos](/?c=langages&s=bash&p=permissions-et-fichiers)) |
| `man` | *manual* | Manual |
| `df` | *disk free* | Espacio libre en el disco |

## Las trampas

| Trampa | Consecuencia |
|---|---|
| `cd` sin argumento | Lleva a la carpeta personal (`$HOME`) en lugar de no hacer nada |
| `ls` sin `-a` ni `-A` | Los archivos ocultos siguen invisibles: la carpeta parece vacía |
| `cat` sobre un archivo binario | Terminal visualmente corrupta |
| `>` hacia un archivo existente | Su contenido se sustituye sin aviso |
| `ln -s` sobre un enlace a una carpeta, sin `-n` | El nuevo enlace se crea dentro de esa carpeta, sin mensaje |
| `man <nombre>` sin sección | Abre la primera encontrada, no necesariamente la correcta (`printf`: comando **y** función C) |
| `man cd` | Falla: un comando interno no tiene página dedicada |
| Fiarse de MD5 contra una falsificación | Un archivo falsificado puede tener la misma huella |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Comprobar tu posición con `pwd` antes de actuar sobre una ruta relativa (que parte de la carpeta actual) | Suponerla lleva a actuar en el lugar equivocado |
| Repetir un `ls` con `-A` ante una carpeta que parece incompleta | Aparecen los archivos ocultos |
| Reservar `cat` para los archivos de texto | Evita desajustar la visualización; `reset` la restaura |
| Preferir `rmdir` a `rm -rf` para una carpeta que se supone vacía | No se puede destruir ningún archivo |
| Sustituir un enlace con `ln -sfn` y luego comprobar con `readlink` | Se confirma el nuevo destino |
| Leer `config.log` tras un fallo de `configure` | Contiene el detalle de la prueba fallida |

## Lo que hay que recordar

| Necesidad | Comando |
|---|---|
| Saber dónde se está, cambiar de carpeta | `pwd`, `cd` |
| Listar | `ls`; `-l` detalles, `-a` o `-A` ocultos, `-d` la carpeta misma |
| Leer o escribir un archivo pequeño | `cat archivo`, `echo 'texto' > archivo` |
| Eliminar una carpeta vacía | `rmdir` |
| Crear o sustituir un acceso directo | `ln -s`, `ln -sfn` |
| Comprobar huellas | `md5sum -c` |
| Encontrar el programa lanzado, el espacio libre | `command -v`, `df -h` |
| Obtener ayuda | `man`, `--help`, `man -f` o `whatis`, `help` para un comando interno |

Las opciones (`-l`, `-a`) modifican el comportamiento de un comando sin cambiar su nombre.
