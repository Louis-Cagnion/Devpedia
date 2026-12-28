---
order: 1
---

# Los conceptos básicos

## Contenedor vs máquina virtual

Una **máquina virtual** (VM) virtualiza hardware: lleva su propio kernel y arranca como un ordenador completo, lo que la hace pesada (varios GB, arranque en decenas de segundos) pero totalmente aislada del host. Un **contenedor** es más ligero: es un proceso clásico del sistema host, que **comparte el kernel** de ese host pero se ejecuta en un entorno aislado del resto del sistema.

```text
Maquina virtual         Contenedor
┌─────────────────┐    ┌─────────────────┐
│   Aplicacion    │    │   Aplicacion    │
├─────────────────┤    ├─────────────────┤
│   Bibliotecas   │    │   Bibliotecas   │
├─────────────────┤    ├─────────────────┤
│  Kernel invitado│    │  Motor Docker   │
├─────────────────┤    ├─────────────────┤
│   Hipervisor    │    │ Kernel del host │
├─────────────────┤    └─────────────────┘
│ Kernel del host │
└─────────────────┘
```

El **hipervisor** es la capa de software que crea y gestiona las máquinas virtuales, repartiendo los recursos físicos (CPU, memoria) entre ellas: es esta capa adicional, ausente en un contenedor, la que explica la diferencia de peso entre ambos enfoques.

> **Consecuencia directa:** un contenedor Linux no puede correr nativamente en Windows o macOS: [Docker Desktop](https://docs.docker.com/desktop/) arranca ahí en realidad una pequeña VM Linux para alojar los contenedores. En un servidor Linux, en cambio, no se necesita ninguna capa de virtualización.

## Bajo el capó: namespaces y cgroups

El aislamiento de un contenedor se basa en dos mecanismos del kernel Linux, no en una tecnología propia de Docker:

- Los **namespaces** aíslan lo que un proceso *ve*: su propio árbol de procesos (cree ser el PID 1), su propio sistema de archivos, su propia interfaz de red... Un proceso en un namespace ni ve ni puede afectar lo que ocurre en otro namespace.
- Los **cgroups** (*control groups*) limitan lo que un proceso *puede consumir*: CPU, memoria, ancho de banda de disco. Es esto lo que impide que un contenedor sature todos los recursos de la máquina host.

Docker orquesta estos dos mecanismos, ya presentes en el kernel, para dar la ilusión de una máquina aislada a menor coste.

### La prueba: un proceso del anfitrión

Un **proceso** es un programa en ejecución, identificado por un número, el **PID** (véase [La gestión de procesos](/?c=langages&s=bash&p=gestion-des-processus)). En un anfitrión Linux, el mismo programa se observa desde dentro y desde fuera del contenedor:

```bash
# arranca en segundo plano (-d) un contenedor «prueba» que espera 300 segundos (sleep)
docker run -d --name prueba alpine:3.22 sleep 300
# ejecuta ps (lista de procesos) DENTRO del contenedor
docker exec prueba ps
# en el anfitrión: enumera los procesos (ps aux) y conserva las líneas con «sleep 300»
ps aux | grep "[s]leep 300"
# elimina el contenedor (-f: incluso en marcha)
docker rm -f prueba
```

[`alpine`](https://alpinelinux.org) es una imagen Linux muy pequeña. Los corchetes de `[s]leep` evitan que `grep` [encuentre su propia línea](/?c=infrastructure-devops&s=docker&p=dockerfile#quien-es-el-pid-1).

```text
# visto desde el contenedor
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 300
    7 root      0:00 ps
# visto desde el anfitrión (columnas abreviadas)
root      694944  ...  sleep 300
```

| Punto de vista | PID de `sleep` | Qué más ve |
|---|---|---|
| Dentro del contenedor | 1 | Solo los procesos del contenedor |
| En el anfitrión | Un número corriente (aquí 694944, distinto en cada prueba) | Todos los procesos de la máquina |

Es un único proceso, visto a través de dos namespaces. Lanzado sin `-d`, el cliente `docker run` aparece además en la lista del anfitrión: es el programa que transmite la petición, no el contenedor.

Con una [máquina virtual](/?c=infrastructure-devops&s=administration-systeme&p=virtualisation-et-choix-dos), el anfitrión no vería este `sleep`: solo vería el programa que hace funcionar la máquina, por ejemplo [`qemu-system-x86_64`](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2). Este contraste se deduce del esquema anterior, no se ha verificado con una prueba.

## Imagen vs contenedor

Una **imagen** es una plantilla inmutable, de solo lectura: un sistema de archivos fijo (una distribución mínima, las dependencias instaladas, el código de la aplicación) más metadatos (comando a ejecutar al arrancar, puertos expuestos...). Un **contenedor** es una instancia en ejecución de esta imagen, con una fina capa escribible añadida encima.

```text
Imagen (solo lectura)  -->  docker run  -->  Contenedor
                                             (imagen + capa escribible + proceso)
```

Una misma imagen puede por tanto arrancar varios contenedores independientes, cada uno con su propia capa escribible: modificar un contenedor nunca modifica la imagen de la que proviene.

## Las imágenes se construyen en capas

Una imagen se apila en **capas** (*layers*), cada una correspondiente a una instrucción del [Dockerfile](/?c=docker&p=dockerfile): instalar un paquete, copiar código, etc. Estas capas se comparten y se cachean entre imágenes: si dos imágenes comparten sus primeras capas (ej. la misma imagen base), Docker no las almacena ni las descarga más que una sola vez.

> **Nota:** es una deduplicación automática por contenido, con el mismo principio que el [almacenamiento de objetos de Git](/?c=git&p=architecture-interne): dos capas idénticas producen el mismo identificador y nunca se duplican en disco.

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Confundir imagen y contenedor | Se cree modificar la imagen al modificar un contenedor: nunca cambia |
| Tomar un contenedor por una pequeña máquina virtual | Se le atribuye una estanqueidad que no tiene: el núcleo es [compartido](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#el-aislamiento-de-un-contenedor-no-es-el-de-una-maquina-virtual) |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Recordar que el aislamiento viene del núcleo Linux (namespaces, cgroups) | Sus límites de seguridad se evalúan mejor |
| Modificar la imagen (mediante su Dockerfile), no el contenedor | El cambio vale para todos los contenedores creados después |

## Lo que hay que recordar

| Noción | Resumen |
|---|---|
| Contenedor | Un proceso del anfitrión, aislado (namespaces y cgroups), que comparte su núcleo |
| Máquina virtual | Un hardware virtualizado con su propio núcleo, más pesada |
| Imagen | Una plantilla de solo lectura, construida en capas |
| Imagen y contenedor | El contenedor es una instancia en ejecución de la imagen |
| Herramientas | Ningún comando que dominar aquí: el vocabulario sirve para los capítulos siguientes |
