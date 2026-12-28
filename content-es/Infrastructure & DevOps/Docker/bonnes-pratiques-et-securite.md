---
order: 6
---

# Buenas prácticas y seguridad

## Una imagen mínima

Cada paquete instalado en una imagen es una **superficie de ataque** (un punto de entrada potencial más que un atacante podría explotar: una vulnerabilidad en un paquete nunca usado sigue siendo una vulnerabilidad) y un peso adicional en la descarga. Preferir una imagen base mínima ([`alpine`](https://alpinelinux.org), o una variante `-slim`) y un [build multi-etapa](/?c=docker&p=dockerfile) para entregar solo lo estrictamente necesario en la ejecución, nunca las herramientas de compilación.

## Fijar las versiones, nunca usar `latest` en producción

```dockerfile
# a evitar: el contenido real de "latest" cambia con el tiempo, sin avisar
FROM node:latest
# reproducible: el mismo Dockerfile siempre construye lo mismo
FROM node:20.11.1
```

Una imagen `latest` que cambia silenciosamente bajo un despliegue falla de la peor forma posible: el build tiene éxito, pero con un contenido distinto al de la última vez. Sería mejor que una versión ausente hiciera fallar el build explícitamente en lugar de construir igualmente con un contenido imprevisible.

## Nunca ejecutar un contenedor como `root`

Por defecto, un proceso en un contenedor se ejecuta como `root`; un `USER` explícito en el Dockerfile limita el daño si el contenedor es comprometido:

```dockerfile
RUN adduser -D miapp
USER miapp
```

Esta precaución se relaciona con el [principio del mínimo privilegio](/?c=domain-specific-languages-dsl&p=sql) ya visto para una cuenta de conexión a una base de datos, sección SQL: un proceso nunca debería tener más permisos de los que realmente necesita.

Un contenedor en `root` esquiva los permisos en todo lo que se [monta desde el anfitrión](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#a-quien-pertenecen-los-archivos-escritos): limitar los montajes y definir `USER` reduce este riesgo.

### Aislamiento y mínimo privilegio: dos defensas

| Defensa | Qué limita | Ejemplo |
|---|---|---|
| Aislamiento del contenedor | Lo que el programa **ve** | No ve los procesos del anfitrión |
| Mínimo privilegio | Lo que el programa **tiene derecho a hacer** | Un `USER` no `root` no modifica los archivos de `root` |

Se complementan: si un programa queda comprometido (un atacante toma su control), cada una reduce los daños posibles.

## Nunca embarcar un secreto en una imagen

Un valor pasado por `ENV` o `ARG` sigue siendo legible en los metadatos de la imagen (`docker history`), incluso tras un build multi-etapa que no lo copia en la imagen final: el secreto existió en una capa intermedia, y esa capa sigue siendo inspeccionable.

```dockerfile
# A EVITAR: la contraseña sigue visible en el historial de la imagen
ARG DB_PASSWORD=contrasena123
```

Los secretos deben inyectarse **en la ejecución** (variables de entorno pasadas a `docker run -e`, archivos montados vía un volumen, o un gestor de secretos dedicado), nunca grabados en una capa de la imagen, el mismo principio que nunca commitear una clave de API en el código fuente (cf. capítulo [Asegurar tus datos](/?c=langages-de-programmation&s=php&p=securite), sección [PHP](/?c=langages-de-programmation&s=php&p=php)).

### Secretos de Docker Compose vs simples variables de entorno

Una variable de entorno (`environment:` en Compose) sigue siendo legible por cualquiera que pueda inspeccionar el contenedor (`docker inspect`, o leer `/proc/<pid>/environ` desde el host), suficiente para una configuración ordinaria, pero poco adecuado para una contraseña. Los **secretos** de Compose pasan en cambio por un archivo, montado en solo lectura únicamente en los contenedores que lo declaran explícitamente:

```yaml
services:
  base:
    secrets:
      - db_password        # montado en solo lectura en /run/secrets/db_password

secrets:
  db_password:
    file: ./secrets/db_password.txt   # nunca commiteado, cf. .gitignore
```

La aplicación lee entonces la contraseña como un archivo ordinario (`cat /run/secrets/db_password`) en lugar de como una variable de entorno: un secreto así montado no aparece ni en `docker inspect`, ni en las variables de entorno del proceso.

## `.dockerignore` sistemático

Sin [`.dockerignore`](/?c=docker&p=dockerfile), un `COPY . .` embarca todo lo que hay en la carpeta, incluido un `.env` local, un `.git/` completo, o credenciales de configuración olvidadas. La lista mínima a excluir: `.git/`, `.env`, `node_modules/` (o equivalente), cualquier archivo de log.

## El aislamiento de un contenedor no es el de una máquina virtual

Un contenedor comparte el kernel de la máquina host (ver [Los conceptos básicos](/?c=docker&p=concepts-de-base)): una falla en ese kernel, o una mala configuración (contenedor lanzado en modo privilegiado `--privileged`, socket de Docker montado dentro de un contenedor) puede permitir salir de él y alcanzar el host directamente. Una VM opone una frontera de hardware mucho más hermética. Para un servicio expuesto públicamente y particularmente sensible, esta diferencia debe pesar en la elección entre contenedor y VM: Docker aísla procesos, no kernels.

Que el núcleo se comparte se puede comprobar en un anfitrión Linux:

```bash
# uname -r muestra la versión del núcleo: aquí la del anfitrión
uname -r
# el mismo comando en un contenedor: la misma versión
docker run --rm alpine:3.22 uname -r
```

Por tanto, un fallo del núcleo afecta a todos los contenedores del anfitrión. Una máquina virtual tiene su propio núcleo.

## ¿Una base de datos en un contenedor?

Mantener una base de datos de producción en un contenedor es un arbitraje, no una regla. Los datos se conservan si se colocan en un [volumen](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux), un espacio de almacenamiento externo al contenedor.

| A sopesar | Pregunta que hacerse |
|---|---|
| Almacenamiento | ¿Cómo accede el contenedor al disco? |
| Red | ¿Cómo llegan las aplicaciones a la base? |
| Rendimiento | ¿El acceso al disco y a la red sigue siendo lo bastante rápido? |
| Mantenimiento | ¿El contenedor simplifica las actualizaciones y las copias de seguridad del equipo? |

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Usar `latest` en producción | Contenido imprevisible de una construcción a otra |
| Pasar un secreto por `ARG` o `ENV` | Legible en el historial de la imagen, incluso tras un build multi-etapa |
| Dejar el contenedor en `root` con carpetas del anfitrión montadas | Se esquivan los permisos de los archivos |
| Lanzar con `--privileged` o montar el socket de Docker | Se puede alcanzar el anfitrión |
| Tomar un contenedor por una máquina virtual | Un fallo del núcleo afecta a todos los contenedores |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Partir de una imagen mínima, construida en varias etapas | Menos superficie de ataque |
| Fijar la versión de cada imagen base | La construcción sigue siendo reproducible |
| Definir un `USER` no `root` y limitar los montajes | Un programa comprometido hace menos daño |
| Inyectar los secretos en la ejecución (variable al lanzar, archivo montado, gestor dedicado) | No quedan grabados en la imagen |
| Mantener un `.dockerignore` | `.env` y `.git/` quedan fuera de la imagen |

## Lo que hay que recordar

| Noción | Resumen |
|---|---|
| Imagen mínima | Reduce la superficie de ataque |
| `root` y secretos | Ni `root` en el contenedor, ni secretos en las capas |
| Aislamiento y mínimo privilegio | Lo que se ve / lo que se tiene derecho a hacer |
| Núcleo compartido | La frontera es menos estanca que la de una máquina virtual |
| Herramientas | `USER`, secretos de Docker Compose, `.dockerignore` |
