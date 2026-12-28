---
order: 14
---

# Ler os resultados de uma grande suíte de testes

Uma **suíte de testes** é um conjunto de pequenos programas que verificam se um software faz o que deve (veja os [testes unitários](/?c=tests&p=tests-unitaires) para a forma mais simples). Em um projeto antigo, ela tem milhares, até centenas de milhares de verificações, e quase nunca termina sem uma falha. A pergunta já não é "tudo passa?", mas "as falhas que estou vendo são preocupantes?".

Os exemplos vêm de dois softwares construídos a partir do código-fonte seguindo o [Linux From Scratch](https://www.linuxfromscratch.org/) (LFS, um livro que ensina a fabricar um sistema Linux peça por peça):

| Software | Função | Execução da suíte |
|---|---|---|
| **Glibc** | a [biblioteca C](/?c=infrastructure-devops&s=systemes-d-exploitation&p=chaine-d-outils-et-paquets), as funções básicas que quase todos os programas usam | `make check` |
| **GCC** | um [compilador](/?c=langages&s=c&p=compilation), que traduz código-fonte em programa | `make -k check` |

O [`make`](/?c=langages&s=c&p=makefiles) executa os comandos descritos pelo projeto, e `check` é o nome dado aqui à tarefa "testar". A opção `-k` (*keep going*) pede que continue depois de um erro em vez de parar no primeiro. Esses comandos são executados na **pasta de construção**, aquela onde o software foi compilado.

## Os status de um teste

Cada verificação recebe um **status**, uma palavra em maiúsculas.

| Status | Significado | Preocupante? |
|---|---|---|
| `PASS` | passou | não |
| `FAIL` | falhou quando devia passar | examinar |
| `XFAIL` | falha **esperada**: um defeito já conhecido, anunciado pelos autores | não |
| `XPASS` | passou quando se esperava uma falha | não, mas surpreendente |
| `UNSUPPORTED` | teste não aplicável a esta máquina (hardware ausente, memória insuficiente...) | em geral não |
| `UNRESOLVED` | impossível concluir, um humano precisa olhar | examinar |
| `ERROR` | o próprio banco de testes encontrou um erro | examinar |

Um **banco de testes** (*test harness*) é o programa que executa os testes um a um, atribui os status e os conta.

### `FAIL` contra `ERROR`

| | `FAIL` | `ERROR` |
|---|---|---|
| O que falhou? | o software testado dá um resultado errado | o banco não conseguiu ler ou executar um teste |
| Contado no resumo? | sim (`unexpected failures` no GCC) | não |
| Quem está em causa? | o software, o teste ou a máquina | o arquivo de teste ou o banco |

O ponto a reter: um resumo sem nenhuma falha pode esconder `ERROR`. É preciso procurá-los à parte.

## DejaGnu, o banco de testes do GCC

A suíte do GCC é escrita com o [DejaGnu](https://www.gnu.org/software/dejagnu/), um banco de testes comandado por arquivos escritos em [Tcl](https://www.tcl-lang.org/) (uma linguagem de script). Um pequeno ensaio basta para ver surgir todos os status.

```text
demo/                        a pasta de teste
└── testsuite/               os testes
    └── demo.test/           o nome antes do ponto é o da ferramenta testada (demo)
        └── exemplo.exp      um arquivo de teste (extensão .exp)
```

```tcl
pass "adição"                          ;# o teste passou
fail "subtração"                       ;# o teste falhou
setup_xfail "*-*-*"                    ;# o próximo teste deve falhar, em qualquer máquina
fail "divisão por zero"                ;# ele falha: é o previsto
setup_xfail "*-*-*"                    ;# o mesmo anúncio para o teste seguinte
pass "bug antigo"                      ;# ele passa quando se esperava uma falha
unsupported "placa gráfica ausente"    ;# nada a testar nesta máquina
unresolved "resposta ilegível"         ;# impossível concluir
error "diretiva ilegível"              ;# erro no próprio arquivo de teste
```

`runtest` é o comando do DejaGnu. `--tool demo` designa o que se testa.

```bash
cd demo                # entrar na pasta de teste
runtest --tool demo    # executa os testes; grava demo.sum e demo.log
```

O arquivo `demo.sum` (*summary*, resumo) dá uma linha por resultado. Eis suas linhas de status, sem o detalhe do erro Tcl nem as linhas `ERROR` repetidas no fim do arquivo:

```text
PASS: adição
FAIL: subtração
XFAIL: divisão por zero
XPASS: bug antigo
UNSUPPORTED: placa gráfica ausente
UNRESOLVED: resposta ilegível
ERROR: tcl error sourcing ./testsuite/demo.test/exemplo.exp.
ERROR: tcl error code NONE
ERROR: diretiva ilegível
UNRESOLVED: testcase './testsuite/demo.test/exemplo.exp' aborted due to Tcl error

		=== demo Summary ===

# of expected passes		1
# of unexpected failures	1
# of unexpected successes	1
# of expected failures		1
# of unresolved testcases	2
# of unsupported tests		1
```

| Contador do resumo | Status contado |
|---|---|
| `expected passes` | `PASS` |
| `unexpected failures` | `FAIL` |
| `unexpected successes` | `XPASS` |
| `expected failures` | `XFAIL` |
| `unresolved testcases` | `UNRESOLVED` |
| `unsupported tests` | `UNSUPPORTED` |
| nenhum | `ERROR` |

O erro também interrompeu a leitura do arquivo, daí o segundo `UNRESOLVED`.

### As diretivas nos arquivos do GCC

No GCC, um arquivo de teste muitas vezes é um programa C cujos comentários contêm **diretivas**, instruções lidas pelo banco.

```c
/* { dg-do compile } */                        // instrução: compilar sem executar
/* { dg-options "-O2" } */                     // com a otimização -O2
int dobrar(int x) { return x * 2; }            // a função a compilar
/* { dg-final { scan-assembler-not "imul" } } */  // passa se "imul" estiver ausente
```

O **assembly** é a forma legível das instruções do processador, que o compilador produz antes do programa final. `imul` é uma instrução de multiplicação: este teste verifica se o compilador achou algo mais simples para dobrar um número.

| Diretiva | Função |
|---|---|
| `dg-do` | diz até onde ir: `preprocess`, `compile`, `run`... |
| `dg-options` | acrescenta opções ao compilador |
| `dg-final` | verifica algo depois de feita a compilação |
| `scan-assembler` | (em `dg-final`) o assembly produzido deve conter esse padrão |

A [lista das diretivas](https://gcc.gnu.org/onlinedocs/gccint/Directives.html) está na documentação interna do GCC. Uma diretiva que o banco não sabe avaliar dá um `ERROR`. Exemplo real, encurtado pelas reticências: `syntax error for " dg-do-if ... sse2_runtime ... sse4_runtime "`.

## Ler um resumo

O **resumo** é o bloco de contadores exibido no fim.

### Glibc

```text
=== Summary of results ===
   4 FAIL
6452 PASS
 632 UNSUPPORTED
  16 XFAIL
   4 XPASS
```

`make check` termina em erro assim que um teste tem outro status que não `PASS`, `XPASS`, `XFAIL` ou `UNSUPPORTED`: aqui, os 4 `FAIL` bastam. Um erro no fim do comando (um [código de saída](/?c=langages&s=c&p=exit-et-codes-de-retour) diferente de 0) não diz portanto se o problema é grave.

Logo antes dos contadores, a Glibc exibe as linhas que não são nem `PASS` nem `XFAIL`, mas os poucos `FAIL` ficam afogados entre as centenas de `UNSUPPORTED`. A lista completa está no arquivo `tests.sum` da pasta de construção. O comando [`grep`](/?c=langages&s=bash&p=traitement-de-texte) exibe só as linhas que correspondem a um **padrão** (um modelo de texto procurado).

```bash
# ^ = início de linha, (a|b) = a ou b : mantém só os status a examinar
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED)" tests.sum
```

A saída de cada teste, o que ele escreveu enquanto rodava, é guardada em um arquivo `.out` com seu nome, por exemplo `io/tst-lchmod.out`.

### GCC

O GCC testa vários **componentes** (o compilador C, o de C++, bibliotecas...) e exibe um resumo para cada um. O script `test_summary`, fornecido com o código-fonte, os reúne. O sinal `|` envia a saída de um comando para o seguinte (veja os [redirecionamentos e pipes](/?c=langages&s=bash&p=redirections-et-pipes)).

```bash
# -A7 : exibe cada linha que contém "Summ" e as 7 linhas seguintes
../contrib/test_summary | grep -A7 Summ

# a lista detalhada de um componente, aqui o compilador C
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED)" gcc/testsuite/gcc/gcc.sum
```

## Um teste que ultrapassa o tempo limite

Um teste travado não deve travar toda a suíte: o banco o interrompe depois de um **tempo limite**. Na Glibc, ele é de 20 segundos por padrão (alguns testes definem o seu), multiplicado pela [variável de ambiente](/?c=langages&s=bash&p=variables-denvironnement) `TIMEOUTFACTOR` (um ajuste com nome, passado ao programa executado). O valor é um número inteiro.

O arquivo `.out` do teste contém então:

```text
Timed out: killed the child process
```

Ele é seguido de dois **carimbos de tempo** (datas com precisão de segundos ou melhor):

| Linha do `.out` | O que ela data |
|---|---|
| `Termination time` | o momento em que o banco interrompeu o teste |
| `Last write to standard output` | a última vez que o teste escreveu algo |

Se o teste não escreveu nada desde a partida, a diferença entre os dois vale aproximadamente o tempo limite. Exemplo observado: 14:27:58 e depois 14:28:18, ou seja, 20 segundos.

Uma máquina lenta, carregada ou [virtual](/?c=infrastructure-devops&s=administration-systeme&p=virtualisation-et-choix-dos) (um computador simulado por outro) pode ultrapassar o limite sem que o software tenha o menor defeito. Executa-se de novo só esse teste, com um limite maior.

```bash
# a partir da pasta de construção
# $(...) é substituído pela saída do find : todos os arquivos .out sob esta pasta
# \* passa o asterisco ao find sem que o shell (o programa que lê os comandos) o substitua
grep "Timed out" $(find -name \*.out)

# executa de novo um único teste, com um limite dez vezes maior
TIMEOUTFACTOR=10 make test t=stdlib/test-bz22786
```

```text
um teste está em FAIL
  │
  v
ler seu arquivo .out: ele contém "Timed out"?
  │
  ├── não ──> procurar a causa (mensagem de erro do .out)
  │
  └── sim ──> executar de novo com um TIMEOUTFACTOR maior
                │
                ├── PASS ──> máquina lenta demais para o limite
                │
                └── FAIL ──> procurar a causa
```

O teste `stdlib/test-bz22786`, que constrói um caminho de mais de 2 GiB (cerca de 2 bilhões de octetos), é um exemplo de teste longo.

## Comparar com logs de referência

Um número de falhas não quer dizer nada sozinho. É preciso um ponto de comparação: um **log de referência**, o registro da mesma suíte executada por alguém cuja construção é considerada boa.

| Fonte | Conteúdo |
|---|---|
| O livro LFS | os [logs de suas próprias construções](https://www.linuxfromscratch.org/lfs/build-logs/12.4/), em duas máquinas nomeadas pelo processador (Ultra5-125H e i7-14700K), em uma subpasta `test-logs/` |
| O projeto GCC | os resultados enviados à lista de discussão [gcc-testresults](https://gcc.gnu.org/ml/gcc-testresults/) (e-mails públicos, recebidos por todos os inscritos), como aconselha sua [página sobre os testes](https://gcc.gnu.org/install/test.html) |

### Glibc: os totais

Estes números vêm da Glibc 2.42, construída conforme o livro LFS 12.4: uma construção em uma máquina virtual, e os dois logs do livro.

| Status | Máquina virtual | i7-14700K | Ultra5-125H |
|---|---|---|---|
| `PASS` | 6452 | 6563 | 6564 |
| `UNSUPPORTED` | 632 | 521 | 521 |
| `XFAIL` | 16 | 16 | 16 |
| `XPASS` | 4 | 4 | 4 |
| `FAIL` | 4 | 4 | 3 |
| **Total** | 7108 | 7108 | 7108 |

O total é o mesmo em todo lugar. A máquina virtual tem cerca de cem `PASS` a menos e outros tantos `UNSUPPORTED` a mais. Os logs de referência também contêm `FAIL`: o livro considera normais algumas falhas que dependem da máquina e [cita as mais comuns](https://www.linuxfromscratch.org/lfs/view/12.4/chapter08/glibc.html).

### GCC: as listas, não só os totais

Para o GCC 15.2.0, o bloco do compilador C dá isto.

| Contador | Máquina virtual | As duas referências |
|---|---|---|
| `expected passes` | 211 195 | 211 470 |
| `unexpected failures` | 6 | 4 |
| `expected failures` | 1476 | 1476 |

Seis contra quatro: só os nomes permitem saber quais são novos.

| O que se encontra | Máquina virtual | Referências | Conclusão |
|---|---|---|---|
| 4 falhas em `pr90579.c` | sim | sim | conhecidas, anunciadas pelo livro |
| 2 falhas em `vect-pr114375.c` | sim | não | próprias desta máquina |
| 16 linhas `ERROR`, em 4 arquivos | sim | não | próprias desta máquina |

A [regra do livro](https://www.linuxfromscratch.org/lfs/view/12.4/chapter08/gcc.html): algumas falhas inesperadas às vezes são inevitáveis, certas dependem do hardware, e enquanto os resultados não forem muito diferentes dos dos logs, pode-se continuar.

### Comparar as listas automaticamente

| Comando | Função aqui |
|---|---|
| [`curl`](https://curl.se/docs/manpage.html) | baixa um arquivo de um endereço web |
| `tr -d '\\'` | remove todas as barras invertidas `\` |
| `sort -u` | ordena as linhas e remove as duplicatas |
| `comm -23 a b` | exibe as linhas presentes em `a` mas não em `b` (arquivos ordenados) |

O `tr` evita uma armadilha: um log pode escrever o mesmo teste duas vezes, com um número diferente de barras `\` (nas duas referências, 8 linhas `FAIL` para 4 falhas). Sem essa limpeza, `sort -u` as conta como linhas diferentes.

```bash
# endereço do log do GCC de uma das duas máquinas do livro
base=https://www.linuxfromscratch.org/lfs/build-logs/12.4/i7-14700K/test-logs
# baixa esse log com o nome referencia.log
# -f : falha se o servidor responder com um erro ; -sS : exibe só os erros
# -L : segue os redirecionamentos para outro endereço ; -o : nome do arquivo gravado
curl -fsSL -o referencia.log "$base/827-gcc-15.2.0"

# os status a examinar na sua máquina, sem \ e sem duplicatas
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED):" gcc/testsuite/gcc/gcc.sum |
  tr -d '\\' | sort -u > minhas-falhas.txt
# os mesmos na referência (-a : trata o log como texto)
grep -aE "^(FAIL|XPASS|ERROR|UNRESOLVED):" referencia.log |
  tr -d '\\' | sort -u > falhas-referencia.txt

# o que só acontece comigo
comm -23 minhas-falhas.txt falhas-referencia.txt
```

Uma lista vazia significa que todas as suas falhas também existem na referência. Cada linha exibida é um teste a examinar.

## As armadilhas

| Armadilha | Consequência | Alternativa |
|---|---|---|
| Julgar pelo código de saída do `make check` | trava-se em falhas que a referência também tem | ler o resumo e depois a lista |
| Ler só o resumo | ignora-se quais testes falharam, e os `ERROR` do DejaGnu | procurar nos arquivos `.sum` |
| Comparar só os totais | uma falha nova pode compensar uma falha que sumiu | comparar os nomes dos testes |
| Ignorar um `FAIL` "porque sempre há" | um defeito de verdade passa despercebido | ler a saída e procurar a causa |
| Concluir que há um bug por um "Timed out" | tempo perdido em uma máquina apenas lenta | executar de novo com um limite maior |
| Contar as linhas de um log | um mesmo teste pode figurar duas vezes | remover duplicatas, ou ler o resumo |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Registrar toda a saída em um arquivo (`make -k check 2>&1 \| tee log.txt`: [`2>&1`](/?c=langages&s=bash&p=redirections-et-pipes) guarda também os erros, `tee` exibe e grava) | a suíte pode ser longa, não se executa de novo só para reler uma linha |
| Listar os `FAIL`, `XPASS`, `ERROR` e `UNRESOLVED` | são os únicos a examinar |
| Comparar com uma referência da **mesma versão** do software | os testes mudam de uma versão para outra |
| Executar de novo um só teste, não a suíte inteira | mais rápido e mais legível |
| Anotar a causa de cada falha aceita | a próxima construção se compara em poucos minutos |

## O que reter

| Noção | A reter |
|---|---|
| Status | `FAIL`, `UNRESOLVED` e `ERROR` devem ser examinados; `XFAIL` é previsto, `UNSUPPORTED` não aplicável |
| Resumo | ele conta, os arquivos `.sum` nomeiam os testes, os `.out` (Glibc) dão a saída |
| Tempo limite ultrapassado | executar de novo com `TIMEOUTFACTOR` antes de suspeitar do software |
| Referência | comparar as listas de testes, não só os totais |
| Decisão | falhas conhecidas e pouco numerosas não bloqueiam; uma diferença grande ou inexplicada, sim |
