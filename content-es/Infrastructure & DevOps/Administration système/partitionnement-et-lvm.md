---
order: 2
---

# Particionamiento y LVM

Una vez [elegido el sistema operativo](/?c=administration-systeme&p=virtualisation-et-choix-dos), su instalación exige decidir cómo organizar el espacio de disco disponible. Este capítulo cubre el particionamiento clásico y su alineación, el montaje de las particiones y el archivo `/etc/fstab`, el cifrado, y LVM, una herramienta que hace esta organización más flexible.

## El particionamiento: dividir un disco en zonas independientes

Un disco físico puede dividirse en varias **particiones**, cada una tratada por el sistema como un disco separado, con su propio sistema de archivos y su propio punto de montaje (el lugar donde su contenido aparece en el árbol de directorios, véase [Estructura de archivos y rutas](/?c=bases-de-l-informatique&p=arborescence-et-chemins)).

```text
Disco fisico (500 GB)
┌──────────────┬──────────────┬──────────────────────────┐
│ /boot (1 GiB)│ swap (4 GiB) │ / (raíz, el resto)       │
│  /dev/sda1   │  /dev/sda2   │  /dev/sda3               │
└──────────────┴──────────────┴──────────────────────────┘
```

Separar, por ejemplo, `/` (el sistema) de `/home` (los datos de los usuarios) en dos particiones distintas aísla ambos: un `/` que se llena por completo (logs, actualizaciones) no bloquea la escritura de nuevos datos de usuario en `/home`, y una reinstalación del sistema puede limitarse a la partición `/` sin tocar los datos.

### El nombre de una partición no es su punto de montaje

Linux representa cada disco y cada partición mediante un archivo especial de la carpeta `/dev` (*devices*, los dispositivos).

| Escritura | Qué designa |
|---|---|
| `/dev/sda` | un disco entero (el primero de este tipo) |
| `/dev/sda3` | la partición número 3 de ese disco |
| `/` | una carpeta: la **raíz**, la cima del árbol de directorios |

«La raíz está en `sda3`» quiere decir que el **núcleo** (el programa central del sistema, véase [el arranque de un ordenador](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage)) monta la partición `/dev/sda3` en la carpeta `/`. **Montar** es hacer visible el contenido de una partición en una carpeta.

### Las particiones clásicas: /boot, swap, /usr/src

| Partición | Contenido | Por qué aparte |
|---|---|---|
| `/boot` | el núcleo y los archivos del **cargador de arranque** (el pequeño programa que carga el núcleo, a menudo [GRUB](https://www.gnu.org/software/grub/manual/grub/grub.html)) | el cargador actúa antes de que exista el sistema, con medios de lectura reducidos: una partición simple sigue siendo legible aunque la raíz esté cifrada o bajo LVM (secciones más abajo) |
| **swap** | una ampliación de la memoria viva (la RAM): el sistema desplaza a ella datos poco usados cuando la RAM está llena ([`swapon(8)`](https://man7.org/linux/man-pages/man8/swapon.8.html) la activa) | es una zona de intercambio, sin archivos ni punto de montaje |
| `/usr/src` | las fuentes del núcleo (el texto del programa a partir del cual se fabrica) | voluminosas: aparte, no llenan la raíz |

`/boot` tiene un tamaño fijo, elegido en la instalación (1 GiB en los ejemplos de aquí). Nada obliga a que sea la primera partición: la configuración del cargador designa la partición que hay que leer.

### Dos «root» en grub.cfg

`grub.cfg`, el archivo de configuración de GRUB, emplea la palabra `root` para dos cosas distintas:

```bash
set root=(hd0,1)                   # GRUB lee ahí sus archivos: disco 0, partición 1
linux /vmlinuz-X root=/dev/sda3    # carga el núcleo; root= : partición montada en /
```

| Escritura | Quién la lee | Designa aquí |
|---|---|---|
| `set root=(hd0,1)` | GRUB (que cuenta los discos desde 0 y las particiones desde 1) | `/boot` (`sda1`) |
| `root=/dev/sda3` | el núcleo | la raíz `/` (`sda3`) |

Como GRUB lee directamente la partición `/boot`, la ruta del núcleo se escribe `/vmlinuz-X`, sin `/boot` delante.

## Alinear las particiones: empezar en una frontera del disco

El disco no lee ni escribe byte a byte, sino por **bloques**. Conviven tres tamaños que hay que distinguir:

| Palabra | Definición | Tamaño habitual |
|---|---|---|
| **Sector** | la unidad numerada más pequeña del disco, la que cuentan `fdisk` y la tabla de particiones | 512 bytes |
| **Bloque físico** | lo que el disco lee o escribe realmente en una sola operación (véase [el almacenamiento](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage)) | 4 KiB, es decir 8 sectores |
| **Bloque del sistema de archivos** | la unidad de almacenamiento del **sistema de archivos** (la forma en que una partición organiza sus archivos, por ejemplo `ext4`) | 4 KiB |

Una partición está **alineada** cuando su primer sector (su columna `Start`) cae en el inicio de un bloque físico. Por convención, se apunta a un múltiplo de **2048 sectores**, es decir 1 MiB: también es múltiplo de 8 sectores, por tanto del tamaño de un bloque físico, y es el valor que `fdisk` propone por defecto.

```text
Ejemplo en un disco imaginario (8 sectores por bloque físico):

Partición ALINEADA (inicio en el sector 8, múltiplo de 8)
bloque físico:    |  bloque 1  |  bloque 2  |  bloque 3  |
bloque del SA:    |    SA 0    |    SA 1    |    SA 2    |
→ un bloque del sistema de archivos = un bloque físico: 1 escritura

Partición DESALINEADA (inicio en el sector 5)
bloque físico:    |  bloque 1  |  bloque 2  |  bloque 3  |
bloque del SA:         |    SA 0    |    SA 1    |    SA 2    |
→ cada bloque del SA se solapa con 2 bloques físicos
```

En el caso desalineado, escribir un solo bloque del sistema de archivos obliga al disco a **leer** los dos bloques físicos afectados, modificar la parte correspondiente y luego **reescribir** ambos: tres o cuatro operaciones en lugar de una. Nada falla y los datos siguen siendo correctos: la pérdida es de rendimiento, y no se nota en el uso diario.

### Comprobar un inicio

```bash
sudo fdisk -l /dev/sdb          # tabla de particiones del disco sdb (Start en sectores)
echo $(( 73402368 % 2048 ))     # % : resto de la división; 0 = múltiplo de 2048, alineado
echo $(( 73402369 % 2048 ))     # resto 1: inicio desplazado un sector, por tanto no alineado
```

| Start | Resto de la división entre 2048 | Veredicto |
|---|---|---|
| 2048 | 0 | alineado |
| 10487808 | 0 | alineado |
| 73402368 | 0 | alineado |
| 73402369 | 1 | desplazado un sector |
| 63 (inicio histórico heredado de DOS) | 63 | desalineado |

### Cuándo se decide la alineación

La alineación se fija **al crear la tabla de particiones**: es ella la que registra los `Start`. Formatear (`mkfs`), montar o copiar archivos no mueve ningún inicio: se puede comprobar volviendo a ejecutar `fdisk -l` antes y después de un `mkfs`, los `Start` no cambian. Por tanto, es antes de formatear cuando hay que comprobar.

El inicio propuesto por defecto por `fdisk` es cómodo pero no infalible (un disco preparado con una herramienta antigua puede hacer que proponga `63`): se acepta y luego se comprueba la columna `Start`.

### Corregir un desplazamiento: borrar, recrear, reformatear

Mover el inicio de una partición cambia el lugar donde se encuentra cada estructura del sistema de archivos, porque todas se localizan **a partir del inicio de la partición**. Por ejemplo, el **superbloque** de `ext4` (la zona que describe el sistema de archivos: tamaño, tipo, número mágico `0xEF53`) está a 1024 bytes, es decir 2 sectores, del inicio. Desplazar la partición un sector hace leer en el lugar equivocado: el antiguo sistema de archivos deja de ser legible y hay que recrearlo con `mkfs`.

| Partición | Inicio antes | Inicio después | Lo que señala `fdisk` al recrearla |
|---|---|---|---|
| `sdb3` | 10487808 | 10487808 (sin cambios) | firma `ext4` detectada: propone borrarla |
| `sdb4` | 73402369 | 73402368 | nada: busca el superbloque 2 sectores después del **nuevo** inicio, es decir un sector antes del del antiguo sistema de archivos |

Que una firma ya no se detecte no significa que los datos antiguos hayan desaparecido: siguen en el disco hasta el `mkfs`.

> **Límites:**
> - Realinear una partición que ya contiene archivos obliga a borrarla, recrearla y reformatearla: los archivos se pierden sin copia de seguridad. De ahí el interés de comprobar **antes** de poner nada en ella.
> - En un disco virtual (por ejemplo una máquina virtual `QEMU`), `fdisk` suele anunciar sectores de 512 bytes, lógicos y físicos: la ganancia no se mide ahí. Mantener la alineación a 1 MiB sigue siendo un hábito barato que evita el problema en un disco real.
> - La alineación no lo arregla todo: no mejora la velocidad base del disco, solo evita perder parte de ella.

## Montar las particiones: el orden importa

Una carpeta que recibe un montaje se llama punto de montaje. Se monta con el comando [`mount`](https://man7.org/linux/man-pages/man8/mount.8.html), y `sudo` lo lanza con los permisos de administrador (véase [sudo](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe)). Los comandos se escriben en [un terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

La carpeta padre se monta **antes** que la hija, y la carpeta que recibe a la hija se crea **en la partición ya montada**. Ejemplo: preparar el árbol de un sistema en `/mnt`, una carpeta prevista para los montajes temporales.

```bash
sudo mount /dev/sda3 /mnt        # 1. el padre: la futura raíz aparece en /mnt
sudo mkdir /mnt/boot             # 2. crea la carpeta de acogida, escrita EN sda3
sudo mount /dev/sda1 /mnt/boot   # 3. el hijo: /boot aparece en esa carpeta
```

| Regla | Consecuencia si se ignora |
|---|---|
| Padre antes que hijo | montar `sda3` en `/mnt` después de `sda1` en `/mnt/boot` oculta este último montaje |
| Un montaje **oculta** lo que hay debajo | los archivos ya presentes en la carpeta se quedan en el disco pero se vuelven invisibles, y siguen ocupando espacio |
| La lista de montajes vive en RAM | desaparece al apagar: si una partición no se vuelve a montar, se escribe sin darse cuenta en la carpeta vacía de la partición padre |

### Saber en qué partición está una carpeta

```bash
df -h /srv/datos     # disco que contiene esta ruta; -h da tamaños legibles (GiB...)
ls -di /srv/datos    # -i muestra el número de inodo; -d apunta a la carpeta, no a su contenido
```

| Comando | Qué se lee |
|---|---|
| [`df`](https://man7.org/linux/man-pages/man1/df.1.html) | la partición (columna `Filesystem`), su espacio libre y su punto de montaje (`Mounted on`) |
| [`ls`](https://man7.org/linux/man-pages/man1/ls.1.html) | el **inodo**: el número que identifica un archivo o una carpeta dentro de un sistema de archivos |

Dos rutas designan la misma carpeta si tienen el mismo número de inodo **y** la misma partición (dos particiones pueden reutilizar el mismo número). Antes y después de un montaje, el número de una misma ruta cambia: en `ext4`, la raíz de una partición lleva el número 2.

### Vaciar una carpeta oculta: el montaje «bind»

Un montaje **bind** hace aparecer una carpeta en un segundo lugar. Aplicado a `/`, muestra la partición raíz **sin** los montajes colocados encima: los archivos ocultos vuelven a ser visibles.

```bash
sudo mkdir /mnt/debajo               # crea una carpeta de acogida vacía
sudo mount --bind / /mnt/debajo      # muestra la partición raíz sola en ese lugar
ls -a /mnt/debajo/srv/datos          # -a lo muestra todo: el contenido oculto bajo el montaje
sudo rm /mnt/debajo/srv/datos/olvido.txt     # elimina el archivo olvidado (definitivo)
sudo umount /mnt/debajo              # quita el montaje bind (umount: desmontar)
sudo rmdir /mnt/debajo               # elimina la carpeta de acogida, de nuevo vacía
```

Lo que se elimina a través de `/mnt/debajo` se elimina de verdad de la raíz: comprueba que la ruta empiece por `/mnt/debajo` antes de `rm`.

## El archivo fstab: los montajes del arranque

Un montaje hecho a mano desaparece al apagar. [`/etc/fstab`](https://man7.org/linux/man-pages/man5/fstab.5.html) (*filesystem table*) enumera lo que el sistema monta en el arranque: una línea por montaje, seis campos separados por espacios.

```text
# origen     carpeta            tipo     opciones             dump  fsck
/dev/sda3   /                  ext4     defaults             0     1
/dev/sda1   /boot              ext4     defaults             0     2
/dev/sda2   none               swap     defaults             0     0
proc        /proc              proc     nosuid,noexec,nodev  0     0
debugfs     /sys/kernel/debug  debugfs  defaults             0     0
```

Las líneas que empiezan por `#` son comentarios, ignorados. En orden:

| N° | Campo | Contenido |
|---|---|---|
| 1 | origen | una partición (`/dev/sda3`, o su identificador `UUID=...`, que no cambia cuando cambia el orden de los discos); para un sistema de archivos **virtual** (fabricado por el núcleo, sin disco), un simple nombre, a menudo el del tipo |
| 2 | carpeta | el punto de montaje; `none` para la swap |
| 3 | tipo | `ext4`, `swap`, `proc`... |
| 4 | opciones | ajustes del montaje, separados por comas (`defaults`: los ajustes habituales) |
| 5 | [`dump`](https://dump.sourceforge.io/) | copia de seguridad con la herramienta `dump`; `0`: ignorar |
| 6 | orden de [`fsck`](https://man7.org/linux/man-pages/man8/fsck.8.html) (comprobación del sistema de archivos en el arranque) | `1` para la raíz, `2` para las demás particiones, `0` para no comprobar nunca (por tanto `0` para un sistema virtual) |

Tres opciones limitan lo que una partición tiene derecho a hacer:

| Opción | Efecto |
|---|---|
| `nosuid` | ignora los permisos especiales de ejecución, que hacen que un programa se ejecute con los permisos de su propietario (véase [SUID](/?c=securite&s=securite-offensive&p=escalade-de-privileges)) |
| `noexec` | prohíbe ejecutar los programas de esa partición |
| `nodev` | ignora los archivos de dispositivos (como los de `/dev`) que se encuentren en ella |

La palabra `nodev` tiene un segundo sentido en `/proc/filesystems`, la lista de los tipos que el núcleo conoce:

| Dónde se lee `nodev` | Sentido |
|---|---|
| en `/proc/filesystems` | «sin disco detrás»: un hecho sobre el tipo |
| en las opciones de `fstab` | un ajuste del montaje: una elección |

### Probar fstab: mount -a y luego reiniciar

```bash
sudo mount -a          # monta lo que fstab enumera y no está montado (salvo opción noauto)
findmnt /srv/datos     # muestra el montaje de esa carpeta; sin salida: nada montado ahí
```

| Prueba | Qué demuestra |
|---|---|
| `mount -a` | la línea permite montar **ahora** |
| reinicio y luego [`findmnt`](https://man7.org/linux/man-pages/man8/findmnt.8.html) `/srv/datos` | el montaje se hace **en el arranque** |

Una línea de `fstab` no es un comando. Escrita en un terminal, lanza, si existe, el programa que lleva el nombre de su primera palabra: la línea `debugfs` de arriba lanzaría [`debugfs`](https://man7.org/linux/man-pages/man8/debugfs.8.html), una herramienta de inspección de discos `ext4`, con los demás campos como argumentos.

## Cifrar una partición

Una partición cifrada protege su contenido si el disco físico es robado o se accede a él fuera del sistema normal (arranque desde otra memoria USB, disco desmontado y conectado en otro lugar): sin la clave de descifrado, su contenido permanece ilegible. **LUKS** (*Linux Unified Key Setup*) es el estándar de Linux para este cifrado, generalmente solicitado al arrancar en forma de frase de contraseña.

## LVM: una capa de flexibilidad entre el disco y las particiones

Un particionamiento clásico fija el tamaño de cada partición **en el momento de la instalación**: ampliarlo después es arriesgado (a menudo requiere mover datos). **LVM** (*Logical Volume Manager*) añade una capa de abstracción que hace ese tamaño modificable posteriormente:

| Nivel LVM | Función |
|---|---|
| Volumen físico (*Physical Volume*, PV) | Una partición o un disco entero, tal como lo ve LVM |
| Grupo de volúmenes (*Volume Group*, VG) | Un "pool" de espacio, formado combinando uno o varios PV |
| Volumen lógico (*Logical Volume*, LV) | Una porción del VG, usada como una partición clásica (formateada, montada) |

```text
Disco físico --> Volumen físico (PV) --\
Disco físico --> Volumen físico (PV) ----> Grupo de volúmenes (VG)
                                                        |
                                              Volúmenes lógicos (LV)
                                                /     (LV montado en /)
                                                /home (LV montado en /home)
```

Un volumen lógico puede ampliarse aprovechando el espacio aún libre del grupo de volúmenes, sin reinstalación ni desplazamiento físico de los datos existentes: es esta flexibilidad la que justifica LVM incluso en un servidor único, no solo en un contexto con varios discos.

> **Nota:** LVM y el cifrado se combinan apilando las capas: el disco físico se cifra primero con LUKS, y luego LVM se configura **encima** de ese volumen ya cifrado. Cada volumen lógico hereda así el cifrado sin tener que configurarlo individualmente.

## Las trampas

| Trampa | La realidad |
|---|---|
| Una sola partición `/` grande, sin pensar en la división | un incidente (registros que saturan el disco, por ejemplo) afecta a todo el sistema y no a una zona aislada |
| Un `Start` desplazado (por ejemplo `73402369`) | nada falla, pero cada escritura toca dos bloques físicos |
| Confundir `/dev/sda3` y `/` | el primero es una partición, el segundo una carpeta donde se monta |
| Confundir los dos `root` de `grub.cfg` | uno es la partición que lee GRUB, el otro la raíz que monta el núcleo |
| Montar el hijo antes que el padre | el montaje del padre oculta el del hijo |
| Escribir en una carpeta cuya partición no está montada | los archivos van a la partición padre y luego quedan ocultos en el siguiente montaje |
| Creer que `mount -a` basta para validar `fstab` | solo un reinicio seguido de `findmnt` lo demuestra |
| Escribir una línea de `fstab` en un terminal | puede lanzar un programa en lugar de montar nada |

## Buenas prácticas

| Práctica | Razón |
|---|---|
| Prever al menos 2 particiones desde la instalación (`/` y `/home`, o `/` y `/boot`) | un incidente queda aislado |
| Comprobar cada `Start` (resto de la división entre 2048 igual a 0) antes de formatear | corregirlo después obliga a reformatear |
| Usar LVM | los tamaños siguen siendo ajustables sin reinstalar |
| Apilar LVM encima de un volumen cifrado con LUKS, y no al revés | cada volumen lógico queda cifrado sin ajustes individuales |
| Comprobar la partición de una carpeta con `df -h` antes de escribir mucho en ella | un montaje ausente se ve enseguida |
| Tras modificar `fstab`: `mount -a`, reinicio, `findmnt` | los errores aparecen mientras uno se está ocupando de ello |

## Lo que hay que recordar

| | |
|---|---|
| **Particiones** | Dividen un disco en zonas independientes. Clásicas: `/boot` (núcleo y cargador), swap (ampliación de la RAM), `/usr/src` (fuentes del núcleo). |
| **Alineación** | Inicio múltiplo de 2048 sectores, decidido al crear la tabla. |
| **Montaje** | Padre antes que hijo; un montaje oculta lo de debajo; el estado vive en RAM. `df -h`, `ls -di` y un montaje bind ayudan a orientarse. |
| **fstab** | Seis campos: origen, carpeta, tipo, opciones, `dump`, orden de `fsck`. |
| **Cifrado y LVM** | LUKS cifra una partición; LVM añade una capa (PV, VG, LV) que hace modificables los tamaños después de la instalación. |
| **Herramientas utilizables** | `fdisk`, `mount`, `df`, `findmnt`, LUKS, LVM (`pvcreate`, `vgcreate`, `lvcreate`). |
