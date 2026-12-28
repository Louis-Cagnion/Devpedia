---
order: 3
---

# Los comandos esenciales

## Construir y lanzar

```bash
# construye una imagen llamada "mi-app", tag "1.0", desde el Dockerfile de la carpeta actual
# (.)
docker build -t mi-app:1.0 .
docker run mi-app:1.0         # lanza un contenedor a partir de esta imagen
```

Opciones habituales de `docker run`:

```bash
docker run -d --name servidor -p 8080:80 mi-app:1.0
```

| Opción | Efecto |
|---|---|
| `-d` | Desacoplado (*detached*): el contenedor corre en segundo plano, la terminal sigue disponible, mismo principio que `&` en [Bash](/?c=shells&s=bash&p=bash) |
| `--name` | Da un nombre explícito al contenedor, en lugar de un identificador generado aleatoriamente |
| `-p 8080:80` | Publica el puerto: el puerto `80` del contenedor se vuelve accesible en el puerto `8080` del host (ver [Volúmenes y redes](/?c=docker&p=volumes-et-reseaux)) |
| `-it` | Interactivo + pseudo-terminal (*tty*): necesario para un contenedor con el que se quiere interactuar directamente (ej. un shell) |
| `--rm` | Elimina automáticamente el contenedor en cuanto se detiene: práctico para un uso puntual, sin dejar acumularse contenedores detenidos |
| `-e VAR=valor` | Define una variable de entorno en el contenedor |

## Observar lo que corre

```bash
docker ps               # contenedores en ejecución
docker ps -a             # todos los contenedores, incluidos los detenidos
docker logs servidor    # salida estándar/error del contenedor "servidor"
docker logs -f servidor # sigue los logs en directo (equivalente a `tail -f`)
```

Un contenedor, desde el punto de vista del sistema host, no es más que un proceso entre otros: `docker ps` es el equivalente de `ps aux` filtrado sobre los procesos lanzados por Docker (cf. capítulo [La gestión de procesos](/?c=shells&s=bash&p=gestion-des-processus), sección Bash).

### Un contenedor terminado sigue en la lista

El [PID 1](/?c=infrastructure-devops&s=docker&p=dockerfile#el-contenedor-vive-exactamente-lo-mismo-que-su-proceso-principal-pid-1) es el proceso principal del contenedor: cuando termina, el contenedor se detiene. Sin `--rm`, no por eso se elimina.

```bash
# echo muestra una palabra y termina: el contenedor se detiene al instante
docker run --name prueba-fin alpine:3.22 echo hola
# -a también enumera los contenedores detenidos; la columna STATUS muestra « Exited (0) ... »
docker ps -a
# elimina el contenedor detenido
docker rm prueba-fin
```

El número entre paréntesis es el **código de salida**: el valor que un programa deja al terminar.

| `STATUS` | Significado |
|---|---|
| `Exited (0)` | Fin sin error |
| `Exited (3)` (u otro número distinto de 0) | Fin con error, aquí con el código 3 |

El contenedor permanece en la lista hasta `docker rm`.

## Entrar en un contenedor en ejecución

```bash
docker exec -it servidor sh    # abre un shell interactivo dentro del contenedor "servidor"
```

Útil para inspeccionar el estado de un contenedor que ya está corriendo (archivos, variables de entorno, procesos internos) sin tener que relanzarlo.

El programa lanzado por `docker exec` es un proceso más, no el PID 1:

```bash
# contenedor cuyo PID 1 es sleep
docker run -d --name prueba-exec alpine:3.22 sleep 20
# ps, lanzado por exec, se ve con otro PID
docker exec prueba-exec ps
# elimina el contenedor
docker rm -f prueba-exec
```

```text
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 20
    7 root      0:00 ps
```

Por tanto, salir del shell abierto con `exec` no detiene el contenedor.

## Detener y limpiar

```bash
# envía SIGTERM, deja que el contenedor se detenga limpiamente (cf. [tabla de
# señales](/?c=shells&s=bash&p=gestion-des-processus), sección Bash)
docker stop servidor
docker kill servidor    # envía SIGKILL, parada inmediata e incondicional
docker rm servidor      # elimina un contenedor detenido
docker rmi mi-app:1.0   # elimina una imagen
```

> **Nota:** `docker stop` y luego `docker kill` reproducen exactamente la misma jerarquía SIGTERM → SIGKILL vista en el capítulo sobre la gestión de procesos: Docker no reinventa un mecanismo de parada, pilota el del sistema host.

```bash
# elimina contenedores detenidos, imagenes no usadas, cachés de build sin usar
docker system prune
```

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Lanzar sin `--rm` contenedores puntuales | Los contenedores detenidos se acumulan en `docker ps -a` |
| No limpiar nunca | Los contenedores detenidos y las imágenes no usadas ocupan el disco |
| Usar `docker kill` de entrada | El programa no tiene tiempo de detenerse limpiamente |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| `--rm` para un contenedor puntual | Se elimina en cuanto se detiene |
| `docker stop` antes de `docker kill` | Primero la parada limpia, después la forzada |
| Leer el código de `Exited (...)` | Indica si el programa terminó con error |
| Pasar de vez en cuando `docker system prune` | Se eliminan los restos no usados |

## Lo que hay que recordar

| Necesidad | Comandos |
|---|---|
| Construir y lanzar | `docker build`, `docker run` |
| Observar y entrar | `docker ps`, `docker ps -a`, `docker logs`, `docker exec` |
| Detener y eliminar | `docker stop`, `docker kill`, `docker rm`, `docker rmi`, `docker system prune` |
| Opciones de `run` | `-d` (desacoplado), `-p` (publicar un puerto), `-e` (variable de entorno), `--rm` |
