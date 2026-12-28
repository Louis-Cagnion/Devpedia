---
order: 12
---

# O gerenciamento de processos

Cada comando lançado em um terminal inicia um **processo**. O Bash permite lançar comandos em segundo plano, monitorar os processos em execução, e pará-los de forma controlada (ou não) quando necessário.

> As ferramentas deste capítulo exibem o consumo de **CPU** (*Central Processing Unit*, o processador) de cada processo, em porcentagem de um núcleo. Um valor acima de 100% não é então uma anomalia: significa que o processo ocupa vários núcleos em paralelo.

## Digitar um comando longo

O shell exibe um **prompt** (muitas vezes terminado em `$`) quando espera um comando no [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal); a tecla Enter envia a linha. Enquanto o comando não estiver completo, ele exibe um prompt de continuação (`>` no Bash) e espera o resto.

```bash
echo abc\
def        # exibe abcdef: "\" seguido de Enter desaparecem, as duas palavras são coladas
echo abc \
def        # exibe abc def: o espaço antes de "\" separa as duas palavras
echo "um
dois"      # aspas abertas: o shell espera o fechamento
ola() {
    echo oi
}          # chave de função aberta: o shell espera o "}"
```

O `\` deve ser o último caractere da linha: seguido de um espaço, ele não prolonga mais nada. Depois do `}` de uma [função](/?c=langages&s=bash&p=fonctions), o comando seguinte exige uma nova linha ou um `;`:

```bash
oi() { echo ok; } oi   # erro de sintaxe: nada separa "}" de "oi"
oi() { echo ok; }; oi  # define a função e depois a chama: exibe ok
```

O Zsh espera da mesma forma, com um prompt que nomeia o que falta (`dquote>` para aspas duplas, `function>` para uma função).

Para corrigir uma linha sem redigitar tudo, existem atalhos. `Ctrl+A` significa: manter a tecla `Ctrl` pressionada e apertar `A`.

| Atalho | Efeito no Bash |
|---|---|
| `Ctrl+A` | Ir para o início da linha |
| `Ctrl+E` | Ir para o fim da linha |
| `Ctrl+W` | Apagar a palavra antes do cursor, até o espaço anterior (um caminho inteiro sai de uma vez) |
| `Ctrl+U` | Apagar do cursor até o início da linha (o Zsh apaga a linha toda) |
| `Ctrl+C` | Abandonar a linha sem executá-la, inclusive um comando que ficou em espera |

Para ver qual caractere uma tecla realmente envia, `showkey -a` exibe o código a cada toque; `Ctrl+D` encerra.

```bash
showkey -a   # Ctrl+A exibe "^A" (^ indica a tecla Ctrl) seguido do número, 1
```

## Primeiro plano vs segundo plano

Por padrão, um comando executa em **primeiro plano**: o terminal espera ele terminar antes de aceitar um novo comando.

```bash
processamento_longo.sh &   # o '&' final lanca o comando em SEGUNDO PLANO
echo "O terminal fica disponível imediatamente"
```

## Gerenciar tarefas em segundo plano (`jobs`, `fg`, `bg`)

```bash
processamento_longo.sh &
jobs   # lista as tarefas em segundo plano da sessão atual
fg %1  # traz a tarefa número 1 para o primeiro plano
# Ctrl+Z suspende uma tarefa em primeiro plano (sem para-la)
bg %1          # relanca em segundo plano uma tarefa suspensa por Ctrl+Z
```

`fg` e `bg` são abreviações diretas de seu sentido em inglês: `fg` = *foreground* (primeiro plano), `bg` = *background* (segundo plano): cada uma traz ou envia a tarefa `%1` para o plano correspondente. Muitos comandos e flags [Unix](/?c=shells&s=bash&p=scripts-et-shebang) seguem esse mesmo princípio de abreviação de uma palavra em inglês, o que ajuda a lembrá-los uma vez conhecida a palavra de origem: por exemplo, neste capítulo, `-f` (*full*/*format*, para `ps aux -f` ou o padrão completo de `pgrep -f`) ou `-9` para `SIGKILL`. A tabela de sinais abaixo detalha o sentido de cada um.

## Ver os processos em execução (`ps`, `top`)

```bash
ps aux             # lista todos os processos do sistema, com usuário, CPU, memória...
ps aux | grep php  # filtra para ver apenas os processos relacionados a "php"
# visão interativa, atualizada ao vivo, ordenada por consumo de CPU por padrão
top
```

## Encerrar um processo (`kill`)

`kill` envia um **sinal** a um processo, identificado por seu PID (*Process ID*):

```bash
kill 1234     # envia SIGTERM (15): pede educadamente ao processo para terminar de forma limpa
kill -9 1234  # envia SIGKILL (9): força a parada imediata, sem deixar o processo reagir
```

| Sinal | Número | Efeito |
|---|---|---|
| `SIGTERM` | 15 (padrão) | Pedido de parada limpa: o processo pode interceptar esse sinal para se fechar de forma controlada (fechar arquivos, salvar...) |
| `SIGKILL` | 9 | Parada imediata e incondicional, impossível de interceptar ou ignorar |
| `SIGINT` | 2 | Sinal enviado por `Ctrl+C` a partir do terminal |
| `SIGTSTP` | 20 | Sinal enviado por `Ctrl+Z`: suspende o processo (controlável, ao contrário de `SIGKILL`) sem encerrá-lo |
| `SIGCONT` | 18 | Retoma a execução de um processo suspenso por `SIGTSTP` (é o que `bg`/`fg` envia, veja [Como funciona um shell](/?c=shells&s=bash&p=architecture-dun-shell)) |

> **Nota:** `kill -9` deve continuar sendo um último recurso: um processo morto com `SIGKILL` não tem nenhuma chance de limpar depois de si (arquivos temporários, conexões abertas, locks...). Sempre tentar `kill` (SIGTERM) primeiro.

## Interceptar um sinal (`trap`)

`trap` permite a um script executar código em resposta a um sinal recebido, em vez de sofrer a parada padrão:

```bash
trap 'echo "Parada limpa"; rm -f arquivo.tmp' SIGTERM
```

Um sinal não interceptável como `SIGKILL` ignora totalmente `trap`: é justamente por isso que ele continua sendo o último recurso visto acima. Para limpar arquivos temporários de forma confiável (pseudossinal `EXIT`, diferença entre bash e zsh, `timeout`), veja [Um script que limpa e para como deve](/?c=langages&s=bash&p=fichiers-temporaires-trap-et-timeout).

## Remover um arquivo temporário sem falta: `mktemp` e `trap`

Um script que cria um arquivo temporário deve removê-lo **seja qual for a forma como termine**: fim normal, erro, Ctrl-C, `kill`. O [`mktemp`](https://www.gnu.org/software/coreutils/manual/html_node/mktemp-invocation.html) cria um arquivo vazio com um nome único e imprevisível (da forma `/tmp/tmp.7nzzmlI0bS`) e mostra seu caminho; `mktemp -d` cria uma pasta da mesma maneira.

```bash
tmp=$(mktemp) || exit 1   # arquivo com nome único; para se não puder ser criado
trap 'rm -f "$tmp"' EXIT  # remoção em qualquer saída do script
trap 'exit 130' INT       # Ctrl-C: sair, o que dispara o trap EXIT
trap 'exit 143' TERM      # SIGTERM (enviado por kill): idem
```

Os códigos 130 e 143 seguem a convenção "128 + número do sinal" (SIGINT é o sinal 2, SIGTERM o 15). Resultado medido: o arquivo criado pelo `mktemp` é removido?

| Interpretador | Fim do script | Nenhum `trap` | `EXIT` sozinho | `EXIT` + `INT` + `TERM` |
|---|---|---|---|---|
| Bash | normal | fica | removido | removido |
| Bash | Ctrl-C | fica | removido | removido |
| Bash | SIGTERM | fica | removido | removido |
| Zsh | normal | fica | removido | removido |
| Zsh | Ctrl-C | fica | **fica** | removido |
| Zsh | SIGTERM | fica | **fica** | removido |

O Bash executa o `trap` de `EXIT` mesmo quando um sinal o interrompe; o zsh não. Escrever os três `trap` torna o script correto nos dois shells.

> **Armadilha:** um nome fixo (`/tmp/meu_script.tmp`). Duas execuções simultâneas se atropelam, e outro usuário da máquina que adivinhe o nome pode colocar ali um link simbólico para um arquivo sensível, que o script vai sobrescrever.
>
> **Boa prática:** sempre usar `mktemp` e colocar o `trap` antes de criar o arquivo (com `tmp=` vazio no início: `rm -f ""` não faz nada) para não deixar nenhuma janela em que um sinal deixaria o arquivo para trás.

> **Nota:** um script iniciado em segundo plano por um shell não interativo (`script.sh &`) tem o `SIGINT` ignorado desde o início, e um sinal ignorado na entrada não pode ser interceptado ([sinais no Bash](https://www.gnu.org/software/bash/manual/bash.html#Signals)). Testar a limpeza com Ctrl-C em um terminal real, ou com `kill -TERM`. O `SIGKILL` continua impossível de interceptar: o arquivo permanece então no lugar.

## Limitar a duração de um comando: `timeout` e Ctrl-C

O `timeout` (GNU coreutils) executa um comando e o interrompe se ele ultrapassar uma duração:

```bash
timeout 30 ./processamento.sh               # interrompido aos 30 s: código de saída 124
timeout --foreground 30 ./processamento.sh  # idem, mas o Ctrl-C também o alcança
timeout -k 5 30 ./processamento.sh          # SIGKILL 5 s depois do SIGTERM se preciso: código 137
```

| Situação | Código de saída do `timeout` |
|---|---|
| O comando termina a tempo | O dele |
| Prazo excedido: SIGTERM enviado | 124 |
| Prazo excedido, SIGTERM ignorado, depois SIGKILL (`-k`) | 137 |

Para poder interromper toda a descendência do comando, o `timeout` se coloca em seu **próprio grupo de processos** (veja [Como funciona um shell](/?c=shells&s=bash&p=architecture-dun-shell)). Ora, o terminal envia o Ctrl-C (SIGINT) apenas ao grupo de **primeiro plano**: nem o `timeout` nem o comando o recebem.

Medido em `timeout 20 sleep 8` executado por um script, com Ctrl-C digitado 0,8 s após o início:

| Opção | Após o Ctrl-C |
|---|---|
| Nenhuma | Nada para: o script espera o fim normal do `sleep` (7,2 s depois) e continua como se nada tivesse acontecido |
| `--foreground` | Parada imediata |

> **Armadilha:** o `--foreground` não delega mais a parada a todo um grupo: ao estourar o prazo, os **filhos** do comando não são mais interrompidos ([manual do `timeout`](https://www.gnu.org/software/coreutils/manual/html_node/timeout-invocation.html)).
>
> **Boa prática:** `--foreground` para um script que uma pessoa inicia em um terminal e precisa poder interromper; sem a opção para um script sem terminal (tarefa agendada) que deve cortar toda a descendência ao estourar o prazo.

## Desconectar um processo do terminal (`nohup`)

Um processo lançado em segundo plano com `&` ainda recebe um sinal de parada se o terminal que o lançou for fechado. `nohup` (*no hang up*) o protege disso:

```bash
nohup processamento_longo.sh &
# o processo continua mesmo depois do fechamento do terminal
# sua saída padrão é redirecionada por padrão para um arquivo nohup.out
```

## Encontrar o PID de um processo pelo nome

```bash
pgrep -f "processamento_longo.sh"  # exibe o(s) PID correspondente(s) ao padrão dado
# encontra E encerra em um único comando (envia SIGTERM por padrão)
pkill -f "processamento_longo.sh"
```

O `pgrep` compara seu padrão, uma [expressão regular](/?c=langages&s=bash&p=traitement-de-texte) estendida, com o **nome** do processo (o nome do programa) e respeita maiúsculas.

```bash
pgrep -a sleep          # exibe o PID E a linha de comando: 4242 sleep 30
pgrep -a 'xorg|Xorg'    # "|" significa "ou": procura as duas grafias
pgrep -x sleep          # o nome tem de ser exatamente "sleep", não apenas contê-lo
pgrep -v -x sleep       # inverte: todos os processos EXCETO os chamados "sleep"
```

| Opção | Efeito |
|---|---|
| `-a` | Acrescenta a linha de comando completa depois do PID |
| `-f` | Compara o padrão com a linha de comando completa, não só com o nome |
| `-x` | Exige correspondência exata |
| `-v` | Inverte a seleção |
| `-i` | Ignora a diferença entre maiúsculas e minúsculas |

Sem `-f`, o nome comparado é limitado a 15 caracteres: um padrão mais longo não encontra nada, e o `pgrep` avisa.

As tarefas do **kernel** (o núcleo do sistema operacional) aparecem com o nome entre colchetes, por exemplo `2 [kthreadd]`: `pgrep -a k | grep -v ' \['` as retira.

O PID é atribuído na criação do processo e não diz nada sobre sua natureza: filtrar pelo valor do número induz a erro.

Para saber se um programa existe, [`command -v`](/?c=langages&s=bash&p=commandes-de-base) exibe o caminho dele **sem executá-lo**. Digitar o nome para "ver se responde" o executa de verdade, e alguns programas agem assim que são executados sem argumento.

> **`kill` vs `pkill`**: `kill` precisa de um **PID** já conhecido (`kill 1234`): é o único jeito de enviar um sinal a um processo preciso sem errar o alvo. `pkill` evita precisar procurar esse PID manualmente: ele envia o sinal a todo processo cujo nome (ou linha de comando completa com `-f`) corresponde ao padrão dado, o que equivale a encadear `pgrep` e depois `kill` em cada PID encontrado. O risco de `pkill` é então atingir mais processos do que o previsto se o padrão for amplo demais (ex. `pkill -f script.sh` em uma máquina onde vários scripts contêm "script.sh" no nome).

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Nenhum espaço antes do `\` que prolonga uma linha | As duas palavras são coladas |
| `kill -9` (SIGKILL) por reflexo | O processo não tem nenhuma chance de limpar depois de si |
| Nome fixo de arquivo temporário | Duas execuções se atrapalham, um link simbólico pode desviar a escrita |
| Contar só com `trap … EXIT` no zsh | O arquivo permanece após um sinal |
| Testar a limpeza com Ctrl-C em um script iniciado com `&` | `SIGINT` é ignorado nele: o teste não prova nada |
| `timeout` sem `--foreground` em um script interativo | Ctrl-C não o alcança |
| `--foreground` onde é preciso cortar toda a descendência | Os filhos do comando sobrevivem ao prazo |
| Padrão de `pkill` amplo demais | Mais processos visados do que o previsto |
| Executar um programa para saber se existe | Ele é executado de verdade |

## Boas práticas

| Prática | Por quê |
|---|---|
| Tentar `kill` (SIGTERM) antes de `kill -9` | O processo pode se encerrar de forma limpa |
| Verificar o padrão com `pgrep -a` antes do `pkill` | Veem-se os processos que seriam visados |
| Colocar o `trap` antes do `mktemp`, em `EXIT`, `INT` e `TERM` | O arquivo é removido nos dois shells, sem janela de risco |
| Escolher `--foreground` conforme quem inicia o script (pessoa ou tarefa agendada) | Ctrl-C de um lado, parada de toda a descendência do outro |
| Procurar um programa com `command -v` | Nada é executado |

## O que reter

| Necessidade | Meio |
|---|---|
| Continuar um comando em várias linhas, corrigir a linha | `\` no fim da linha; `Ctrl+A`, `E`, `W`, `U`, `C` |
| Executar em segundo plano | `&` no final; `jobs`, `fg`, `bg` |
| Ver os processos | `ps`, `top`, `pgrep` |
| Parar um processo | `kill` (SIGTERM por padrão, SIGKILL como último recurso), `pkill` por padrão de nome |
| Limpar na saída de um script | `mktemp`, depois `trap` (que intercepta um sinal) em `EXIT`, `INT`, `TERM` (`EXIT` sozinho basta no Bash, não no zsh) |
| Limitar a duração | `timeout` (código 124 ao estourar); Ctrl-C só o alcança com `--foreground` |
| Sobreviver ao fechamento do terminal | `nohup` |
