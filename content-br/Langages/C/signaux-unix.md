---
order: 22
---

# Os sinais UNIX

Um **sinal** é uma notificação assíncrona enviada a um processo: diferente de uma chamada de função clássica, ele pode chegar a **qualquer momento** da execução, interrompendo o código em andamento para executar um tratamento dedicado antes de retomar de onde o processo estava. O sistema operacional usa esse mecanismo para avisar um processo sobre um evento (Ctrl-C pressionado no teclado, um [processo](/?c=langages-de-programmation&s=c&p=processus) filho terminado), ou para permitir que um processo avise outro.

## Os sinais comuns

| Sinal | Gatilho habitual | Comportamento padrão |
|---|---|---|
| `SIGINT` | Ctrl-C no teclado | Termina o processo |
| `SIGTERM` | Pedido de parada limpa (`kill <pid>`) | Termina o processo |
| `SIGKILL` | `kill -9 <pid>` | Termina o processo, **não pode ser interceptado** |
| `SIGALRM` | Alarme programado por `alarm()` que venceu | Termina o processo |
| `SIGCHLD` | Um processo filho termina | Ignorado por padrão |
| `SIGUSR1` / `SIGUSR2` | Enviado manualmente por outro processo (`kill -SIGUSR1 <pid>`) | Termina o processo (mas previsto para ser redefinido) |

> **Nota:** `SIGKILL` (e `SIGSTOP`) são os dois únicos sinais que um processo nunca pode interceptar nem ignorar: eles garantem que um processo permaneça sempre interrompível de fora, mesmo que ele tente bloquear todos os outros sinais.

## Interceptar um sinal com `signal()`

`signal()` substitui o comportamento padrão de um sinal por uma função (um **handler**), chamada automaticamente assim que o sinal chega:

```c
#include <signal.h>
#include <stdio.h>
#include <unistd.h>

volatile sig_atomic_t recu = 0;

void handler(int sig)
{
    recu = 1;   // o handler quase não faz nada: veja "handler mínimo" mais abaixo
}

int main(void)
{
    // Ctrl-C não interrompe mais o programa, chama handler() no lugar
    signal(SIGINT, handler);

    while (!recu) {
        pause();   // espera um sinal sem consumir CPU
    }

    printf("Sinal recebido, parada limpa.\n");
    return 0;
}
```

Sem `signal(SIGINT, handler)`, um Ctrl-C teria terminado o programa imediatamente (comportamento padrão de `SIGINT`); com ele, o programa intercepta o sinal e decide sozinho o que fazer.

## Comunicar entre processos por sinal (IPC)

`SIGUSR1`/`SIGUSR2` não têm nenhum sentido padrão: um programa pode usá-los como mecanismo de comunicação entre processos (*IPC*, *Inter-Process Communication*), estabelecendo sua própria convenção. Exemplo: transmitir um bit de cada vez, `SIGUSR1` para `0`, `SIGUSR2` para `1`:

```c
// Lado emissor (conhece o PID do receptor)
kill(pid_recepteur, bit ? SIGUSR2 : SIGUSR1);

// Lado receptor: um handler por bit possível
void handler(int sig)
{
    bit_recu = (sig == SIGUSR2) ? 1 : 0;
    // acumular esse bit em um byte em construção...
}
```

Cada caractere transmitido exige então 8 sinais (um por bit), o receptor reconstruindo o byte aos poucos. É mais lento que um [descritor de arquivo](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs) clássico, mas funciona sem nenhum canal de comunicação prévio, apenas o PID do destinatário é necessário.

## `sigaction()`: um handler enriquecido com `siginfo_t`

`signal()` fornece apenas um handler mínimo, que recebe só o número do sinal. `sigaction()` é uma alternativa mais completa: com a flag `SA_SIGINFO`, o handler recebe também uma estrutura `siginfo_t` descrevendo o emissor do sinal, principalmente seu PID (`si_pid`):

```c
#include <signal.h>
#include <unistd.h>

void handler(int sig, siginfo_t *info, void *contexto)
{
    kill(info->si_pid, SIGUSR2);   // responde diretamente ao emissor
}

int main(void)
{
    struct sigaction sa;

    sa.sa_sigaction = handler;   // handler enriquecido (em vez de sa_handler)
    sa.sa_flags = SA_SIGINFO;    // ativa o recebimento de siginfo_t
    sigemptyset(&sa.sa_mask);    // nenhum sinal extra bloqueado durante o handler

    sigaction(SIGUSR1, &sa, NULL);

    while (1)
        pause();
}
```

| | `signal()` | `sigaction()` |
|---|---|---|
| Handler | `void (*)(int)` (`sa_handler`) | `void (*)(int, siginfo_t *, void *)` (`sa_sigaction`) |
| Informação recebida | Apenas o número do sinal | + PID do emissor (`info->si_pid`), e mais |
| Ativação | Imediata | Requer `sa_flags = SA_SIGINFO` |

Útil sempre que um handler precisa reagir de forma diferente conforme o emissor, por exemplo respondendo diretamente a ele (`kill(info->si_pid, ...)`) sem que nenhum canal tenha transmitido seu PID de outra forma além do próprio sinal recebido.

> Detalhe completo dos campos de `siginfo_t` (`si_code`, `si_status`...): [`man sigaction`](https://man7.org/linux/man-pages/man2/sigaction.2.html).

## Escrever um handler seguro

Um handler é executado interrompendo o código normal do programa, potencialmente **bem no meio** de outra função (inclusive uma função da biblioteca padrão): ele não pode, portanto, se comportar como uma função comum.

> **Armadilha:** chamar uma função não **async-signal-safe** dentro de um handler, como `printf()`. Se o sinal chegar enquanto o programa já está no meio de uma chamada a `printf()` (buffer interno em processo de modificação), uma segunda chamada a `printf()` a partir do handler corrompe esse estado interno compartilhado, um bug que aparece raramente e de forma não reproduzível.
>
> **Boa prática:** um handler deve permanecer mínimo: modificar uma variável do tipo `sig_atomic_t` (o único tipo cuja leitura/escrita é garantida atômica diante de uma interrupção) e nada mais. O programa lê essa variável **fora** do handler, em seu loop principal, para reagir ao sinal de forma segura.

`volatile sig_atomic_t` combina duas garantias necessárias aqui: `sig_atomic_t` assegura que a variável é lida e escrita em uma única operação indivisível (nunca meio modificada); `volatile` impede que o compilador otimize sua leitura supondo, erroneamente, que ela só pode mudar dentro do fluxo normal do programa.

## Acordar a si mesmo: `alarm()` e `SIGALRM`

`alarm(n)` pede ao kernel (o núcleo do sistema operacional) que envie `SIGALRM` ao processo chamador em `n` segundos, sem bloquear o programa ([`alarm`](https://man7.org/linux/man-pages/man2/alarm.2.html)). Sem handler, esse sinal **mata** o processo; `sigaction()` substitui essa morte pela chamada de uma função.

| Regra de `alarm()` | Consequência |
|---|---|
| Um único alarme pendente por processo | Uma nova chamada substitui o anterior e retorna os segundos que lhe restavam |
| `alarm(0)` | Cancela o alarme pendente |
| `fork()` | O filho não herda o alarme |
| `execve()` | O alarme continua programado |

O programa a seguir espera com `pause()`, uma chamada **bloqueante** (só devolve o controle quando chega um evento, aqui um sinal):

```c
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

static volatile sig_atomic_t g_tocou = 0;        // vira 1 quando o alarme tocou

static void ao_alarme(int sig)
{
    (void)sig;                                   // número do sinal não usado
    g_tocou = 1;                                 // única ação: anotar a chegada
}

int main(int argc, char **argv)
{
    struct sigaction sa;                         // comportamento desejado para o sinal
    int              retorno;                    // o que pause() retornará

    (void)argv;                                  // só a presença de um argumento importa
    memset(&sa, 0, sizeof sa);                   // zera todos os campos
    sa.sa_handler = ao_alarme;                   // função que substitui a morte
    sigemptyset(&sa.sa_mask);                    // não bloqueia nenhum outro sinal
    if (argc == 1)                               // com um argumento: não se instala nada
        sigaction(SIGALRM, &sa, NULL);           // instala a função para SIGALRM
    alarm(1);                                    // SIGALRM em 1 segundo
    retorno = pause();                           // chamada bloqueante: espera um sinal
    printf("pause() retorna %d, EINTR: %s, alarme: %d\n",
           retorno,                              // -1 após um handler
           errno == EINTR ? "sim" : "não",       // causa da falha
           (int)g_tocou);                        // 1 se a função rodou
    return 0;
}
```

| Execução | Resultado observado |
|---|---|
| `./despertar` | `pause() retorna -1, EINTR: sim, alarme: 1` |
| `./despertar padrao` | O processo morre antes do `printf`; o shell dá o código 142 (128 + 14, o número de `SIGALRM`) |

Uma chamada bloqueante interrompida por um handler retorna `-1` e coloca `EINTR` (*interrupted*, "interrompido") em [`errno`](/?c=langages&s=c&p=appels-systeme-et-descripteurs#sinalizar-um-erro-errno), a variável que indica a causa de uma falha. É isso que permite limitar uma espera. A flag `SA_RESTART` de `sa_flags` faz, ao contrário, o kernel reiniciar certas chamadas: veja [chamada de sistema interrompida (EINTR)](/?c=langages&s=c&p=appel-systeme-interrompu-eintr). Aplicação a um processo filho longo demais: [limitar a duração de um filho](/?c=langages&s=c&p=processus#limitar-a-duracao-de-um-filho-com-alarm).

## As armadilhas

| Armadilha | Por quê | Solução |
|---|---|---|
| Chamar uma função não async-signal-safe (como `printf()`) em um handler | O estado interno que ela modificava pode ser corrompido | Levantar uma variável `sig_atomic_t` e agir fora do handler |
| Achar que se pode interceptar `SIGKILL` ou `SIGSTOP` | O kernel proíbe | Fazer a limpeza no `SIGTERM` |
| Programar um segundo alarme sem saber | Ele substitui o primeiro | Um alarme de cada vez |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Manter um handler mínimo (modificar uma única variável `sig_atomic_t`) | Única escrita segura diante de uma interrupção |
| Tratar o sinal no loop principal, nunca no handler | Lá todas as funções podem ser usadas |
| Preferir `sigaction()` a `signal()` | O reinício das chamadas interrompidas é escolhido explicitamente |

## O que reter

| | |
|---|---|
| **Para lembrar** | Um sinal interrompe um processo a qualquer momento para executar um handler, diferente de uma chamada de função clássica. `SIGUSR1`/`SIGUSR2` não têm sentido predefinido e podem servir de canal de comunicação entre processos. `alarm()` programa um `SIGALRM`, que mata o processo sem handler; com handler, a chamada bloqueante volta com `-1` e `EINTR` (sem `SA_RESTART`). |
| **Ferramentas utilizáveis** | `signal()` para interceptar um sinal, `sigaction()` para um handler enriquecido (acesso ao PID do emissor via `siginfo_t`), `kill()` para enviar um, `alarm()` para se acordar, `volatile sig_atomic_t` para comunicar entre um handler e o resto do programa. |
