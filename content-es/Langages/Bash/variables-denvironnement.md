---
order: 4
---

# Variables de entorno

Una variable de entorno es una variable transmitida automáticamente a los procesos que un shell lanza, a diferencia de una variable Bash clásica, que permanece local al script que la declara, salvo que se **exporte** explícitamente.

## Variable local vs variable exportada

```bash
NOMBRE="Juan"  # variable de shell clásica: visible únicamente en este script/esta sesión
# a partir de ahora, transmitida a los procesos hijos (otros scripts, comandos...)
export NOMBRE

export EMAIL="juan@ejemplo.com"  # declaración y export en una sola línea
```

```bash
# subscript.sh
echo "$NOMBRE"    # muestra "Juan" si NOMBRE fue exportada por el script llamador, vacío si no
```

> **Nota:** el export solo funciona en un sentido: del padre hacia el hijo. Un subscript que modifica una variable exportada no puede repercutir ese cambio hacia el script que lo lanzó: cada proceso tiene su propia copia del entorno.

## Variables de entorno comunes

```bash
echo $PATH   # lista de carpetas donde el shell busca los comandos ejecutables
echo $HOME   # carpeta personal del usuario actual
echo $USER   # nombre del usuario actual
echo $PWD    # carpeta de trabajo actual
echo $SHELL  # ruta del shell usado
```

## `$PATH`: cómo encuentra el shell un comando

Cuando escribes `ls`, el shell busca un ejecutable llamado `ls` en cada una de las carpetas listadas en `$PATH`, separadas por `:`:

```bash
echo $PATH
# /usr/local/bin:/usr/bin:/bin

export PATH="$PATH:/mi/carpeta/scripts"  # añade una carpeta más a la búsqueda
```

> **Nota:** el orden importa: se usa la primera carpeta de `$PATH` que contenga un ejecutable de ese nombre, lo que permite por ejemplo hacer pasar una versión personalizada de un comando antes que la versión del sistema.

## Archivos de configuración del shell

| Archivo | Se carga cuando |
|---|---|
| `~/.bashrc` | En cada nueva terminal interactiva (no-login) |
| `~/.bash_profile` (o `~/.profile`) | Al conectarse (login shell) |
| `/etc/environment` | A nivel de sistema, para todos los usuarios |

Es en `~/.bashrc` donde se añaden típicamente los `export PATH=...`, los `alias`, o variables personalizadas destinadas a estar disponibles en cada nueva terminal.

## `alias`: acortar comandos frecuentes

```bash
alias ll="ls -la"
alias gs="git status"

ll   # equivalente a escribir "ls -la"
```

Un `alias` definido directamente en la terminal no sobrevive al cierre de la sesión: para que esté disponible en cada nueva terminal, debe añadirse en `~/.bashrc`.

## `source`: recargar un archivo de configuración

Tras una modificación de `~/.bashrc`, `source` aplica los cambios en la sesión actual, sin tener que abrir una nueva terminal:

```bash
source ~/.bashrc
# equivalente, más corto:
. ~/.bashrc
```

## Una variable exportada solo vive en su terminal

`export` transmite una variable a los programas lanzados **desde ese shell**: no a otra [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) abierta al lado, que es otro shell con su propio entorno. Para comprobarlo, abre dos terminales:

```bash
# Terminal 1: exporta una variable y luego la muestra entre corchetes
export MI_VAR=hola
echo "terminal 1: [$MI_VAR]"
```

```bash
# Terminal 2 (otra ventana): la misma variable no existe aquí
echo "terminal 2: [$MI_VAR]"
```

```text
terminal 1: [hola]
terminal 2: []
```

Para que una variable esté presente en cada terminal nueva, hay que escribirla en `~/.bashrc` (ver más arriba).

## Una variable vacía en un `rm -rf`

`rm -rf` elimina una carpeta y todo su contenido, sin papelera ni confirmación. Si la variable colocada delante de `/` está **vacía** (nunca definida, error de escritura en su nombre, valor no transmitido), el shell la sustituye por nada: entonces el comando apunta a la raíz del sistema, `/`. No lo ejecutes nunca para comprobarlo: `echo` muestra lo que el shell ha calculado, sin borrar nada.

```bash
# VAR está definida pero vacía
VAR=""
# echo muestra el comando tal como lo construiría el shell, sin ejecutarlo
echo rm -rf $VAR/
# los corchetes siguen siendo visibles incluso cuando el valor está vacío
echo "[$VAR]"
# con un valor normal, el comando apunta a la carpeta deseada
VAR=/tmp/prueba
echo rm -rf $VAR/
echo "[$VAR]"
```

```text
rm -rf /
[]
rm -rf /tmp/prueba/
[/tmp/prueba]
```

| Escritura | Si `VAR` está vacía |
|---|---|
| `rm -rf $VAR/` | Se convierte en `rm -rf /`: se apunta a la raíz |
| `rm -rf "${VAR:?variable vacía}/"` | Bash se detiene con el error `VAR: variable vacía`, no se borra nada |

Antes de cualquier borrado, `echo "[$VAR]"` muestra el valor: `[]` delata una variable vacía, mientras que un `echo $VAR` solo mostraría una línea en blanco, fácil de pasar por alto.

## Exigir una variable: `: "${VAR:?message}"`

Al principio de un script, esta línea lo detiene de inmediato, nombrando la variable, si está ausente o vacía. `:` es un comando que no hace nada: solo sirve para que se evalúe su argumento.

```bash
: "${PORT:?falta PORT}"      # PORT ausente o vacía: mensaje y parada del script
echo "Puerto: $PORT"         # solo se alcanza si PORT tiene un valor
```

Lanzado sin `PORT`, el script muestra un error que contiene `PORT: falta PORT`; su [código de salida](/?c=langages&s=bash&p=scripts-et-shebang#codigos-de-salida-exit) no es cero (2 con `sh` bajo dash, 1 con Bash y zsh).

## Rellenar una plantilla de configuración: `envsubst`

Una **plantilla** es un archivo con huecos: al arrancar un servicio, cada `$NOMBRE` o `${NOMBRE}` se sustituye en ella por el valor de la variable de entorno de ese nombre. Es el trabajo de [`envsubst`](https://www.gnu.org/software/gettext/manual/html_node/envsubst-Invocation.html), una herramienta del proyecto GNU gettext. Esta es la plantilla `sitio.plantilla`, para el [servidor web](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web) nginx:

```text
port=${PORT}
root $DOC_ROOT;
try_files $uri =404;
```

`$uri` no es una de nuestras variables: es una variable propia de nginx, que debe quedar tal cual. Pero `envsubst` sustituye **todos** los `$nombre`, y por nada cuando la variable no existe.

```bash
export PORT=8080 DOC_ROOT=/srv/www
envsubst < sitio.plantilla                     # la 3.ª línea pasa a "try_files  =404;"
envsubst '$PORT $DOC_ROOT' < sitio.plantilla   # solo se sustituyen estas dos variables
```

La lista se da entre comillas **simples**, para que el shell la transmita sin sustituir él mismo los nombres. Con ella, se obtiene:

```text
port=8080
root /srv/www;
try_files $uri =404;
```

El script de arranque comprueba las variables, genera el archivo y luego deja paso al programa:

```bash
#!/bin/sh
: "${PORT:?falta PORT}"             # parada si PORT está ausente o vacía
: "${DOC_ROOT:?falta DOC_ROOT}"     # ídem: envsubst la sustituiría por nada
envsubst '$PORT $DOC_ROOT' < sitio.plantilla > sitio.conf  # escribe el archivo rellenado
exec "$@"   # sustituye el script por el comando recibido como argumentos
```

`"$@"` designa todos los [argumentos del script](/?c=langages&s=bash&p=scripts-et-shebang); `exec` hace que el comando se ejecute en lugar del script, sin crear un proceso adicional. `sh arranque.sh cat sitio.conf` genera el archivo y luego lo muestra.

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Modificar en un subscript una variable exportada | El script llamador no ve nada: cada proceso tiene su copia del entorno |
| Esperar que otro terminal vea una variable exportada | Solo existe en su shell y en los programas que este lanza |
| `rm -rf $VAR/` con `VAR` vacía | El comando apunta a la raíz |
| `envsubst` sin lista de variables | Se borran los `$nombre` propios de la herramienta de destino |
| Variable de la lista no definida | Se sustituye por nada, sin error |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Colocar los `export` y `alias` duraderos en `~/.bashrc` | Existen en cada nueva terminal |
| Recargar con `source ~/.bashrc` | El cambio se aplica sin reabrir una terminal |
| Mostrar `echo "[$VAR]"` antes de un borrado | Los corchetes revelan un valor vacío |
| Exigir una variable con `"${VAR:?message}"` | El script se detiene antes de obrar mal |
| Dar a `envsubst` la lista de variables | El resto de la plantilla queda intacto |

## Lo que hay que recordar

| Tema | Para recordar |
|---|---|
| Herencia | Una variable de entorno se transmite a los procesos hijos; `export` hace transmisible una variable de shell, solo del padre hacia el hijo |
| Búsqueda de comandos | `$PATH` |
| Configuración | `~/.bashrc` (terminal interactiva), `~/.bash_profile` (login); `source` para recargar |
| Atajos | `alias` |
| Variable obligatoria | `: "${VAR:?message}"` |
| Plantilla de configuración | `envsubst '$A $B' < plantilla > archivo` |