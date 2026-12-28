---
order: 18
---

# O gerenciamento de processos

Um **processo** é uma instância de um programa em execução, com seu próprio espaço de memória, isolado do de outros processos. Em C, a biblioteca padrão POSIX (`unistd.h`, `sys/wait.h`) permite criar novos processos, lançar outros programas, e esperar seu término. O padrão **POSIX** é apresentado no capítulo [Escrever um script](/?c=shells&s=bash&p=scripts-et-shebang) de [Bash](/?c=shells&s=bash&p=bash).

> **Nota:** `fork()`, `execve()` (usado por `execlp()` e as outras funções da família `exec`) e `wait()`/`waitpid()` são **chamadas de sistema**: veja o capítulo dedicado às chamadas de sistema e aos descritores de arquivo para o que isso implica concretamente (passagem para o espaço do kernel, tratamento de erros via `errno`).

## `fork()`: duplicar o processo atual

`fork()` cria uma cópia quase idêntica do processo chamador. Após a chamada, **dois** processos existem e ambos continuam a execução logo após o `fork()`: a única diferença é o valor retornado:

```c
#include <unistd.h>
#include <stdio.h>

int main(void)
{
    pid_t pid = fork();

    if (pid < 0) {
        printf("Erro: fork falhou\n");
    } else if (pid == 0) {
        printf("Eu sou o filho, meu PID e %d\n", getpid());
    } else {
        printf("Eu sou o pai, o PID do meu filho e %d\n", pid);
    }

    return 0;
}
```

| Valor de retorno | Em qual processo? | Significado |
|---|---|---|
| `< 0` | Apenas o pai | O `fork()` falhou, nenhum filho criado |
| `0` | O filho | Sempre recebe `0` |
| `> 0` | O pai | Recebe o PID (*process ID*) do processo filho recém-criado |

> **Nota:** `pid_t` é o tipo dedicado aos identificadores de processo. `getpid()` retorna o PID do processo atual, `getppid()` o de seu pai.

## Substituir o programa em execução: a família `exec`

`fork()` duplica o processo atual, mas não muda o programa executado. Para lançar **outro** programa no processo filho, usa-se uma função da família `exec` (ex.: `execve`, `execlp`): ela substitui inteiramente o código do processo atual pelo de um novo programa:

```c
#include <stdio.h>
#include <unistd.h>

int main(void)
{
    pid_t pid = fork();

    if (pid == 0) {
        execlp("ls", "ls", "-l", NULL); // substitui o processo filho pelo programa "ls"
        printf("Esta linha nunca executa se execlp tiver sucesso\n");
    }

    return 0;
}
```

> **Nota:** se `execlp()` tiver sucesso, ele nunca "retorna": o código do processo filho é integralmente substituído, a linha seguinte só é alcançada em caso de falha do próprio `execlp()`.

## Esperar o término de um filho: `wait()` / `waitpid()`

Sem sincronização, o pai continua sua execução independentemente do filho. `wait()` bloqueia o pai até que **um** de seus filhos termine.

`waitpid(pid, &status, 0)` faz a mesma coisa que `wait(&status)` (que espera qualquer filho), mas permite esperar um filho **específico** (útil quando um processo tem vários filhos). O exemplo a seguir o usa:

```c
#include <signal.h>
#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

// Espera o filho indicado e exibe a forma como ele terminou.
static void esperar(pid_t filho)
{
    int status;                                  // estado final, a decodificar pelas macros

    if (waitpid(filho, &status, 0) == -1)        // bloqueia até o fim do filho
        return;
    if (WIFEXITED(status))                       // fim por return ou exit
        printf("código de saída %d\n", WEXITSTATUS(status));
    else if (WIFSIGNALED(status))                // morto por um sinal
        printf("morto pelo sinal %d, código do shell %d\n",
               WTERMSIG(status),                 // número do sinal
               128 + WTERMSIG(status));          // convenção do shell
}

int main(void)
{
    pid_t filho = fork();                        // primeiro filho

    if (filho == -1)                             // falha: nenhum filho criado
        return 1;
    if (filho == 0)
        _exit(42);                               // ele escolhe seu código de saída
    esperar(filho);                              // o pai decodifica o status

    filho = fork();                              // segundo filho
    if (filho == -1)
        return 1;
    if (filho == 0) {
        pause();                                 // ele espera um sinal
        _exit(0);                                // nunca alcançado aqui
    }
    kill(filho, SIGTERM);                        // o pai o mata
    esperar(filho);                              // e depois decodifica o status
    return 0;
}
```

Saída observada:

```
código de saída 42
morto pelo sinal 15, código do shell 143
```

`waitpid(filho, &status, 0)` preenche `status`, um inteiro que mistura várias informações: ele só se lê com **macros** (nomes que o compilador substitui por um cálculo) de `<sys/wait.h>`. O `W` inicial delas vem de *wait*.

| Macro | Significado do nome | O que ela retorna |
|---|---|---|
| `WIFEXITED(status)` | *wait, if exited* | Verdadeiro se o filho terminou por `return` ou `exit()` |
| `WEXITSTATUS(status)` | *wait, exit status* | Seu código de saída (0 a 255); ler somente se `WIFEXITED` for verdadeiro |
| `WIFSIGNALED(status)` | *wait, if signaled* | Verdadeiro se um [sinal](/?c=langages&s=c&p=signaux-unix) o matou |
| `WTERMSIG(status)` | *wait, termination signal* | O número desse sinal; ler somente se `WIFSIGNALED` for verdadeiro |

O shell resume esses dois casos em um único número: o código de saída, ou `128 + sinal` para um filho morto (143 para `SIGTERM`, que vale 15). Um programa que executa um comando no lugar do shell costuma seguir essa convenção.

> **Nota:** um processo filho terminado mas nunca "recolhido" por um `wait()` do pai permanece um **processo zumbi** na tabela de processos do sistema, até que seu pai chame `wait()` (ou termine ele mesmo).

### Limitar a duração de um filho com `alarm()`

O comando `timeout` (veja [arquivos temporários, `trap` e `timeout`](/?c=langages&s=bash&p=fichiers-temporaires-trap-et-timeout)) interrompe um programa longo demais. Dá para escrever uma versão mínima dele: [`alarm()` e `SIGALRM`](/?c=langages&s=c&p=signaux-unix#acordar-a-si-mesmo-alarm-e-sigalrm) interrompem `waitpid()`, que retorna `-1` com `errno` em [`EINTR`](/?c=langages&s=c&p=appel-systeme-interrompu-eintr) ("interrompido por um sinal").

```c
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

static void ao_alarme(int sig)
{
    (void)sig;                                   // interromper waitpid basta
}

int main(void)
{
    struct sigaction sa;                         // comportamento desejado para SIGALRM
    pid_t            filho;                      // PID do comando vigiado
    int              status;                     // estado final do filho

    memset(&sa, 0, sizeof sa);                   // zera todos os campos
    sa.sa_handler = ao_alarme;                   // substitui a morte padrão
    sigemptyset(&sa.sa_mask);                    // não bloqueia nenhum outro sinal
    sigaction(SIGALRM, &sa, NULL);               // sem SA_RESTART: waitpid interrompido

    filho = fork();                              // cria o filho
    if (filho == -1)                             // nunca passar -1 a kill()
        return 1;
    if (filho == 0) {
        execlp("sleep", "sleep", "5", NULL);     // comando longo demais
        _exit(127);                              // alcançado só se execlp falhar
    }
    alarm(1);                                    // orçamento: 1 segundo
    if (waitpid(filho, &status, 0) == -1) {      // espera, ou é interrompido
        if (errno != EINTR)                      // erro de verdade
            return 1;
        printf("tempo esgotado\n");
        kill(filho, SIGKILL);                    // mata o filho
        if (waitpid(filho, &status, 0) == -1)    // recolhe-o: sem zumbi
            return 1;
    }
    alarm(0);                                    // cancela o alarme ainda pendente
    if (WIFSIGNALED(status))                     // morto por um sinal
        return 128 + WTERMSIG(status);           // mesmo código que o shell
    return WEXITSTATUS(status);                  // senão, o código do filho
}
```

Executado assim, ele exibe `tempo esgotado` e sai com o código 137 (128 + 9, o número de `SIGKILL`). O comando `timeout` do sistema escolhe outra convenção: o código 124 quando o prazo é ultrapassado.

Veja também [As threads](/?c=langages-de-programmation&s=c&p=threads), uma alternativa mais leve ao `fork()` quando as tarefas precisam compartilhar a mesma memória.

## Quando o pai morre antes dos filhos: os processos órfãos

Um **processo órfão** é um filho cujo pai terminou antes dele. Ao contrário de um zumbi, ele **continua rodando**: o sistema lhe dá um novo pai (o primeiro processo do sistema, `init`, ou um processo de serviço designado para isso, como o `systemd`), que o recolherá quando ele terminar. Matar um programa, portanto, **não** mata os filhos que ele criou com `fork()`.

Caso real: um script de medição parava, depois de 90 s, um programa que calculava com 4 filhos; os 4 filhos ainda rodavam 30 minutos depois, ocupavam o processador e falseavam todas as medições seguintes.

| Lado | Meio | Efeito |
|---|---|---|
| Filho | [`prctl(PR_SET_PDEATHSIG, SIGKILL)`](https://man7.org/linux/man-pages/man2/prctl.2.html), só no Linux | O kernel envia o [sinal](/?c=langages&s=c&p=signaux-unix) `SIGKILL` ao filho assim que o pai morre |
| Lançador | Iniciar o programa no seu próprio **grupo de processos** (`setsid()`, veja [o controle de tarefas de um shell](/?c=langages&s=bash&p=architecture-dun-shell#o-controle-de-tarefas-jobs-ctrl-z-fg-bg)) e depois [matar o grupo inteiro](#os-grupos-de-processos-alcancar-tambem-os-netos): `kill(-grupo, SIGKILL)` | O programa e todos os seus descendentes recebem o sinal; em Python, veja [o orçamento de tempo do `subprocess`](/?c=langages&s=python&p=sous-processus-et-flux-standard#executar-varios-programas-em-paralelo-com-orcamento-de-tempo) |

Dois filhos, um protegido por `PR_SET_PDEATHSIG` e o outro não; o pai termina depois de um segundo sem esperá-los. Saída de `./orfaos; sleep 3` (o `sleep` dá aos filhos tempo para escrever):

```c
#include <signal.h>
#include <stdio.h>
#include <sys/prctl.h>
#include <unistd.h>

static void filho(int protegido, pid_t pai)
{
    if (protegido) {
        prctl(PR_SET_PDEATHSIG, SIGKILL);            /* morto quando o pai morrer */
        if (getppid() != pai)                        /* pai morto antes da chamada? */
            _exit(0);
    }
    sleep(2);                                        /* o pai morre enquanto isso */
    printf("filho %s: ainda vivo, pai %s\n",
           protegido ? "protegido" : "não protegido",
           getppid() == pai ? "inalterado" : "substituído");
    fflush(stdout);                                  /* _exit não esvazia os buffers */
    _exit(0);
}

int main(void)
{
    pid_t pai = getpid();

    for (int protegido = 0; protegido <= 1; protegido++)
        if (fork() == 0)
            filho(protegido, pai);                   /* o filho nunca volta aqui */
    sleep(1);
    printf("pai: termino sem esperar meus filhos\n");
    return 0;
}
```

```
pai: termino sem esperar meus filhos
filho não protegido: ainda vivo, pai substituído
```

O filho protegido foi morto quando o pai morreu e não escreve nada; o outro continua rodando, ligado a um novo pai. O teste `getppid() != pai` cobre o caso em que o pai morre entre `fork()` e `prctl()`: sem ele, o filho nunca seria avisado.

> **Armadilha:** um programa que se relança com `execv("/proc/self/exe", ...)` (o caminho especial do seu próprio executável, veja [a família `exec`](/?c=langages&s=c&p=processus#substituir-o-programa-em-execucao-a-familia-exec)) aparece depois com o nome `exe` no `ps` ou no `pgrep`. Caso real: um órfão renomeado assim foi primeiro confundido com um aplicativo do usuário. Relance pelo caminho real, obtido com `readlink("/proc/self/exe", ...)`.

## Os grupos de processos: alcançar também os netos

Cada processo pertence a um **grupo de processos**, identificado por um número, o **PGID** (*process group ID*). Um filho **herda** o grupo do pai e o mantém depois de `exec`. `kill()` envia a um único processo ou a um grupo inteiro conforme o sinal do primeiro argumento ([`kill`](https://man7.org/linux/man-pages/man2/kill.2.html)).

| Chamada | Efeito |
|---|---|
| `getpgrp()` | Retorna o PGID do processo atual |
| `setpgid(0, 0)` | Coloca o processo atual em um novo grupo, cujo PGID é seu próprio PID |
| `setpgid(pid, pid)` | A mesma coisa, pedida pelo pai para seu filho `pid` |
| `kill(pid, sig)`, `pid` positivo | Sinal apenas ao processo `pid` |
| `kill(-pgid, sig)` | Sinal a **todos** os processos do grupo `pgid` |
| `kill(0, sig)` | Sinal a todo o grupo de quem chama, incluindo ele |

Enviar um sinal apenas ao filho não atinge o que esse filho criou: o **neto** (o filho do filho) se torna órfão e continua. O programa a seguir compara os dois envios.

```c
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(int argc, char **argv)
{
    int   agrupar = argc > 1 && strcmp(argv[1], "grupo") == 0;   // opção "grupo"
    pid_t filho = fork();                        // cria o filho

    if (filho == -1)                             // nunca passar -1 a kill()
        return 1;
    if (filho == 0) {
        if (agrupar)
            setpgid(0, 0);                       // o filho abre seu próprio grupo
        if (fork() == 0) {                       // cria o neto
            sleep(2);                            // ele trabalha 2 segundos
            printf("neto: ainda vivo\n");
            return 0;
        }
        pause();                                 // o filho espera ser morto
        _exit(0);
    }
    if (agrupar)
        setpgid(filho, filho);                   // mesmo pedido, do lado do pai
    sleep(1);                                    // deixa o neto nascer
    if (agrupar)
        kill(-filho, SIGKILL);                   // negativo: o grupo inteiro
    else
        kill(filho, SIGKILL);                    // positivo: só o filho
    waitpid(filho, NULL, 0);                     // recolhe o filho
    sleep(2);                                    // dá tempo ao neto
    printf("pai: fim\n");
    return 0;
}
```

| Execução | Saída observada | Explicação |
|---|---|---|
| `./grupo` | `neto: ainda vivo` e depois `pai: fim` | Só o filho recebeu o sinal |
| `./grupo grupo` | `pai: fim` | O sinal alcançou o grupo inteiro |

`setpgid()` é chamado dos dois lados porque a ordem de execução depois de `fork()` não é conhecida: assim o grupo existe antes do `kill()`, qualquer que seja o processo que execute primeiro. Se o filho já fez `exec`, a chamada do pai falha (`EACCES`), sem consequência, pois o filho fez a dele.

Mudar de grupo tem um custo em um terminal: Ctrl-C só envia `SIGINT` ao grupo **em primeiro plano** (aquele que o terminal atende no momento). O filho colocado à parte não o recebe mais, e se tentar ler do teclado é suspenso por `SIGTTIN` ([`setpgid`](https://man7.org/linux/man-pages/man2/setpgid.2.html)). O programa que vigia precisa então interceptar `SIGINT` e repassá-lo ao grupo.

## As armadilhas

| Armadilha | Por quê | Solução |
|---|---|---|
| Esquecer de chamar `wait()` em um filho terminado | Ele fica "zumbi" até que o pai o recolha ou termine | Sempre esperar os filhos |
| Achar que matar um programa também mata os filhos dele | Eles viram órfãos e continuam | `PR_SET_PDEATHSIG` ou sinal ao grupo |
| Ler `WEXITSTATUS` de um filho morto por um sinal | O valor não tem sentido | Testar `WIFEXITED` e `WIFSIGNALED` antes |
| Passar a `kill()` o `-1` de um `fork()` que falhou | `kill(-1, sig)` atinge todos os processos que se tem o direito de sinalizar | Testar `fork()` antes de qualquer `kill()` |
| Contar com `alarm()` para um prazo muito curto em uma máquina carregada | Se o alarme toca antes da entrada em `waitpid()`, este não é mais interrompido | Ter esse caso em mente; `timeout` já existe |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Verificar o valor de retorno de `fork()` (`< 0` = falha) antes de ramificar pai e filho | Uma falha seria tomada pelo caso pai |
| Recolher um filho morto com `waitpid()` | Evita o zumbi e informa seu estado final |
| Criar um grupo para um comando que pode iniciar outros programas | Um único `kill()` atinge todos |

## O que reter

| | |
|---|---|
| **Para lembrar** | `fork()` duplica o processo atual (dois processos continuam após a chamada); `exec*()` substitui o programa do processo atual; `wait()`/`waitpid()` esperam que um filho termine. Um filho cujo pai morre se torna órfão e continua rodando. O estado final se lê com `WIFEXITED` ou `WIFSIGNALED`; o shell codifica um sinal como `128 + sinal`. Um filho herda o grupo do pai, e `kill(-pgid, sig)` atinge um grupo inteiro. |
| **Ferramentas utilizáveis** | `fork()`, `execlp()`/`execve()`, `wait()`/`waitpid()`, `WIFEXITED`/`WEXITSTATUS`, `WIFSIGNALED`/`WTERMSIG`, `alarm()`, `setpgid()`; `prctl(PR_SET_PDEATHSIG, SIGKILL)`, `setsid()` e `kill(-grupo, SIGKILL)` contra os órfãos. |
