---
order: 4
---

# Volúmenes y redes

## El sistema de archivos de un contenedor es efímero

Un [contenedor](/?c=infrastructure-devops&s=docker&p=concepts-de-base) escribe sus archivos en su **capa escribible**, un espacio propio, colocado encima de su imagen. Esta capa desaparece cuando se elimina el contenedor. Lo que vuelve a empezar de cero es la **creación** de un contenedor, no su reinicio.

| Acción | Capa escribible |
|---|---|
| `docker stop` y luego `docker start` (detener y relanzar el mismo contenedor) | Se conserva |
| `docker rm` (eliminar) y luego `docker run` (crear) | Se pierde: el nuevo contenedor parte de la imagen |
| `docker compose up -d --force-recreate` | Se pierde: los contenedores se recrean |

```bash
# crea un contenedor llamado prueba, que sigue en marcha 10 minutos (-d: en segundo plano)
docker run -d --name prueba alpine:3.21 sleep 600
# escribe un archivo en su capa escribible
docker exec prueba sh -c 'echo nota > /nota.txt'
# detiene y relanza el mismo contenedor
docker stop prueba
docker start prueba
# muestra « nota »: el archivo sigue ahí
docker exec prueba cat /nota.txt
# elimina el contenedor (-f: incluso en marcha), y su capa con él
docker rm -f prueba
```

[Docker Compose](/?c=infrastructure-devops&s=docker&p=docker-compose) describe y lanza varios contenedores a partir de un archivo. Recrea un contenedor cuando cambia su configuración, o a petición con `--force-recreate`. Para conservar datos más allá, hace falta un **volumen**: un espacio de almacenamiento situado fuera del contenedor, y luego **montado** (conectado) en una de sus carpetas.

```bash
# -d : segundo plano; -e : variable de entorno (la contraseña que exige la imagen)
# -v : monta el volumen mis-datos en la carpeta de datos de MySQL
docker run -d -e MYSQL_ROOT_PASSWORD=prueba -v mis-datos:/var/lib/mysql mysql:8
```

Aquí, `mis-datos` es un **volumen nombrado**, gestionado por Docker y almacenado independientemente de cualquier contenedor. Eliminar el contenedor no elimina el volumen: un nuevo contenedor vinculado al mismo volumen recupera los datos de la [base de datos](/?c=donnees&s=bases-de-donnees&p=bases-de-donnees) [MySQL](https://dev.mysql.com/doc/).

## Volúmenes nombrados vs bind mounts

Un **bind mount** monta en el contenedor una carpeta del **anfitrión**, es decir, de la máquina que hace funcionar Docker.

| | Volumen nombrado | Bind mount |
|---|---|---|
| Ubicación | Gestionado por Docker, ruta interna no relevante | Una ruta **precisa** de la máquina anfitriona |
| Sintaxis | `-v mis-datos:/ruta` | `-v /ruta/anfitrion:/ruta` (la ruta del anfitrión empieza por `/` o `./`) |
| Uso típico | Datos persistentes de una base de datos, de un servicio | Código fuente en desarrollo, para ver los cambios sin reconstruir la imagen |

```bash
# $(pwd) se sustituye por la carpeta actual del terminal, montada aquí en /app
docker run -v "$(pwd):/app" mi-app:1.0
```

La diferencia entre bind mount y copia en la imagen se detalla en [El Dockerfile](/?c=infrastructure-devops&s=docker&p=dockerfile#copy-una-copia-tomada-en-el-momento-del-build).

### Un montaje oculta lo que contenía la imagen

> **Trampa frecuente en desarrollo:** un bind mount sobre `/app` oculta por completo lo que la imagen había copiado allí al construirse. Si la imagen instala sus dependencias en `/app/node_modules` (la carpeta de las bibliotecas de un programa [Node.js](https://nodejs.org)) y la carpeta del anfitrión no las tiene, el contenedor arranca sin ellas.

Un volumen nombrado **vacío** se comporta de otra forma: en el primer montaje, Docker copia en él lo que la imagen contenía en ese lugar.

### Cuando la carpeta del anfitrión no existe

| Forma de montar | Carpeta ausente en el anfitrión |
|---|---|
| `-v /ruta/ausente:/data` | Docker la crea, vacía, a nombre de `root` |
| `--mount type=bind,source=/ruta/ausente,target=/data` (escritura larga) | Error `bind source path does not exist` |

Con `-v`, una errata en la ruta pasa, por tanto, desapercibida: el contenedor ve una carpeta vacía.

### A quién pertenecen los archivos escritos

En Linux, cada archivo pertenece a un usuario, identificado por un número, el **UID**. `root`, el administrador, lleva el número 0. Un contenedor comparte el [núcleo](/?c=infrastructure-devops&s=docker&p=concepts-de-base#bajo-el-capo-namespaces-y-cgroups) (el corazón del sistema) del anfitrión: con la instalación habitual de Docker en Linux, el `root` del contenedor es el mismo usuario 0 que el del anfitrión.

```bash
# crea en el anfitrión la carpeta a compartir
mkdir compartida
# el contenedor, que se ejecuta como root, crea un archivo vacío en esa carpeta
docker run --rm -v "$(pwd)/compartida:/compartida" alpine:3.21 touch /compartida/nota.txt
# en el anfitrión: enumera la carpeta con propietarios y permisos
ls -l compartida
# -rw-r--r-- 1 root root 0 ... nota.txt
```

`--rm` elimina el contenedor en cuanto termina. La lectura de la salida de `ls -l` se explica en [Permisos y archivos](/?c=langages&s=bash&p=permissions-et-fichiers). Un usuario corriente no puede modificar `nota.txt`. Definir un [usuario no `root`](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#nunca-ejecutar-un-contenedor-como-root) limita este problema.

### No montar una carpeta que sirve para otra cosa

Al arrancar, algunas imágenes cambian el propietario de la carpeta montada. Es el caso de la imagen [PostgreSQL](https://www.postgresql.org/docs/) (una base de datos): incluso antes de comprobar que su carpeta de datos está vacía, se la da a su usuario `postgres` (UID 999), con los permisos `700` (solo accede el propietario).

```bash
# proyecto/ ya contiene dos archivos tuyos (tu UID aquí es 1000)
docker run --rm -e POSTGRES_PASSWORD=prueba \
  -v "$(pwd)/proyecto:/var/lib/postgresql/data" postgres:17
# initdb: error: directory "/var/lib/postgresql/data" exists but is not empty
```

`initdb`, el programa que prepara una base nueva, rechaza una carpeta no vacía. Pero el daño ya está hecho:

| `proyecto/` en el anfitrión | Antes | Después |
|---|---|---|
| Propietario de la carpeta y de los archivos | UID 1000 | UID 999 |
| Permisos de la carpeta | `775` | `700` |
| `ls proyecto` por su autor | Funciona | `Permiso denegado` |

`ls -l` muestra entonces el nombre de la cuenta del anfitrión que lleva el número 999, o solo ese número. La ruta montada depende de la versión de la imagen: la documentación de la imagen indica la correcta.

## Enumerar y eliminar volúmenes

```bash
# enumera todos los volúmenes de la máquina
docker volume ls
# enumera los que ningún contenedor usa (dangling: «colgando»)
docker volume ls -f dangling=true
# elimina un volumen y sus datos
docker volume rm mis-datos
```

| Situación | Resultado |
|---|---|
| Volumen usado por un contenedor, incluso detenido | Rechazo: `volume is in use` |
| Contenedor eliminado y luego `docker volume rm` | Volumen y datos eliminados |
| Reutilizar después el mismo nombre con `-v` | Se crea un volumen **nuevo**, sin los datos antiguos |

La contrapartida de un volumen nombrado: al gestionarlo Docker, es menos visible que una carpeta. Sus datos sobreviven al contenedor, y pueden quedar olvidados datos sensibles. Repasar de vez en cuando `docker volume ls` los revela.

## Un volumen nombrado anclado a una ruta de host precisa

Docker permite un híbrido: un volumen nombrado (gestionado y listado como tal) cuyo **driver**, el componente que gestiona el almacenamiento, apunta a una carpeta elegida del anfitrión. En Compose, se escribe en [YAML](https://yaml.org/spec/1.2.2/), un formato de texto estructurado mediante la indentación:

```yaml
volumes:                 # volúmenes declarados por el proyecto
  datos_bd:              # nombre del volumen
    driver: local        # driver por defecto de Docker
    driver_opts:         # opciones pasadas al driver
      type: none         # ningún sistema de archivos particular que montar
      o: bind            # montaje de una carpeta existente
      device: /home/usuario/datos/bd          # carpeta del anfitrión, ruta absoluta
```

Este volumen aparece en `docker volume ls`, a la vez que queda ligado a una carpeta conocida, en lugar de la ruta interna de los volúmenes por defecto (`/var/lib/docker/volumes/...`).

| Punto a conocer | Comportamiento |
|---|---|
| Carpeta ausente al arrancar el contenedor | Error `no such file or directory`: créala antes con `mkdir -p` |
| `docker volume rm` o `docker compose down -v` | El volumen se elimina, la carpeta del anfitrión y su contenido **permanecen** |

`mkdir -p` crea la carpeta y sus padres ausentes. `docker compose down -v` detiene el proyecto y elimina sus volúmenes.

> **Buena práctica:** usar esta técnica en cuanto se necesite saber con precisión dónde respaldar los datos de un volumen, sin renunciar a la gestión mediante los comandos `docker volume`.

## Redes: los contenedores se ven por su nombre

Una **red Docker** es una red virtual que conecta contenedores. Su tipo habitual, **bridge** (puente), da a cada contenedor su propia [dirección IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#la-direccion-ip-identificar-una-maquina). La resolución de un nombre en dirección (el principio del [DNS](/?c=reseau&s=services-reseau&p=dns-resolution)) depende de la red:

| Red | De dónde viene | Alcanzar a un vecino por su nombre | Por su dirección IP |
|---|---|---|---|
| `bridge`, incluida con Docker | Se usa cuando `docker run` no precisa nada | **No** | Sí |
| Red creada por el usuario | `docker network create` o Compose | Sí | Sí |

`ping` envía un pequeño mensaje a una máquina y espera su respuesta.

```bash
# contenedor a en la red bridge por defecto
docker run -d --name a alpine:3.21 sleep 600
# otro contenedor de la misma red intenta alcanzar a por su nombre
docker run --rm alpine:3.21 ping -c 1 a
# ping: bad address 'a'
```

```bash
# crea una red llamada mi-red
docker network create mi-red
# arranca el contenedor base en esa red
docker run -d --network mi-red --name base -e MYSQL_ROOT_PASSWORD=prueba mysql:8
# arranca la aplicación en la misma red
docker run -d --network mi-red --name api mi-app:1.0
```

Desde `api`, la base se alcanza por el nombre `base` (por ejemplo, `mysql://base:3306`; 3306 es el [puerto](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#puerto-localhost-dos-nociones-que-conocer), el número que designa el servicio buscado). La dirección IP puede cambiar cuando se recrea un contenedor; el nombre permanece estable.

## Separar las redes

Dos redes creadas por separado están **aisladas**: en Linux, un `ping` a la dirección IP de un contenedor de otra red recibe un 100 % de paquetes perdidos. Conocer la dirección no salta la separación.

Un contenedor puede pertenecer a varias redes y servir de intermediario. En Compose, un **servicio** es la descripción de un contenedor a lanzar, y la clave `networks:` enumera sus redes:

```yaml
services:                      # contenedores del proyecto
  cliente:                     # solo ve la red pública
    image: alpine:3.21         # imagen mínima para la prueba
    command: sleep 600         # mantiene el contenedor en marcha
    networks: [publica]
  relevo:                      # presente en las dos redes
    image: alpine:3.21
    command: sleep 600
    networks: [publica, privada]
  base:                        # solo ve la red privada
    image: alpine:3.21
    command: sleep 600
    networks: [privada]
  olvidado:                    # ninguna clave networks:
    image: alpine:3.21
    command: sleep 600

networks:                      # redes creadas por Compose
  publica:
  privada:
```

```text
   red publica              red privada          red <proyecto>_default
 cliente ----- relevo ===== relevo ----- base          olvidado
              (un solo contenedor, dos redes)
```

```bash
# arranca los cuatro servicios en segundo plano
docker compose up -d
# desde cliente, intenta alcanzar base
docker compose exec cliente ping -c 1 base
# ping: bad address 'base'
```

| Desde | Hacia | Resultado |
|---|---|---|
| `relevo` | `cliente` y `base` | Responden |
| `cliente` | `base` | Nombre no encontrado |
| `olvidado` | `base` | Nombre no encontrado |
| `cliente` | `olvidado` | Nombre no encontrado |

Un servicio sin clave `networks:` se une a la red `<proyecto>_default` que crea Compose (`<proyecto>`: el nombre del proyecto, por defecto el de la carpeta). Por tanto, ya no es vecino de los servicios colocados en otras redes: un olvido basta para que un nombre no se encuentre.

`relevo` no transmite nada por sí solo: `cliente` sigue sin alcanzar `base`. Solo un programa de `relevo` que reenvíe las peticiones hace de puente.

Esta separación aplica la **reducción de la superficie de exposición**: dejar accesible solo lo que debe estarlo. Se distingue del [principio del mínimo privilegio](/?c=securite&s=cybersecurite&p=principes-de-developpement-securise#el-principio-de-minimo-privilegio), que limita los permisos de cada actor.

## Publicar un puerto hacia el exterior

`EXPOSE` en un [Dockerfile](/?c=infrastructure-devops&s=docker&p=dockerfile) solo **documenta** un puerto. `-p` en `docker run` (clave `ports:` en Compose) lo **publica**: un puerto del anfitrión se redirige hacia el contenedor.

```bash
# anfitrión:8080 --> contenedor:80, en todas las direcciones del anfitrión
docker run -p 8080:80 mi-app:1.0
# la misma redirección, pero reservada a la propia máquina anfitriona
docker run -p 127.0.0.1:8080:80 mi-app:1.0
```

`127.0.0.1` (o `localhost`) designa la propia máquina.

| Publicación | Quién puede alcanzar el servicio |
|---|---|
| Ninguna | Los contenedores de sus redes, y el anfitrión Linux mediante la dirección IP interna del contenedor |
| `-p 8080:80` | Además, cualquiera que llegue a la máquina por el puerto 8080, red local incluida |
| `-p 127.0.0.1:8080:80` | Solo la máquina anfitriona en ese puerto |

Dos contenedores de una misma red se comunican sin `-p`. En cambio, un puerto publicado sigue siendo alcanzable a través de la dirección del anfitrión desde las demás redes Docker: el aislamiento no lo protege. Detalles en la [documentación de Docker sobre la publicación de puertos](https://docs.docker.com/engine/network/port-publishing/).

## El modo `host`: compartir directamente la red del host

```bash
# el contenedor usa la red del anfitrión
docker run --network host mi-app:1.0
```

Este modo no crea ninguna interfaz de red propia del contenedor: reutiliza la de la máquina anfitriona, sin el [namespace de red](/?c=infrastructure-devops&s=docker&p=concepts-de-base#bajo-el-capo-namespaces-y-cgroups) (la compartimentación del núcleo) que normalmente aísla cada contenedor. Por tanto, un puerto abierto por la aplicación es de inmediato un puerto abierto en el anfitrión, sin `-p` ni traducción de direcciones.

> **Nota:** esta ganancia de simplicidad (y de algo de rendimiento de red) se paga con la pérdida de una barrera de aislamiento: un contenedor comprometido en modo `host` puede alcanzar todo lo que escucha en la red del anfitrión, como un programa corriente de esa máquina. Para un servicio expuesto públicamente, es preferible una red bridge creada para la aplicación.

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Guardar datos en la capa escribible | Se pierden en cuanto se recrea el contenedor |
| Montar un bind mount sobre una carpeta llena por la imagen (ej. `node_modules`) | El contenido de la imagen queda oculto |
| Equivocarse en la ruta del anfitrión con `-v` | Se crea una carpeta vacía |
| Escribir como `root` en un bind mount | Los archivos pertenecen a `root` en el anfitrión |
| Montar en PostgreSQL una carpeta que sirve para otra cosa | Propietario y permisos modificados |
| Creer que eliminar un volumen anclado borra la carpeta | Los datos permanecen en el anfitrión |
| Contar con los nombres en la red `bridge` por defecto | `bad address` |
| Olvidar `networks:` en un servicio | Deja de alcanzar a los servicios de las otras redes |
| Publicar un puerto sin necesidad | El servicio queda abierto más allá de Docker |
| Usar `--network host` | El aislamiento de red desaparece |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Volumen nombrado para los datos persistentes | Sobreviven al contenedor |
| Bind mount para el código fuente en desarrollo | Los cambios se ven sin reconstruir |
| Reservar a cada bind mount una carpeta dedicada | No se modifica ningún otro archivo |
| Ejecutar el contenedor con un usuario no `root` | Esquiva menos los permisos de los archivos montados |
| Repasar `docker volume ls` | Se detectan los datos olvidados |
| Crear una red por grupo de servicios que se hablan | Solo lo necesario es accesible |
| Publicar solo los puertos útiles, en `127.0.0.1` si es posible | La superficie de exposición sigue siendo reducida |
| Evitar `--network host` en un servicio público | Se conserva el aislamiento |

## Lo que hay que recordar

| Noción | Resumen |
|---|---|
| Capa escribible | Sobrevive a la parada, desaparece con el contenedor |
| Volumen nombrado / bind mount | Almacenamiento gestionado por Docker / carpeta precisa del anfitrión |
| Volumen anclado (`driver_opts`) | Volumen nombrado ligado a una carpeta elegida |
| Red creada por el usuario | Los contenedores se alcanzan por su nombre |
| Red `bridge` por defecto | Solo por dirección IP |
| Redes separadas | Aisladas, incluso conociendo la dirección IP |
| `-p` / `ports:` | Abre el servicio fuera de Docker |
| Herramientas | `-v`, `--mount`, `docker volume`, `docker network create`, `-p`, `networks:` |
