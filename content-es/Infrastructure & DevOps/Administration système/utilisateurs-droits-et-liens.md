---
order: 12
---

# Usuarios, permisos y enlaces

En Linux, cada acción se hace en nombre de un usuario, y cada archivo indica quién puede tocarlo. Este capítulo explica a quién afectan esos permisos, por qué una carpeta no se comporta como un archivo y cómo un enlace designa un archivo sin copiarlo.

Da por conocidos la [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), las [rutas](/?c=fondamentaux&s=bases-de-l-informatique&p=arborescence-et-chemins), los [comandos básicos](/?c=langages&s=bash&p=commandes-de-base) y la [lectura de los permisos](/?c=langages&s=bash&p=permissions-et-fichiers) (`ls -l`, `chmod`).

## Usuarios, grupos y propietario

| Palabra | Definición |
|---|---|
| **Usuario** | Una cuenta en cuyo nombre se ejecutan programas: una persona o un servicio |
| **UID** (*User ID*) | El número que identifica a un usuario; el sistema razona con ese número, el nombre sirve a las personas |
| **Grupo** | Un conjunto de usuarios, para darles permisos de una sola vez |
| **GID** (*Group ID*) | El número que identifica a un grupo |
| **`root`** | El administrador, el usuario con UID 0 |

El comando `id` muestra quién es uno. Ejemplo para una usuaria llamada `alice`:

```bash
id  # muestra: uid=1000(alice) gid=1000(alice) grupos=1000(alice),27(sudo)
```

`uid` es su número, `gid` su grupo principal y `grupos` la lista de todos los grupos de los que forma parte.

Cada archivo tiene **un propietario** (un usuario) y **un grupo**. `ls -l` los muestra:

```bash
ls -l informe.txt  # -rw-r----- 1 alice proyecto 120 ... informe.txt
```

Aquí `alice` es la propietaria y `proyecto` el grupo. Los permisos se leen de tres en tres: `rw-` para la propietaria, `r--` para el grupo, `---` para los demás. Solo uno de estos tres bloques se aplica a una persona determinada:

| Quién pide el acceso | Bloque aplicado |
|---|---|
| La propietaria del archivo | El primero |
| Si no, un miembro del grupo del archivo | El segundo |
| Si no, cualquier otra persona | El tercero |

La elección se detiene en el primero que coincide: una propietaria sin permiso de lectura no lee su archivo, aunque el grupo y los demás puedan hacerlo.

```bash
echo x > nota.txt   # crea un archivo que contiene "x"
chmod u= nota.txt   # quita todos los permisos al propietario
ls -l nota.txt      # empieza por ---- : el propietario ya no tiene ningún permiso
cat nota.txt        # rechazado: "Permiso denegado"
chmod u=rw nota.txt # devuelve la lectura y la escritura al propietario
```

## `r`, `w` y `x`: archivo frente a carpeta

Una carpeta es una lista de nombres, y cada uno designa un archivo u otra carpeta. Por eso las mismas letras no tienen en ella el mismo significado.

| Permiso | En un archivo | En una carpeta |
|---|---|---|
| `r` (lectura) | Leer su contenido | Leer la lista de nombres |
| `w` (escritura) | Modificar su contenido | Crear, renombrar o eliminar elementos (con `x`) |
| `x` (ejecución) | Lanzarlo como un programa | **Atravesarla**: acceder a lo que contiene |

```bash
mkdir carpeta                # crea una carpeta
echo hola > carpeta/nota.txt # guarda en ella un archivo que contiene "hola"
chmod u=r carpeta            # solo lectura para el propietario
ls carpeta                   # se muestran los nombres: nota.txt
cat carpeta/nota.txt         # rechazado: sin "x" no se puede entrar
chmod u=x carpeta            # solo atravesar
ls carpeta                   # rechazado: la lista no se puede leer
cat carpeta/nota.txt         # muestra: hola (se conoce el nombre)
chmod u=rx carpeta           # lectura y paso, sin escritura
touch carpeta/nuevo.txt      # rechazado: no se puede crear nada
rm carpeta/nota.txt          # rechazado: no se puede eliminar nada
chmod u=rwx carpeta          # devuelve todos los permisos
```

Consecuencia poco intuitiva: **eliminar un archivo depende de los permisos de la carpeta**, no de los del archivo. `rm` quita un nombre de la lista.

```bash
chmod a-w carpeta/nota.txt  # el archivo pasa a no ser modificable
rm -f carpeta/nota.txt      # aun así se elimina: la carpeta es modificable
```

Sin `-f` (*force*), `rm` pide confirmación en una terminal antes de eliminar un archivo protegido contra escritura.

Una excepción: el **bit pegajoso** (*sticky bit*), indicado con `t` en lugar de la última `x`. En una carpeta así, solo el propietario del archivo o de la carpeta (o `root`) puede eliminar o renombrar un archivo. Es el caso de `/tmp`, la carpeta temporal compartida:

```bash
ls -ld /tmp  # drwxrwxrwt ... root root ... /tmp
```

## `root` se salta los permisos

`root` lee y modifica los archivos y atraviesa las carpetas sean cuales sean sus permisos. Para lanzar un archivo, aun así hace falta que esté presente al menos una de las tres `x` (manual de [`path_resolution`](https://man7.org/linux/man-pages/man7/path_resolution.7.html)).

| Acción | Usuario corriente | `root` |
|---|---|---|
| Leer o escribir un archivo sin permiso | Rechazado | Permitido |
| Lanzar un archivo sin ninguna `x` | Rechazado | Rechazado |
| Cambiar el propietario de un archivo | Rechazado | Permitido |

Por tanto, ningún permiso frena un error cometido como `root`: un comando mal dirigido puede sobrescribir los archivos del sistema. Para construir un programa a partir de su código, trabaje con un usuario corriente y pida los permisos de administrador solo en el paso que los exija, con [`sudo`](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe). Véase [proteger el equipo anfitrión de una construcción](/?c=langages&s=bash&p=environnement-propre-d-un-shell#la-relacion-con-el-minimo-privilegio).

## Cambiar el propietario: `chown`

La [sintaxis de `chown`](/?c=langages&s=bash&p=permissions-et-fichiers#chown-cambiar-el-propietario) es `chown usuario:grupo archivo`. No todo el mundo puede usarlo:

| Cambio | Quién puede |
|---|---|
| El propietario de un archivo | Solo `root` |
| El grupo de un archivo | `root`, o el propietario hacia un grupo del que sea miembro |

```bash
chown nobody informe.txt             # rechazado: "Operación no permitida"
sudo chown bob informe.txt           # con los permisos de root: el propietario pasa a ser bob
```

`nobody` es una cuenta sin privilegios presente en el sistema, usada aquí como ejemplo de «otra persona». `chgrp grupo archivo` cambia solo el grupo.

## Enlace simbólico y enlace duro

Un [enlace simbólico](/?c=langages&s=bash&p=commandes-de-base#crear-un-acceso-directo-ln-s) es una entrada de carpeta que **almacena una ruta**. Un enlace duro es un segundo nombre para el mismo contenido.

```bash
mkdir docs atajos                     # dos carpetas
echo nota > docs/nota.txt             # un archivo
ln -s ../docs/nota.txt atajos/n       # enlace simbólico "n" en "atajos"
ls -l atajos                          # lrwxrwxrwx ... n -> ../docs/nota.txt
readlink atajos/n                     # muestra la ruta guardada: ../docs/nota.txt
cat atajos/n                          # muestra: nota
rm docs/nota.txt                      # elimina el destino
cat atajos/n                          # error: el enlace ya no lleva a ninguna parte
```

`ls -l` señala un enlace con la letra `l` al principio y con la flecha `->`. Una ruta relativa guardada en un enlace se interpreta a partir de la **carpeta que contiene el enlace**, no de la carpeta en la que uno se encuentra: de ahí el `..` (la carpeta padre) del ejemplo.

| Propiedad | Enlace simbólico | Enlace duro |
|---|---|---|
| Lo que contiene | Una ruta escrita | El mismo archivo, con otro nombre |
| Número de **inodo** (identificador del archivo en el disco, `ls -i`) | El suyo | El mismo que el original |
| Se elimina el primer nombre | El enlace queda roto | El contenido sigue siendo legible |
| Hacia una carpeta | Posible | Rechazado |
| Hacia otro sistema de archivos (otra partición) | Posible | Rechazado |

```bash
echo nota > a      # un archivo "a"
ln a b             # enlace duro "b": un segundo nombre
ln -s a c          # enlace simbólico "c": contiene la ruta "a"
ls -li a b c       # "a" y "b" tienen el mismo número de inodo, "c" otro
rm a               # quita el nombre "a"
cat b              # muestra: nota
cat c              # error: la ruta "a" ya no existe
```

## El orden de los argumentos de `ln`

El destino (lo que existe) va **primero**, y el nombre del enlace que se va a crear **después**: `ln -s DESTINO ENLACE`.

Invertirlos es peligroso con `-f` (*force*), que sustituye el archivo de destino. Caso real: en Ubuntu, `/bin/sh` lleva a `dash`, un pequeño shell, y algunas construcciones exigen que lleve a Bash. El comando correcto es `ln -sf /bin/bash /bin/sh`. Invertido, `ln -sf /bin/sh /bin/bash` sustituye el programa Bash por un enlace: Bash se pierde.

El mismo accidente, reproducido sin riesgo con archivos falsos en una carpeta de pruebas:

```bash
echo 'programa bash' > bash   # archivo falso "bash"
echo 'programa dash' > dash   # archivo falso "dash"
ln -s dash sh                 # "sh" lleva a "dash", como en Ubuntu
ln -sf sh bash                # orden invertido: "bash" se sobrescribe con un enlace a "sh"
ls -l                         # bash -> sh, y sh -> dash
cat bash                      # muestra: programa dash (el contenido original se ha perdido)
```

Sin `-f`, `ln` se niega a sobrescribir («El archivo ya existe»). Compruebe siempre con `ls -l` después de crear un enlace.

## `/bin` que lleva a `usr/bin`

Muchas distribuciones Linux (sistemas completos construidos alrededor del núcleo) recientes guardan los programas bajo `/usr` y dejan en la raíz enlaces simbólicos para que las rutas antiguas sigan siendo válidas. Observado en Ubuntu 24.04:

```bash
ls -ld /bin /sbin /lib  # -d: la línea de cada entrada, no su contenido
# /bin -> usr/bin
# /sbin -> usr/sbin
# /lib -> usr/lib
```

| Ruta pedida | Archivo al que se llega realmente |
|---|---|
| `/bin/ls` | `/usr/bin/ls` |
| `/sbin/...` | `/usr/sbin/...` |
| `/lib/...` | `/usr/lib/...` |

La función habitual de cada carpeta se describe en el capítulo sobre la [jerarquía de archivos](/?c=infrastructure-devops&s=systemes-d-exploitation&p=hierarchie-des-fichiers-linux-fhs).

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Proteger un archivo como de solo lectura para impedir que se elimine | Decide la carpeta: una carpeta modificable permite eliminarlo |
| Dar `r` sin `x` en una carpeta | Se ven los nombres, el contenido sigue siendo inaccesible |
| Hacerlo todo como `root` | Ningún permiso frena un error |
| Mover un enlace simbólico con ruta relativa | El destino se busca a partir de la nueva carpeta |
| Invertir los argumentos de `ln -sf` | El destino previsto se sobrescribe |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Trabajar con un usuario corriente | Los permisos limitan los daños de un error |
| Comprobar los permisos de la carpeta (`ls -ld`) antes de buscar por qué un archivo se resiste | La eliminación y la creación dependen de ella |
| Crear un enlace con `ln -s` sin `-f` y después verificar con `ls -l` | No se sobrescribe un archivo existente |
| Compartir mediante un grupo en lugar de abrir los permisos de «otros» | Solo los miembros del grupo ganan acceso |

## Lo que hay que recordar

| Tema | Para recordar |
|---|---|
| Quién | Un usuario (UID) y grupos (GID); cada archivo tiene un propietario y un grupo |
| Qué bloque de permisos | Propietario, si no grupo, si no otros: solo se aplica uno |
| Carpeta | `r` lista los nombres, `x` atraviesa, `w` y `x` crean o eliminan |
| `root` | Se salta los permisos |
| Enlaces | Simbólico: una ruta almacenada (`ln -s DESTINO ENLACE`); duro: un segundo nombre |
