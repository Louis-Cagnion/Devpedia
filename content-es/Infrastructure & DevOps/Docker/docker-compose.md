---
order: 5
---

# Docker Compose

Un proyecto real rara vez implica un solo contenedor: una API, su base de datos, una caché, un **reverse proxy** (un servidor que recibe todas las peticiones entrantes y las redirige al servicio interno correcto, [Nginx](https://nginx.org) o [Traefik](https://doc.traefik.io/traefik/) por ejemplo, sirviendo como punto de entrada único)... Encadenar `docker run` a mano rápidamente se vuelve inmanejable. **Docker Compose** describe todos estos servicios en un único archivo declarativo en formato [**YAML**](https://yaml.org/spec/1.2.2/) (*YAML Ain't Markup Language*: un formato de texto estructurado por indentación, ampliamente usado para configuración), `docker-compose.yml`, y los arranca juntos.

## Un ejemplo completo

```yaml
services:
  api:
    build: .                    # construye la imagen desde el Dockerfile de la carpeta actual
    ports:
      - "8080:3000"
    environment:
      - DATABASE_URL=mysql://base:3306/app
    depends_on:
      - base

  base:
    image: mysql:8               # usa directamente una imagen existente, sin build
    volumes:
      - datos-mysql:/var/lib/mysql
    environment:
      - MYSQL_ROOT_PASSWORD=changeme

volumes:
  datos-mysql:
```

```bash
# construye (si es necesario) y arranca todos los servicios en segundo plano
docker compose up -d
docker compose logs -f api  # sigue los logs de un servicio concreto
# detiene y elimina los contenedores (los volumenes con nombre sobreviven)
docker compose down
```

> **YAML es sensible a la indentación**, exactamente como [Python](/?c=langages-de-programmation&s=python&p=python): dos líneas al mismo nivel deben tener la misma indentación, y una tabulación suele ser inválida ahí (YAML solo acepta espacios). Un error de indentación cambia silenciosamente la estructura del documento en lugar de provocar un error explícito: es lo primero a verificar ante un comportamiento inesperado.

## Lo que Compose automatiza

- **La red**: todos los servicios de un mismo archivo se colocan automáticamente en una red común: `base` ya es accesible por su nombre desde `api`, sin `docker network create` manual (ver [Volúmenes y redes](/?c=docker&p=volumes-et-reseaux)).
- **El orden de arranque**: `depends_on` arranca `base` antes que `api`. Esto garantiza el orden de **arranque** del contenedor, no que el servicio interno (aquí [MySQL](https://dev.mysql.com/doc/)) ya esté listo para aceptar conexiones: una aplicación que se conecta demasiado pronto debe prever aun así un reintento (cf. [Esperar sin perder tiempo](/?c=performance&p=attentes-et-temps-morts), sección Rendimiento) en lugar de suponer que la base responde desde el primer instante.
- **Los volúmenes declarados una vez**: `datos-mysql` definido al final del archivo se crea automáticamente si aún no existe.

## Los volúmenes de un servicio

La clave `volumes:` de un servicio [monta](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#volumenes-nombrados-vs-bind-mounts) carpetas en su contenedor. La forma del origen, a la izquierda del `:`, decide el tipo de montaje:

| Escritura | Origen | Montaje |
|---|---|---|
| `./pages:/srv/pages` | Una ruta | **Bind mount**: una carpeta del anfitrión (la máquina que hace funcionar Docker) |
| `datos:/srv/datos` | Un nombre solo | **Volumen con nombre**, que hay que declarar en la sección `volumes:` del final |
| `./pages:/srv/pages:ro` | `:ro` (*read only*) al final de la línea | El contenedor lee la carpeta pero no puede escribir en ella |

```yaml
services:
  sitio:                             # nombre del servicio
    image: alpine:3.22               # pequeña imagen Linux
    volumes:
      - ./pages:/srv/pages:ro        # carpeta del anfitrión, en solo lectura
      - datos:/srv/datos             # volumen con nombre
    command: ["ls", "/srv/pages"]    # enumera la carpeta montada y se detiene

volumes:
  datos:                             # declaración del volumen con nombre
```

### Comprobar el archivo sin lanzar nada

`docker compose config` lee el archivo y muestra su versión completa, con las rutas calculadas.

```bash
# muestra la configuración tal como la entiende Compose
docker compose config
# solo conserva los errores: silencioso si el archivo es válido
docker compose -f compose.yaml config > /dev/null
```

`-f` designa el archivo que hay que leer. `> /dev/null` [descarta la salida normal](/?c=langages&s=bash&p=redirections-et-pipes). Extracto de la salida para el bind mount anterior:

```text
      - type: bind
        source: /home/usuario/proyecto/pages
        target: /srv/pages
        read_only: true
        bind:
          create_host_path: true
```

| Línea | Qué enseña |
|---|---|
| `source:` | `./pages` parte de la carpeta del archivo compose, no de aquella donde se escribe el comando |
| `create_host_path: true` | Una carpeta de origen ausente se crea vacía (propiedad de `root`, el administrador) |

Por tanto, una errata en la ruta no provoca ningún error: el servicio ve una [carpeta vacía](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#cuando-la-carpeta-del-anfitrion-no-existe).

En cambio, un volumen con nombre olvidado en la sección del final hace fallar la lectura del archivo (aquí, servicio `a`, volumen `vol`):

```text
service "a" refers to undefined volume vol: invalid compose project
```

### Un servicio puede no tener ningún volumen

Un servicio **sin estado** no conserva ningún dato propio. Es el caso de una herramienta de administración de bases de datos como [Adminer](https://www.adminer.org): sus archivos están en la imagen, y actúa sobre la base enviándole consultas por la red. El volumen de datos solo atañe al servidor de base de datos.

### `docker run` no lee el archivo compose

Los `volumes:`, `ports:` y `networks:` de un servicio solo se aplican con `docker compose`. Lanzada con `docker run`, la misma imagen no tiene ninguno de estos ajustes.

```bash
# el servicio monta ./pages: se muestra la lista de archivos
docker compose up
# la misma imagen sin -v: « ls: /srv/pages: No such file or directory »
docker run --rm alpine:3.22 ls /srv/pages
```

Si la imagen ya contiene la carpeta pero vacía, el programa solo muestra una carpeta vacía, sin error. Con `docker run`, el montaje se pide con [`-v`](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#volumenes-nombrados-vs-bind-mounts).

## Reconstruir tras un cambio en el Dockerfile

Compose no reconstruye una imagen automáticamente en cada `up` si ya existe en caché:

```bash
docker compose up -d --build   # fuerza la reconstrucción de las imagenes antes de arrancar
```

Al construir, puede aparecer esta advertencia:

```text
Docker Compose is configured to build using Bake, but buildx isn't installed
```

[Bake](https://docs.docker.com/build/bake/) es una herramienta de construcción de Docker, proporcionada por la extensión [buildx](https://github.com/docker/buildx). La advertencia señala su ausencia y no detiene la construcción: la imagen se construye de todos modos.

### `KeyError: 'ContainerConfig'` con `docker-compose`

`docker-compose`, con guion, es el antiguo programa de la versión 1, escrito en [Python](/?c=langages-de-programmation&s=python&p=python). `docker compose`, sin guion, es la versión 2, integrada en el comando `docker`. Con `docker-compose` 1.29.2, un segundo `up --build` puede fallar con este mensaje:

```text
KeyError: 'ContainerConfig'
```

`KeyError` es el error que Python lanza cuando un programa pide una **clave** (el nombre bajo el que se guarda un dato) que no existe. El contenedor antiguo puede entonces seguir en marcha: el sitio responde, pero con los archivos anteriores a la reconstrucción.

```bash
# elimina primero los contenedores antiguos y luego reconstruye
docker-compose down
docker-compose up --build
# o usar la versión 2
docker compose up --build
```

## Reinicio automático en caso de caída

Por defecto, un contenedor que falla queda detenido; `restart` define la conducta a seguir:

| Valor | Comportamiento |
|---|---|
| `no` (por defecto) | No reinicia nunca automáticamente |
| `on-failure` | Reinicia solo si el proceso principal termina con un código de error |
| `always` | Reinicia siempre, incluso tras un `docker stop` seguido de un reinicio del daemon Docker |
| `unless-stopped` | Como `always`, salvo si el contenedor fue detenido explícitamente (`docker stop`) antes del reinicio del daemon |

```yaml
services:
  api:
    build: .
    restart: unless-stopped   # reinicia tras una caida o un reinicio de la maquina host
```

## Declarar explícitamente su red

Compose crea una red por defecto incluso sin sección `networks:` (ver más arriba); declararla explícitamente sigue siendo preferible en cuanto se quiere darle un nombre claro o varias redes distintas (ej. aislar la base de datos del resto):

```yaml
services:
  api:
    networks:
      - mi-red
  base:
    networks:
      - mi-red

networks:
  mi-red:
```

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Indentar mal el YAML | La estructura del documento puede cambiar sin error explícito |
| Suponer que un servicio está listo desde su arranque | `depends_on` solo garantiza el orden de lanzamiento |
| Olvidar declarar un volumen con nombre al final del archivo | `refers to undefined volume` |
| Equivocarse en la ruta de un bind mount | Se crea una carpeta vacía, sin error |
| Lanzar la imagen con `docker run` esperando los ajustes del archivo compose | Ni volumen, ni puerto, ni red del servicio |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Prever un nuevo intento de conexión en la aplicación | La base puede no responder desde el primer instante |
| Declarar las redes que haya que nombrar o aislar | Solo se ven los servicios afectados |
| Lanzar `docker compose config` tras una modificación | El archivo se valida sin arrancar nada |
| Añadir `:ro` a un montaje que el servicio solo lee | No puede modificar los archivos del anfitrión |
| Pasar las contraseñas mediante [secretos de Compose](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#secretos-de-docker-compose-vs-simples-variables-de-entorno) | Un archivo montado, no una variable de entorno |

## Lo que hay que recordar

| Noción | Resumen |
|---|---|
| Docker Compose | Varios servicios descritos en un archivo YAML, arrancados juntos |
| Red | Se crea automáticamente una red común |
| `depends_on` | Ordena el arranque, sin esperar a que el servicio esté listo |
| Volúmenes de un servicio | Una ruta da un bind mount; un nombre solo, un volumen con nombre |
| Herramientas | `docker compose up -d`, `logs -f`, `down`, `config`, `restart: unless-stopped` |
