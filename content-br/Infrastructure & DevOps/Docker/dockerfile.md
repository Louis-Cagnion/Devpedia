---
order: 2
---

# O Dockerfile

Um **Dockerfile** é uma receita em texto: uma sequência de instruções que descrevem como construir uma [imagem](/?c=infrastructure-devops&s=docker&p=concepts-de-base), etapa por etapa. O comando `docker build` a executa (é a construção, ou *build*) e produz a imagem, a partir da qual se iniciam contêineres.

## As instruções essenciais

O exemplo constrói um servidor web escrito para [Node.js](https://nodejs.org) (um programa que executa JavaScript fora de um navegador), sobre o [Alpine](https://alpinelinux.org) (uma distribuição Linux mínima). O [`npm`](https://docs.npmjs.com) é o gerenciador de pacotes do Node.js: instala as bibliotecas listadas em `package.json`.

```dockerfile
# imagem base: Node.js 20 sobre Alpine
FROM node:20-alpine
# diretório de trabalho para todas as instruções seguintes
WORKDIR /app

# copia os arquivos de dependências da máquina hospedeira para a imagem
COPY package*.json ./
# executa um comando DURANTE a construção da imagem
RUN npm install

# copia o resto do código-fonte
COPY . .

# variável de ambiente, disponível no build e na execução
ENV NODE_ENV=production
# documenta a porta usada, não abre nada
EXPOSE 3000

# comando executado na inicialização do CONTÊINER, não durante o build
CMD ["node", "server.js"]
```

| Instrução | Papel |
|---|---|
| `FROM` | Imagem base sobre a qual construir (primeira instrução, só `ARG` pode precedê-la) |
| `WORKDIR` | Muda o diretório atual para o resto do Dockerfile |
| `COPY` | Copia arquivos do **hospedeiro** (a máquina que roda o Docker) para a imagem |
| `ADD` | Como `COPY`, e ainda sabe [descompactar um arquivo local ou baixar um endereço](https://docs.docker.com/reference/dockerfile/#add) |
| `RUN` | Executa um comando durante a construção, seu resultado é guardado em uma nova camada |
| `ARG` | Valor disponível **somente durante a construção** |
| `ENV` | [Variável de ambiente](/?c=langages&s=bash&p=variables-denvironnement), guardada na imagem e visível no contêiner |
| `EXPOSE` | Documenta a [porta](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement#executar-um-servidor-local) (o número em que uma aplicação escuta) |
| `CMD` | Comando padrão na inicialização, substituível pela linha de comando |
| `ENTRYPOINT` | Programa fixo na inicialização, substituível somente com `docker run --entrypoint` |

> **`RUN` vs `CMD`**: `RUN` é executado uma vez, **durante** a construção (instalar pacotes, compilar código) e seu resultado fica congelado em uma camada. `CMD` nunca é executado durante o build: ele registra o comando a ser lançado **a cada inicialização** de um contêiner.

Escrito sem colchetes (`RUN npm install`), o `RUN` passa o comando a um [shell](/?c=langages&s=bash&p=scripts-et-shebang) (o programa que interpreta uma linha de comando). As armadilhas do shell se aplicam então, principalmente a injeção de comando se um valor externo for inserido sem cuidado na instrução.

## `WORKDIR` cria a pasta, sem colocar nada nela

```dockerfile
FROM alpine:3.22
# cria /srv/exemplo se não existir e depois entra nela
WORKDIR /srv/exemplo
# exibe a pasta atual e depois suas permissões
RUN pwd && ls -ld /srv/exemplo
```

Trecho da saída do build:

```text
/srv/exemplo
drwxr-xr-x    2 root     root          4096 Dec 27 18:34 /srv/exemplo
```

| O que o `WORKDIR` faz | O que ele não faz |
|---|---|
| Cria a pasta (proprietário `root`, o administrador): um `RUN mkdir -p` antes dele é inútil | Não coloca nenhum arquivo nela: esse é o papel do `COPY` |
| Aplica-se a todas as instruções seguintes, sem repetir `cd` | Não mexe em nenhuma pasta do hospedeiro |

## A imagem base: o que ela já contém

Uma imagem "enxuta" não traz quase nada. Em `debian:bookworm-slim` (uma versão reduzida da distribuição [Debian](https://www.debian.org)):

```bash
# command -v exibe o caminho de um programa, e nada se ele estiver ausente
docker run --rm debian:bookworm-slim sh -c 'command -v python3 nginx php node busybox perl'
# id exibe o usuário que executa o comando
docker run --rm debian:bookworm-slim id
```

`--rm` remove o contêiner no final (ver os [comandos essenciais](/?c=infrastructure-devops&s=docker&p=commandes-essentielles)).

| Programa | Presente |
|---|---|
| `python3`, `php`, `node` (linguagens) | Não |
| [`nginx`](https://nginx.org) (servidor web), [`busybox`](https://busybox.net) (pequenas ferramentas reunidas) | Não |
| `perl` (linguagem) | Sim, mas não é um servidor web |

Um [servidor web](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web) é, portanto, escolhido e depois instalado com `apt-get install` (o gerenciador de pacotes do Debian). Sem a instrução `USER`, o contêiner roda como `root` (`id` exibe `uid=0`): ver [Boas práticas e segurança](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite).

## O contêiner vive exatamente enquanto seu processo principal (PID 1)

Um **processo** é um programa em execução, identificado por um número, o **PID**. O processo lançado na inicialização do contêiner recebe o PID 1 dentro dele (cf. os [namespaces](/?c=infrastructure-devops&s=docker&p=concepts-de-base)): assim que ele termina, o contêiner para, qualquer que seja o número de outros processos ainda ativos.

### Quem é o PID 1?

É o comando que o Docker lança, não o primeiro programa que se avista na linha.

| Situação | PID 1 |
|---|---|
| `ENTRYPOINT` definido | O programa do `ENTRYPOINT` |
| Senão, comando após o nome da imagem em `docker run` | Esse comando |
| Senão | O comando do `CMD` |

Abaixo, o PID 1 é o `sh` (o shell), não o `sleep` (que espera um número de segundos):

```bash
# & lança sleep em segundo plano: sh não espera, exibe e termina
time docker run --rm alpine:3.22 sh -c 'sleep 3 & echo lancado'
# ; encadeia em primeiro plano: sh espera o fim do sleep antes do echo
time docker run --rm alpine:3.22 sh -c 'sleep 3; echo fim'
```

`time` mede a duração do comando que vem depois dele.

| Comando | Duração medida | O que acontece com o `sleep` |
|---|---|---|
| `sleep 3 & echo lancado` | cerca de 0,5 s | Morto pelo kernel (o núcleo do sistema) quando o `sh` termina |
| `sleep 3; echo fim` | cerca de 3,5 s | Vai até o fim |

A conferência é feita no hospedeiro Linux, depois que o contêiner para:

```bash
docker run --rm alpine:3.22 sh -c 'sleep 300 & echo lancado'
# ps aux lista os processos, grep mantém as linhas com "sleep 300"
ps aux | grep "[s]leep 300"    # não exibe nada: o sleep não existe mais
```

`|` envia a saída do `ps` para o `grep` ([redirecionamentos e pipes](/?c=langages&s=bash&p=redirections-et-pipes)). Os colchetes de `[s]leep` evitam que o `grep` encontre a si mesmo: o padrão `[s]` significa "a letra s", ao passo que a linha de comando do `grep` contém o texto `[s]leep`, que não corresponde.

### Não ocupar o PID 1 com um comando vazio

Um comando que nunca termina mas não faz **nada** (`tail -f /dev/null`, `sleep infinity`, `while true; do sleep 1; done`) é um mau reflexo para "manter o contêiner vivo": mascara o problema real (o serviço desejado parou ou nunca foi iniciado).

A boa prática é lançar como PID 1 o serviço desejado **em primeiro plano** (*foreground*). A maioria dos *daemons* (programas que rodam em segundo plano) tem uma opção que os impede de se destacar:

```dockerfile
# nginx fica em primeiro plano: o Docker tem um processo para monitorar
CMD ["nginx", "-g", "daemon off;"]
```

> **Nota:** o PID 1 tem um papel particular no Linux, independentemente do Docker (cf. [A gestão de processos](/?c=langages&s=bash&p=gestion-des-processus)). Um **sinal** é uma mensagem enviada a um processo; `SIGTERM` pede que ele pare (cf. [os sinais](/?c=langages&s=c&p=signaux-unix)). O kernel não aplica a ação padrão desse sinal ao PID 1 se ele não tiver instalado seu próprio manipulador: `docker stop` pode então parecer não fazer nada. É também o PID 1 que deve recolher (*reap*) os **zumbis**, processos terminados cujo resultado ninguém leu ainda.

## Combinar `ENTRYPOINT` e `CMD`: preparação fixa, comando substituível

Um Dockerfile pode combinar os dois:

```dockerfile
# programa fixo, lançado a cada inicialização
ENTRYPOINT ["/entrypoint.sh"]
# argumentos padrão, substituíveis
CMD ["node", "server.js"]
```

O Docker lança o `ENTRYPOINT` e passa a ele o `CMD` (ou o comando fornecido ao `docker run`) como argumentos: `/entrypoint.sh` recebe `node server.js`.

```bash
#!/bin/sh
# Preparação fixa, executada a cada inicialização do contêiner
chown -R app:app /data   # dá a pasta /data ao usuário app

exec "$@"                # substitui este script pelo comando recebido como argumentos
```

O [`exec "$@"`](/?c=langages&s=bash&p=architecture-dun-shell) substitui o processo do script pelo comando recebido, em vez de lançá-lo como subprocesso: o comando final passa a ser o PID 1.

| Fim do script | PID 1 | Efeito de um `docker stop` |
|---|---|---|
| `exec "$@"` | O serviço (`node server.js`) | O serviço recebe o sinal |
| `"$@"` sozinho | O script; o serviço é filho dele | O serviço pode nunca receber o sinal |

`docker run minha-imagem outro-comando` substitui o `CMD` sem mexer no `ENTRYPOINT`: a preparação comum permanece.

### Forma lista ou forma shell

`CMD`, `ENTRYPOINT` e `RUN` se escrevem de duas maneiras:

```dockerfile
# forma lista: cada elemento é um pedaço do comando, lançado sem shell
CMD ["echo", "versao ${VERSION}"]
# forma shell: o Docker lança /bin/sh -c "echo ..."
CMD echo "versao ${VERSION}"
```

Só uma das duas linhas fica em um Dockerfile real: apenas o último `CMD` conta. Com `ENV VERSION=2.0`:

| Forma | Saída na inicialização | PID 1 |
|---|---|---|
| Lista | `versao ${VERSION}` (nada é substituído, por falta de shell) | O programa |
| Shell | `versao 2.0` | `/bin/sh`; com um comando único, alguns shells (entre eles o do Alpine) se substituem por ele |

Na forma lista, `CMD ["sleep 1"]` procura um programa chamado `sleep 1`, espaço incluído, e falha na inicialização:

```text
exec: "sleep 1": executable file not found in $PATH
```

`$PATH` é a lista das pastas onde o sistema procura os programas. A escrita correta é `["sleep", "1"]`.

Um `ARG` só existe durante a construção: no contêiner em execução, a variável de mesmo nome fica vazia. Para mantê-la, copie-a em um `ENV`.

## Um script de inicialização precisa poder ser executado de novo

Uma política [`restart`](/?c=infrastructure-devops&s=docker&p=docker-compose#reinicio-automatico-em-caso-de-falha) relança **o mesmo contêiner**, com os arquivos escritos na execução anterior. O script deve, portanto, ser **idempotente**: executá-lo de novo dá o mesmo resultado que executá-lo uma vez.

O [`set -e`](/?c=langages&s=bash&p=scripts-et-shebang#parar-um-script-no-primeiro-erro-set-e) interrompe o script no primeiro comando que falhar. Este script funciona na primeira inicialização e falha em todas as seguintes:

```bash
#!/bin/sh
set -e               # para no primeiro erro
mkdir /data-app      # 2ª inicialização: "can't create directory '/data-app': File exists"
exec "$@"            # nunca alcançado depois da 1ª inicialização
```

A correção testa o próprio recurso, e só o publica quando está completo:

```bash
#!/bin/sh
set -e                                        # para no primeiro erro
if [ ! -f /data/app.conf ]; then              # a configuração está faltando?
    echo "port=3000" > /data/app.conf.tmp     # escreve em um arquivo provisório
    mv /data/app.conf.tmp /data/app.conf      # renomeado só se tudo deu certo
fi                                            # fim da condição
exec "$@"                                     # lança o serviço como PID 1
```

| Condição testada | Risco |
|---|---|
| "É a primeira instalação?", deduzida de outro indício | O recurso pode faltar mesmo que o indício exista |
| Arquivo de configuração escrito **antes** das outras etapas | Uma primeira execução fracassada fica mascarada: ao reiniciar, o arquivo existe, tudo é pulado e o serviço inicia preparado pela metade |
| O próprio recurso | A criação é tentada de novo enquanto ele faltar; se falhar por outro motivo, o `set -e` para o contêiner, que reinicia em loop: leia `docker logs` |

## Cada instrução cria uma camada, e a ordem importa

Cada `RUN`, `COPY` ou `ADD` adiciona uma **camada** (o registro dos arquivos modificados pela instrução), colocada em **cache** (guardada para ser reutilizada). Se uma instrução, os arquivos que ela copia e tudo o que a precede não mudaram, o Docker reutiliza a camada.

```dockerfile
# Ordem ruim: a menor mudança no código-fonte executa `npm install` de novo
COPY . .
RUN npm install

# Ordem boa: `npm install` só é refeito se os arquivos package*.json mudarem
COPY package*.json ./
RUN npm install
COPY . .
```

Os arquivos que mudam menos (dependências) são, portanto, copiados e instalados **antes** do código-fonte.

### O cache trabalha por instrução, não por arquivo

`COPY . .` é uma única instrução: um só arquivo modificado a refaz, **e refaz todas as seguintes**, mesmo que o texto delas não tenha mudado.

| Instrução | Build sem mudança | Depois de um comentário adicionado ao código |
|---|---|---|
| `COPY deps.txt /app/` | Em cache | Em cache |
| `RUN` (instalação) | Em cache | Em cache |
| `COPY . /app/` | Em cache | **Refeita** |
| `WORKDIR /app` | Em cache | **Refeita** |
| `RUN` (compilação) | Em cache | **Refeita** |

O terminal sinaliza uma etapa reutilizada com `CACHED` (construtor atual, BuildKit) ou `Using cache` (construtor antigo).

> **Armadilha:** achar que o Docker se comporta como o [`make`](/?c=langages&s=c&p=makefiles), a ferramenta de compilação que só recompila os arquivos modificados graças aos arquivos intermediários (*objetos*) já produzidos. Um `RUN make` colocado após uma cópia refeita parte de um contêiner novo, sem os objetos do build anterior: recompila tudo.

## `COPY`: uma cópia tirada no momento do build

A imagem contém os arquivos tal como estavam durante o `docker build`. Modificar depois o arquivo no hospedeiro não muda nem a imagem nem o contêiner.

```text
hospedeiro: page.txt ("antigo") --docker build--> imagem ("antigo") --docker run--> contêiner
hospedeiro: page.txt ("novo")                     imagem ("antigo")   sempre "antigo"
```

| Etapa após a modificação | Conteúdo servido |
|---|---|
| Novo contêiner, sem reconstruir | Antigo |
| Imagem reconstruída, contêiner **antigo** reiniciado | Antigo |
| Imagem reconstruída, contêiner **novo** | Novo |

Com o [Docker Compose](/?c=infrastructure-devops&s=docker&p=docker-compose), [`docker compose up -d --build`](/?c=infrastructure-devops&s=docker&p=docker-compose#rebuild-depois-de-uma-mudanca-no-dockerfile) reconstrói e depois recria os contêineres. Em caso de dúvida, abra o arquivo realmente servido (por exemplo, a folha de estilo no navegador) e procure a modificação.

A outra opção é o [bind mount](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#volumes-nomeados-vs-bind-mounts), que liga uma pasta do hospedeiro ao contêiner na inicialização:

| | `COPY` | Bind mount |
|---|---|---|
| Onde estão os arquivos | Uma cópia na imagem | No hospedeiro |
| O que fornecer na execução | Nada, a imagem é autônoma | A pasta, presente na máquina |
| Depois de uma modificação | Reconstruir e recriar o contêiner | Visível imediatamente |

## Baixar um arquivo e verificá-lo

Uma **impressão digital** (*hash*) é uma sequência de caracteres calculada a partir de um arquivo: um byte modificado a muda por inteiro. O `sha256sum` a calcula com o algoritmo SHA-256. Anotam-se a versão e a impressão esperada em `ARG`, e o build falha se não coincidirem.

```dockerfile
FROM alpine:3.22
# curl baixa um arquivo; apk é o gerenciador de pacotes do Alpine
RUN apk add --no-cache curl
# versão desejada e impressão digital publicada pelo autor (valores a substituir)
ARG VERSION=1.0
ARG IMPRESSAO=substituir_pela_impressao_publicada
# -f falha em um erro HTTP, -sS fica em silêncio salvo erro, -L segue os redirecionamentos,
# -o dá nome ao arquivo; depois "impressão, DOIS espaços, nome" é verificado por -c
RUN curl -fsSLo ferramenta.tar.gz "https://example.org/ferramenta-${VERSION}.tar.gz" \
    && echo "${IMPRESSAO}  ferramenta.tar.gz" | sha256sum -c -
```

O [`curl`](https://curl.se) é a ferramenta de download; `&&` só executa o que vem depois se o comando anterior tiver dado certo. O `-` final faz a linha a verificar ser lida da entrada do comando.

| Resultado | Mensagem do `sha256sum` | Build |
|---|---|---|
| Impressões idênticas | `ferramenta.tar.gz: OK` (o texto varia conforme o idioma e o sistema) | Continua |
| Impressões diferentes | `ferramenta.tar.gz: FAILED` | Para |

| Armadilha | Explicação |
|---|---|
| Prefixo `sha256:` | A interface de programação (API) das versões publicadas do [GitHub](https://github.com), um serviço que hospeda código, prefixa a impressão assim: retire o prefixo, o `sha256sum -c` não o espera |
| Achar que se está protegido de tudo | Se o arquivo e a impressão são publicados no mesmo lugar, detecta-se uma corrupção, não uma [fonte comprometida](/?c=securite&s=cybersecurite&p=securite-des-dependances) |

## Os builds multi-estágio

Um build multi-estágio separa o ambiente de **compilação** (pesado: compilador, ferramentas de build) do ambiente de **execução** (leve: apenas o programa final). O [resultado de uma compilação](/?c=langages&s=c&p=compilation) não precisa da cadeia de ferramentas (*toolchain*) que o produziu.

```dockerfile
# Etapa 1: compilação, com toda a toolchain Go
FROM golang:1.22 AS builder
WORKDIR /app
COPY . .
RUN go build -o servidor

# Etapa 2: execução, imagem mínima sem nenhuma ferramenta de compilação
FROM alpine:3.19
# retoma só o binário produzido pela etapa "builder"
COPY --from=builder /app/servidor /usr/local/bin/servidor
CMD ["servidor"]
```

Apenas o binário `servidor` (o arquivo executável produzido) passa para a imagem final: o compilador [Go](https://go.dev) (várias centenas de MB) não faz parte dela.

## `.dockerignore`

Funciona como o [`.gitignore`](/?c=qualite-performance-et-outils&s=git&p=gitignore), mas para o `docker build`: os arquivos listados nunca são enviados ao motor Docker, mesmo com um `COPY . .`.

```text
# bibliotecas instaladas, reinstaladas na imagem
node_modules/
# histórico do Git
.git/
# logs
*.log
# segredos locais
.env
```

Excluir `node_modules/` acelera o build; excluir `.env` evita embarcar um segredo na imagem (ver [Boas práticas e segurança](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite)).

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Copiar todo o código antes de instalar as dependências | Elas são reinstaladas a cada modificação |
| Esperar que o Docker recompile só o arquivo modificado | Tudo o que vem depois da cópia é refeito |
| Modificar um arquivo sem reconstruir a imagem nem recriar o contêiner | A versão antiga continua sendo servida |
| Manter o contêiner vivo com `sleep infinity` ou `tail -f` | A falha do serviço de verdade fica mascarada |
| Deixar o serviço em segundo plano atrás de `&` | O PID 1 termina, o contêiner para |
| Omitir `exec` antes de `"$@"` | O serviço pode não receber o sinal de parada |
| `CMD ["sleep 1"]` ou `${VARIAVEL}` na forma lista | Programa não encontrado, ou texto não substituído |
| Script de inicialização que não pode ser executado de novo | O contêiner falha a cada reinicialização |
| Supor que um programa existe em uma imagem enxuta | O comando não existe |

## Boas práticas

| Prática | Por quê |
|---|---|
| Copiar os arquivos de dependências antes do código-fonte | O cache evita uma reinstalação |
| Lançar o serviço de verdade em primeiro plano, como PID 1 | O contêiner acompanha o estado do serviço |
| Terminar um script de entrypoint com `exec "$@"` | O serviço recebe os sinais |
| Escrever um elemento por argumento na forma lista | O comando é lançado tal e qual |
| Testar a existência do recurso no script de inicialização | A reinicialização não quebra nada |
| Verificar a impressão digital de um arquivo baixado | Um arquivo alterado interrompe o build |
| Usar um build multi-estágio | Só o programa final é entregue |
| Manter um `.dockerignore` | Build mais leve, segredos excluídos |

## O que reter

| Noção | Resumo |
|---|---|
| Dockerfile | A receita de uma imagem, instrução por instrução |
| `RUN` / `CMD` | Durante a construção / a cada inicialização |
| Cache | Por instrução: uma instrução refeita arrasta todas as seguintes |
| `COPY` / bind mount | Cópia congelada no build / pasta do hospedeiro vista ao vivo |
| PID 1 | O contêiner vive exatamente enquanto ele viver |
| `ENTRYPOINT` + `CMD` | Preparação fixa seguida de um comando substituível |
| Ferramentas | `FROM`, `WORKDIR`, `COPY`, `RUN`, `CMD`, builds multi-estágio, `.dockerignore` |
