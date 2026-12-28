---
order: 22
---

# Las señales UNIX

Una **señal** es una notificación asíncrona enviada a un proceso: a diferencia de una llamada a función clásica, puede llegar en **cualquier momento** de la ejecución, interrumpiendo el código en curso para ejecutar un tratamiento dedicado antes de retomar donde el proceso se había quedado. El sistema operativo utiliza este mecanismo para avisar a un proceso de un evento (Ctrl-C pulsado en el teclado, un [proceso](/?c=langages-de-programmation&s=c&p=processus) hijo terminado), o para permitir que un proceso avise a otro.

## Las señales comunes

| Señal | Disparador habitual | Comportamiento por defecto |
|---|---|---|
| `SIGINT` | Ctrl-C en el teclado | Termina el proceso |
| `SIGTERM` | Solicitud de parada limpia (`kill <pid>`) | Termina el proceso |
| `SIGKILL` | `kill -9 <pid>` | Termina el proceso, **no puede interceptarse** |
| `SIGALRM` | La alarma programada por `alarm()` llega a su término | Termina el proceso |
| `SIGCHLD` | Un proceso hijo termina | Ignorada por defecto |
| `SIGUSR1` / `SIGUSR2` | Enviada manualmente por otro proceso (`kill -SIGUSR1 <pid>`) | Termina el proceso (pero prevista para ser redefinida) |

> **Nota:** `SIGKILL` (y `SIGSTOP`) son las dos únicas señales que un proceso nunca puede interceptar ni ignorar: garantizan que un proceso siga siendo siempre detenible desde el exterior, incluso si intenta bloquear todas las demás señales.

## Interceptar una señal con `signal()`

`signal()` reemplaza el comportamiento por defecto de una señal por una función (un **handler**), llamada automáticamente en cuanto llega la señal:

```c
#include <signal.h>
#include <stdio.h>
#include <unistd.h>

volatile sig_atomic_t recibido = 0;

void handler(int sig)
{
    recibido = 1;   // el handler casi no hace nada: ver "handler mínimo" más abajo
}

int main(void)
{
    // Ctrl-C ya no detiene el programa, llama a handler() en su lugar
    signal(SIGINT, handler);

    while (!recibido) {
        pause();   // espera una señal sin consumir CPU
    }

    printf("Señal recibida, parada limpia.\n");
    return 0;
}
```

Sin `signal(SIGINT, handler)`, un Ctrl-C habría terminado el programa inmediatamente (comportamiento por defecto de `SIGINT`); con él, el programa intercepta la señal y decide por sí mismo qué hacer.

## Comunicarse entre procesos por señal (IPC)

`SIGUSR1`/`SIGUSR2` no tienen ningún sentido predefinido: un programa puede utilizarlas como mecanismo de comunicación entre procesos (*IPC*, *Inter-Process Communication*), estableciendo su propia convención. Ejemplo: transmitir un bit a la vez, `SIGUSR1` para `0`, `SIGUSR2` para `1`:

```c
// Lado emisor (conoce el PID del receptor)
kill(pid_receptor, bit ? SIGUSR2 : SIGUSR1);

// Lado receptor: un handler por bit posible
void handler(int sig)
{
    bit_recibido = (sig == SIGUSR2) ? 1 : 0;
    // acumular este bit en un byte en construcción...
}
```

Cada carácter transmitido requiere entonces 8 señales (una por bit), reconstruyendo el receptor el byte poco a poco. Es más lento que un [descriptor de archivo](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs) clásico, pero funciona sin ningún canal de comunicación previo, solo se necesita el PID del destinatario.

## `sigaction()`: un handler enriquecido con `siginfo_t`

`signal()` solo proporciona un handler mínimo, que recibe únicamente el número de la señal. `sigaction()` es una alternativa más completa: con la bandera `SA_SIGINFO`, el handler recibe además una estructura `siginfo_t` que describe al emisor de la señal, en particular su PID (`si_pid`):

```c
#include <signal.h>
#include <unistd.h>

void handler(int sig, siginfo_t *info, void *contexto)
{
    kill(info->si_pid, SIGUSR2);   // responde directamente al emisor
}

int main(void)
{
    struct sigaction sa;

    sa.sa_sigaction = handler;   // handler enriquecido (en lugar de sa_handler)
    sa.sa_flags = SA_SIGINFO;    // activa la recepción de siginfo_t
    sigemptyset(&sa.sa_mask);    // ninguna señal adicional bloqueada durante el handler

    sigaction(SIGUSR1, &sa, NULL);

    while (1)
        pause();
}
```

| | `signal()` | `sigaction()` |
|---|---|---|
| Handler | `void (*)(int)` (`sa_handler`) | `void (*)(int, siginfo_t *, void *)` (`sa_sigaction`) |
| Información recibida | Solo el número de la señal | + PID del emisor (`info->si_pid`), y más |
| Activación | Inmediata | Requiere `sa_flags = SA_SIGINFO` |

Útil en cuanto un handler deba reaccionar de forma distinta según el emisor, por ejemplo respondiéndole directamente (`kill(info->si_pid, ...)`) sin que ningún canal le haya transmitido su PID de otra forma que mediante la señal recibida.

> Detalle completo de los campos de `siginfo_t` (`si_code`, `si_status`...): [`man sigaction`](https://man7.org/linux/man-pages/man2/sigaction.2.html).

## Escribir un handler seguro

Un handler se ejecuta interrumpiendo el código normal del programa, potencialmente **en pleno medio** de otra función (incluida una función de la biblioteca estándar): por lo tanto, no puede comportarse como una función ordinaria.

> **Trampa:** llamar a una función no **async-signal-safe** dentro de un handler, como `printf()`. Si la señal llega mientras el programa ya está en medio de una llamada a `printf()` (con el búfer interno en proceso de modificación), una segunda llamada a `printf()` desde el handler corrompe ese estado interno compartido, un bug que solo aparece rara vez y de forma no reproducible.
>
> **Buena práctica:** un handler debe seguir siendo mínimo: modificar una variable de tipo `sig_atomic_t` (el único tipo cuya lectura/escritura está garantizada como atómica frente a una interrupción) y nada más. El programa lee esa variable **fuera** del handler, en su bucle principal, para reaccionar a la señal de forma segura.

`volatile sig_atomic_t` combina dos garantías necesarias aquí: `sig_atomic_t` asegura que la variable se lee y se escribe en una sola operación indivisible (nunca a medio modificar); `volatile` impide que el compilador optimice su lectura suponiendo, erróneamente, que solo puede cambiar dentro del flujo normal del programa.

## Despertarse a sí mismo: `alarm()` y `SIGALRM`

`alarm(n)` pide al núcleo (el corazón del sistema operativo) que envíe `SIGALRM` al proceso que llama dentro de `n` segundos, sin bloquear el programa ([`alarm`](https://man7.org/linux/man-pages/man2/alarm.2.html)). Sin handler, esta señal **mata** el proceso; `sigaction()` sustituye esa muerte por la llamada a una función.

| Regla de `alarm()` | Consecuencia |
|---|---|
| Una sola alarma pendiente por proceso | Una nueva llamada sustituye a la anterior y devuelve los segundos que le quedaban |
| `alarm(0)` | Anula la alarma pendiente |
| `fork()` | El hijo no hereda la alarma |
| `execve()` | La alarma sigue programada |

El programa siguiente espera con `pause()`, una llamada **bloqueante** (solo devuelve el control cuando ocurre un evento, aquí una señal):

```c
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

static volatile sig_atomic_t g_sonado = 0;       // pasa a 1 cuando ha sonado la alarma

static void al_sonar_alarma(int sig)
{
    (void)sig;                                   // número de la señal sin usar
    g_sonado = 1;                                // única acción: anotar la llegada
}

int main(int argc, char **argv)
{
    struct sigaction sa;                         // comportamiento deseado para la señal
    int              retorno;                    // lo que devolverá pause()

    (void)argv;                                  // solo cuenta que haya un argumento
    memset(&sa, 0, sizeof sa);                   // pone todos los campos a cero
    sa.sa_handler = al_sonar_alarma;             // función que sustituye a la muerte
    sigemptyset(&sa.sa_mask);                    // no bloquea ninguna otra señal
    if (argc == 1)                               // con un argumento: no se instala nada
        sigaction(SIGALRM, &sa, NULL);           // instala la función para SIGALRM
    alarm(1);                                    // SIGALRM en 1 segundo
    retorno = pause();                           // llamada bloqueante: espera una señal
    printf("pause() devuelve %d, EINTR: %s, alarma: %d\n",
           retorno,                              // -1 tras un handler
           errno == EINTR ? "sí" : "no",         // causa del fallo
           (int)g_sonado);                       // 1 si la función se ha ejecutado
    return 0;
}
```

| Ejecución | Resultado observado |
|---|---|
| `./despertar` | `pause() devuelve -1, EINTR: sí, alarma: 1` |
| `./despertar defecto` | El proceso muere antes del `printf`; el shell da el código 142 (128 + 14, el número de `SIGALRM`) |

Una llamada bloqueante interrumpida por un handler devuelve `-1` y pone `EINTR` (*interrupted*, «interrumpido») en [`errno`](/?c=langages&s=c&p=appels-systeme-et-descripteurs#senalar-un-error-errno), la variable que indica la causa de un fallo. Es lo que permite limitar una espera. La bandera `SA_RESTART` de `sa_flags` hace, por el contrario, que el núcleo relance ciertas llamadas: véase [llamada al sistema interrumpida (EINTR)](/?c=langages&s=c&p=appel-systeme-interrompu-eintr). Aplicación a un proceso hijo demasiado largo: [limitar la duración de un hijo](/?c=langages&s=c&p=processus#limitar-la-duracion-de-un-hijo-con-alarm).

## Las trampas

| Trampa | Por qué | Solución |
|---|---|---|
| Llamar a una función no async-signal-safe (como `printf()`) dentro de un handler | El estado interno que estaba modificando puede corromperse | Levantar una variable `sig_atomic_t` y actuar fuera del handler |
| Creer que se puede interceptar `SIGKILL` o `SIGSTOP` | El núcleo lo prohíbe | Hacer la limpieza con `SIGTERM` |
| Programar una segunda alarma sin saberlo | Sustituye a la primera | Una sola alarma a la vez |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Mantener un handler mínimo (modificar una sola variable `sig_atomic_t`) | Única escritura segura frente a una interrupción |
| Tratar la señal en el bucle principal, nunca en el handler | Allí se pueden usar todas las funciones |
| Preferir `sigaction()` a `signal()` | El relanzamiento de las llamadas interrumpidas se elige explícitamente |

## Lo que hay que recordar

| | |
|---|---|
| **Para recordar** | Una señal interrumpe un proceso en cualquier momento para ejecutar un handler, a diferencia de una llamada a función clásica. `SIGUSR1`/`SIGUSR2` no tienen sentido predefinido y pueden servir como canal de comunicación entre procesos. `alarm()` programa un `SIGALRM`, que mata el proceso si no hay handler; con un handler, la llamada bloqueante vuelve con `-1` y `EINTR` (sin `SA_RESTART`). |
| **Herramientas utilizables** | `signal()` para interceptar una señal, `sigaction()` para un handler enriquecido (acceso al PID del emisor vía `siginfo_t`), `kill()` para enviar una, `alarm()` para despertarse, `volatile sig_atomic_t` para comunicarse entre un handler y el resto del programa. |
