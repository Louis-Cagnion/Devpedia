---
order: 4
---

# Variáveis de ambiente

Uma variável de ambiente é uma variável transmitida automaticamente aos processos que um shell lança, ao contrário de uma variável Bash comum, que permanece local ao script que a declara, exceto se explicitamente **exportada**.

## Variável local vs variável exportada

```bash
NOME="Joao"  # variável de shell comum: visível apenas nesse script/sessão
# a partir de agora, transmitida aos processos filhos (outros scripts, comandos...)
export NOME

export EMAIL="joao@exemplo.com"  # declaração e export em uma única linha
```

```bash
# subscript.sh
echo "$NOME"    # exibe "Joao" se NOME foi exportada pelo script chamador, vazio senão
```

> **Nota:** o export só funciona em um sentido: do pai para o filho. Um subscript que modifica uma variável exportada não pode repassar essa mudança para o script que o lançou: cada processo tem sua própria cópia do ambiente.

## Variáveis de ambiente comuns

```bash
echo $PATH   # lista dos diretórios onde o shell procura os comandos executáveis
echo $HOME   # diretório pessoal do usuário atual
echo $USER   # nome do usuário atual
echo $PWD    # diretório de trabalho atual
echo $SHELL  # caminho do shell usado
```

## `$PATH`: como o shell encontra um comando

Quando você digita `ls`, o shell procura um executável chamado `ls` em cada um dos diretórios listados em `$PATH`, separados por `:`:

```bash
echo $PATH
# /usr/local/bin:/usr/bin:/bin

export PATH="$PATH:/meu/diretorio/scripts"  # adiciona um diretório extra a busca
```

> **Nota:** a ordem importa: o primeiro diretório do `$PATH` que contém um executável com esse nome é usado, o que permite por exemplo fazer uma versão personalizada de um comando passar antes da versão do sistema.

## Arquivos de configuração do shell

| Arquivo | Carregado quando |
|---|---|
| `~/.bashrc` | A cada novo terminal interativo (não login) |
| `~/.bash_profile` (ou `~/.profile`) | Na conexão (shell de login) |
| `/etc/environment` | No nível do sistema, para todos os usuários |

É em `~/.bashrc` que tipicamente se adicionam os `export PATH=...`, os `alias`, ou variáveis personalizadas destinadas a estar disponíveis em cada novo terminal.

## `alias`: abreviar comandos frequentes

```bash
alias ll="ls -la"
alias gs="git status"

ll   # equivalente a digitar "ls -la"
```

Um `alias` definido diretamente no terminal não sobrevive ao fechamento da sessão: para que ele fique disponível em cada novo terminal, precisa ser adicionado em `~/.bashrc`.

## `source`: recarregar um arquivo de configuração

Depois de uma modificação de `~/.bashrc`, `source` aplica as mudanças na sessão atual, sem precisar abrir um novo terminal:

```bash
source ~/.bashrc
# equivalente, mais curto:
. ~/.bashrc
```

## Uma variável exportada só vive no seu terminal

`export` transmite uma variável aos programas lançados **a partir deste shell**: não a outro [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) aberto ao lado, que é outro shell, com o seu próprio ambiente. Para verificar, abra dois terminais:

```bash
# Terminal 1: exporta uma variável e depois a exibe entre colchetes
export MINHA_VAR=ola
echo "terminal 1: [$MINHA_VAR]"
```

```bash
# Terminal 2 (outra janela): a mesma variável não existe aqui
echo "terminal 2: [$MINHA_VAR]"
```

```text
terminal 1: [ola]
terminal 2: []
```

Para que uma variável esteja presente em cada novo terminal, é preciso escrevê-la em `~/.bashrc` (veja mais acima).

## Uma variável vazia em um `rm -rf`

`rm -rf` apaga um diretório e todo o seu conteúdo, sem lixeira nem confirmação. Se a variável colocada antes do `/` estiver **vazia** (nunca definida, erro de digitação no nome, valor não transmitido), o shell a substitui por nada: o comando passa a ter como alvo a raiz do sistema, `/`. Nunca o execute para verificar: `echo` mostra o que o shell calculou, sem apagar nada.

```bash
# VAR está definida, mas vazia
VAR=""
# echo mostra o comando como o shell o montaria, sem executá-lo
echo rm -rf $VAR/
# os colchetes continuam visíveis mesmo quando o valor é vazio
echo "[$VAR]"
# com um valor normal, o comando visa o diretório desejado
VAR=/tmp/teste
echo rm -rf $VAR/
echo "[$VAR]"
```

```text
rm -rf /
[]
rm -rf /tmp/teste/
[/tmp/teste]
```

| Escrita | Se `VAR` estiver vazia |
|---|---|
| `rm -rf $VAR/` | Vira `rm -rf /`: a raiz é o alvo |
| `rm -rf "${VAR:?variável vazia}/"` | O Bash para com o erro `VAR: variável vazia`, nada é apagado |

Antes de qualquer remoção, `echo "[$VAR]"` mostra o valor: `[]` denuncia uma variável vazia, enquanto um `echo $VAR` sozinho só exibiria uma linha em branco, fácil de não notar.

## Exigir uma variável: `: "${VAR:?message}"`

No início de um script, esta linha o interrompe imediatamente, nomeando a variável, se ela estiver ausente ou vazia. `:` é um comando que não faz nada: serve apenas para que o argumento seja avaliado.

```bash
: "${PORT:?PORT ausente}"   # PORT ausente ou vazia: mensagem e depois o script para
echo "Porta: $PORT"         # alcançado somente se PORT tiver um valor
```

Executado sem `PORT`, o script exibe um erro que contém `PORT: PORT ausente`; o [código de saída](/?c=langages&s=bash&p=scripts-et-shebang#codigos-de-saida-exit) é diferente de zero (2 com `sh` sob dash, 1 com Bash e zsh).

## Preencher um modelo de configuração: `envsubst`

Um **modelo** é um arquivo com lacunas: na inicialização de um serviço, cada `$NOME` ou `${NOME}` é substituído pelo valor da variável de ambiente de mesmo nome. É o trabalho do [`envsubst`](https://www.gnu.org/software/gettext/manual/html_node/envsubst-Invocation.html), uma ferramenta do projeto GNU gettext. Eis o modelo `site.modelo`, para o [servidor web](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web) nginx:

```text
port=${PORT}
root $DOC_ROOT;
try_files $uri =404;
```

`$uri` não é uma das nossas variáveis: é uma variável própria do nginx, que deve ficar como está. Ora, o `envsubst` substitui **todos** os `$nome`, e por nada quando a variável não existe.

```bash
export PORT=8080 DOC_ROOT=/srv/www
envsubst < site.modelo                     # a 3ª linha vira "try_files  =404;"
envsubst '$PORT $DOC_ROOT' < site.modelo   # só essas duas variáveis são substituídas
```

A lista é dada entre aspas **simples**, para que o shell a transmita sem substituir ele mesmo os nomes. Com ela, obtém-se:

```text
port=8080
root /srv/www;
try_files $uri =404;
```

O script de inicialização verifica as variáveis, gera o arquivo e depois cede o lugar ao programa:

```bash
#!/bin/sh
: "${PORT:?PORT ausente}"           # para se PORT estiver ausente ou vazia
: "${DOC_ROOT:?DOC_ROOT ausente}"   # idem: o envsubst a substituiria por nada
envsubst '$PORT $DOC_ROOT' < site.modelo > site.conf  # grava o arquivo preenchido
exec "$@"   # substitui o script pelo comando recebido como argumentos
```

`"$@"` designa todos os [argumentos do script](/?c=langages&s=bash&p=scripts-et-shebang); `exec` faz o comando rodar no lugar do script, sem criar um processo a mais. `sh inicio.sh cat site.conf` gera o arquivo e depois o exibe.

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Modificar em um subscript uma variável exportada | O script chamador não vê nada: cada processo tem sua cópia do ambiente |
| Esperar que outro terminal veja uma variável exportada | Ela só existe no seu shell e nos programas que ele inicia |
| `rm -rf $VAR/` com `VAR` vazia | O comando visa a raiz |
| `envsubst` sem lista de variáveis | Os `$nome` próprios da ferramenta de destino são apagados |
| Variável da lista não definida | Substituída por nada, sem erro |

## Boas práticas

| Prática | Por quê |
|---|---|
| Colocar os `export` e `alias` duradouros em `~/.bashrc` | Eles existem em cada novo terminal |
| Recarregar com `source ~/.bashrc` | A mudança se aplica sem reabrir um terminal |
| Exibir `echo "[$VAR]"` antes de uma remoção | Os colchetes revelam um valor vazio |
| Exigir uma variável com `"${VAR:?message}"` | O script para antes de agir mal |
| Dar ao `envsubst` a lista das variáveis | O resto do modelo fica intacto |

## O que reter

| Assunto | O que reter |
|---|---|
| Herança | Uma variável de ambiente é transmitida aos processos filhos; `export` torna transmissível uma variável de shell, do pai para o filho somente |
| Busca de comandos | `$PATH` |
| Configuração | `~/.bashrc` (terminal interativo), `~/.bash_profile` (login); `source` para recarregar |
| Atalhos | `alias` |
| Variável obrigatória | `: "${VAR:?message}"` |
| Modelo de configuração | `envsubst '$A $B' < modelo > arquivo` |
