---
order: 1
---

# SSH

**SSH** (*Secure Shell*) es un protocolo, es decir, un conjunto de reglas de intercambio, que sirve para escribir comandos en una máquina remota a través de una conexión **cifrada** (ilegible para quien la capture). El programa que pide la conexión, `ssh`, es el **cliente**; el que la espera en la máquina remota, `sshd`, es el **servidor**.

```text
 su equipo 192.168.1.10                         servidor www.exemple.test (203.0.113.10)
+------------------------+                     +-------------------------+
| terminal               |                     | sshd, a la escucha      |
|  > ssh  (el cliente)   |====================>| en el puerto 22         |
|                        |  canal cifrado      |  -> lanza un shell      |
+------------------------+                     +-------------------------+
```

La [terminal](/?c=langages&s=bash&p=bash) es la ventana donde se escriben comandos, el **shell** el programa que los ejecuta, y el [puerto](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) el número que designa un programa en una máquina. SSH está descrito en las RFC (los documentos que fijan las reglas de Internet) [4251](https://www.rfc-editor.org/rfc/rfc4251) a [4254](https://www.rfc-editor.org/rfc/rfc4254). El programa habitual es OpenSSH ([manual de ssh](https://man.openbsd.org/ssh)).

## Abrir una sesión

Hace falta un servidor `sshd` en marcha en la máquina de destino y una **cuenta** (un nombre de usuario conocido por ella).

```bash
# abre un shell en www.exemple.test con la cuenta alice
ssh alice@www.exemple.test
# lo mismo en un puerto distinto del 22: -p (minúscula)
ssh -p 2222 alice@www.exemple.test
# ejecuta un solo comando allí, muestra aquí su respuesta y se desconecta
ssh alice@www.exemple.test uname -a
# sale de una sesión abierta (escribir en el shell remoto)
exit
```

| Parte | Significado |
|---|---|
| `alice` | La cuenta en la máquina remota |
| `www.exemple.test` | La máquina, por su nombre (traducido por el [DNS](/?c=reseau&s=services-reseau&p=dns-resolution)) o su dirección |
| `uname -a` | Comando del ejemplo: muestra el sistema de la máquina |

Una sesión bloqueada (red cortada) se cierra escribiendo Intro y luego `~` y `.`: es la **secuencia de escape** `~.` del cliente.

El código de salida de `ssh` (el número que un programa devuelve al terminar, `0` si tiene éxito) es el del comando remoto, o `255` si ha fallado la propia conexión.

## Lo que pasa al conectar

```text
 cliente                                             servidor
   |---- conexión TCP, puerto 22 ----------------------->|
   |<--- acuerdo sobre algoritmos, clave de host --------|
   |       el cliente verifica la identidad del servidor |
   |==== canal cifrado establecido ======================|
   |---- autenticación del usuario --------------------->|
   |<--- aceptada ---------------------------------------|
   |==== sesión: shell, comando, archivos, túnel ========|
```

| Etapa | Cuestión que resuelve |
|---|---|
| [Conexión TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) | Cómo transportar los bytes sin pérdidas |
| Clave de host | ¿Es de verdad el servidor que se quería? |
| Cifrado | ¿Puede alguien leer o modificar el intercambio? |
| Autenticación | ¿Está autorizado el usuario? |

El orden importa: la contraseña solo sale después de verificar el servidor y dentro del canal cifrado.

## Clave de host y `known_hosts`

Cada servidor tiene un [par de claves](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) (una clave privada que se guarda en secreto y una clave pública que se puede enseñar), la **clave de host**. Demuestra que posee la clave privada; el cliente compara la clave pública con la que guardó en el archivo `~/.ssh/known_hosts` (`~` designa su carpeta personal).

En la **primera** conexión no hay nada guardado. `ssh` muestra la [huella](/?c=securite&s=cybersecurite&p=verifier-l-integrite-d-un-fichier#la-huella-de-un-archivo) (un resumen corto) de la clave y pregunta:

```text
The authenticity of host 'www.exemple.test (203.0.113.10)' can't be established.
ED25519 key fingerprint is SHA256:...
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

Responder `yes` sin comparar nada equivale a creer a la primera máquina que contesta. El método correcto: obtener la huella por otro camino (consola de la máquina, administrador, panel del proveedor de alojamiento) y pegarla en lugar de `yes`.

```bash
# en el servidor, por un acceso seguro: -l muestra la huella, -f indica el archivo
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
# en su equipo: busca la clave guardada para este nombre y muestra su huella
ssh-keygen -l -F www.exemple.test
# olvida la clave guardada, después de haber COMPROBADO que el cambio es intencionado
ssh-keygen -R www.exemple.test
```

Si la clave presentada difiere de la guardada, `ssh` muestra `REMOTE HOST IDENTIFICATION HAS CHANGED` y, con sus ajustes por defecto, rechaza la conexión: o el servidor se ha reinstalado, o otra máquina se hace pasar por él. El procedimiento completo está en [este caso con una máquina virtual](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2#remote-host-identification-has-changed).

El ajuste `StrictHostKeyChecking` fija el comportamiento del cliente:

| Valor | Servidor desconocido | Clave cambiada |
|---|---|---|
| `ask` (por defecto) | Pide confirmación | Rechazado |
| `accept-new` | Se guarda sin preguntar | Rechazado |
| `yes` | Rechazado | Rechazado |
| `no` | Se guarda sin preguntar | Aceptado, con restricciones: protección perdida |

## Las claves del usuario

El servidor también debe saber quién es usted. Dos métodos habituales:

| Método | Lo que se envía | Límite |
|---|---|---|
| Contraseña | La contraseña, dentro del canal cifrado | Se puede adivinar o reutilizar; un falso servidor aceptado la recibe |
| Clave pública | Una [firma](/?c=securite&s=cybersecurite&p=cryptographie-appliquee#la-firma-digital-lo-inverso-del-cifrado-asimetrico) hecha con la clave privada, que no sale del equipo | Hay que proteger el archivo de la clave privada |

### Crear un par de claves

```bash
# -t: tipo de clave; -f: archivo que crear; -C: comentario para reconocerla
# se pide dos veces una frase de contraseña (la del archivo de la clave)
ssh-keygen -t ed25519 -f ~/.ssh/id_ejemplo -C "equipo-ejemplo"
# muestra la huella de la clave pública
ssh-keygen -lf ~/.ssh/id_ejemplo.pub
# cambia la frase de contraseña sin cambiar la clave
ssh-keygen -p -f ~/.ssh/id_ejemplo
```

El segundo comando responde según este modelo:

```text
256 SHA256:9cWs6jgaY9/pfM9BF00FcJqgJJFy2gk41fD/3JkjVWE equipo-ejemplo (ED25519)
```

| Archivo | Contenido | ¿Compartir? |
|---|---|---|
| `id_ejemplo` | Clave privada, legible solo por usted (permisos `600`) | Nunca |
| `id_ejemplo.pub` | Clave pública, una línea `ssh-ed25519 AAAA... equipo-ejemplo` | Sí, en los servidores de destino |

`ed25519` es un algoritmo de firma reciente, con claves cortas. Una frase de contraseña olvidada no se recupera: hay que crear otro par. `600` significa que solo el propietario lee y escribe el archivo ([los permisos](/?c=langages&s=bash&p=permissions-et-fichiers)). Una clave privada legible por otros se ignora, con la advertencia `UNPROTECTED PRIVATE KEY FILE!`; `chmod 600 ~/.ssh/id_ejemplo` lo corrige.

### Depositar la clave pública

El servidor lee las claves autorizadas en el archivo `~/.ssh/authorized_keys` de la cuenta de destino, una por línea.

```bash
# añade la clave pública a ese archivo; esta vez se pide la contraseña de la cuenta
# -i: clave que depositar
ssh-copy-id -i ~/.ssh/id_ejemplo.pub alice@www.exemple.test
# conexión con esta clave: -i indica la clave privada
ssh -i ~/.ssh/id_ejemplo alice@www.exemple.test
```

Una vez probada la clave, el administrador puede rechazar las contraseñas con `PasswordAuthentication no` en la [configuración de `sshd`](https://man.openbsd.org/sshd_config); véase [el endurecimiento de SSH](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe).

### El agente: escribir la frase de contraseña una sola vez

`ssh-agent` es un programa que guarda en memoria las claves desbloqueadas y firma cuando `ssh` se lo pide ([manual](https://man.openbsd.org/ssh-agent)).

```bash
# arranca un agente; muestra ajustes de shell, que eval aplica
eval "$(ssh-agent -s)"
# desbloquea la clave y la confía al agente
ssh-add ~/.ssh/id_ejemplo
# lista las huellas de las claves que tiene
ssh-add -l
# quita todas las claves del agente
ssh-add -D
```

**Reenviar el agente** (`ssh -A`) permite a la máquina remota pedir firmas a su agente, para saltar a una tercera. Cualquiera que se salte los permisos en esa máquina remota (su administrador, por ejemplo) puede entonces conectarse en su nombre mientras dure la sesión, aunque sin copiar la clave. Es preferible el salto de más abajo.

## El archivo `~/.ssh/config`

Este archivo de ajustes del cliente evita volver a escribir las mismas opciones. Un bloque `Host` empieza por un nombre corto elegido libremente.

```text
# nombre corto: se escribirá « ssh servidor-web »
Host servidor-web
    # dirección a la que se conecta de verdad
    HostName www.exemple.test
    # cuenta remota
    User alice
    # puerto del servidor
    Port 2222
    # clave que presentar
    IdentityFile ~/.ssh/id_ejemplo
    # presentar solo la clave anterior, no todas las del agente
    IdentitiesOnly yes

# máquina accesible solo desde servidor-web
Host interna
    HostName 10.0.0.5
    # salto: ssh pasa por servidor-web para llegar a interna
    ProxyJump servidor-web

# ajustes para todas las máquinas; colocar al final
Host *
    # mensaje de control cada 30 segundos, para detectar un corte
    ServerAliveInterval 30
    # cuenta por defecto
    User bob
```

Para cada ajuste **gana el primer valor leído**: los bloques concretos se colocan antes de `Host *`. La opción `-G` muestra, sin conectarse, los ajustes elegidos:

```bash
# -G: muestra la configuración calculada; grep -E conserva las líneas con ese principio
ssh -G servidor-web | grep -E '^(user|hostname|port) '
# lo mismo para interna
ssh -G interna | grep -E '^(user|hostname|port|proxyjump) '
```

El primer comando da `alice` (el bloque concreto, leído antes de `Host *`) y el segundo `bob`:

```text
user alice
hostname www.exemple.test
port 2222

user bob
hostname 10.0.0.5
port 22
proxyjump servidor-web
```

El **salto** (opción `-J` en la línea de comandos) atraviesa una máquina intermedia, a menudo llamada **bastión**: `ssh -J alice@www.exemple.test alice@10.0.0.5`. La conexión final va cifrada de extremo a extremo entre su equipo y la máquina de destino. Los demás ajustes están en el [manual de ssh_config](https://man.openbsd.org/ssh_config).

SSH también sabe hacer pasar otras conexiones por su canal: [los túneles](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port). Para copiar archivos: [SFTP y SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp).

## Leer un error

| Mensaje | Significado | Pista |
|---|---|---|
| `Could not resolve hostname` | El nombre no se traduce en dirección | Ortografía, [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) |
| `Connection refused` | La máquina responde, pero nada escucha en ese puerto | `sshd` detenido u otro puerto |
| Espera y luego `Connection timed out` | Ninguna respuesta | Máquina apagada, [cortafuegos](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld) |
| `Permission denied (publickey,...)` | Autenticación rechazada; la lista entre paréntesis indica los métodos admitidos | Cuenta, clave depositada, permisos de los archivos |

La opción `-v` (hasta `-vvv`) detalla cada etapa, incluidas las claves propuestas.

## Las trampas

| Trampa | Consecuencia | Buena práctica |
|---|---|---|
| Aceptar la clave de host sin comparar | Se guarda a un impostor | Comparar la huella por otro camino |
| Borrar `known_hosts` a la primera alerta | Desaparece la protección | Comprobar y luego `ssh-keygen -R` para ese nombre solo |
| `StrictHostKeyChecking no` en un script | Acepta cualquier servidor | Rellenar de antemano `known_hosts` con la clave verificada |
| Clave sin frase de contraseña | Basta con robar el archivo | Frase de contraseña y agente |
| `ssh -A` hacia una máquina poco segura | Actúa con sus claves | `ProxyJump` |
| Enviar la clave privada para «ponerla en el servidor» | Secreto divulgado | Enviar solo el `.pub` |

## Buenas prácticas

- Un par de claves por equipo: se quita una línea de `authorized_keys` si se pierde ese equipo.
- Probar la conexión con clave en una segunda ventana antes de desactivar las contraseñas.
- Dar nombre a las máquinas en `~/.ssh/config`.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| SSH | Comandos a distancia en un canal cifrado, puerto 22 |
| Identidad del servidor | Clave de host, guardada en `known_hosts` |
| Identidad del usuario | Clave privada guardada en casa, clave pública en `authorized_keys` |
| Comodidad | `ssh-agent` y `~/.ssh/config` |
