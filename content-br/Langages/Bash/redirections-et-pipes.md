---
order: 9
---

# Redirecionamentos e pipes

Cada comando Unix se comunica por padrão via três fluxos: a **entrada padrão** (`stdin`, o que ele lê), a **saída padrão** (`stdout`, o que ele exibe normalmente) e a **saída de erro** (`stderr`, para onde vão as mensagens de erro). Os redirecionamentos e os pipes permitem redirecionar esses fluxos para um arquivo ou para outro comando, em vez de para o terminal.

> **Nota:** esses "fluxos" são na verdade **descritores de arquivo** numerados (`0`, `1`, `2`): veja [o capítulo sobre chamadas de sistema e descritores de arquivo](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs) (tópico C) para o que realmente acontece no nível do sistema operacional quando os redirecionamos.

## Redirecionar a saída para um arquivo

```bash
echo "Ola" > arquivo.txt       # sobrescreve arquivo.txt (ou o cria) com esse conteúdo
echo "De novo" >> arquivo.txt  # adiciona ao final de arquivo.txt, sem sobrescrever
```

> **Nota:** `>` sobrescreve silenciosamente o conteúdo existente do arquivo alvo: um erro clássico é usar `>` onde `>>` era desejado, perdendo o conteúdo anterior sem aviso.

## Redirecionar a entrada a partir de um arquivo

```bash
# lê lista.txt como entrada padrão de "sort", em vez de esperar uma digitação
sort < lista.txt
```

### A armadilha: ler e escrever o mesmo arquivo

Com `comando < f > f`, o shell (o programa que lê e executa os comandos) prepara os redirecionamentos **antes** de executar o comando. `> f` esvazia, portanto, `f`, e o comando lê um arquivo vazio: o conteúdo se perde, sem mensagem de erro.

```bash
sort < lista.txt > lista.txt     # lista.txt é esvaziado antes da leitura: fica vazio
sort < lista.txt > ordenada.txt  # correto: o resultado vai para OUTRO arquivo
mv ordenada.txt lista.txt        # depois "mv" (renomear) substitui o original
```

`sort` ordena linhas (ver [o processamento de texto](/?c=langages&s=bash&p=traitement-de-texte)).

## Redirecionar a saída de erro

Os fluxos são numerados: `0` = entrada padrão, `1` = saída padrão, `2` = saída de erro.

```bash
comando_que_falha 2> erros.log       # apenas a saída de erro vai para erros.log
comando 1> saida.log 2> erros.log    # separa saída normal e erros em dois arquivos
# redireciona stdout para tudo.log, DEPOIS stderr para onde vai stdout
comando > tudo.log 2>&1
comando &> tudo.log                  # atalho Bash equivalente a "> tudo.log 2>&1"
```

> **Nota:** a ordem importa para `2>&1`. `2>&1 > arquivo` **não** funciona como esperado: nesse momento, `2` ainda está redirecionado para o terminal (a saída padrão de então), e só `1` vai depois para `arquivo`. É preciso escrever `> arquivo 2>&1`: primeiro redirecionar `1` para `arquivo`, depois fazer `2` apontar para o mesmo alvo que `1` **nesse instante preciso**.

## `/dev/null`: ignorar uma saída

Um arquivo especial que "engole" tudo que se escreve nele, sem nunca armazenar nada: útil para descartar um fluxo do qual não se precisa:

```bash
comando_barulhento > /dev/null 2>&1   # ignora toda saída normal E todo erro
```

## Os pipes (`|`): encadear comandos

Um pipe conecta a saída padrão de um comando à entrada padrão do seguinte:

```bash
ls -l | grep ".txt"                # mantém apenas as linhas contendo ".txt"
grep "404" access.log | wc -l      # conta as linhas contendo "404" no arquivo
ps aux | sort -k 3 -nr | head -5   # os 5 processos que mais consomem CPU
```

Cada comando de um pipe é executado simultaneamente, a saída de um alimentando a entrada do seguinte à medida que ocorre: não é uma execução sequencial com armazenamento intermediário.

### Um pipe transmite o que é escrito, não o que é lido

Um pipe (em português "tubo") transmite ao comando da direita o texto que o da esquerda **escreveu**, nunca os dados que ele **leu**. O redirecionamento `<` é colocado, portanto, no comando que deve ler o arquivo.

A armadilha aparece com uma **soma de verificação**: uma curta sequência de caracteres calculada a partir de um conteúdo (uma [impressão por hash](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage)), que muda se o conteúdo mudar. O comando [`sha1sum`](https://www.gnu.org/software/coreutils/manual/html_node/sha1sum-invocation.html) a calcula; com `-c` (*check*, verificar), ele a recalcula e a compara com a anotada em um arquivo.

```bash
echo "conteudo a proteger" > dados.bin         # cria um pequeno arquivo de exemplo
sha1sum < dados.bin > soma.sha1                # anota a soma em soma.sha1
sha1sum -c soma.sha1 < dados.bin               # SUCESSO: sha1sum lê o arquivo
sha1sum < dados.bin | sha1sum -c soma.sha1     # FALHOU: ele recebe o texto da soma
```

| Detalhe do `sha1sum -c` | Consequência |
|---|---|
| Em um arquivo de somas, o nome `-` designa a entrada padrão | Sem redirecionamento nem pipe, `sha1sum -c soma.sha1` espera uma digitação no teclado |
| Cada nome dado depois de `-c` é um arquivo que **lista somas** | `sha1sum -c dados.bin` falha: `dados.bin` não contém nenhuma soma a verificar |

Em um sistema em português, a terceira linha exibe `-: SUCESSO` e a quarta `-: FALHOU` (`OK` e `FAILED` em inglês). Na quarta, o segundo `sha1sum` calcula a soma da linha escrita pelo primeiro, e não a do arquivo.

## Encadear comandos conforme seu resultado: `;`, `&&`, `||`

Um pipe faz circular **dados**. Esses três operadores, por sua vez, controlam a **execução**: eles decidem se o comando seguinte é lançado, com base no código de saída do anterior (`0` = sucesso, veja [Escrever e executar um script Bash](/?c=shells&s=bash&p=scripts-et-shebang)).

```bash
comando1 ; comando2   # lanca comando2 em todos os casos
comando1 && comando2  # lanca comando2 SOMENTE se comando1 deu certo
comando1 || comando2  # lanca comando2 SOMENTE se comando1 falhou
```

Na prática:

```bash
mkdir -p build && cd build                 # só entra no diretório se ele foi realmente criado
./configure && make && make install        # a cadeia para assim que uma etapa falha
grep -q "TODO" *.md || echo "nenhum TODO"  # mensagem de reserva se grep não encontra nada
```

Fala-se de avaliação de **curto-circuito** (*short-circuit*): `&&` só executa a continuação se necessário, exatamente como os operadores lógicos de outras linguagens.

> Não confunda esses `&&`/`||` com os vistos no capítulo sobre condições. Dentro de `[[ ... ]]`, são operadores **lógicos** que combinam dois testes. Entre dois comandos, são operadores de **controle de fluxo** baseados nos códigos de saída. A grafia é idêntica, o papel é diferente.

### A armadilha do `&& ... || ...`

Escrever um "se/senão" em uma linha é tentador, mas não se comporta como um `if/else`:

```bash
comando && echo "OK" || echo "FALHA"
```

Se `comando` tem sucesso mas `echo "OK"` falha (caso raro mas possível, por exemplo se a saída está fechada), então o `||` é disparado e `FALHA` também é exibido. Para uma lógica condicional real, um `if` explícito é mais seguro:

```bash
if comando; then echo "OK"; else echo "FALHA"; fi
```

### Atenção com `set -e`

Um comando colocado à esquerda de um `&&` ou de um `||` é considerado "testado": sua falha **não interrompe** o script mesmo sob `set -e`. É isso que permite escrever `grep padrao arquivo || true` para neutralizar voluntariamente uma falha esperada, mas também é uma fonte de surpresa se você achava que `set -e` protegia toda a linha.

## Misturar saída e erros em um pipe: o buffer de 4 KB

`2>&1` envia os erros (stderr) ao mesmo lugar que a saída normal (stdout). Para um terminal, a ordem de exibição é a do programa. Para um pipe (`|`) ou um arquivo, isso deixa de ser verdade: um programa em C guarda sua saída normal na memória em um **buffer** (uma área de espera) de 4096 bytes, que só escreve quando está cheio, enquanto escreve seus erros na hora.

```c
#include <stdio.h>

int main(void)
{
    for (int i = 1; i <= 300; i++) {
        printf("linha %03d: uma linha de texto longa o bastante para encher o buffer\n", i);
        if (i == 150)
            fprintf(stderr, "ERRO: problema na linha 150\n");
    }
    return 0;
}
```

```bash
./programa 2>&1 | grep -B1 -A1 ERRO             # saída normal em buffer por blocos
stdbuf -oL ./programa 2>&1 | grep -B1 -A1 ERRO  # buffer por linha
```

O programa escreve 300 linhas de 68 bytes e um erro depois da linha 150. Em um pipe, o erro chega **adiantado** (ele entra depois dos blocos de 4096 bytes já escritos, antes das linhas que ainda estão no buffer) e **corta uma linha ao meio**:

```text
linha 120: uma linha de texto longa o bastante para encher o buffer
linha 121: uma linha de texto loERRO: problema na linha 150
nga o bastante para encher o buffer
```

Com buffer por linha, a ordem é a do programa:

```text
linha 150: uma linha de texto longa o bastante para encher o buffer
ERRO: problema na linha 150
linha 151: uma linha de texto longa o bastante para encher o buffer
```

| Saída para | Buffer do stdout | Erro e saída normal |
|---|---|---|
| Terminal | Por linha | Na ordem do programa |
| Pipe ou arquivo | Por blocos de 4096 bytes | Erro adiantado, linha cortada ao meio |

| Remédio | Efeito |
|---|---|
| `stdbuf -oL comando` | Força o buffer por linha sem mexer no programa; só vale para programas em C ligados dinamicamente à biblioteca padrão ([manual do `stdbuf`](https://www.gnu.org/software/coreutils/manual/html_node/stdbuf-invocation.html)) |
| `setvbuf(stdout, NULL, _IOLBF, 0)` no início do programa | Buffer por linha (testado: saída na ordem) |
| `fflush(stdout)` antes de escrever em `stderr` | Esvazia o buffer primeiro |
| `python3 -u` | Python sem buffer |

> **Armadilha:** o defeito não aparece na tela, só em um arquivo de log, em uma saída de pipeline ou em um `| tee`: um diagnóstico feito à mão em um terminal não o reproduz.
>
> **Armadilha:** um buffer não esvaziado é **perdido** se o programa trava. Testado: um programa que escreve uma mensagem e depois chama `abort()` não envia **nenhuma linha** a um pipe, enquanto a mesma mensagem aparece em um terminal. As últimas mensagens antes do incidente, as mais úteis, somem.
>
> **Boa prática:** para toda saída lida ao vivo (log, integração contínua), pedir buffer por linha; e verificar a ordem dos erros em um arquivo, não só na tela.

## `tee`: redirecionar mantendo uma exibição

`tee` escreve sua saída ao mesmo tempo em um arquivo **e** para a saída padrão (útil para ver um resultado enquanto o salva):

```bash
ls -l | tee resultados.txt   # exibe o resultado na tela E o salva em resultados.txt
```

## Resumo dos símbolos

| Símbolo | Efeito |
|---|---|
| `>` | Redireciona a saída padrão, sobrescreve o arquivo |
| `>>` | Redireciona a saída padrão, adiciona ao final |
| `<` | Redireciona a entrada padrão a partir de um arquivo |
| `2>` | Redireciona a saída de erro |
| `&>` | Redireciona saída padrão E erro para o mesmo alvo |
| `\|` | Conecta a saída de um comando à entrada do seguinte |
| `;` | Encadeia dois comandos, sem condição |
| `&&` | Executa o seguinte apenas se o anterior teve sucesso |
| `\|\|` | Executa o seguinte apenas se o anterior falhou |

## As armadilhas

| Armadilha | Por que é um problema |
|---|---|
| `>` no lugar de `>>` | `>` apaga silenciosamente o conteúdo de um arquivo existente |
| `comando < f > f` | `f` é esvaziado antes de ser lido: o conteúdo se perde |
| `2>&1 > arquivo` | A saída de erro continua no terminal: a ordem dos redirecionamentos importa |
| `2>&1` para um pipe ou um arquivo | Com buffer por blocos: erro adiantado, linha cortada |
| Falha com um buffer não esvaziado | As últimas mensagens se perdem |
| `... \| sha1sum -c soma.sha1` | A soma é do texto recebido, não do arquivo lido à esquerda |
| `comando && ... \|\| ...` | Não é um `if/else`: as duas mensagens podem aparecer |
| `&&` ou `\|\|` sob `set -e` | A falha do comando da esquerda não interrompe o script |

## Boas práticas

| Boa prática | Efeito |
|---|---|
| Escrever `> arquivo 2>&1`, nunca o inverso | Saída normal e erros vão ambos para o arquivo |
| Gravar o resultado em um arquivo diferente do lido | O original fica intacto durante a leitura |
| Colocar `<` no comando que deve ler o arquivo | Ele recebe os dados, não o texto de outro comando |
| Preferir um `if` explícito a `&& ... \|\| ...` | A lógica importante se comporta como previsto |
| Pedir um buffer por linha (`stdbuf -oL`, `setvbuf`) | Uma saída lida ao vivo permanece em ordem |

## O que reter

| Noção | O que reter |
|---|---|
| `>`, `>>`, `<`, `2>` | Ligam os fluxos `stdin`, `stdout` e `stderr` a arquivos |
| `\|` | Conecta a saída de um comando à entrada do seguinte |
| `;`, `&&`, `\|\|` | Encadeiam comandos, sem condição ou conforme o código de saída |
| `2>&1` | Funde `stderr` em `stdout` |
| `/dev/null` | Ignora uma saída |
| `tee` | Exibe e salva ao mesmo tempo |
