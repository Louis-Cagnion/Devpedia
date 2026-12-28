---
order: 3
---

# Expansão e coringas avançados

O [globbing](/?c=langages&s=bash&p=expansion-et-jokers) é a substituição, feita pelo shell, de um padrão como `*.txt` pelos nomes de arquivos correspondentes. Os padrões básicos (`*`, `?`, `[abc]`) se escrevem em zsh como no [Bash](/?c=langages&s=bash&p=bash). O zsh vai além, com padrões que filtram por tipo, data ou tamanho.

## Ativar o globbing estendido

```bash
setopt EXTENDED_GLOB   # ativa os operadores de padrão adicionais, incluindo ^
```

Uma **opção** é um ajuste do shell que `setopt` ativa (veja [O sistema de opções](/?c=langages&s=zsh&p=options-du-shell)). Ela não é necessária para todo este capítulo:

| Padrão | Exige `EXTENDED_GLOB`? |
|---|---|
| `**/` (subpastas) | Não |
| Qualificadores entre parênteses, `*(.)` | Não |
| Negação `^` | Sim |

Sem a opção, `^` é um caractere comum: `ls ^*.txt` procura nomes que contenham um `^` de verdade.

## `**/`: busca recursiva em subpastas

Uma busca **recursiva** desce nas subpastas, depois nas subpastas delas, e assim por diante.

```bash
ls **/*.txt
# todos os arquivos .txt, na pasta atual e em qualquer profundidade
```

No [Bash](/?c=langages&s=bash&p=bash), é preciso antes ativar a opção com `shopt -s globstar`; sem ela, `**` se comporta como `*`.

## Negação: excluir um padrão

```bash
setopt EXTENDED_GLOB
ls ^*.txt   # tudo o que não termina em .txt
ls *.^txt   # os nomes com um ponto cujo final não é txt
```

| Nome presente | `^*.txt` | `*.^txt` |
|---|---|---|
| `notas.md` | pego | pego |
| `Makefile` (sem ponto) | pego | ignorado |
| `a.txt` | ignorado | ignorado |

No [Bash](/?c=langages&s=bash&p=bash), o equivalente de `^*.txt` é `!(*.txt)`, depois de `shopt -s extglob`.

## Os qualificadores de glob: filtrar por tipo ou metadado

Entre parênteses depois de um padrão, um **qualificador** filtra os resultados sem passar por um comando separado como o [`find`](/?c=langages&s=bash&p=permissions-et-fichiers). Um **arquivo regular** é um arquivo comum (nem pasta nem link); um **link simbólico** é um atalho que aponta para outro caminho.

```bash
ls *(.)           # apenas os arquivos regulares
ls -d *(/)        # apenas as pastas (-d: o nome delas, não o conteúdo)
ls *(*)           # apenas os arquivos regulares executáveis (programas)
ls *(.om[1])      # o arquivo regular modificado mais recentemente
ls *.log(.m+7)    # arquivos .log modificados há mais de 7 dias
ls *.log(.Lk+100) # arquivos .log com mais de 100 kilobytes
```

| Qualificador | Filtra |
|---|---|
| `.` | Apenas arquivos regulares |
| `/` | Apenas pastas |
| `*` | Arquivos regulares executáveis |
| `@` | Links simbólicos |
| `m-N` / `m+N` | Modificado há menos de / mais de N dias |
| `L-N` / `L+N` | Tamanho menor / maior que N bytes (`Lk`: em kilobytes) |
| `om[N]` | Ordena do mais recente ao mais antigo, mantém o N-ésimo |
| `D` | Inclui os arquivos ocultos |
| `N` | Nenhum resultado: o padrão desaparece, sem erro |

Esses qualificadores substituem o `find` nos casos simples: `find . -type f -mtime -7` se escreve `**/*(.m-7)`. Diferença: o `find` percorre também os arquivos ocultos, o padrão pede além disso `D`, `**/*(.Dm-7)`. Veja a [documentação oficial dos padrões](https://zsh.sourceforge.io/Doc/Release/Expansion.html).

## Os arquivos ocultos: `*` os deixa de lado

Como no [Bash](/?c=langages&s=bash&p=expansion-et-jokers), `*` nunca corresponde a um nome que começa com ponto (arquivo oculto).

| Escrita, para uma pasta `d` contendo `.gitconfig` e `notas` | Nomes obtidos |
|---|---|
| `d/*` | `d/notas` |
| `d/.*` | `d/.gitconfig` |
| `d/*(D)` | `d/.gitconfig` e `d/notas` |
| `d/*` depois de `setopt GLOB_DOTS` (opção válida para todos os padrões) | `d/.gitconfig` e `d/notas` |

Nenhum padrão zsh designa `.` (a própria pasta) nem `..` (a pasta pai).

## Quando nenhum arquivo corresponde

O zsh sinaliza um erro em vez de passar o padrão tal como está, como faz o [Bash](/?c=langages&s=bash&p=bash).

```bash
echo *.zzz      # zsh: no matches found: *.zzz (echo não é executado)
echo *.zzz(N)   # exibe uma linha vazia: o padrão desapareceu
```

Em um [script](/?c=langages&s=bash&p=scripts-et-shebang) zsh, o erro pode interromper toda a execução: é o caso com `echo` ou um laço `for` sobre esse padrão. Com um programa separado como `ls`, só essa linha falha e o script continua.

## Combinar globbing estendido e aspas

Como no [Bash](/?c=langages&s=bash&p=bash), envolver um padrão em aspas desativa sua interpretação (veja [As variáveis](/?c=langages&s=bash&p=variables) para a lógica de aspas simples/duplas):

```bash
echo *(.)    # lista real dos arquivos regulares
echo "*(.)"  # exibe literalmente *(.)
```

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Usar `^` sem `setopt EXTENDED_GLOB` | É lido como um caractere comum: o padrão não encontra o que se espera |
| Confundir `m` (data) e `L` (tamanho) | `*.log(.Lm-7)` filtra os arquivos com menos de 7 megabytes, não com menos de 7 dias |
| Contar com `*` para os arquivos ocultos | Eles ficam de lado, sem mensagem |
| Um padrão sem nenhum resultado em um script | Erro: o comando não é executado, e o script pode parar |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Usar um qualificador (`*(.m-7)`) em vez de um `find` para um filtro simples | Nenhum comando externo a executar |
| Escrever `setopt EXTENDED_GLOB` antes de qualquer padrão com `^` | O padrão deixa de depender do ajuste do usuário |
| Acrescentar `N` quando "nenhum arquivo" é um caso normal | O script continua; prever então uma lista vazia |

## O que reter

| Noção | O que reter |
|---|---|
| Globbing básico | Mesmos padrões do [Bash](/?c=langages&s=bash&p=bash), mas um padrão sem resultado é um erro |
| `**/*.ext` | Busca recursiva, sem opção a ativar |
| `^padrao` | Negação, com `EXTENDED_GLOB` |
| `(.)`, `(/)`, `(*)`, `(m-N)` | Qualificadores: filtrar por tipo, permissão de execução, data |
| `*` e os arquivos ocultos | Ignorados, salvo com `(D)` ou `GLOB_DOTS` |
