---
order: 18
---

# La gestión de procesos

Un **proceso** es una instancia de un programa en ejecución, con su propio espacio de memoria, aislado del de los demás procesos. En C, la biblioteca estándar POSIX (`unistd.h`, `sys/wait.h`) permite crear nuevos procesos, lanzar otros programas y esperar a que finalicen. La norma **POSIX** se presenta en el capítulo [Escribir un script](/?c=shells&s=bash&p=scripts-et-shebang) de [Bash](/?c=shells&s=bash&p=bash).

> **Nota:** `fork()`, `execve()` (utilizado por `execlp()` y el resto de funciones de la familia `exec`) y `wait()`/`waitpid()` son **llamadas al sistema**: consulta el capítulo dedicado a las llamadas al sistema y a los descriptores de archivos para saber qué implica esto en la práctica (paso al espacio del núcleo, gestión de errores mediante `errno`).

## `fork()`: duplicar el proceso actual

`fork()` crea una copia prácticamente idéntica del proceso que hace la llamada. Después de la llamada, existen **dos** procesos y ambos continúan la ejecución justo después del `fork()`: la única diferencia es el valor devuelto:

```c
#include <unistd.h>
#include <stdio.h>

int main(void)
{
    pid_t pid = fork();

    if (pid < 0) {
        printf("Error: fork ha fallado\n");
    } else if (pid == 0) {
        printf("Soy el hijo, mi PID es %d\n", getpid());
    } else {
        printf("Soy el padre, el PID de mi hijo es %d\n", pid);
    }

    return 0;
}
```

| Valor de retorno | ¿En qué proceso? | Significado |
|---|---|---|
| `< 0` | Solo el padre | El `fork()` ha fallado, no se ha creado ningún hijo |
| `0` | El hijo | Siempre recibe `0` |
| `> 0` | El padre | Recibe el PID (*process ID*) del proceso hijo recién creado |

> **Nota:** `pid_t` es el tipo dedicado a los identificadores de proceso. `getpid()` devuelve el PID del proceso actual, `getppid()` el de su proceso padre.

## Reemplazar el programa en ejecución: la familia `exec`

`fork()` duplica el proceso actual, pero no cambia el programa que se ejecuta. Para lanzar **otro** programa en el proceso hijo, se utiliza una función de la familia `exec` (por ejemplo, `execve`, `execlp`): esta sustituye por completo el código del proceso actual por el de un nuevo programa:

```c
#include <stdio.h>
#include <unistd.h>

int main(void)
{
    pid_t pid = fork();

    if (pid == 0) {
        execlp("ls", "ls", "-l", NULL); // sustituye el proceso hijo por el programa "ls"
        printf("Esta línea nunca se ejecuta si execlp tiene éxito\n");
    }

    return 0;
}
```

> **Nota:** si `execlp()` tiene éxito, nunca "vuelve": el código del proceso hijo se sustituye por completo, por lo que la línea siguiente solo se alcanza en caso de fallo del propio `execlp()`.

## Esperar a que un hijo termine: `wait()` / `waitpid()`

Sin sincronización, el proceso padre continúa su ejecución independientemente del hijo. `wait()` bloquea al padre hasta que **uno** de sus hijos termine.

`waitpid(pid, &estado, 0)` hace lo mismo que `wait(&estado)` (que espera a cualquier hijo), pero permite esperar a un hijo **concreto** (útil cuando un proceso tiene varios hijos). El ejemplo siguiente lo utiliza:

```c
#include <signal.h>
#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

// Espera al hijo indicado y muestra de qué forma ha terminado.
static void esperar(pid_t hijo)
{
    int estado;                                  // estado final, a decodificar con las macros

    if (waitpid(hijo, &estado, 0) == -1)         // bloquea hasta el fin del hijo
        return;
    if (WIFEXITED(estado))                       // fin por return o exit
        printf("código de salida %d\n", WEXITSTATUS(estado));
    else if (WIFSIGNALED(estado))                // matado por una señal
        printf("matado por la señal %d, código del shell %d\n",
               WTERMSIG(estado),                 // número de la señal
               128 + WTERMSIG(estado));          // convención del shell
}

int main(void)
{
    pid_t hijo = fork();                         // primer hijo

    if (hijo == -1)                              // fallo: no se ha creado ningún hijo
        return 1;
    if (hijo == 0)
        _exit(42);                               // elige su código de salida
    esperar(hijo);                               // el padre decodifica el estado

    hijo = fork();                               // segundo hijo
    if (hijo == -1)
        return 1;
    if (hijo == 0) {
        pause();                                 // espera una señal
        _exit(0);                                // aquí nunca se alcanza
    }
    kill(hijo, SIGTERM);                         // el padre lo mata
    esperar(hijo);                               // y luego decodifica el estado
    return 0;
}
```

Salida observada:

```
código de salida 42
matado por la señal 15, código del shell 143
```

`waitpid(hijo, &estado, 0)` rellena `estado`, un entero que mezcla varias informaciones: solo se lee con **macros** (nombres que el compilador sustituye por un cálculo) de `<sys/wait.h>`. Su `W` inicial viene de *wait*.

| Macro | Significado del nombre | Qué devuelve |
|---|---|---|
| `WIFEXITED(estado)` | *wait, if exited* | Verdadero si el hijo terminó por `return` o `exit()` |
| `WEXITSTATUS(estado)` | *wait, exit status* | Su código de salida (de 0 a 255); leerlo solo si `WIFEXITED` es verdadero |
| `WIFSIGNALED(estado)` | *wait, if signaled* | Verdadero si una [señal](/?c=langages&s=c&p=signaux-unix) lo ha matado |
| `WTERMSIG(estado)` | *wait, termination signal* | El número de esa señal; leerlo solo si `WIFSIGNALED` es verdadero |

El shell resume ambos casos en un solo número: el código de salida, o `128 + señal` para un hijo matado (143 para `SIGTERM`, que vale 15). Un programa que lanza un comando en lugar del shell suele adoptar esta convención.

> **Nota:** un proceso hijo terminado pero nunca "recuperado" por un `wait()` del padre permanece como **proceso zombi** en la tabla de procesos del sistema, hasta que su padre llame a `wait()` (o termine él mismo).

### Limitar la duración de un hijo con `alarm()`

El comando `timeout` (véase [archivos temporales, `trap` y `timeout`](/?c=langages&s=bash&p=fichiers-temporaires-trap-et-timeout)) detiene un programa demasiado largo. Se puede escribir una versión mínima: [`alarm()` y `SIGALRM`](/?c=langages&s=c&p=signaux-unix#despertarse-a-si-mismo-alarm-y-sigalrm) interrumpen `waitpid()`, que devuelve `-1` con `errno` a [`EINTR`](/?c=langages&s=c&p=appel-systeme-interrompu-eintr) («interrumpido por una señal»).

```c
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

static void al_sonar_alarma(int sig)
{
    (void)sig;                                   // basta con interrumpir waitpid
}

int main(void)
{
    struct sigaction sa;                         // comportamiento deseado para SIGALRM
    pid_t            hijo;                       // PID del comando vigilado
    int              estado;                     // estado final del hijo

    memset(&sa, 0, sizeof sa);                   // pone todos los campos a cero
    sa.sa_handler = al_sonar_alarma;             // sustituye la muerte por defecto
    sigemptyset(&sa.sa_mask);                    // no bloquea ninguna otra señal
    sigaction(SIGALRM, &sa, NULL);               // sin SA_RESTART: waitpid interrumpido

    hijo = fork();                               // crea el hijo
    if (hijo == -1)                              // nunca pasar -1 a kill()
        return 1;
    if (hijo == 0) {
        execlp("sleep", "sleep", "5", NULL);     // comando demasiado largo
        _exit(127);                              // solo se alcanza si execlp falla
    }
    alarm(1);                                    // presupuesto: 1 segundo
    if (waitpid(hijo, &estado, 0) == -1) {       // espera, o es interrumpido
        if (errno != EINTR)                      // error de verdad
            return 1;
        printf("tiempo agotado\n");
        kill(hijo, SIGKILL);                     // mata al hijo
        if (waitpid(hijo, &estado, 0) == -1)     // lo recupera: sin zombi
            return 1;
    }
    alarm(0);                                    // anula la alarma aún pendiente
    if (WIFSIGNALED(estado))                     // matado por una señal
        return 128 + WTERMSIG(estado);           // mismo código que el shell
    return WEXITSTATUS(estado);                  // si no, el código del hijo
}
```

Ejecutado tal cual, muestra `tiempo agotado` y sale con el código 137 (128 + 9, el número de `SIGKILL`). El comando `timeout` del sistema elige otra convención: el código 124 cuando se supera el plazo.

Véase también [Los subprocesos](/?c=langages-de-programmation&s=c&p=threads), una alternativa más ligera a `fork()` cuando las tareas deben compartir la misma memoria.

## Cuando el padre muere antes que sus hijos: los procesos huérfanos

Un **proceso huérfano** es un hijo cuyo padre terminó antes que él. A diferencia de un zombi, **sigue ejecutándose**: el sistema le asigna un nuevo padre (el primer proceso del sistema, `init`, o un proceso de servicio designado para ello, como `systemd`), que lo recuperará cuando termine. Por tanto, matar un programa **no** mata a los hijos que creó con `fork()`.

Caso real: un script de medición detenía a los 90 s un programa que calculaba con 4 hijos; los 4 hijos seguían ejecutándose 30 minutos después, ocupaban el procesador y falseaban todas las mediciones siguientes.

| Lado | Medio | Efecto |
|---|---|---|
| Hijo | [`prctl(PR_SET_PDEATHSIG, SIGKILL)`](https://man7.org/linux/man-pages/man2/prctl.2.html), solo en Linux | El núcleo envía la [señal](/?c=langages&s=c&p=signaux-unix) `SIGKILL` al hijo en cuanto muere su padre |
| Lanzador | Arrancar el programa en su propio **grupo de procesos** (`setsid()`, ver [el control de tareas de un shell](/?c=langages&s=bash&p=architecture-dun-shell#el-control-de-tareas-jobs-ctrl-z-fg-bg)) y luego [matar todo el grupo](#los-grupos-de-procesos-alcanzar-tambien-a-los-nietos): `kill(-grupo, SIGKILL)` | El programa y todos sus descendientes reciben la señal; en Python, ver [el presupuesto de tiempo de `subprocess`](/?c=langages&s=python&p=sous-processus-et-flux-standard#lanzar-varios-programas-en-paralelo-con-un-presupuesto-de-tiempo) |

Dos hijos, uno protegido por `PR_SET_PDEATHSIG` y el otro no; el padre termina al cabo de un segundo sin esperarlos. Salida de `./huerfanos; sleep 3` (el `sleep` da a los hijos tiempo para escribir):

```c
#include <signal.h>
#include <stdio.h>
#include <sys/prctl.h>
#include <unistd.h>

static void hijo(int protegido, pid_t padre)
{
    if (protegido) {
        prctl(PR_SET_PDEATHSIG, SIGKILL);            /* muere cuando muere el padre */
        if (getppid() != padre)                      /* ¿padre muerto antes de la llamada? */
            _exit(0);
    }
    sleep(2);                                        /* el padre muere mientras tanto */
    printf("hijo %s: sigue vivo, padre %s\n",
           protegido ? "protegido" : "no protegido",
           getppid() == padre ? "sin cambios" : "sustituido");
    fflush(stdout);                                  /* _exit no vacía los búferes */
    _exit(0);
}

int main(void)
{
    pid_t padre = getpid();

    for (int protegido = 0; protegido <= 1; protegido++)
        if (fork() == 0)
            hijo(protegido, padre);                  /* el hijo nunca vuelve aquí */
    sleep(1);
    printf("padre: termino sin esperar a mis hijos\n");
    return 0;
}
```

```
padre: termino sin esperar a mis hijos
hijo no protegido: sigue vivo, padre sustituido
```

El hijo protegido murió con el padre y no escribe nada; el otro sigue ejecutándose, vinculado a un nuevo padre. La comprobación `getppid() != padre` cubre el caso en que el padre muere entre `fork()` y `prctl()`: de lo contrario, el hijo nunca sería avisado.

> **Trampa:** un programa que se relanza a sí mismo con `execv("/proc/self/exe", ...)` (la ruta especial de su propio ejecutable, ver [la familia `exec`](/?c=langages&s=c&p=processus#reemplazar-el-programa-en-ejecucion-la-familia-exec)) aparece después con el nombre `exe` en `ps` o `pgrep`. Caso real: un huérfano renombrado así se tomó primero por una aplicación del usuario. Relanzar por la ruta real, obtenida con `readlink("/proc/self/exe", ...)`.

## Los grupos de procesos: alcanzar también a los nietos

Cada proceso pertenece a un **grupo de procesos**, identificado por un número, el **PGID** (*process group ID*). Un hijo **hereda** el grupo de su padre y lo conserva tras `exec`. `kill()` envía a un solo proceso o a todo un grupo según el signo de su primer argumento ([`kill`](https://man7.org/linux/man-pages/man2/kill.2.html)).

| Llamada | Efecto |
|---|---|
| `getpgrp()` | Devuelve el PGID del proceso actual |
| `setpgid(0, 0)` | Coloca el proceso actual en un grupo nuevo, cuyo PGID es su propio PID |
| `setpgid(pid, pid)` | Lo mismo, pedido por el padre para su hijo `pid` |
| `kill(pid, sig)`, `pid` positivo | Señal solo al proceso `pid` |
| `kill(-pgid, sig)` | Señal a **todos** los procesos del grupo `pgid` |
| `kill(0, sig)` | Señal a todo el grupo del que llama, incluido él |

Enviar una señal solo al hijo no afecta a lo que ese hijo ha creado: el **nieto** (el hijo del hijo) queda huérfano y continúa. El programa siguiente compara los dos envíos.

```c
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(int argc, char **argv)
{
    int   agrupar = argc > 1 && strcmp(argv[1], "grupo") == 0;    // opción "grupo"
    pid_t hijo = fork();                         // crea el hijo

    if (hijo == -1)                              // nunca pasar -1 a kill()
        return 1;
    if (hijo == 0) {
        if (agrupar)
            setpgid(0, 0);                       // el hijo abre su propio grupo
        if (fork() == 0) {                       // crea el nieto
            sleep(2);                            // trabaja 2 segundos
            printf("nieto: sigo vivo\n");
            return 0;
        }
        pause();                                 // el hijo espera a que lo maten
        _exit(0);
    }
    if (agrupar)
        setpgid(hijo, hijo);                     // la misma petición, del lado del padre
    sleep(1);                                    // deja nacer al nieto
    if (agrupar)
        kill(-hijo, SIGKILL);                    // negativo: todo el grupo
    else
        kill(hijo, SIGKILL);                     // positivo: solo el hijo
    waitpid(hijo, NULL, 0);                      // recupera el hijo
    sleep(2);                                    // deja tiempo al nieto
    printf("padre: fin\n");
    return 0;
}
```

| Ejecución | Salida observada | Explicación |
|---|---|---|
| `./grupo` | `nieto: sigo vivo` y luego `padre: fin` | Solo el hijo ha recibido la señal |
| `./grupo grupo` | `padre: fin` | La señal ha alcanzado a todo el grupo |

`setpgid()` se llama en ambos lados porque no se conoce el orden de ejecución tras `fork()`: así el grupo existe antes del `kill()`, sea cual sea el proceso que se ejecute primero. Si el hijo ya ha hecho `exec`, la llamada del padre falla (`EACCES`), sin consecuencias, puesto que el hijo ha hecho la suya.

Cambiar de grupo tiene un coste en una terminal: Ctrl-C solo envía `SIGINT` al grupo **en primer plano** (el que la terminal atiende en ese momento). El hijo colocado aparte ya no lo recibe, y si intenta leer del teclado, `SIGTTIN` lo suspende ([`setpgid`](https://man7.org/linux/man-pages/man2/setpgid.2.html)). Por tanto, el programa que vigila debe interceptar `SIGINT` y transmitirlo al grupo.

## Las trampas

| Trampa | Por qué | Solución |
|---|---|---|
| Olvidar llamar a `wait()` sobre un hijo terminado | Permanece «zombi» hasta que el padre lo recupera o termina | Esperar siempre a los hijos |
| Creer que matar un programa mata también a sus hijos | Quedan huérfanos y continúan | `PR_SET_PDEATHSIG` o señal al grupo |
| Leer `WEXITSTATUS` de un hijo matado por una señal | El valor no tiene sentido | Comprobar primero `WIFEXITED` y `WIFSIGNALED` |
| Pasar a `kill()` el `-1` de un `fork()` fallido | `kill(-1, sig)` apunta a todos los procesos a los que se tiene derecho a enviar señales | Comprobar `fork()` antes de cualquier `kill()` |
| Contar con `alarm()` para un plazo muy corto en una máquina cargada | Si la alarma suena antes de entrar en `waitpid()`, este ya no se interrumpe | Tener presente este caso; `timeout` ya existe |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Comprobar el valor de retorno de `fork()` (`< 0` = fallo) antes de bifurcar entre padre e hijo | Un fallo se tomaría por el caso del padre |
| Recuperar un hijo matado con `waitpid()` | Evita el zombi y da su estado final |
| Crear un grupo para un comando que puede lanzar otros programas | Un solo `kill()` los alcanza a todos |

## Lo que hay que recordar

| | |
|---|---|
| **Para recordar** | `fork()` duplica el proceso actual (dos procesos continúan tras la llamada); `exec*()` reemplaza el programa del proceso actual; `wait()`/`waitpid()` esperan a que un hijo termine. Un hijo cuyo padre muere se vuelve huérfano y sigue ejecutándose. El estado final se lee con `WIFEXITED` o `WIFSIGNALED`; el shell codifica una señal como `128 + señal`. Un hijo hereda el grupo de su padre, y `kill(-pgid, sig)` alcanza a todo un grupo. |
| **Herramientas utilizables** | `fork()`, `execlp()`/`execve()`, `wait()`/`waitpid()`, `WIFEXITED`/`WEXITSTATUS`, `WIFSIGNALED`/`WTERMSIG`, `alarm()`, `setpgid()`; `prctl(PR_SET_PDEATHSIG, SIGKILL)`, `setsid()` y `kill(-grupo, SIGKILL)` contra los huérfanos. |
