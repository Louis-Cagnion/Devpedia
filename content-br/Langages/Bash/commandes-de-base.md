---
order: 1
---

# Comandos básicos

Este capítulo já pressupõe conhecido o que é um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) e um [caminho de arquivo](/?c=fondamentaux&s=bases-de-l-informatique&p=arborescence-et-chemins): ele cobre os primeiríssimos comandos Bash usados em um terminal, antes mesmo de escrever o menor script.

## Se locomover: `cd` e `pwd`

```bash
pwd            # exibe o diretório atual (Print Working Directory)
cd Documentos  # move para o subdiretorio "Documentos"
cd ..          # sobe um nível
cd -           # volta para o diretório anterior
```

> **Armadilha:** `cd` sem argumento não "não faz nada": ele leva diretamente ao diretório pessoal (`$HOME`), o que surpreende quem esperava permanecer no lugar.
>
> **Boa prática:** verificar sua posição com `pwd` depois de um `cd` sem argumento, em vez de supor ter permanecido no mesmo lugar.

## Listar um diretório: `ls`

Um **arquivo oculto** é um arquivo comum cujo nome começa com um ponto (`.env`, `.gitconfig`): o `ls` não o exibe sem que se peça.

```bash
ls     # lista o conteúdo da pasta atual, sem os arquivos ocultos
ls -a  # tudo, inclusive os ocultos e as duas entradas "." e ".."
ls -A  # todos os ocultos, mas sem "." nem ".."
ls -l  # exibe os detalhes (permissões, tamanho, data) em vez de só os nomes
```

`.` designa a própria pasta e `..` a pasta pai (a que a contém).

| Opção | Efeito |
|---|---|
| `-a` (*all*, tudo) | Exibe também os arquivos/pastas ocultos, além de `.` e `..` |
| `-A` (*almost all*, quase tudo) | Exibe os ocultos sem `.` nem `..`: a lista mais legível no dia a dia |
| `-l` (*long*) | Formato detalhado (uma linha por arquivo, com [permissões](/?c=langages&s=bash&p=permissions-et-fichiers#ler-as-permissoes-com-ls-l) e tamanho) |
| `-la` | `-l` e `-a` combinadas: a ordem das letras não importa |
| `-d` (*directory*, pasta) | Lista a própria pasta, sem entrar nela |

`ls -la` conserva a utilidade de `.` e `..`: a linha deles informa as permissões, o dono e a data da própria pasta e da pasta pai.

Um arquivo oculto é designado pelo nome, sem nenhuma opção. O ponto é apenas uma convenção de exibição, nunca uma proteção: quem decide o acesso são as permissões.

```bash
ls -l .gitconfig  # exibe a linha detalhada desse arquivo oculto
```

### `-d`: a pasta e não o conteúdo

Dar uma pasta ao `ls` exibe o que ela **contém**. `-d` pede a linha da **própria** pasta, por exemplo para ler suas permissões.

```bash
ls -ld projeto  # permissões, dono e data da pasta "projeto"
ls -l projeto   # para comparar: as linhas dos arquivos guardados em "projeto"
ls -d gcc*      # os nomes que começam por "gcc", sem listar o interior das pastas
```

O asterisco `*` substitui qualquer sequência de caracteres (ver [os curingas](/?c=langages&s=bash&p=expansion-et-jokers)). Sem `-d`, `ls gcc*` exibiria o conteúdo de cada pasta encontrada.

## Ler o conteúdo de um arquivo: `cat`

```bash
cat arquivo.txt   # exibe todo o conteúdo do arquivo no terminal
cat a.txt b.txt   # exibe a.txt e depois b.txt em sequência
```

Esse segundo uso dá nome ao comando: `cat` abrevia *concatenate*, "juntar ponta a ponta".

> **Nota:** para um arquivo longo demais para caber em uma tela, veja o capítulo sobre processamento de texto (`less`, `head`, `tail`); `cat` exibe tudo de uma vez, sem paginação.

> **Armadilha:** usar `cat` em um arquivo binário (uma imagem, um executável) em vez de um arquivo de texto. O terminal tenta exibir bytes que não são texto válido, o que pode deixá-lo visualmente corrompido (caracteres estranhos, cores que persistem), sem nada ter sido realmente quebrado.
>
> **Boa prática:** reservar `cat` apenas a arquivos de texto conhecidos. Se o terminal continuar exibido de forma inconsistente depois desse tipo de erro, o comando `reset` (ou fechar/reabrir o terminal) o coloca de volta em um estado limpo.

## Escrever um pequeno arquivo: `echo` e `>`

`echo` exibe o texto que recebe. O sinal `>` envia essa exibição para um arquivo em vez do terminal (é um [redirecionamento](/?c=langages&s=bash&p=redirections-et-pipes#redirecionar-a-saida-para-um-arquivo)): cria-se assim um arquivo sem abrir um editor de texto.

```bash
echo 'Preço: $5 *' > nota.txt  # grava exatamente esse texto em nota.txt
cat nota.txt                   # exibe: Preço: $5 *
```

O **shell** é o programa que lê a linha digitada (aqui o Bash). Entre aspas simples `'...'`, ele não interpreta nada: `$` e `*` continuam sendo caracteres comuns. Se `nota.txt` já existia, ele é **esvaziado antes da escrita**: o conteúdo antigo se perde.

## Criar, copiar, mover, excluir

Esses comandos são cobertos junto com o sistema de permissões, no capítulo seguinte: [Permissões e manipulação de arquivos](/?c=langages&s=bash&p=permissions-et-fichiers#comandos-basicos-sobre-arquivos).

### `rmdir`: remover somente uma pasta vazia

`rmdir` (*remove directory*) remove uma pasta vazia e **recusa** uma pasta que contém algo, mesmo um arquivo oculto.

```bash
mkdir rascunho           # cria uma pasta vazia
rmdir rascunho           # remove, sem exibir nada
mkdir cheia              # cria uma segunda pasta
touch cheia/notas.txt    # cria nela um arquivo vazio
rmdir cheia              # recusado: "O diretório não está vazio", nada é removido
```

É mais seguro que `rm -rf`, que apaga uma pasta e todo o conteúdo sem confirmação. A diferença pesa sobretudo quando o nome vem de uma [variável](/?c=langages&s=bash&p=variables) (um valor guardado sob um nome): se ela designar a pasta errada, o `rmdir` não destrói nenhum arquivo.

## Criar um atalho: `ln -s`

Um **link simbólico** é um pequeno arquivo que contém o caminho de outro arquivo ou pasta, como um atalho. `ln` (*link*) o cria com a opção `-s`. O alvo vem primeiro, o nome do link depois.

```bash
mkdir -p backups/jan backups/fev  # cria duas pastas (-p cria também "backups")
ln -s backups/jan latest          # cria o link "latest", que leva a backups/jan
ls -ld latest                     # a linha termina com: latest -> backups/jan
```

Sem `-s`, o `ln` cria um **link físico**: um segundo nome para o mesmo conteúdo, impossível para uma pasta.

### Mudar o alvo de um link para uma pasta

Se o nome pedido já for um link para uma pasta, o `ln` o segue e coloca o novo link **dentro** dessa pasta, com aparente sucesso e sem mensagem.

```bash
ln -s backups/fev latest    # nenhuma mensagem, mas cria backups/jan/fev
readlink latest             # exibe o alvo do link: backups/jan, inalterado
rm backups/jan/fev          # remove o link criado por engano
ln -sfn backups/fev latest  # substitui o próprio link
readlink latest             # exibe: backups/fev
```

| Opção do `ln` | Sentido | Efeito |
|---|---|---|
| `-s` | *symbolic* | Cria um link simbólico |
| `-f` | *force* | Substitui um nome que já existe |
| `-n` | *no-dereference*, não seguir | Trata um link para uma pasta como um arquivo comum, sem entrar nela |

`-f` sozinho não basta: `ln -sf` ainda escreve em `backups/jan`. E `-n` só diz respeito a links: se `latest` for uma pasta de verdade, o link é criado dentro dela.

## Verificar se arquivos estão intactos: `md5sum -c`

Uma **impressão digital** é uma sequência de caracteres calculada a partir do conteúdo de um arquivo: se o conteúdo muda, a impressão muda. `md5sum` a calcula com o método MD5; `md5sum -c` (*check*, verificar) relê um arquivo de impressões e confere cada arquivo listado.

```bash
md5sum a.txt b.txt > impressoes.md5  # anota a impressão de cada arquivo
md5sum -c impressoes.md5             # a.txt: SUCESSO, depois b.txt: SUCESSO
echo 'acrescimo' >> b.txt            # ">>" acrescenta uma linha no fim de b.txt
md5sum -c impressoes.md5             # a.txt: SUCESSO, depois b.txt: FALHOU
```

| Situação | O que o `md5sum -c` exibe (o texto varia conforme o idioma do sistema) |
|---|---|
| Conteúdo idêntico | `SUCESSO` (`OK` em inglês) |
| Conteúdo modificado | `FALHOU`, seguido de um aviso final |
| Arquivo listado mas ausente | `FALHOU ao abrir ou ler` |

O MD5 detecta um download corrompido, não uma falsificação proposital: é possível fabricar dois conteúdos diferentes com a mesma impressão. Quando o autor publica uma impressão SHA-256 (um método de cálculo mais seguro), use `sha256sum -c` (ver [baixar e verificar um arquivo](/?c=infrastructure-devops&s=docker&p=dockerfile#baixar-um-arquivo-e-verifica-lo)). Documentação: [`md5sum`](https://www.gnu.org/software/coreutils/manual/html_node/md5sum-invocation.html).

## Saber qual programa responde: `command -v`

Para executar um programa, o shell o procura nas pastas da [variável `PATH`](/?c=langages&s=bash&p=variables-denvironnement#path-como-o-shell-encontra-um-comando). `command -v NOME` exibe o caminho do primeiro encontrado.

```bash
command -v ls                # exibe, por exemplo: /usr/bin/ls
command -v comando-ausente   # não exibe nada
command -v cd                # exibe: cd (comando interno do Bash, sem caminho)
```

Quando o nome não existe, o [código de saída](/?c=langages&s=bash&p=scripts-et-shebang#codigos-de-saida-exit) (o número que indica sucesso ou falha) vale 1. Para um alias (um atalho de comando), é a definição dele que aparece. Um uso em um Makefile (o arquivo que descreve como construir um programa) é mostrado em [testar a presença de uma ferramenta](/?c=langages&s=c&p=makefiles#testar-a-presenca-de-uma-ferramenta-ou-de-uma-biblioteca).

## Conhecer o espaço livre: `df -h`

`df` (*disk free*) exibe o espaço total, usado e disponível no disco. `-h` (*human-readable*) escreve os tamanhos com unidades legíveis (`G` para gigabytes, cerca de um bilhão de bytes). Podem-se informar vários caminhos de uma vez.

```bash
df -h / /dev/shm  # uma linha por caminho informado
```

```text
Sist. Arq.      Tam. Usado Disp. Uso% Montado em
/dev/nvme0n1p2  468G  344G  100G  78% /
tmpfs           7,5G  199M  7,3G   3% /dev/shm
```

Cada linha descreve o **sistema de arquivos** (um espaço de armazenamento, por exemplo uma parte do disco) que contém o caminho. A coluna "Montado em" indica a pasta por onde se chega a ele. Dois caminhos no mesmo espaço dão duas linhas idênticas.

## Entender uma falha do `configure`: `config.log`

Muitos programas distribuídos em código-fonte contêm um script (um arquivo de comandos) chamado `configure`. Ele verifica se a máquina tem as ferramentas necessárias antes da [compilação](/?c=langages&s=c&p=compilation) (a transformação do código em programa). É produzido pela ferramenta [Autoconf](https://www.gnu.org/software/autoconf/) e anota os detalhes dos seus testes no arquivo `config.log`, criado na pasta atual.

```bash
./configure                  # executa as verificações; "./": o script desta pasta
grep -n 'PATH:' config.log   # as pastas onde os programas são procurados
grep -n 'error' config.log   # as linhas de erro, com o número
```

`grep` exibe as linhas que contêm um texto (ver [processamento de texto](/?c=langages&s=bash&p=traitement-de-texte)), e `-n` acrescenta o número delas.

| Busca | O que permite ver |
|---|---|
| `PATH:` | Uma ferramenta instalada continua não sendo encontrada se a pasta dela faltar nessa lista |
| `error` | A mensagem de falha; as linhas anteriores mostram o teste que falhou |

## Obter ajuda: `man` e `--help`

```bash
man ls     # abre o manual completo do comando ls (q para sair)
ls --help  # resumo mais curto, direto no terminal
```

### O manual é dividido em várias seções

`man` não cobre apenas os comandos de terminal: é o manual de todo o sistema, dividido em **seções numeradas**, cada uma dedicada a uma categoria diferente de assunto.

| Seção | Conteúdo |
|---|---|
| 1 | Comandos de usuário (os digitados em um terminal: `ls`, `cd`, `grep`...) |
| 2 | Chamadas de sistema (funções fornecidas diretamente pelo kernel Linux) |
| 3 | Funções de biblioteca da linguagem C (`printf`, `malloc`...) |
| 5 | Formatos de arquivo e convenções (ex. a estrutura de `/etc/passwd`) |
| 7 | Diversos: convenções gerais, protocolos |
| 8 | Comandos de administração do sistema (geralmente reservados ao root) |

Isso fica concreto assim que um mesmo nome existe em **várias** seções ao mesmo tempo: `printf` é ao mesmo tempo um comando de terminal (seção 1) e uma função da linguagem C (seção 3, cf. [capítulo C dedicado](/?c=langages&s=c&p=fonctions-variadiques)), e são duas páginas de manual completamente diferentes:

```bash
man printf    # sem especificar, abre a seção mais baixa encontrada: aqui, a 1 (comando)
man 3 printf  # força a abertura da seção 3: a função C, não o comando
```

Para saber em quais seções um nome existe antes de escolher:

```bash
man -f printf  # lista todas as seções onde "printf" tem uma página de manual
whatis printf  # equivalente, com uma descrição de uma linha para cada uma
```

### Armadilha: `man cd` não funciona como esperado

```bash
man cd
# No manual entry for cd
```

`cd` não é um programa separado no disco: é um **comando interno** (*builtin*), executado diretamente pelo próprio Bash em vez de lançado como um processo à parte (veja [Executar um comando: builtin vs externo](/?c=langages&s=bash&p=architecture-dun-shell) para o porquê de `cd` precisar obrigatoriamente funcionar assim). `man` procura uma página dedicada a um executável: não há nenhuma para um builtin. O comando certo nesse caso é `help`:

```bash
help cd   # documentação do builtin cd, fornecida pelo próprio Bash
# alternativa: todos os builtins também estão documentados ali, na seção "SHELL BUILTIN
# COMMANDS"
man bash
```

## Lembrar o sentido dos nomes

Os nomes dos comandos muitas vezes abreviam uma palavra inglesa: conhecê-la ajuda a memorizá-los.

| Comando | Palavra de origem | Sentido |
|---|---|---|
| `cd` | *change directory* | Mudar de pasta |
| `pwd` | *print working directory* | Exibir a pasta atual |
| `ls` | *list* | Listar |
| `cat` | *concatenate* | Juntar ponta a ponta |
| `echo` | *echo* | Eco: repetir o texto recebido |
| `rm` | *remove* | Remover |
| `rmdir` | *remove directory* | Remover uma pasta |
| `ln` | *link* | Criar um link |
| `find` | *find* | Encontrar (ver [procurar arquivos](/?c=langages&s=bash&p=permissions-et-fichiers)) |
| `man` | *manual* | Manual |
| `df` | *disk free* | Espaço livre no disco |

## As armadilhas

| Armadilha | Consequência |
|---|---|
| `cd` sem argumento | Volta à pasta pessoal (`$HOME`) em vez de não fazer nada |
| `ls` sem `-a` nem `-A` | Os arquivos ocultos ficam invisíveis: a pasta parece vazia |
| `cat` em um arquivo binário | Terminal visualmente corrompido |
| `>` para um arquivo existente | O conteúdo é substituído sem aviso |
| `ln -s` sobre um link para uma pasta, sem `-n` | O novo link é criado nessa pasta, sem mensagem |
| `man <nome>` sem seção | Abre a primeira encontrada, não necessariamente a certa (`printf`: comando **e** função C) |
| `man cd` | Falha: um comando interno não tem página própria |
| Confiar no MD5 contra uma falsificação | Um arquivo forjado pode ter a mesma impressão |

## Boas práticas

| Prática | Por quê |
|---|---|
| Verificar a posição com `pwd` antes de agir sobre um caminho relativo (partindo da pasta atual) | Supô-la leva a agir no lugar errado |
| Refazer um `ls` com `-A` diante de uma pasta que parece incompleta | Os arquivos ocultos aparecem |
| Reservar o `cat` para arquivos de texto | Evita desregular a exibição; `reset` a restaura |
| Preferir `rmdir` a `rm -rf` para uma pasta que deveria estar vazia | Nenhum arquivo pode ser destruído |
| Substituir um link com `ln -sfn` e depois conferir com `readlink` | O novo alvo é confirmado |
| Ler `config.log` após uma falha do `configure` | Ele contém o detalhe do teste que falhou |

## O que reter

| Necessidade | Comando |
|---|---|
| Saber onde se está, mudar de pasta | `pwd`, `cd` |
| Listar | `ls`; `-l` detalhes, `-a` ou `-A` ocultos, `-d` a própria pasta |
| Ler ou escrever um pequeno arquivo | `cat arquivo`, `echo 'texto' > arquivo` |
| Remover uma pasta vazia | `rmdir` |
| Criar ou substituir um atalho | `ln -s`, `ln -sfn` |
| Verificar impressões digitais | `md5sum -c` |
| Encontrar o programa executado, o espaço livre | `command -v`, `df -h` |
| Obter ajuda | `man`, `--help`, `man -f` ou `whatis`, `help` para um comando interno |

As opções (`-l`, `-a`) modificam o comportamento de um comando sem mudar o nome.
