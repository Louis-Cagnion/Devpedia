---
order: 10
---

# Processamento de texto (grep, sed, awk...)

Boa parte do poder do [terminal Unix](/?c=shells&s=bash&p=scripts-et-shebang) vem de um punhado de ferramentas especializadas em processamento de texto, projetadas para serem combinadas entre si via [pipes](/?c=shells&s=bash&p=redirections-et-pipes). Este capítulo apresenta as mais usadas no dia a dia.

## `grep`: buscar texto

```bash
# exibe as linhas que contêm "erro"
grep "erro" arquivo.log
# insensível a maiúsculas (-i): maiúsculas e minúsculas se confundem
grep -i "erro" arquivo.log
# inverte: exibe as linhas que NÃO contêm "erro"
grep -v "erro" arquivo.log
# busca recursiva: a pasta "." (a atual) e todas as suas subpastas
grep -r "TODO" .
# exibe também o número da linha
grep -n "erro" arquivo.log
# conta o número de linhas correspondentes, sem exibi-las
grep -c "erro" arquivo.log
# -E ativa as regex estendidas (ver mais abaixo)
grep -E "erro|warning" arquivo.log
# exibe apenas os NOMES dos arquivos que contêm o padrão
grep -l "TODO" *.md
# não exibe nada: serve apenas para testar a presença (ver mais abaixo)
grep -q "TODO" *.md
```

Como muitas ferramentas Unix, essas flags são iniciais de palavras em inglês em vez de letras arbitrárias: `-i` = *ignore case*, `-v` = *invert*, `-r` = *recursive*, `-n` = *line number*, `-c` = *count*, `-E` = *extended (regex)*, `-l` = *files with matches (list)*, `-q` = *quiet*. Uma **regex** (*regular expression*, expressão regular) é um padrão que descreve uma família de textos (ver [A regex](/?c=langages&s=domain-specific-languages-dsl&p=regex)). Uma vez conhecidas essas palavras, lembrar a flag se torna natural: esse princípio se repete na maioria dos comandos deste capítulo e do seguinte.

As flags se combinam, às vezes com interações a conhecer: `grep -rln "padrao" *.md` acumula recursivo + lista de arquivos + número de linha, mas `-l` **prevalece sobre `-n`** (não é possível exibir um número de linha quando só se exibem nomes de arquivo). A flag ignorada não provoca nenhum aviso.

### Buscar vários padrões: `\|` ou `-E`

`grep` usa por padrão as regex **básicas** (BRE, *Basic Regular Expressions*), nas quais a alternância (o "ou" entre dois padrões) precisa ser escapada, ou seja, precedida de um `\`. Com `-E`, que ativa as regex **estendidas** (ERE, *Extended Regular Expressions*), ela se escreve sem `\`:

```bash
grep "erro\|warning" arquivo.log     # BRE: a alternância se escreve \|
grep -E "erro|warning" arquivo.log   # ERE: mais legível, a preferir
```

Um `|` não escapado sem `-E` é buscado **literalmente**: `grep "a|b"` busca a string `a|b`, e portanto não encontra nada na maioria das vezes, sem erro nem aviso. É uma armadilha clássica.

### O código de retorno de `grep`

`grep` não serve só para exibir: seu **código de saída** responde à pergunta "você encontrou algo?".

| Código | Significado |
|---|---|
| `0` | pelo menos uma correspondência encontrada |
| `1` | nenhuma correspondência (isso **não** é um erro) |
| `2` | um erro de verdade (arquivo ilegível, padrão inválido) |

Um script pode, assim, decidir o que fazer a partir desse resultado.

É isso que permite encadeá-lo com `&&` ou `||` (veja [Redirecionamentos e pipes](/?c=shells&s=bash&p=redirections-et-pipes)):

```bash
grep -rl "padrao" *.md || echo "ausente"  # mensagem de reserva se nada é encontrado
grep -q "padrao" f.txt && processar f.txt # só processa o arquivo se ele contém o padrão
```

Com `-q`, `grep` para na primeira correspondência e não exibe nada: é a forma a privilegiar quando só o resultado do teste importa, principalmente em arquivos grandes.

> Esse código de retorno `1` explica um comportamento confuso sob `set -e`: um `grep` que não encontra nada faz um script inteiro falhar. A solução costumeira é `grep padrao arquivo || true`.

> **`grep` vs `pgrep`**: apesar do nome parecido, são dois comandos independentes que não buscam na mesma coisa. `grep` busca um padrão em **texto** (arquivo, saída de um comando...). `pgrep` (*process grep*, veja [O gerenciamento de processos](/?c=shells&s=bash&p=gestion-des-processus)) busca um padrão na **lista dos processos em execução** e retorna PIDs, não linhas de texto: `ps aux | grep padrao` e `pgrep padrao` respondem aliás quase à mesma pergunta, por dois caminhos diferentes.

## `sed`: buscar e substituir

`sed` (*stream editor*, editor de fluxo) lê o texto **uma linha por vez** e aplica a cada uma um ou mais comandos de edição, sem carregar o arquivo inteiro na memória. Por padrão, ele não modifica nada no disco: exibe o resultado na [saída padrão](/?c=langages&s=bash&p=redirections-et-pipes) (a tela, salvo redirecionamento), linha por linha.

Um comando `sed` se decompõe em duas partes: um **endereço** opcional (quais linhas afetar) e um **comando** a aplicar a elas.

```bash
# sem endereço -> o comando se aplica a TODAS as linhas
sed 's/antigo/novo/' arquivo.txt
# endereço "3" -> apenas a linha 3
sed '3s/antigo/novo/' arquivo.txt
# endereço "2,4" -> apenas as linhas 2 a 4
sed '2,4s/antigo/novo/' arquivo.txt
```

### Escolher as linhas por um padrão

Um endereço também pode ser um padrão entre barras: o comando se aplica a cada linha que o contém. Os exemplos a seguir usam este arquivo de teste.

```bash
# printf escreve o texto (\n: quebra de linha), e > o grava em config.txt
printf 'port=80\n# ajustes\nreport=sim\nhost=web # servidor\nPort=9\n' > config.txt
```

O comando `p` (*print*) exibe uma linha e `d` (*delete*) a retira da saída; `-n` suprime a exibição automática (detalhes mais abaixo).

```bash
sed -n '/port/p' config.txt    # port=80 e report=sim: "port" está em "report"
sed '/#/d' config.txt          # retira "# ajustes" e também "host=web # servidor"
sed '/^#/d' config.txt         # ^ = início de linha: retira somente "# ajustes"
sed -n '/ausente/p' config.txt # nenhuma saída, nenhum erro, código de retorno 0
```

| Endereço | Linhas afetadas |
|---|---|
| (nenhum) | todas |
| `3` | a linha 3 |
| `2,4` | as linhas 2 a 4 |
| `$` | a última linha |
| `/port/` | as que contêm `port`, em qualquer lugar da linha |
| `/^#/` | as que começam por `#` |

O padrão é uma [regex](/?c=langages&s=domain-specific-languages-dsl&p=regex) e `^` uma [âncora](/?c=langages&s=domain-specific-languages-dsl&p=regex#as-ancoras) (marca de posição, aqui o início da linha). Maiúsculas importam: `/port/` não pega `Port=9`. Um padrão sem correspondência não provoca mensagem nem falha: o `sed` devolve o [código de retorno](/?c=langages&s=bash&p=traitement-de-texte#o-codigo-de-retorno-de-grep) `0`.

### Substituir: o comando `s`

O comando mais usado é `s/padrao/substituicao/` (`s` de *substitute*): ele procura `padrao` e o substitui por `substituicao`. Por padrão, só a **primeira** ocorrência de cada linha muda; a flag `g` (*global*) trata também as seguintes.

```bash
sed 's/antigo/novo/' arquivo.txt      # substitui a 1ª ocorrência por linha
# 'g' (global): substitui TODAS as ocorrências de cada linha
sed 's/antigo/novo/g' arquivo.txt
# -i: modifica o arquivo diretamente (in place), sem exibir nada
sed -i 's/antigo/novo/g' arquivo.txt
```

`-i` sobrescreve o arquivo sem volta. Colado a um sufixo, como `-i.bak`, ele antes guarda uma cópia do original sob o nome do arquivo seguido desse sufixo (`.bak` de *backup*).

```bash
printf 'port=80\n' > servidor.conf     # arquivo de teste de uma linha
sed -i.bak 's/80/8080/' servidor.conf  # servidor.conf é modificado
cat servidor.conf                      # port=8080
cat servidor.conf.bak                  # port=80: o original
```

| Escrita | Efeito |
|---|---|
| `sed 's/a/b/' f` | exibe o resultado, `f` fica intacto |
| `sed -i 's/a/b/' f` | modifica `f`, sem cópia |
| `sed -i.bak 's/a/b/' f` | copia `f` para `f.bak` e depois modifica `f` |
| `sed -i .bak 's/a/b/' f` (com um espaço) | erro com o GNU `sed` (o `sed` comum no Linux): `.bak` é lido como o comando |

Uma segunda execução com `-i.bak` substitui a cópia: `servidor.conf.bak` contém então a versão já modificada, e o original se perde.

### Outro separador quando o texto contém `/`

O caractere colocado depois de `s` serve de separador: `#` evita escapar cada `/` de um caminho com um `\` (barra invertida, que tira do caractere seguinte o papel especial).

```bash
# com /, cada barra do caminho precisa ser escapada
echo /usr/bin/env | sed 's/\/usr\/bin/\/bin/'   # /bin/env
# com #, o caminho se escreve tal e qual
echo /usr/bin/env | sed 's#/usr/bin#/bin#'      # /bin/env
# em um endereço, o primeiro separador é anunciado por \
echo /usr/bin/env | sed -n '\#/usr/#p'          # /usr/bin/env
```

O separador escolhido deve estar ausente do texto, ou ser escapado: para um texto que contenha `#`, use por exemplo `,`.

### Exibir ou remover: `p` e `d`

`-n` e `p` funcionam em par para exibir apenas certas linhas. `d` faz o contrário: retira linhas da saída (o arquivo fica intacto sem `-i`).

```bash
printf 'um\ndois\ntres\n' > linhas.txt   # arquivo de teste de três linhas
sed -n '2p' linhas.txt                   # dois
sed '2d' linhas.txt                      # um, tres
sed '2p' linhas.txt                      # um, dois, dois, tres
sed -n '2d' linhas.txt                   # nada
```

| Comando | Sem `-n` | Com `-n` |
|---|---|---|
| `2p` | a linha 2 sai duas vezes | só a linha 2 |
| `2d` | tudo menos a linha 2 | nada |

> **Nota:** `sed '2,4p'` (sem `-n`) exibe cada linha uma vez (comportamento padrão), e as linhas 2 a 4 uma segunda vez por causa do `p`.

### Acrescentar, inserir, substituir uma linha: `a`, `i`, `c`

| Comando | Efeito na linha visada |
|---|---|
| `a` (*append*) | acrescenta o texto **depois** dela |
| `i` (*insert*) | insere o texto **antes** dela |
| `c` (*change*) | **substitui** a linha pelo texto |

```bash
sed '2a texto' linhas.txt  # um, dois, texto, tres
sed '2i texto' linhas.txt  # um, texto, dois, tres
sed '2c texto' linhas.txt  # um, texto, tres
sed '1a texto' linhas.txt  # um, texto, dois, tres: mesma saída que 2i
```

`1a` e `2i` dão aqui o mesmo resultado, mas `a` não pode colocar nada antes da primeira linha, nem `i` nada depois da última. Em um intervalo, `c` substitui o conjunto por um único texto: `sed '1,2c texto'` exibe `texto` e depois `tres`.

A escrita em uma linha é própria do GNU `sed`. A norma [POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/sed.html), comum aos sistemas do tipo Unix, pede `a\`, uma quebra de linha e depois o texto (o mesmo para `i` e `c`).

```bash
# a\ e depois o texto na linha seguinte, dentro das mesmas aspas
sed '2a\
texto' linhas.txt
```

### Reaproveitar o texto encontrado e os grupos

Na substituição, `&` designa todo o texto encontrado pelo padrão; `\&` escreve o próprio caractere `&`.

```bash
sed 's/port/[&]/' config.txt   # port=80 vira [port]=80
sed 's/port/[\&]/' config.txt  # port=80 vira [&]=80
```

Um [grupo](/?c=langages&s=domain-specific-languages-dsl&p=regex#os-grupos) é uma parte do padrão entre parênteses, que a substituição retoma pelo número: `\1` para a primeira, `\2` para a segunda.

```bash
# arquivo de teste: um nome de fruta, dois-pontos, uma quantidade
printf 'macas:3 peras:5\nmacas:12\n' > frutas.txt
# [0-9]*: uma sequência de algarismos; -E: os parênteses formam grupos
sed -E 's/(macas):([0-9]*)/\2 \1/' frutas.txt
# 3 macas peras:5
# 12 macas
```

O `:` faz parte do padrão, mas não da substituição: ele desaparece. Sem `g`, `peras:5` não muda, e esse padrão só visa `macas`.

| Escrita | Resultado |
|---|---|
| `sed -E 's/(macas):([0-9]*)/\2 \1/'` | grupos anotados com `( )` |
| `sed 's/\(macas\):\([0-9]*\)/\2 \1/'` | sem `-E`, grupos anotados com `\( \)`: mesmo resultado |
| `sed 's/(macas):([0-9]*)/\2 \1/'` | `(` é um caractere comum, nenhum grupo: erro `referência inválida \2`, código 1 |
| `sed -E 's/(macas)/\U\1/'` | `\U` (GNU `sed`) põe em maiúsculas o que vem depois: `MACAS:3 peras:5` |

### Proteger o padrão do shell

O [shell](/?c=langages&s=bash&p=architecture-dun-shell) (o programa que lê a linha de comando) processa a linha antes de executar o `sed`. Sem aspas, um `*` pode ser tomado por um [curinga](/?c=langages&s=bash&p=expansion-et-jokers) de nomes de arquivos: o [Zsh](/?c=langages&s=zsh&p=zsh), outro shell, recusa então `sed s/a*b/x/ arquivo.txt` com `no matches found`.

Aspas **simples** servem para um padrão fixo. Aspas **duplas** permitem inserir nele uma [variável](/?c=langages&s=bash&p=variables), cujo valor é então lido como um pedaço do comando `sed`.

```bash
x=port                     # variável que contém o padrão procurado
sed -n "/$x/p" config.txt  # aspas duplas: procura port
sed -n '/$x/p' config.txt  # aspas simples: procura os dois caracteres $x
```

Em uma regex básica, `$` só é a âncora de fim de linha no fim do padrão: colocado no início, como em `$x`, é um caractere comum.

| Valor de `x` | Comando | Resultado |
|---|---|---|
| vazio | `sed "s/$x/N/"` | erro `nenhuma expressão regular anterior` |
| `/tmp` | `sed "s/$x/N/"` | erro `opção desconhecida para 's'`: as `/` quebram o comando |
| `1.5` | `sed -n "/$x/p"` | encontra também `105`: `.` vale por qualquer caractere |

Mudar de separador resolve o caso das `/` (`s#$x#N#`), não o dos outros caracteres especiais. Um valor fixo se protege escapando-o (`1\.5`).

### `sed` ou `grep`?

`sed -n '/padrao/p'` exibe as mesmas linhas que `grep 'padrao'`, de forma mais longa.

| Necessidade | Ferramenta |
|---|---|
| Encontrar as linhas que contêm um padrão | `grep` |
| Saber pelo código de retorno se um padrão está presente | `grep -q` (o `sed` devolve 0 mesmo sem correspondência) |
| Designar uma linha pelo número | `sed` |
| Transformar o texto | `sed` |

## `awk`: processar texto em colunas

`awk` divide automaticamente cada linha em campos (`$1`, `$2`...), separados por padrão por espaços ou tabulações (o caractere da tecla Tab):

```bash
echo "Joao Silva 25" | awk '{ print $1 }'      # Joao -> primeiro campo
echo "Joao Silva 25" | awk '{ print $3, $1 }'  # 25 Joao

# -F ',': separa os campos nas vírgulas (CSV: uma tabela escrita em texto)
awk -F ',' '{ print $2 }' dados.csv
```

`$0` designa a linha inteira, `$NF` o **último** campo da linha (`NF` = *Number of Fields*):

```bash
awk '{ print $NF }' arquivo.txt   # exibe a última palavra de cada linha
```


## `cut`: extrair colunas de forma simples

Mais limitado que o `awk`, mas suficiente para casos simples:

```bash
cut -d ',' -f 2 dados.csv    # -d: separador, -f: número do campo a extrair
cut -c 1-5 arquivo.txt       # extrai os caracteres 1 a 5 de cada linha
```

## `sort` e `uniq`: ordenar e deduplicar

```bash
sort arquivo.txt            # ordenação alfabetica
# ordenação numérica (indispensável para números, senão ordena como texto)
sort -n numeros.txt
sort -r arquivo.txt         # ordenação decrescente
sort arquivo.txt | uniq     # remove as linhas duplicadas CONSECUTIVAS apenas
sort arquivo.txt | uniq -c  # conta as ocorrências de cada linha
```

> **Nota:** `uniq` só detecta duplicatas **adjacentes**: por isso quase sempre se combina com `sort` antes, que agrupa as linhas idênticas juntas.

## `wc`: contar

```bash
wc -l arquivo.txt  # número de linhas
wc -w arquivo.txt  # número de palavras
wc -c arquivo.txt  # número de bytes
```

## Números decimais e locale: a armadilha da vírgula

O **locale** (configuração regional) é o ajuste de idioma e região da sessão: a variável `LC_ALL` o define para tudo, `LC_NUMERIC` só para os números (`LC_ALL`, se definida, prevalece sobre `LC_NUMERIC`). Com um locale francês (`fr_FR.UTF-8`), o separador decimal é a **vírgula**. As ferramentas que respeitam o locale passam então a escrever `3,14` e não aceitam mais `3.14`; o mesmo script dá um resultado diferente conforme a máquina.

| Comando | `LC_ALL=C` | `LC_ALL=fr_FR.UTF-8` |
|---|---|---|
| `printf '%.2f\n' 3.14159` (`printf` do Bash) | `3.14` | erro `invalid number`, depois mostra `3,00` |
| `printf '%.2f\n' 3,14159` | erro `invalid number`, depois `3.00` | `3,14` |
| `awk --use-lc-numeric 'BEGIN{printf "%.2f\n", 3.14159}'` (`gawk`) | `3.14` | `3,14` |
| `awk --use-lc-numeric '{print $2 + 1}' <<< 'a 3.5'` | `4.5` | `4` (lê `3`, ignora `.5`, sem erro) |

Medido com Bash 5 e `gawk` 5.4. O `gawk` (o `awk` do projeto GNU) ignora o locale por padrão (escreve `3.14` mesmo em `fr_FR`): a opção `--use-lc-numeric` o faz respeitá-lo. Outras versões do `awk` o respeitam sem opção: confira na sua.

Consequência: um valor escrito com vírgula em um arquivo (`0,500`) é recusado ou truncado por qualquer leitor que espere um ponto (JSON, um formato de texto para troca de dados; CSV anglo-saxão; `strtod`, a função C que lê um número, no locale `C`, o locale neutro padrão), e um cálculo sobre um número com ponto pode parar no ponto sem nenhuma mensagem.

```bash
# fixa o locale só para este comando: números escritos e lidos com ponto
LC_ALL=C awk '{ s += $2 } END { printf "%.2f\n", s }' medicoes.txt
```

> **Armadilha:** exportar `LC_NUMERIC=C` não adianta se `LC_ALL` estiver definida acima (medido: `LC_NUMERIC=C LC_ALL=fr_FR.UTF-8 printf '%.2f\n' 3.14159` continua falhando). **Boa prática:** em todo script que produza ou leia números para outro programa, colocar `LC_ALL=C` na frente do comando em causa em vez de depender do locale da máquina.

## Combinar essas ferramentas

`access.log` é aqui o log de um servidor web: uma linha por requisição recebida, começando pelo endereço IP (o número da máquina que pede); `404` indica uma página não encontrada.

```bash
grep "404" access.log | awk '{ print $1 }' | sort | uniq -c | sort -rn
# 1) mantém as linhas de erro 404
# 2) extrai o endereço IP (1o campo)
# 3) ordena para agrupar os IPs idênticos
# 4) conta as ocorrências de cada IP
# 5) ordena por número de ocorrências decrescente -> os IPs mais frequentes primeiro
```

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Um `\|` sem barra invertida nem `-E` no `grep` | É buscado literalmente, sem erro nem aviso |
| `uniq` sem `sort` antes | Só as duplicatas adjacentes são detectadas |
| `grep -rln` | `-l` prevalece sobre `-n`, sem aviso |
| `grep` sem resultado sob `set -e` | Código 1: o script para |
| Um número decimal com locale francês | Valor recusado ou truncado (`awk`, `printf`) |
| `/port/` no `sed` | Pega também `report` |
| `sed -i` com um comando errado | O arquivo é sobrescrito; `sed -ni '2p' f` deixa nele só a linha 2 |
| `-i.bak` executado duas vezes | A cópia do original é substituída |
| Uma variável em um padrão do `sed` | Vazia ou com `/`: erro; com `.`: outras linhas são pegas |
| Um padrão do `sed` sem aspas | O shell pode interpretá-lo antes do `sed` |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Combinar `sort` antes de `uniq` | As linhas idênticas ficam adjacentes |
| Usar `grep -q` quando só importa o resultado do teste (encontrado ou não) | Nada a exibir, parada na primeira correspondência |
| Executar o `sed` sem `-i` primeiro e depois com `-i.bak` | O resultado é revisado e o original conservado |
| Cercar o padrão com aspas simples | O shell não o modifica |
| Fixar `LC_ALL=C` para números destinados a um programa | O resultado deixa de depender da máquina |

## O que reter

| Ferramenta | O que reter |
|---|---|
| Conjunto | `grep` busca, `sed` substitui, `awk` processa por colunas: feitos para se combinar via pipes em vez de usados isoladamente |
| `grep` | `-i`, `-v`, `-r`, `-E`; o código de retorno diz se encontrou |
| `sed` | Um endereço (número ou `/padrao/`) e depois um comando: `s/.../.../`, `p`, `d`, `a`, `i`, `c` |
| `awk` | `awk '{ print $1 }'`: um campo por `$1`, `$2`... |
| `cut` | Extrai campos ou caracteres |
| `sort`, `uniq` | Ordenam e deduplicam |
| `wc` | Conta linhas, palavras e bytes |
