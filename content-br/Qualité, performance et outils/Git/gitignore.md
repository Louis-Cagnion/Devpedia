---
order: 3
---

# O arquivo .gitignore

`.gitignore` lista os arquivos e diretórios que o Git deve **ignorar**: nunca sugerir para adicionar, nunca rastrear, mesmo com um `git add .`. Indispensável para não poluir o histórico com arquivos gerados, dependências, ou segredos.

## Sintaxe básica

```text
# Comentario
*.log              # ignora todos os arquivos terminados em .log, onde estiverem
node_modules/       # ignora esse diretorio inteiro, na raiz ou em qualquer lugar
/build              # o '/' como prefixo restringe apenas a raiz do repositorio
.env                # ignora esse arquivo especifico
!important.log      # excecao: NAO ignorar esse arquivo especifico, apesar da regra *.log acima
```

| Padrão | Significado |
|---|---|
| `*.ext` | Qualquer arquivo com essa extensão, em qualquer nível |
| `diretorio/` | Esse diretório e todo seu conteúdo |
| `/caminho` | Apenas na raiz do repositório (não em um subdiretório de mesmo nome) |
| `!padrão` | Exceção a uma regra anterior (veja também [a lista branca](#a-lista-branca-ignorar-tudo-e-depois-reautorizar)) |

## O que tipicamente se deve ignorar

- As dependências instaladas (`node_modules/`, `vendor/`), reconstruíveis a partir de um arquivo de dependências (`package.json`, `composer.json`...).
- Os arquivos de configuração contendo segredos (`.env`, chaves de API...).
- Os arquivos gerados pela compilação ou pelo build (`*.o`, `dist/`, `build/`).
- Os arquivos próprios de um editor ou sistema operacional (`.DS_Store`, `.vscode/`, `*.swp`).

## `.gitignore` só age sobre arquivos **nunca rastreados**

```bash
git rm --cached arquivo_ja_rastreado.txt
```

> **Nota:** adicionar um arquivo ao `.gitignore` **não tem nenhum efeito** se ele já estiver rastreado pelo Git (já commitado pelo menos uma vez): o Git continua rastreando suas modificações como antes. É preciso primeiro removê-lo explicitamente do rastreamento com `git rm --cached` (que o deixa intacto no disco, mas para de rastreá-lo), antes que a regra do `.gitignore` faça efeito.

## Escopo do `.gitignore`

Um repositório pode conter vários arquivos `.gitignore`, cada um se aplicando ao diretório onde se encontra e a seus subdiretórios, útil para regras específicas de um subprojeto, além das regras globais na raiz.

## A lista branca: ignorar tudo e depois reautorizar

As regras vistas até aqui formam uma **lista negra**: tudo é rastreado, exceto o que é nomeado. Uma **lista branca** faz o contrário: a primeira regra, `*` (qualquer nome), ignora tudo, depois regras `!` reautorizam um a um os arquivos desejados. Um arquivo novo (um segredo, uma captura, um rascunho) continua assim ignorado enquanto ninguém o autorizar.

Eis um pequeno projeto e seu `.gitignore` em lista branca.

```text
.gitignore
README.md
notas.txt           rascunho pessoal
pyproject.toml      descrição de um projeto Python
requirements.txt    lista dos pacotes Python necessários
src/main.c
src/calc.c
src/test.c          teste que não deve ser publicado
```

```text
# ignorar tudo
*
# reautorizar o próprio arquivo .gitignore
!.gitignore
!README.md
!requirements.txt
!pyproject.toml
# reautorizar a pasta src, depois os arquivos .c que ela contém
!src/
!src/*.c
# excluir os testes, onde quer que estejam: esta regra deve continuar sendo a última
test.*
```

[`git status`](/?c=qualite-performance-et-outils&s=git&p=concepts-de-base) com `-uall` (listar cada arquivo não rastreado, e não apenas sua pasta) mostra o que o Git retém:

```bash
git status --short -uall      # --short: uma linha por arquivo; ?? significa "não rastreado"
```

```text
?? .gitignore
?? README.md
?? pyproject.toml
?? requirements.txt
?? src/calc.c
?? src/main.c
```

`notas.txt` e `src/test.c` não aparecem: estão ignorados.

### Três regras a conhecer

| Regra | O que acontece se for esquecida |
|---|---|
| Quando várias regras correspondem a um arquivo, **a última vence** | Com `test.*` colocado **antes** de `!src/*.c`, `src/test.c` volta a ser rastreado |
| Um arquivo não pode ser reautorizado se **sua pasta** estiver ignorada | Com `*` e depois `!src/main.c` sem `!src/`, `src/main.c` continua ignorado: `*` também ignora a pasta `src` |
| `*` também ignora o arquivo `.gitignore` | Sem `!.gitignore`, ele não é rastreado: as outras pessoas que clonam o repositório não recebem as regras |

> **Armadilha:** em lista branca, `requirements.txt` e `pyproject.toml` (veja [os pacotes Python](/?c=langages&s=python&p=modules-et-environnements)) ficam ignorados como o resto enquanto nenhuma regra `!` os reautorizar. O projeto é então enviado sem a lista de seus pacotes, sem nenhuma mensagem de erro.

### Saber qual regra se aplica: `git check-ignore`

`git check-ignore` responde à pergunta "por que este arquivo está ignorado?". A opção `-v` (*verbose*, detalhado) exibe o arquivo de regras, o número da linha e o padrão.

```bash
git check-ignore -v notas.txt src/test.c src/main.c
```

```text
.gitignore:2:*	notas.txt
.gitignore:12:test.*	src/test.c
.gitignore:10:!src/*.c	src/main.c
```

| Linha exibida | Leitura |
|---|---|
| `.gitignore:2:*` | `notas.txt` é ignorado pela regra `*`, linha 2 |
| `.gitignore:12:test.*` | `src/test.c` é ignorado por `test.*`, linha 12 |
| `.gitignore:10:!src/*.c` | A regra vencedora começa com `!`: `src/main.c` **não está** ignorado |

> **Armadilha:** com `-v`, uma linha exibida não quer dizer "ignorado": é preciso ver se o padrão começa com `!`. Sem `-v`, o comando só exibe os arquivos ignorados, e seu [código de retorno](/?c=langages&s=c&p=exit-et-codes-de-retour) vale 1 se nenhum o estiver.

### `.gitignore` só diz respeito ao Git

Um arquivo ignorado continua no disco, e as outras ferramentas sempre o veem. Um [Makefile](/?c=langages&s=c&p=makefiles) que compila `$(wildcard src/*.c)` (todos os arquivos `.c` de `src`) também compila `src/test.c`, mesmo ignorado pelo Git. Para excluí-lo da compilação, é preciso dizê-lo ao Makefile, ou guardar o teste fora de `src`.

## Regras pessoais, fora do repositório: `~/.gitignore_global`

Um `.gitignore` clássico (visto acima) é um arquivo do projeto como qualquer outro: ele próprio é rastreado e commitado, portanto compartilhado com todos os colaboradores. Isso é um problema para arquivos que dependem apenas da **sua própria máquina** (os arquivos temporários de um editor que só você usa, por exemplo): adicioná-los ao `.gitignore` do projeto imporia essa regra a colegas que talvez não usem o mesmo editor.

A solução é um segundo arquivo, colocado fora de qualquer repositório, no seu diretório pessoal:

```bash
# 1. Criar o arquivo, onde você quiser (ex. o diretório pessoal)
echo ".idea/" > ~/.gitignore_global
echo "*.swp" >> ~/.gitignore_global

# 2. Dizer ao Git, de uma vez por todas, onde encontra-lo
git config --global core.excludesfile ~/.gitignore_global
```

`git config --global` (veja também o capítulo [Os remotes](/?c=git&p=remotes) para outras configurações `--global`) grava essa configuração em `~/.gitconfig`, um arquivo de configuração próprio da sua conta de usuário nessa máquina, fora de qualquer repositório Git: `core.excludesfile` indica ali ao Git a localização de um `.gitignore` adicional a aplicar a **todos os seus repositórios locais**, além do `.gitignore` próprio de cada um.

| | `.gitignore` (no repositório) | `~/.gitignore_global` |
|---|---|---|
| Rastreado pelo Git, commitado | Sim | Não: nunca é colocado dentro de um repositório |
| Visível para os outros colaboradores | Sim, assim que clonam o projeto | Não: a configuração vive em `~/.gitconfig`, própria da sua máquina |
| Escopo | Um único projeto (e seus subdiretórios) | Todos os repositórios Git da sua máquina |
| Conteúdo típico | Dependências, segredos, arquivos de build do projeto | Arquivos próprios do seu editor/SO (`.idea/`, `.DS_Store`, `*.swp`) |

É essa diferença (arquivo rastreado e compartilhado vs configuração local à máquina) que explica por que uma regra colocada em `~/.gitignore_global` nunca aparece para os outros colaboradores, mesmo depois de um `git push`: ela nunca foi commitada, já que não vive no repositório.

---

## 📋 Recapitulando

| | |
|---|---|
| **Para lembrar** | `.gitignore` exclui arquivos do rastreamento do Git: nunca são sugeridos para adição, mesmo com `git add .`. As regras se aplicam por diretório, com `!padrão` para criar exceções; quando várias correspondem, a última vence. |
| **Ferramentas utilizáveis** | Padrões `*.ext`, `diretorio/`, `/caminho`, `!padrão`; `git rm --cached` para retirar do rastreamento um arquivo já rastreado; `git check-ignore -v` para encontrar a regra que se aplica. |
| **Armadilhas a evitar** | Adicionar um arquivo ao `.gitignore` **não tem nenhum efeito** se ele já está rastreado (já commitado): é preciso primeiro `git rm --cached` antes que a regra faça efeito. Em lista branca: esquecer `!.gitignore`, `!diretorio/` ou um arquivo de dependências. Achar que um arquivo ignorado também é ignorado pela compilação. |
| **Boas práticas** | Excluir dependências, segredos e arquivos gerados já na criação do repositório, antes do primeiríssimo commit. |
