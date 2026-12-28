---
order: 12
---

# Usuários, permissões e links

No Linux, cada ação é feita em nome de um usuário, e cada arquivo diz quem pode mexer nele. Este capítulo explica quem é afetado por essas permissões, por que um diretório não se comporta como um arquivo e como um link designa um arquivo sem copiá-lo.

Ele supõe conhecidos o [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), os [caminhos](/?c=fondamentaux&s=bases-de-l-informatique&p=arborescence-et-chemins), os [comandos básicos](/?c=langages&s=bash&p=commandes-de-base) e a [leitura das permissões](/?c=langages&s=bash&p=permissions-et-fichiers) (`ls -l`, `chmod`).

## Usuários, grupos e proprietário

| Palavra | Definição |
|---|---|
| **Usuário** | Uma conta em nome da qual programas são executados: uma pessoa ou um serviço |
| **UID** (*User ID*) | O número que identifica um usuário; o sistema raciocina sobre esse número, o nome serve aos humanos |
| **Grupo** | Um conjunto de usuários, para lhes dar permissões de uma só vez |
| **GID** (*Group ID*) | O número que identifica um grupo |
| **`root`** | O administrador, o usuário de UID 0 |

O comando `id` exibe quem se é. Exemplo para uma usuária chamada `alice`:

```bash
id  # exibe: uid=1000(alice) gid=1000(alice) grupos=1000(alice),27(sudo)
```

`uid` é o número dela, `gid` seu grupo principal, e `grupos` a lista de todos os grupos de que ela faz parte.

Cada arquivo tem **um proprietário** (um usuário) e **um grupo**. `ls -l` os exibe:

```bash
ls -l relatorio.txt  # -rw-r----- 1 alice projeto 120 ... relatorio.txt
```

Aqui `alice` é a proprietária e `projeto` o grupo. As permissões são lidas de três em três: `rw-` para a proprietária, `r--` para o grupo, `---` para os outros. Apenas um desses três blocos se aplica a uma determinada pessoa:

| Quem pede o acesso | Bloco aplicado |
|---|---|
| A proprietária do arquivo | O primeiro |
| Senão, um membro do grupo do arquivo | O segundo |
| Senão, todos os demais | O terceiro |

A escolha para no primeiro que corresponde: uma proprietária sem permissão de leitura não lê seu arquivo, mesmo que o grupo e os outros possam.

```bash
echo x > nota.txt   # cria um arquivo contendo "x"
chmod u= nota.txt   # retira todas as permissões do proprietário
ls -l nota.txt      # começa com ----: o proprietário não tem mais nenhuma permissão
cat nota.txt        # recusado: "Permissão negada"
chmod u=rw nota.txt # devolve leitura e escrita ao proprietário
```

## `r`, `w` e `x`: arquivo contra diretório

Um diretório é uma lista de nomes, cada um designando um arquivo ou outro diretório. As mesmas letras, portanto, não têm o mesmo sentido ali.

| Permissão | Em um arquivo | Em um diretório |
|---|---|---|
| `r` (leitura) | Ler seu conteúdo | Ler a lista de nomes |
| `w` (escrita) | Modificar seu conteúdo | Criar, renomear ou excluir itens (com `x`) |
| `x` (execução) | Executá-lo como programa | **Atravessá-lo**: acessar o que ele contém |

```bash
mkdir pasta                 # cria um diretório
echo ola > pasta/nota.txt   # guarda nele um arquivo contendo "ola"
chmod u=r pasta             # somente leitura para o proprietário
ls pasta                    # os nomes aparecem: nota.txt
cat pasta/nota.txt          # recusado: sem "x", não se pode entrar
chmod u=x pasta             # só travessia
ls pasta                    # recusado: a lista não pode ser lida
cat pasta/nota.txt          # exibe: ola (o nome é conhecido)
chmod u=rx pasta            # leitura e travessia, sem escrita
touch pasta/novo.txt        # recusado: não se pode criar nada
rm pasta/nota.txt           # recusado: não se pode excluir nada
chmod u=rwx pasta           # devolve todas as permissões
```

Consequência pouco intuitiva: **excluir um arquivo depende das permissões do diretório**, não das do arquivo. `rm` retira um nome da lista.

```bash
chmod a-w pasta/nota.txt  # o arquivo se torna não modificável
rm -f pasta/nota.txt      # e mesmo assim é excluído: o diretório é modificável
```

Sem `-f` (*force*), `rm` pede confirmação em um terminal antes de excluir um arquivo protegido contra escrita.

Uma exceção: o **bit pegajoso** (*sticky bit*), indicado por `t` no lugar do último `x`. Em um diretório assim, só o proprietário do arquivo ou do diretório (ou `root`) pode excluir ou renomear um arquivo. É o caso de `/tmp`, o diretório temporário compartilhado:

```bash
ls -ld /tmp  # drwxrwxrwt ... root root ... /tmp
```

## `root` contorna as permissões

`root` lê e modifica os arquivos e atravessa os diretórios, quaisquer que sejam as permissões. Para executar um arquivo, ainda é preciso que ao menos um dos três `x` esteja presente (manual [`path_resolution`](https://man7.org/linux/man-pages/man7/path_resolution.7.html)).

| Ação | Usuário comum | `root` |
|---|---|---|
| Ler ou escrever um arquivo sem permissão | Recusado | Autorizado |
| Executar um arquivo sem nenhum `x` | Recusado | Recusado |
| Mudar o proprietário de um arquivo | Recusado | Autorizado |

Um erro cometido como `root` não é, portanto, barrado por nenhuma permissão: um comando mal direcionado pode sobrescrever os arquivos do sistema. Para construir um programa a partir do seu código, trabalhe com um usuário comum e só peça os direitos de administrador na etapa que os exige, com [`sudo`](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe). Veja [proteger o host de uma construção](/?c=langages&s=bash&p=environnement-propre-d-un-shell#a-ligacao-com-o-menor-privilegio).

## Mudar o proprietário: `chown`

A [sintaxe de `chown`](/?c=langages&s=bash&p=permissions-et-fichiers#chown-mudar-o-proprietario) é `chown usuario:grupo arquivo`. Nem todos podem usá-lo:

| Mudança | Quem pode |
|---|---|
| O proprietário de um arquivo | Somente `root` |
| O grupo de um arquivo | `root`, ou o proprietário para um grupo de que é membro |

```bash
chown nobody relatorio.txt           # recusado: "Operação não permitida"
sudo chown bob relatorio.txt         # com os direitos de root: o proprietário passa a ser bob
```

`nobody` é uma conta sem privilégios presente no sistema, usada aqui como exemplo de "outra pessoa". `chgrp grupo arquivo` muda apenas o grupo.

## Link simbólico e link físico

Um [link simbólico](/?c=langages&s=bash&p=commandes-de-base#criar-um-atalho-ln-s) é uma entrada de diretório que **armazena um caminho**. Um link físico é um segundo nome para o mesmo conteúdo.

```bash
mkdir docs atalhos                    # dois diretórios
echo nota > docs/nota.txt             # um arquivo
ln -s ../docs/nota.txt atalhos/n      # link simbólico "n" em "atalhos"
ls -l atalhos                         # lrwxrwxrwx ... n -> ../docs/nota.txt
readlink atalhos/n                    # exibe o caminho armazenado: ../docs/nota.txt
cat atalhos/n                         # exibe: nota
rm docs/nota.txt                      # exclui o alvo
cat atalhos/n                         # erro: o link não leva mais a lugar nenhum
```

`ls -l` sinaliza um link pela letra `l` no início e pela seta `->`. Um caminho relativo armazenado em um link é lido a partir do **diretório que contém o link**, não do diretório em que se está: daí o `..` (o diretório pai) no exemplo.

| Propriedade | Link simbólico | Link físico |
|---|---|---|
| O que ele contém | Um caminho escrito | O mesmo arquivo, sob outro nome |
| Número de **inode** (identificador do arquivo no disco, `ls -i`) | O próprio | O mesmo do original |
| O primeiro nome é excluído | O link fica quebrado | O conteúdo continua legível |
| Para um diretório | Possível | Recusado |
| Para outro sistema de arquivos (outra partição) | Possível | Recusado |

```bash
echo nota > a      # um arquivo "a"
ln a b             # link físico "b": um segundo nome
ln -s a c          # link simbólico "c": ele contém o caminho "a"
ls -li a b c       # "a" e "b" têm o mesmo número de inode, "c" outro
rm a               # retira o nome "a"
cat b              # exibe: nota
cat c              # erro: o caminho "a" não existe mais
```

## A ordem dos argumentos de `ln`

O alvo (o que existe) vem **primeiro**, o nome do link a criar **depois**: `ln -s ALVO LINK`.

A inversão é perigosa com `-f` (*force*), que substitui o arquivo de destino. Caso real: no Ubuntu, `/bin/sh` leva a `dash`, um shell pequeno, e algumas construções exigem que ele leve ao Bash. O comando certo é `ln -sf /bin/bash /bin/sh`. Invertido, `ln -sf /bin/sh /bin/bash` substitui o programa Bash por um link: o Bash está perdido.

O mesmo acidente, repetido sem risco com arquivos falsos em um diretório de teste:

```bash
echo 'programa bash' > bash   # arquivo falso "bash"
echo 'programa dash' > dash   # arquivo falso "dash"
ln -s dash sh                 # "sh" leva a "dash", como no Ubuntu
ln -sf sh bash                # ordem invertida: "bash" é sobrescrito por um link para "sh"
ls -l                         # bash -> sh, e sh -> dash
cat bash                      # exibe: programa dash (o conteúdo original se perdeu)
```

Sem `-f`, `ln` se recusa a sobrescrever ("O arquivo existe"). Sempre confira com `ls -l` depois de criar um link.

## `/bin` que leva a `usr/bin`

Muitas distribuições Linux (sistemas completos construídos em torno do kernel) recentes guardam os programas sob `/usr` e deixam na raiz links simbólicos para que os caminhos antigos continuem válidos. Observado no Ubuntu 24.04:

```bash
ls -ld /bin /sbin /lib  # -d: a linha de cada entrada, não o seu conteúdo
# /bin -> usr/bin
# /sbin -> usr/sbin
# /lib -> usr/lib
```

| Caminho pedido | Arquivo realmente alcançado |
|---|---|
| `/bin/ls` | `/usr/bin/ls` |
| `/sbin/...` | `/usr/sbin/...` |
| `/lib/...` | `/usr/lib/...` |

O papel habitual de cada diretório é descrito no capítulo sobre a [hierarquia de arquivos](/?c=infrastructure-devops&s=systemes-d-exploitation&p=hierarchie-des-fichiers-linux-fhs).

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Proteger um arquivo como somente leitura para impedir que seja excluído | O diretório decide: um diretório modificável permite excluí-lo |
| Dar `r` sem `x` em um diretório | Os nomes aparecem, o conteúdo continua inacessível |
| Fazer tudo como `root` | Um erro não é barrado por nenhuma permissão |
| Mover um link simbólico de caminho relativo | O alvo é procurado a partir do novo diretório |
| Inverter os argumentos de `ln -sf` | O alvo previsto é sobrescrito |

## Boas práticas

| Prática | Por quê |
|---|---|
| Trabalhar com um usuário comum | As permissões limitam os estragos de um erro |
| Verificar as permissões do diretório (`ls -ld`) antes de procurar por que um arquivo resiste | A exclusão e a criação dependem dele |
| Criar um link com `ln -s` sem `-f` e conferir com `ls -l` | Um arquivo existente não é sobrescrito |
| Compartilhar por um grupo em vez de abrir as permissões "outros" | Só os membros do grupo ganham acesso |

## O que reter

| Assunto | A reter |
|---|---|
| Quem | Um usuário (UID), grupos (GID); cada arquivo tem um proprietário e um grupo |
| Qual bloco de permissões | Proprietário, senão grupo, senão outros: só um se aplica |
| Diretório | `r` lista os nomes, `x` atravessa, `w` e `x` criam ou excluem |
| `root` | Contorna as permissões |
| Links | Simbólico: um caminho armazenado (`ln -s ALVO LINK`); físico: um segundo nome |
