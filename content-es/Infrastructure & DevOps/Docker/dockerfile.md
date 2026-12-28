---
order: 2
---

# El Dockerfile

Un **Dockerfile** es una receta en texto: una serie de instrucciones que describe cómo construir una [imagen](/?c=infrastructure-devops&s=docker&p=concepts-de-base), paso a paso. El comando `docker build` la ejecuta (es la construcción, o *build*) y produce la imagen, a partir de la cual se arrancan contenedores.

## Las instrucciones esenciales

El ejemplo construye un servidor web escrito para [Node.js](https://nodejs.org) (un programa que ejecuta JavaScript fuera de un navegador), sobre [Alpine](https://alpinelinux.org) (una distribución Linux mínima). [`npm`](https://docs.npmjs.com) es el gestor de paquetes de Node.js: instala las bibliotecas enumeradas en `package.json`.

```dockerfile
# imagen base: Node.js 20 sobre Alpine
FROM node:20-alpine
# carpeta de trabajo para todas las instrucciones siguientes
WORKDIR /app

# copia los archivos de dependencias de la máquina anfitriona a la imagen
COPY package*.json ./
# ejecuta un comando DURANTE la construcción de la imagen
RUN npm install

# copia el resto del código fuente
COPY . .

# variable de entorno, disponible en el build y en la ejecución
ENV NODE_ENV=production
# documenta el puerto usado, no abre nada
EXPOSE 3000

# comando ejecutado al arrancar el CONTENEDOR, no durante el build
CMD ["node", "server.js"]
```

| Instrucción | Función |
|---|---|
| `FROM` | Imagen base sobre la que construir (primera instrucción, solo `ARG` puede precederla) |
| `WORKDIR` | Cambia la carpeta actual para el resto del Dockerfile |
| `COPY` | Copia archivos del **anfitrión** (la máquina que hace funcionar Docker) a la imagen |
| `ADD` | Como `COPY`, y además sabe [descomprimir un archivo local o descargar una dirección](https://docs.docker.com/reference/dockerfile/#add) |
| `RUN` | Ejecuta un comando durante la construcción; su resultado se guarda en una nueva capa |
| `ARG` | Valor disponible **solo durante la construcción** |
| `ENV` | [Variable de entorno](/?c=langages&s=bash&p=variables-denvironnement), guardada en la imagen y visible en el contenedor |
| `EXPOSE` | Documenta el [puerto](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement#lanzar-un-servidor-local) (el número donde escucha una aplicación) |
| `CMD` | Comando por defecto al arrancar, reemplazable en la línea de comandos |
| `ENTRYPOINT` | Programa fijo al arrancar, reemplazable solo con `docker run --entrypoint` |

> **`RUN` vs `CMD`**: `RUN` se ejecuta una vez, **durante** la construcción (instalar paquetes, compilar código) y su resultado queda fijado en una capa. `CMD` nunca se ejecuta durante el build: registra el comando a lanzar **en cada arranque** de un contenedor.

Escrito sin corchetes (`RUN npm install`), `RUN` pasa su comando a un [shell](/?c=langages&s=bash&p=scripts-et-shebang) (el programa que interpreta una línea de comandos). Se aplican entonces las trampas del shell, en particular la inyección de comandos si un valor externo se inserta sin precaución en la instrucción.

## `WORKDIR` crea la carpeta, sin poner nada en ella

```dockerfile
FROM alpine:3.22
# crea /srv/ejemplo si no existe y luego se sitúa en ella
WORKDIR /srv/ejemplo
# muestra la carpeta actual y después sus permisos
RUN pwd && ls -ld /srv/ejemplo
```

Extracto de la salida del build:

```text
/srv/ejemplo
drwxr-xr-x    2 root     root          4096 Dec 27 18:34 /srv/ejemplo
```

| Lo que hace `WORKDIR` | Lo que no hace |
|---|---|
| Crea la carpeta (propietario `root`, el administrador): un `RUN mkdir -p` delante es inútil | No hace llegar ningún archivo: esa es la función de `COPY` |
| Se aplica a todas las instrucciones siguientes, sin repetir `cd` | No toca ninguna carpeta del anfitrión |

## La imagen base: lo que ya contiene

Una imagen «ligera» no incluye casi nada. En `debian:bookworm-slim` (una versión reducida de la distribución [Debian](https://www.debian.org)):

```bash
# command -v muestra la ruta de un programa, y nada si no está
docker run --rm debian:bookworm-slim sh -c 'command -v python3 nginx php node busybox perl'
# id muestra el usuario que ejecuta el comando
docker run --rm debian:bookworm-slim id
```

`--rm` elimina el contenedor al final (véanse los [comandos esenciales](/?c=infrastructure-devops&s=docker&p=commandes-essentielles)).

| Programa | Presente |
|---|---|
| `python3`, `php`, `node` (lenguajes) | No |
| [`nginx`](https://nginx.org) (servidor web), [`busybox`](https://busybox.net) (pequeñas herramientas reunidas) | No |
| `perl` (lenguaje) | Sí, pero no es un servidor web |

Por tanto, se elige un [servidor web](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web) y luego se instala con `apt-get install` (el gestor de paquetes de Debian). Sin la instrucción `USER`, el contenedor se ejecuta como `root` (`id` muestra `uid=0`): véase [Buenas prácticas y seguridad](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite).

## El contenedor vive exactamente lo mismo que su proceso principal (PID 1)

Un **proceso** es un programa en ejecución, identificado por un número, el **PID**. El proceso lanzado al arrancar el contenedor recibe el PID 1 en su interior (cf. los [namespaces](/?c=infrastructure-devops&s=docker&p=concepts-de-base)): en cuanto termina, el contenedor se detiene, sea cual sea el número de otros procesos aún activos.

### ¿Quién es el PID 1?

Es el comando que Docker lanza, no el primer programa que se ve en la línea.

| Situación | PID 1 |
|---|---|
| `ENTRYPOINT` definido | El programa del `ENTRYPOINT` |
| Si no, comando tras el nombre de la imagen en `docker run` | Ese comando |
| Si no | El comando del `CMD` |

A continuación, el PID 1 es `sh` (el shell), no `sleep` (que espera un número de segundos):

```bash
# & lanza sleep en segundo plano: sh no espera, muestra el texto y termina
time docker run --rm alpine:3.22 sh -c 'sleep 3 & echo lanzado'
# ; encadena en primer plano: sh espera a que termine sleep antes de echo
time docker run --rm alpine:3.22 sh -c 'sleep 3; echo fin'
```

`time` mide la duración del comando que le sigue.

| Comando | Duración medida | Qué le pasa al `sleep` |
|---|---|---|
| `sleep 3 & echo lanzado` | unos 0,5 s | El núcleo (el corazón del sistema) lo mata cuando termina `sh` |
| `sleep 3; echo fin` | unos 3,5 s | Llega hasta el final |

La comprobación se hace desde el anfitrión Linux, tras detenerse el contenedor:

```bash
docker run --rm alpine:3.22 sh -c 'sleep 300 & echo lanzado'
# ps aux enumera los procesos, grep conserva las líneas que contienen "sleep 300"
ps aux | grep "[s]leep 300"    # no muestra nada: el sleep ya no existe
```

`|` envía la salida de `ps` a `grep` ([redirecciones y pipes](/?c=langages&s=bash&p=redirections-et-pipes)). Los corchetes de `[s]leep` evitan que `grep` se encuentre a sí mismo: el patrón `[s]` significa «la letra s», mientras que la línea de comandos de `grep` contiene el texto `[s]leep`, que no coincide.

### No ocupar el PID 1 con un comando vacío

Un comando que nunca termina pero no hace **nada** (`tail -f /dev/null`, `sleep infinity`, `while true; do sleep 1; done`) es un mal reflejo para «mantener vivo el contenedor»: enmascara el verdadero problema (el servicio deseado se detuvo, o nunca se lanzó).

La buena práctica es lanzar como PID 1 el servicio deseado **en primer plano** (*foreground*). La mayoría de los *daemons* (programas que funcionan en segundo plano) tienen una opción que les impide desprenderse:

```dockerfile
# nginx permanece en primer plano: Docker tiene un proceso que vigilar
CMD ["nginx", "-g", "daemon off;"]
```

> **Nota:** el PID 1 tiene un papel particular en Linux, independiente de Docker (cf. [La gestión de procesos](/?c=langages&s=bash&p=gestion-des-processus)). Una **señal** es un mensaje enviado a un proceso; `SIGTERM` le pide que se detenga (cf. [las señales](/?c=langages&s=c&p=signaux-unix)). El núcleo no aplica la acción por defecto de esta señal al PID 1 si este no ha instalado su propio manejador: `docker stop` puede entonces parecer no hacer nada. También es el PID 1 quien debe recoger (*reap*) los **zombis**, procesos terminados cuyo resultado nadie ha leído todavía.

## Combinar `ENTRYPOINT` y `CMD`: preparación fija, comando reemplazable

Un Dockerfile puede combinar ambos:

```dockerfile
# programa fijo, lanzado en cada arranque
ENTRYPOINT ["/entrypoint.sh"]
# argumentos por defecto, reemplazables
CMD ["node", "server.js"]
```

Docker lanza `ENTRYPOINT` y le pasa `CMD` (o el comando dado a `docker run`) como argumentos: `/entrypoint.sh` recibe `node server.js`.

```bash
#!/bin/sh
# Preparación fija, ejecutada en cada arranque del contenedor
chown -R app:app /data   # da la carpeta /data al usuario app

exec "$@"                # sustituye este script por el comando recibido como argumentos
```

[`exec "$@"`](/?c=langages&s=bash&p=architecture-dun-shell) sustituye el proceso del script por el comando recibido, en lugar de lanzarlo como subproceso: el comando final se convierte en PID 1.

| Final del script | PID 1 | Efecto de un `docker stop` |
|---|---|---|
| `exec "$@"` | El servicio (`node server.js`) | El servicio recibe la señal |
| `"$@"` solo | El script; el servicio es su hijo | El servicio puede no recibir nunca la señal |

`docker run mi-imagen otro-comando` sustituye `CMD` sin tocar el `ENTRYPOINT`: la preparación común se mantiene.

### Forma lista o forma shell

`CMD`, `ENTRYPOINT` y `RUN` se escriben de dos maneras:

```dockerfile
# forma lista: cada elemento es una parte del comando, lanzado sin shell
CMD ["echo", "version ${VERSION}"]
# forma shell: Docker lanza /bin/sh -c "echo ..."
CMD echo "version ${VERSION}"
```

En un Dockerfile real queda solo una de las dos líneas: solo cuenta el último `CMD`. Con `ENV VERSION=2.0`:

| Forma | Salida al arrancar | PID 1 |
|---|---|---|
| Lista | `version ${VERSION}` (no se sustituye nada, al no haber shell) | El programa |
| Shell | `version 2.0` | `/bin/sh`; con un único comando, algunos shells (entre ellos el de Alpine) se sustituyen por él |

En la forma lista, `CMD ["sleep 1"]` busca un programa llamado `sleep 1`, espacio incluido, y falla al arrancar:

```text
exec: "sleep 1": executable file not found in $PATH
```

`$PATH` es la lista de carpetas donde el sistema busca los programas. La escritura correcta es `["sleep", "1"]`.

Un `ARG` solo existe durante la construcción: en el contenedor arrancado, la variable del mismo nombre está vacía. Para conservarla, hay que copiarla en un `ENV`.

## Un script de arranque debe poder relanzarse

Una política [`restart`](/?c=infrastructure-devops&s=docker&p=docker-compose#reinicio-automatico-en-caso-de-caida) relanza **el mismo contenedor**, con los archivos escritos en el arranque anterior. Por eso el script debe ser **idempotente**: ejecutarlo de nuevo da el mismo resultado que ejecutarlo una vez.

[`set -e`](/?c=langages&s=bash&p=scripts-et-shebang#detener-un-script-ante-el-primer-error-set-e) detiene el script en el primer comando que falla. Este script funciona en el primer arranque y falla en todos los siguientes:

```bash
#!/bin/sh
set -e               # parada en el primer error
mkdir /data-app      # 2.º arranque: "can't create directory '/data-app': File exists"
exec "$@"            # nunca se alcanza tras el primer arranque
```

La corrección comprueba el recurso en sí, y solo lo publica una vez completo:

```bash
#!/bin/sh
set -e                                        # parada en el primer error
if [ ! -f /data/app.conf ]; then              # ¿falta la configuración?
    echo "port=3000" > /data/app.conf.tmp     # escribe en un archivo provisional
    mv /data/app.conf.tmp /data/app.conf      # se renombra solo si todo ha ido bien
fi                                            # fin de la condición
exec "$@"                                     # lanza el servicio como PID 1
```

| Condición comprobada | Riesgo |
|---|---|
| «¿Es la primera instalación?», deducida de otro indicio | El recurso puede faltar aunque exista el indicio |
| Archivo de configuración escrito **antes** de las demás etapas | Un primer arranque fallido queda oculto: al reiniciar, el archivo existe, se salta todo y el servicio arranca a medio preparar |
| El propio recurso | La creación se reintenta mientras falte; si falla por otra razón, `set -e` detiene el contenedor, que se reinicia en bucle: leer `docker logs` |

## Cada instrucción crea una capa, y el orden importa

Cada `RUN`, `COPY` o `ADD` añade una **capa** (el rastro de los archivos modificados por la instrucción), guardada en **caché** (conservada para reutilizarse). Si una instrucción, sus archivos copiados y todo lo que la precede no han cambiado, Docker reutiliza la capa.

```dockerfile
# Orden incorrecto: el menor cambio en el código fuente relanza `npm install`
COPY . .
RUN npm install

# Orden correcto: `npm install` solo se rehace si cambian los archivos package*.json
COPY package*.json ./
RUN npm install
COPY . .
```

Por eso los archivos que menos cambian (las dependencias) se copian e instalan **antes** que el código fuente.

### La caché trabaja por instrucción, no por archivo

`COPY . .` es una sola instrucción: un único archivo modificado la rehace, **y rehace todas las siguientes**, aunque su texto no haya cambiado.

| Instrucción | Build sin cambios | Tras un comentario añadido al código |
|---|---|---|
| `COPY deps.txt /app/` | En caché | En caché |
| `RUN` (instalación) | En caché | En caché |
| `COPY . /app/` | En caché | **Rehecha** |
| `WORKDIR /app` | En caché | **Rehecha** |
| `RUN` (compilación) | En caché | **Rehecha** |

El terminal señala una etapa reutilizada con `CACHED` (constructor actual, BuildKit) o `Using cache` (constructor antiguo).

> **Trampa:** creer que Docker se comporta como [`make`](/?c=langages&s=c&p=makefiles), la herramienta de compilación que solo recompila los archivos modificados gracias a los archivos intermedios (*objetos*) ya producidos. Un `RUN make` colocado tras una copia rehecha parte de un contenedor nuevo, sin los objetos del build anterior: lo recompila todo.

## `COPY`: una copia tomada en el momento del build

La imagen contiene los archivos tal como estaban durante `docker build`. Modificar después el archivo en el anfitrión no cambia ni la imagen ni el contenedor.

```text
anfitrión: page.txt ("antiguo") --docker build--> imagen ("antiguo") --docker run--> contenedor
anfitrión: page.txt ("nuevo")                     imagen ("antiguo")   siempre "antiguo"
```

| Paso tras la modificación | Contenido servido |
|---|---|
| Contenedor nuevo, sin reconstruir | Antiguo |
| Imagen reconstruida, contenedor **antiguo** relanzado | Antiguo |
| Imagen reconstruida, contenedor **nuevo** | Nuevo |

Con [Docker Compose](/?c=infrastructure-devops&s=docker&p=docker-compose), [`docker compose up -d --build`](/?c=infrastructure-devops&s=docker&p=docker-compose#reconstruir-tras-un-cambio-en-el-dockerfile) reconstruye y luego recrea los contenedores. En caso de duda, abre el archivo realmente servido (por ejemplo, la hoja de estilo en el navegador) y busca en él la modificación.

La otra opción es el [bind mount](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#volumenes-nombrados-vs-bind-mounts), que conecta una carpeta del anfitrión al contenedor en el arranque:

| | `COPY` | Bind mount |
|---|---|---|
| Dónde están los archivos | Una copia en la imagen | En el anfitrión |
| Qué aportar en la ejecución | Nada, la imagen es autónoma | La carpeta, presente en la máquina |
| Tras una modificación | Reconstruir y recrear el contenedor | Visible de inmediato |

## Descargar un archivo y verificarlo

Una **huella** (*hash*) es una secuencia de caracteres calculada a partir de un archivo: un byte modificado la cambia por completo. `sha256sum` la calcula con el algoritmo SHA-256. Se anotan la versión y la huella esperada en `ARG`, y el build falla si no coinciden.

```dockerfile
FROM alpine:3.22
# curl descarga un archivo; apk es el gestor de paquetes de Alpine
RUN apk add --no-cache curl
# versión deseada y huella publicada por el autor (valores a sustituir)
ARG VERSION=1.0
ARG HUELLA=sustituir_por_la_huella_publicada
# -f falla ante un error HTTP, -sS calla salvo error, -L sigue las redirecciones,
# -o da nombre al archivo; luego "huella, DOS espacios, nombre" se comprueba con -c
RUN curl -fsSLo herramienta.tar.gz "https://example.org/herramienta-${VERSION}.tar.gz" \
    && echo "${HUELLA}  herramienta.tar.gz" | sha256sum -c -
```

[`curl`](https://curl.se) es la herramienta de descarga; `&&` solo ejecuta lo siguiente si el comando anterior ha tenido éxito. El `-` final hace que la línea a comprobar se lea de la entrada del comando.

| Resultado | Mensaje de `sha256sum` | Build |
|---|---|---|
| Huellas idénticas | `herramienta.tar.gz: OK` (texto variable según el idioma y el sistema) | Continúa |
| Huellas distintas | `herramienta.tar.gz: FAILED` | Se detiene |

| Trampa | Explicación |
|---|---|
| Prefijo `sha256:` | La interfaz de programación (API) de las versiones publicadas de [GitHub](https://github.com), un servicio que aloja código, antepone así la huella: quita el prefijo, `sha256sum -c` no lo espera |
| Creerse protegido de todo | Si el archivo y la huella se publican en el mismo sitio, se detecta una corrupción, no una [fuente comprometida](/?c=securite&s=cybersecurite&p=securite-des-dependances) |

## Los builds multi-etapa

Un build multi-etapa separa el entorno de **compilación** (pesado: compilador, herramientas de build) del entorno de **ejecución** (ligero: solo el programa final). El [resultado de una compilación](/?c=langages&s=c&p=compilation) no necesita la cadena de herramientas (*toolchain*) que lo produjo.

```dockerfile
# Etapa 1: compilación, con toda la toolchain de Go
FROM golang:1.22 AS builder
WORKDIR /app
COPY . .
RUN go build -o servidor

# Etapa 2: ejecución, imagen mínima sin ninguna herramienta de compilación
FROM alpine:3.19
# toma el único binario producido por la etapa "builder"
COPY --from=builder /app/servidor /usr/local/bin/servidor
CMD ["servidor"]
```

Solo el binario `servidor` (el archivo ejecutable producido) pasa a la imagen final: el compilador de [Go](https://go.dev) (varios cientos de MB) no forma parte de ella.

## `.dockerignore`

Funciona como [`.gitignore`](/?c=qualite-performance-et-outils&s=git&p=gitignore) pero para `docker build`: los archivos enumerados nunca se envían al motor Docker, ni siquiera con un `COPY . .`.

```text
# bibliotecas instaladas, reinstaladas en la imagen
node_modules/
# historial de Git
.git/
# registros
*.log
# secretos locales
.env
```

Excluir `node_modules/` acelera el build; excluir `.env` evita embarcar un secreto en la imagen (véase [Buenas prácticas y seguridad](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite)).

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Copiar todo el código antes de instalar las dependencias | Se reinstalan en cada modificación |
| Esperar que Docker recompile solo el archivo modificado | Se rehace todo lo que sigue a la copia |
| Modificar un archivo sin reconstruir la imagen ni recrear el contenedor | Se sigue sirviendo la versión antigua |
| Mantener vivo el contenedor con `sleep infinity` o `tail -f` | Se oculta la avería del servicio real |
| Dejar el servicio en segundo plano tras `&` | El PID 1 termina y el contenedor se detiene |
| Omitir `exec` delante de `"$@"` | El servicio puede no recibir la señal de parada |
| `CMD ["sleep 1"]` o `${VARIABLE}` en forma lista | Programa no encontrado, o texto sin sustituir |
| Script de arranque que no puede relanzarse | El contenedor falla en cada reinicio |
| Suponer que un programa está en una imagen ligera | El comando no existe |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Copiar los archivos de dependencias antes que el código fuente | La caché evita una reinstalación |
| Lanzar el servicio real en primer plano, como PID 1 | El contenedor sigue el estado del servicio |
| Terminar un script de entrypoint con `exec "$@"` | El servicio recibe las señales |
| Escribir un elemento por argumento en forma lista | El comando se lanza tal cual |
| Comprobar la existencia del recurso en el script de arranque | El reinicio no rompe nada |
| Verificar la huella de un archivo descargado | Un archivo alterado detiene el build |
| Usar un build multi-etapa | Solo se entrega el programa final |
| Mantener un `.dockerignore` | Build más ligero, secretos excluidos |

## Lo que hay que recordar

| Noción | Resumen |
|---|---|
| Dockerfile | La receta de una imagen, instrucción por instrucción |
| `RUN` / `CMD` | Durante la construcción / en cada arranque |
| Caché | Por instrucción: una instrucción rehecha arrastra todas las siguientes |
| `COPY` / bind mount | Copia fijada en el build / carpeta del anfitrión vista en directo |
| PID 1 | El contenedor vive exactamente lo mismo que él |
| `ENTRYPOINT` + `CMD` | Preparación fija seguida de un comando reemplazable |
| Herramientas | `FROM`, `WORKDIR`, `COPY`, `RUN`, `CMD`, builds multi-etapa, `.dockerignore` |
