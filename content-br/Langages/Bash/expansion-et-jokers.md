---
order: 8
---

# Expansão e coringas (globbing)

Antes de executar um comando, o Bash substitui certos padrões que ele contém por seu valor real: [variáveis](/?c=langages&s=bash&p=variables) (`$nome`), mas também padrões de arquivo (*globbing*) e expansões de chaves. Entender essa etapa (invisível mas sistemática) explica por que alguns comandos se comportam de forma diferente conforme as aspas usadas.

## O globbing: `*`, `?`, `[]`

```bash
ls *.txt             # todos os arquivos que terminam em .txt
# arquivo1.txt, arquivoA.txt... ('?' = exatamente 1 caractere, qualquer um)
ls arquivo?.txt
ls arquivo[123].txt  # arquivo1.txt, arquivo2.txt ou arquivo3.txt apenas
ls arquivo[a-z].txt  # uma única letra minúscula nessa posição
```

| Padrão | Significa |
|---|---|
| `*` | Qualquer sequência de caracteres (inclusive vazia) |
| `?` | Exatamente um caractere, qualquer um |
| `[abc]` | Um único caractere entre `a`, `b` ou `c` |
| `[a-z]` | Um único caractere nessa faixa |
| `[^abc]` | Um único caractere que não é `a`, `b`, nem `c` |

> **Nota:** isso **não** é uma [regex](/?c=domain-specific-languages-dsl&p=regex): o globbing é mais simples, próprio da interpretação dos nomes de arquivo pelo próprio shell, antes mesmo de o comando ser lançado.

## Os arquivos ocultos: o `*` os deixa de lado

Um [arquivo oculto](/?c=langages&s=bash&p=commandes-de-base) tem um nome que começa com um ponto. O curinga `*` **nunca** corresponde a um nome assim: é preciso escrever o ponto no padrão.

```bash
mkdir d                      # cria uma pasta de teste
touch d/.gitconfig d/notas   # cria nela um arquivo oculto e um visível
echo d/*                     # d/notas: o arquivo oculto falta
echo d/.*                    # d/.gitconfig: o ponto está escrito no padrão
```

Um comando que recebe `pasta/*` (cópia, remoção, envio) esquece, portanto, os arquivos ocultos, sem erro nem aviso.

`.` designa a própria pasta e `..` a pasta pai. `shopt` é o comando do Bash que ativa (`-s`) ou desativa (`-u`) uma opção do seu comportamento ([The Shopt Builtin](https://www.gnu.org/software/bash/manual/html_node/The-Shopt-Builtin.html)).

| Opção `shopt` | Efeito |
|---|---|
| `dotglob` | `*` pega também os arquivos ocultos (nunca `.` nem `..`) |
| `globskipdots` ativada (ajuste de partida) | `.*` nunca designa `.` nem `..` |
| `globskipdots` desativada, ou ausente (Bash mais antigo) | `.*` designa também `.` e `..` |

No último caso, um comando que desce pelas subpastas e recebe `.*` (`chmod -R`, que muda as permissões de todo um conteúdo) age também sobre a pasta pai.

## Atenção: o que acontece se nenhum arquivo corresponder?

```bash
echo *.xyz
# se nenhum arquivo .xyz existe, o Bash exibe literalmente "*.xyz" (o padrão não é substituído)
```

Isso é uma fonte clássica de bugs: um script que supõe que `*.xyz` sempre designa uma lista de arquivos reais pode receber o texto bruto `*.xyz` como único "nome de arquivo" se o diretório não contiver nada assim.

## A expansão de chaves (*brace expansion*)

Gera várias strings a partir de um único padrão, **antes** de qualquer busca de arquivos reais no disco:

```bash
echo arquivo{1,2,3}.txt
# arquivo1.txt arquivo2.txt arquivo3.txt

mkdir -p projeto/{src,tests,docs}
# cria os três diretórios em um único comando

echo {1..5}
# 1 2 3 4 5

echo {a..e}
# a b c d e
```

> **Nota:** ao contrário do globbing, a expansão de chaves não depende de nenhum arquivo existente: `arquivo{1,2,3}.txt` sempre gera essas três strings, existam ou não os arquivos correspondentes.
O texto colado antes das chaves é repetido diante de cada elemento, e um elemento pode ser vazio. Um começo de caminho longo é escrito, assim, uma única vez.

```bash
LFS=/mnt/lfs                    # variável que contém um começo de caminho
echo "$LFS"{,/boot,/usr/src}    # /mnt/lfs /mnt/lfs/boot /mnt/lfs/usr/src
```

O primeiro elemento, antes da primeira vírgula, é vazio: ele dá `/mnt/lfs` sozinho. As aspas envolvem a variável, não as chaves: entre aspas, elas deixam de ser expandidas.


## A expansão do til (`~`)

```bash
O til designa a **pasta pessoal** do usuário, a que contém seus arquivos. O caminho dela também fica na variável `HOME`.

cd ~          # equivalente a cd $HOME
cd ~/projetos # equivalente a cd $HOME/projetos
```

## Impedir a expansão: as aspas

```bash
echo *.txt    # substituido pela lista real dos arquivos .txt
echo "*.txt"  # exibe literalmente *.txt -> as aspas duplas desativam o globbing
echo '*.txt'  # mesmo resultado, aspas simples ainda mais estritas (também desativam $variável)
```

Veja também [As variáveis](/?c=langages&s=bash&p=variables) para a distinção aspas simples/duplas em relação à interpretação de `$variavel`.

## A barra invertida `\`: um caractere de escape

Fora das aspas, a barra invertida `\` tira o sentido especial do caractere que vem depois dela: `\*` designa um asterisco de verdade, `\ ` um espaço de verdade em um nome de arquivo. O Bash consome então a própria barra invertida, que desaparece do comando ([Escape Character](https://www.gnu.org/software/bash/manual/html_node/Escape-Character.html)).

É uma armadilha comum com o **Git Bash**, o Bash instalado no Windows com o [Git for Windows](https://gitforwindows.org/): os caminhos do Windows usam justamente `\` como separador de pastas.

```bash
# abre no VS Code uma pasta inexistente: o Bash recebeu C:Usersjoaoprojeto
code C:\Users\joao\projeto
# aspas duplas: as barras invertidas antes de uma letra são mantidas
code "C:\Users\joao\projeto"
# aspas simples: tudo é mantido como está
code 'C:\Users\joao\projeto'
# barras normais: aceitas pela maioria dos programas do Windows
code C:/Users/joao/projeto
```

O comando `code` abre o editor VS Code a partir do terminal (veja [o editor de código](/?c=fondamentaux&s=bases-de-l-informatique&p=editeur-de-code-et-ide)).

| Escrita | O que o programa recebe |
|---|---|
| `C:\Users\joao\projeto` (sem aspas) | `C:Usersjoaoprojeto` |
| `"C:\Users\joao\projeto"` | `C:\Users\joao\projeto` |
| `'C:\Users\joao\projeto'` | `C:\Users\joao\projeto` |
| `"\\servidor\compartilhamento"` (compartilhamento de rede) | `\servidor\compartilhamento`: uma barra invertida perdida |
| `'\\servidor\compartilhamento'` | `\\servidor\compartilhamento` |

Entre aspas duplas, a barra invertida mantém um sentido especial antes de `\`, `$`, `` ` `` e `"` ([Double Quotes](https://www.gnu.org/software/bash/manual/html_node/Double-Quotes.html)): é por isso que a barra invertida dupla de um compartilhamento de rede do Windows (`\\servidor`) perde ali um de seus dois caracteres.

> **Armadilha:** colar no Git Bash, sem aspas, um caminho copiado do Explorador do Windows: o erro não menciona as barras invertidas que faltam, só uma pasta que não é encontrada ou, pior, uma pasta diferente da prevista.
>
> **Boa prática:** cercar um caminho do Windows com aspas simples, ou trocar suas `\` por `/`.

## `$HOME` sem aspas: um argumento a mais

Um **argumento** é cada uma das palavras que um comando recebe. O Bash divide nos espaços o valor de uma variável escrita sem [aspas](/?c=langages&s=bash&p=variables): se `HOME` vale `/tmp/minha pasta`, `$HOME` vira dois argumentos.

O comando [`env`](/?c=langages&s=bash&p=environnement-propre-d-un-shell) executa um programa com variáveis a mais: ele lê os `NOME=valor` e depois toma a primeira palavra restante como o programa a executar.

```bash
# printenv exibe o valor de uma variável transmitida a um programa
env HOME=$HOME printenv HOME     # erro: env procura um programa chamado "pasta"
env HOME="$HOME" printenv HOME   # /tmp/minha pasta
```

Para testar um script nesse caso sem mexer no seu `HOME` verdadeiro, coloca-se a atribuição antes do comando: ela vale só para essa execução.

```bash
mkdir "/tmp/minha pasta"           # pasta de teste cujo nome contém um espaço
HOME="/tmp/minha pasta" ./script   # ./script (seu script) vê esse HOME, não o verdadeiro
echo "$HOME"                       # o HOME do terminal não mudou
```

Quando o valor vem de fora, essa divisão permite acrescentar argumentos ao comando, ou até **opções** (as palavras começadas por `-` que mudam o comportamento). Essa falha se chama **injeção de argumentos**, referenciada como [CWE-88](https://cwe.mitre.org/data/definitions/88.html) no catálogo público dos tipos de fraquezas de software. Ela é prima das [injeções de comandos](/?c=securite&s=cybersecurite&p=injections-au-dela-du-sql).

```bash
printf 'y\n' > z    # cria um arquivo z que contém a linha "y"
dado="z -n"         # valor recebido de fora
cat $dado           # cat recebe z e a opção -n: a linha sai numerada
cat "$dado"         # um único argumento: erro, nenhum arquivo se chama "z -n"
```

As aspas não bastam se o valor inteiro começar por `-`: o programa o lê como uma opção. A palavra `--`, reconhecida pela maioria dos comandos, anuncia o fim das opções.

```bash
printf 'x\n' > ./-n   # cria um arquivo chamado -n, que contém "x"
arquivo=-n
cat "$arquivo"        # -n é lido como opção: o arquivo não é exibido
cat -- "$arquivo"     # x
```

## As armadilhas

`sudo` executa um comando com direitos de administrador ([documentação do `sudo`](https://www.sudo.ws/docs/man/sudo.man/)). Em `sudo A || B`, ele só age sobre `A`: o Bash corta a linha no [`||`](/?c=langages&s=bash&p=redirections-et-pipes) antes de executar qualquer coisa. `B` só é executado se `A` falhar (ou se o próprio `sudo` falhar, por exemplo com uma senha recusada), e sem os direitos de administrador.

O teste a seguir substitui `sudo` por `env`, dividido da mesma forma e utilizável sem senha.

```bash
# false sempre falha; QUEM só existe para o que o env executa
env QUEM=admin false || printenv QUEM           # não exibe nada: o plano B não tem QUEM
env QUEM=admin sh -c 'false || printenv QUEM'   # admin: a lista toda está sob o env
```

`sh -c '...'` inicia um segundo [shell](/?c=langages&s=bash&p=architecture-dun-shell) que executa o texto entre aspas: `sudo sh -c 'A || B'` dá os direitos aos dois comandos.

| Armadilha | Consequência |
|---|---|
| Um padrão que não corresponde a nenhum arquivo | É transmitido literalmente ao comando, sem erro nem aviso |
| `pasta/*` para copiar, remover ou enviar | Os arquivos ocultos ficam de fora, sem mensagem |
| `.*` com um Bash sem `globskipdots` | `.` e `..` também são designados |
| `{1..$n}` para contar até `n` | As chaves são tratadas antes das variáveis: o Bash produz `{1..3}` se `n` vale 3 |
| Um caminho do Windows sem aspas | Todas as suas `\` desaparecem |
| `$HOME` ou outra variável sem aspas | Um valor com espaço vira vários argumentos (CWE-88 se vier de fora) |
| `sudo A \|\| B` | `B` é executado sem os direitos de administrador |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Cercar com aspas duplas toda variável suscetível de conter um espaço ou um caractere especial | Desativa a divisão em palavras e o globbing indesejados |
| Colocar `--` antes de um argumento recebido de fora | Ele deixa de poder ser lido como opção |
| Pensar nos arquivos ocultos antes de escrever `pasta/*` | O `*` sozinho não os pega |
| Cercar um caminho do Windows com aspas simples, ou usar `/` | Os separadores são conservados |

## O que reter

| Noção | O que reter |
|---|---|
| Expansão | Antes de executar um comando, o Bash substitui variáveis, padrões de arquivo (globbing) e chaves: uma etapa invisível mas sistemática |
| `*`, `?`, `[abc]` | Globbing: depende dos arquivos realmente presentes; `*` ignora os nomes começados por um ponto |
| `{1,2,3}`, `{1..5}` | Chaves: não dependem de nenhum arquivo |
| `~` | Pasta pessoal |
| Aspas e `\` | Impedem a expansão |
