---
order: 4
---

# Endurecimiento de SSH, sudo y contraseñas

Un sistema instalado con su configuración por defecto sigue siendo vulnerable a ataques automatizados, que rastrean Internet probando puertos e identificadores estándar. **Endurecer** un sistema consiste en reducir esta superficie de ataque: este capítulo cubre tres puntos de entrada frecuentemente atacados.

## Endurecer el acceso remoto: SSH

[SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) (*Secure Shell*) es el protocolo estándar para administrar un servidor a distancia; su archivo de configuración, `/etc/ssh/sshd_config`, controla su comportamiento:

| Ajuste | Efecto | Por qué |
|---|---|---|
| `Port 2222` (en lugar de `22`) | Cambia el [puerto](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#puerto-localhost-dos-nociones-que-conocer) de escucha por defecto | Reduce el ruido de los escaneos automatizados que apuntan al puerto 22 por defecto (no sustituye una seguridad real, pero filtra los intentos más básicos) |
| `PermitRootLogin no` | Prohíbe la conexión SSH directa con la cuenta `root` | Obliga a conectarse con una cuenta de usuario nominal, y luego elevar sus privilegios mediante `sudo` (véase más abajo): cada acción queda así trazada a una persona concreta |

> **Nota:** cambiar el puerto SSH no sustituye a las demás medidas (contraseña fuerte, `PermitRootLogin no`): un atacante dirigido siempre puede escanear todos los puertos. Es una reducción de ruido, no una protección por sí sola.

### Los valores de `PermitRootLogin`

| Valor | Conexión SSH como `root` |
|---|---|
| `no` | Rechazada |
| `prohibit-password` (valor por defecto de OpenSSH) | Nunca por contraseña; por clave, sí (véase más abajo) |
| `yes` | Permitida, contraseña incluida |

`without-password` es el antiguo nombre de `prohibit-password`: algunas versiones todavía lo muestran. Un cuarto valor, `forced-commands-only`, se describe en el manual [`sshd_config`](https://man.openbsd.org/sshd_config).

### Modificar la configuración de `sshd`

`sshd` es el programa servidor que recibe las conexiones SSH. Para cada palabra clave de su archivo, **gana el primer valor leído**: añadir una línea al final no corrige una línea ya presente más arriba. Excepción: las líneas colocadas bajo un `Match` (un bloque que solo se aplica a ciertas conexiones, por ejemplo a un usuario concreto) sustituyen el valor general.

```bash
# busca la línea en todos los archivos de la carpeta (-r), con su nombre y número (-n),
# sin distinguir mayúsculas (-i); -E : ^\s* admite espacios al principio de la línea
grep -rniE '^\s*PermitRootLogin' /etc/ssh/
# -t : comprueba el archivo sin aplicar nada
sudo sshd -t
# -T : muestra la configuración realmente retenida, de la que se filtra la línea deseada
sudo sshd -T | grep -i permitrootlogin
# pide a sshd que vuelva a leer su configuración, sin cortar las sesiones abiertas
sudo kill -HUP "$(cat /run/sshd.pid)"
```

[`grep`](/?c=langages&s=bash&p=traitement-de-texte) busca texto. [`kill`](/?c=langages&s=bash&p=gestion-des-processus#terminar-un-proceso-kill) envía una señal a un proceso: aquí `HUP` (`SIGHUP`), que `sshd` entiende como «vuelve a leer tu configuración». `/run/sshd.pid` contiene el número (PID) del proceso `sshd`. Sin `-C` (que describe una conexión a simular), `sshd -T` no aplica los bloques `Match` ([manual `sshd`](https://man.openbsd.org/sshd)).

### La clave de `root`

Una conexión por **clave** se basa en un [par de claves](/?c=securite&s=cybersecurite&p=cryptographie-appliquee): la clave privada se queda en el equipo que se conecta, la clave pública se copia en el servidor, en el archivo `authorized_keys` de la cuenta de destino.

```bash
# para ejecutar como root en el servidor
# solo root puede leer, escribir y entrar en la carpeta
chmod 700 /root/.ssh
# solo root puede leer y escribir la lista de claves públicas
chmod 600 /root/.ssh/authorized_keys
```

Si ese archivo, la carpeta `.ssh` o la carpeta personal pueden ser modificados por otro usuario, `sshd` rechaza el archivo de claves (salvo si su ajuste `StrictModes` vale `no`). `700` y `600` evitan ese caso ([notación de los permisos](/?c=langages&s=bash&p=permissions-et-fichiers)).

## Imponer una política de contraseñas (PAM / `login.defs`)

**PAM** (*Pluggable Authentication Modules*) es el sistema de Linux que gestiona la autenticación (contraseñas incluidas) de forma modular; `/etc/login.defs` y los módulos PAM asociados permiten imponer reglas:

| Regla | Dónde | Ejemplo de valor |
|---|---|---|
| Expiración de la contraseña | `login.defs` (`PASS_MAX_DAYS`) | 30 días |
| Plazo mínimo entre dos cambios | `login.defs` (`PASS_MIN_DAYS`) | 2 días (impide cambiarla dos veces seguidas para volver a la anterior) |
| Alerta antes de la expiración | `login.defs` (`PASS_WARN_AGE`) | 7 días antes |
| Complejidad mínima | Módulo PAM (`pam_pwquality`) | Mayúscula + minúscula + dígito, como máximo 3 caracteres idénticos consecutivos, distinta del nombre de usuario, al menos 7 caracteres distintos de la contraseña anterior |

## Endurecer `sudo`

`sudo` permite a un usuario autorizado ejecutar un comando con los privilegios de `root`, sin compartir la contraseña de `root` en sí. Su archivo de configuración (`/etc/sudoers`, que se edita con `visudo`) admite varios ajustes de endurecimiento.

`visudo` es la herramienta que comprueba la sintaxis de un archivo de `sudo` antes de guardarlo.

### Dar `sudo` a un grupo

En lugar de autorizar las cuentas una por una, se autoriza un [grupo](/?c=infrastructure-devops&s=administration-systeme&p=utilisateurs-droits-et-liens), a menudo llamado `wheel`. La regla se guarda en un archivo aparte de la carpeta `/etc/sudoers.d/`, que `/etc/sudoers` incluye mediante su línea `@includedir /etc/sudoers.d`.

```bash
# para ejecutar como root
# crea el grupo wheel
groupadd wheel
# -G : grupo suplementario; -a : lo añade sin quitar a alice de sus otros grupos
usermod -aG wheel alice
# crea o modifica el archivo, con la sintaxis comprobada al guardar; escribir en él la línea
# %wheel ALL=(ALL) ALL
visudo -f /etc/sudoers.d/00-sudo
# solo lectura para root y su grupo, nada para los demás
chmod 0440 /etc/sudoers.d/00-sudo
# -c : comprueba toda la configuración, permisos de los archivos incluidos
visudo -c
```

| Parte de `%wheel ALL=(ALL) ALL` | Significado |
|---|---|
| `%wheel` | El grupo `wheel` (`%` distingue un grupo de un usuario) |
| Primer `ALL` | En cualquier máquina |
| `(ALL)` | Tomando la identidad de cualquier usuario, `root` incluido |
| Último `ALL` | Para cualquier comando |

Los archivos de `sudoers.d` deben tener los permisos `0440`. Un archivo creado de otra forma, por ejemplo con [`cat >`](/?c=langages&s=bash&p=redirections-et-pipes), recibe `0644` con la máscara habitual (`umask`, los permisos que se quitan a todo archivo nuevo): `visudo -c` responde entonces `bad permissions, should be mode 0440`, y `chmod 0440` lo corrige.

Un programa hereda los grupos de quien lo lanza: un terminal abierto antes de `usermod` conserva la lista antigua. Tras volver a conectarse, `sudo -l` (lanzado por `alice`) muestra lo que tiene derecho a hacer.

### Ajustar el comportamiento de `sudo`

Las líneas `Defaults` cambian la forma en que se comporta `sudo`:

```text
# 3 intentos de contraseña como máximo
Defaults passwd_tries=3
# mensaje mostrado tras una contraseña errónea
Defaults badpass_message="Contraseña incorrecta, intento rechazado."
# registra cada comando sudo
Defaults logfile="/var/log/sudo/sudo.log"
# registra también lo tecleado/mostrado
Defaults log_input, log_output
# ejecuta el comando en un pseudoterminal dedicado
Defaults use_pty
# carpetas donde sudo busca los comandos
Defaults secure_path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
```

| Ajuste | Función |
|---|---|
| `passwd_tries` | Limita el número de intentos antes de bloquear el comando |
| `badpass_message` | Personaliza el mensaje mostrado en caso de fallo |
| `logfile` / `log_input` / `log_output` | Registra íntegramente cada comando ejecutado mediante `sudo`, con lo que se ha tecleado y mostrado |
| `use_pty` | Impide ciertas técnicas para sortear el registro, forzando un pseudoterminal real (un terminal simulado por el sistema) |
| `secure_path` | Restringe las carpetas donde `sudo` busca los comandos ejecutables, para impedir que una carpeta añadida al `PATH` personal del usuario (véase [Variables de entorno](/?c=langages&s=bash&p=variables-denvironnement)) haga ejecutar un programa malicioso en lugar del real |

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Añadir `PermitRootLogin no` al final cuando existe una línea más arriba | Gana la primera: `root` sigue autorizado como antes |
| `usermod -G` sin `-a` | El usuario queda retirado de los grupos no citados |
| Poner a un archivo de `sudoers.d` un nombre con un punto (`regla.conf`) o terminarlo en `~` | Se ignora |
| Contar con el orden de las reglas | Cuando varias reglas convienen, gana la última leída; los archivos de `sudoers.d` se leen en el orden alfabético de sus nombres |
| Registrar `sudo` (`logfile`) sin `use_pty` | Algunos comandos interactivos pueden escapar parcialmente a la captura de entradas y salidas |
| Endurecer solo uno de los tres ejes | Un SSH endurecido con una contraseña débil, o al revés, deja una puerta abierta |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Conectarse con una cuenta nominal y luego usar `sudo` | Cada acción queda atribuida a una persona |
| Lanzar `sudo sshd -t` antes de hacer releer la configuración | Un error se ve antes de aplicarse |
| Mantener una sesión abierta y probar la conexión en una segunda | Todavía se puede corregir si el acceso queda roto |
| Modificar los archivos de `sudo` con `visudo` y luego lanzar `visudo -c` | Se comprueban la sintaxis y los permisos |
| Restringir `secure_path` | No se ejecuta un programa malicioso del `PATH` personal |

## Lo que hay que recordar

| Tema | Para recordar |
|---|---|
| Tres ejes | SSH, política de contraseñas, `sudo`: hay que combinarlos |
| `PermitRootLogin` | `no`, `prohibit-password` o `yes`; gana el primer valor leído |
| Aplicar | `sshd -t` (comprobar), `kill -HUP` (releer), `sshd -T` (verificar) |
| Contraseñas | `/etc/login.defs` y `pam_pwquality` |
| Derecho `sudo` por grupo | `%wheel ALL=(ALL) ALL` en `/etc/sudoers.d/`, archivo en `0440` |
