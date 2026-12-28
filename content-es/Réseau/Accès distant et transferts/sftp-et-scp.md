---
order: 3
---

# SFTP y SCP

Una vez montado [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh), la misma conexión cifrada sirve para copiar archivos, con dos comandos: `sftp`, una sesión en la que se recorren las carpetas remotas, y `scp`, una copia en una línea.

```text
 su equipo (local)                            servidor (remoto)
+---------------------+                      +----------------------+
| sftp o scp          |  una conexión SSH    | sshd                 |
|  informe.txt  ------|=====================>|  -> subsistema SFTP  |
|  copia.log    <------|======================|     lee y escribe    |
+---------------------+   puerto 22          +----------------------+
```

**SFTP** (*SSH File Transfer Protocol*) es el protocolo de archivos que transporta SSH. El servidor lo ofrece como **subsistema**: un servicio que `sshd` lanza cuando se pide, en lugar de un shell. No tiene RFC; lo describe un [borrador del IETF](https://datatracker.ietf.org/doc/html/draft-ietf-secsh-filexfer) (el organismo que publica las RFC). A pesar de su nombre, no tiene nada en común con [FTP](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps).

Todo lo que se dice de la [clave de host, las claves y `~/.ssh/config`](/?c=reseau&s=acces-distant-et-transferts&p=ssh) vale aquí.

## Conectarse

```bash
# abre una sesión SFTP con la cuenta alice
sftp alice@www.exemple.test
# otro puerto: -P (mayúscula), mientras que ssh usa -p
sftp -P 2222 alice@www.exemple.test
# con un nombre definido en ~/.ssh/config
sftp servidor-web
```

El símbolo `sftp>` espera entonces comandos. Siempre hay dos carpetas actuales: una remota y otra local. Los comandos que empiezan por `l` actúan sobre la local.

| Remota | Local | Función |
|---|---|---|
| `pwd` | `lpwd` | Mostrar la carpeta actual |
| `ls` | `lls` | Listar su contenido |
| `cd carpeta` | `lcd carpeta` | Cambiar de carpeta |
| `mkdir nombre` | `lmkdir nombre` | Crear una carpeta |
| `rm archivo`, `rmdir nombre` | (ninguno) | Eliminar |
| `rename antiguo nuevo` | (ninguno) | Renombrar |

`help` muestra la lista y `bye` sale. `!comando` ejecuta un comando en su equipo.

## Enviar y recuperar

`put` **envía** (del equipo al servidor) y `get` **recupera** (del servidor al equipo).

```text
sftp> lcd documentos         # carpeta local de trabajo
sftp> cd /srv/deposito       # carpeta remota de trabajo
sftp> put informe.txt        # envía documentos/informe.txt a /srv/deposito
sftp> get diario.log         # recupera /srv/deposito/diario.log en documentos
sftp> put -R sitio           # envía la carpeta sitio y su contenido
sftp> reget archivo.tar      # reanuda una recuperación interrumpida
sftp> bye
```

Las anotaciones tras `#` son explicaciones: no las copie.

| Opción de `get` y `put` | Efecto |
|---|---|
| `-R` | Copia una carpeta y su contenido (no se siguen los enlaces simbólicos, accesos directos a otro archivo) |
| `-a` | Reanuda un archivo parcial; `reget` y `reput` hacen lo mismo |
| `-p` | Conserva los permisos y las fechas |

La reanudación supone que la parte ya copiada es idéntica al principio del original; si el archivo ha cambiado entretanto, el resultado queda corrupto.

### Sin escribir los comandos

La opción `-b` lee los comandos de un archivo. Como no se puede hacer ninguna pregunta, hace falta una [autenticación con clave](/?c=reseau&s=acces-distant-et-transferts&p=ssh).

```text
# archivo envio.txt, un comando por línea
cd /srv/deposito
put informe.txt
# el guion inicial: si este archivo no existe, continuar de todos modos
-rm antiguo.txt
```

```bash
# -b: ejecuta los comandos del archivo y sale
sftp -b envio.txt alice@www.exemple.test
```

Sin el guion, el fallo de un comando como `get`, `put` o `rm` detiene todo el archivo.

## `scp`

`scp` copia sin sesión: **origen** y después **destino**. Una ruta remota se escribe `cuenta@máquina:ruta`. Los ejemplos básicos (envío, recuperación, `-r` para una carpeta, `-P` para el puerto) están en [copiar un archivo con `scp`](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2#copiar-un-archivo-con-scp).

```bash
# envía un archivo a la carpeta remota /srv/deposito
scp informe.txt alice@www.exemple.test:/srv/deposito/
# -J: pasa por un bastión para alcanzar una máquina interna
scp -J alice@www.exemple.test informe.txt alice@10.0.0.5:
# -C: comprime los datos durante la transferencia
scp -C diario.log alice@www.exemple.test:
```

Hoy `scp` usa el protocolo SFTP para mover los datos. La opción `-O` fuerza el antiguo protocolo SCP, para un servidor que no ofrece SFTP ([manual de scp](https://man.openbsd.org/scp)).

> **Trampa:** un nombre de archivo que contiene `:` se toma por una máquina remota: `scp a:b destino` busca la máquina `a`. Escriba `./a:b`.

## Elegir

| Necesidad | Herramienta |
|---|---|
| Copiar un archivo o una carpeta conocidos | `scp` |
| Explorar, renombrar, eliminar a distancia | `sftp` |
| Reanudar una transferencia interrumpida | `sftp` (`reget`, `reput`) |
| Encadenar transferencias en un script | `sftp -b` o `scp` |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Confundir `get` y `put` | El archivo bueno se sobrescribe con el antiguo | `get` recupera, `put` envía; comprobar `pwd` y `lpwd` |
| `-p` en lugar de `-P` | `-p` conserva fechas y permisos, no es el puerto | Mayúscula para `scp` y `sftp` |
| Creer que SFTP es igual que FTPS | Protocolos distintos, puertos distintos | Véase [la comparativa](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps#comparar-ftp-ftps-sftp-y-scp) |
| Reanudar un archivo modificado | Contenido mezclado | Volver a transferirlo entero |

## Buenas prácticas

- Definir las máquinas en `~/.ssh/config`, que usan los dos comandos.
- Después de una transferencia importante, [comparar las huellas](/?c=securite&s=cybersecurite&p=verifier-l-integrite-d-un-fichier) de los dos lados.
- Dar a una cuenta de depósito solo los permisos necesarios.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| SFTP | Protocolo de archivos dentro de SSH, puerto 22 |
| `sftp` | Sesión: `get`, `put`, `ls`, `lls` |
| `scp` | Una línea: origen y después destino |
| Puerto | `-P` mayúscula |
