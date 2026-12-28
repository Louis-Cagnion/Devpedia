---
order: 5
---

# Docker Compose

Um projeto real raramente envolve um único contêiner: uma API, seu banco de dados, um cache, um **reverse proxy** (um servidor que recebe todas as requisições de entrada e as redireciona ao serviço interno correto, [Nginx](https://nginx.org) ou [Traefik](https://doc.traefik.io/traefik/) por exemplo, servindo de ponto de entrada único)... Encadear `docker run` na mão logo se torna inviável. O **Docker Compose** descreve todos esses serviços em um único arquivo declarativo no formato [**YAML**](https://yaml.org/spec/1.2.2/) (*YAML Ain't Markup Language*: um formato de texto estruturado por indentação, amplamente usado para configuração), `docker-compose.yml`, e os inicia juntos.

## Um exemplo completo

```yaml
services:
  api:
    build: .                    # constroi a imagem a partir do Dockerfile do diretório atual
    ports:
      - "8080:3000"
    environment:
      - DATABASE_URL=mysql://banco:3306/app
    depends_on:
      - banco

  banco:
    image: mysql:8               # usa diretamente uma imagem existente, sem build
    volumes:
      - dados-mysql:/var/lib/mysql
    environment:
      - MYSQL_ROOT_PASSWORD=mudeisso

volumes:
  dados-mysql:
```

```bash
# constroi (se necessário) e inicia todos os serviços em segundo plano
docker compose up -d
docker compose logs -f api    # acompanha os logs de um serviço específico
docker compose down           # para e remove os contêineres (os volumes nomeados sobrevivem)
```

> **YAML é sensível à indentação**, exatamente como [Python](/?c=langages-de-programmation&s=python&p=python): duas linhas no mesmo nível devem ter a mesma indentação, e uma tabulação geralmente é inválida ali (YAML só aceita espaços). Um erro de indentação muda silenciosamente a estrutura do documento em vez de provocar um erro explícito: é o primeiro ponto a verificar em caso de comportamento inesperado.

## O que o Compose automatiza

- **A rede**: todos os serviços de um mesmo arquivo são colocados automaticamente em uma rede comum: `banco` já é alcançável pelo nome a partir de `api`, sem `docker network create` manual (veja [Volumes e redes](/?c=docker&p=volumes-et-reseaux)).
- **A ordem de inicialização**: `depends_on` inicia `banco` antes de `api`. Isso garante a ordem de **inicialização** do contêiner, não que o serviço interno (aqui o [MySQL](https://dev.mysql.com/doc/)) já esteja pronto para aceitar conexões: uma aplicação que se conecta cedo demais ainda precisa prever uma nova tentativa (cf. [Esperar sem perder tempo](/?c=performance&p=attentes-et-temps-morts), tópico Performance) em vez de supor que o banco responde já no primeiro instante.
- **Os volumes declarados uma vez**: `dados-mysql` definido no final do arquivo é criado automaticamente se ainda não existir.

## Os volumes de um serviço

A chave `volumes:` de um serviço [monta](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#volumes-nomeados-vs-bind-mounts) pastas no contêiner dele. A forma da origem, à esquerda do `:`, decide o tipo de montagem:

| Escrita | Origem | Montagem |
|---|---|---|
| `./paginas:/srv/paginas` | Um caminho | **Bind mount**: uma pasta do hospedeiro (a máquina que roda o Docker) |
| `dados:/srv/dados` | Um nome simples | **Volume nomeado**, a declarar na seção `volumes:` do final |
| `./paginas:/srv/paginas:ro` | `:ro` (*read only*) no fim da linha | O contêiner lê a pasta, mas não pode escrever nela |

```yaml
services:
  site:                              # nome do serviço
    image: alpine:3.22               # pequena imagem Linux
    volumes:
      - ./paginas:/srv/paginas:ro    # pasta do hospedeiro, somente leitura
      - dados:/srv/dados             # volume nomeado
    command: ["ls", "/srv/paginas"]  # lista a pasta montada e para

volumes:
  dados:                             # declaração do volume nomeado
```

### Verificar o arquivo sem executar nada

`docker compose config` lê o arquivo e exibe a versão completa, com os caminhos calculados.

```bash
# exibe a configuração tal como o Compose a entende
docker compose config
# mantém só os erros: silencioso se o arquivo for válido
docker compose -f compose.yaml config > /dev/null
```

`-f` indica o arquivo a ler. `> /dev/null` [descarta a saída normal](/?c=langages&s=bash&p=redirections-et-pipes). Trecho da saída para o bind mount acima:

```text
      - type: bind
        source: /home/usuario/projeto/paginas
        target: /srv/paginas
        read_only: true
        bind:
          create_host_path: true
```

| Linha | O que ela ensina |
|---|---|
| `source:` | `./paginas` parte da pasta do arquivo compose, não daquela onde o comando é digitado |
| `create_host_path: true` | Uma pasta de origem ausente é criada vazia (pertencente ao `root`, o administrador) |

Um erro de digitação no caminho, portanto, não provoca nenhum erro: o serviço vê uma [pasta vazia](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#quando-a-pasta-do-hospedeiro-nao-existe).

Já um volume nomeado esquecido na seção do final faz a leitura do arquivo falhar (aqui serviço `a`, volume `vol`):

```text
service "a" refers to undefined volume vol: invalid compose project
```

### Um serviço pode não ter nenhum volume

Um serviço **sem estado** não guarda nenhum dado próprio. É o caso de uma ferramenta de administração de banco de dados como o [Adminer](https://www.adminer.org): seus arquivos estão na imagem, e ele age sobre o banco enviando consultas pela rede. O volume dos dados diz respeito só ao servidor do banco.

### `docker run` não lê o arquivo compose

Os `volumes:`, `ports:` e `networks:` de um serviço só se aplicam com `docker compose`. Executada por `docker run`, a mesma imagem não tem nenhum desses ajustes.

```bash
# o serviço monta ./paginas: a lista dos arquivos aparece
docker compose up
# mesma imagem sem -v: "ls: /srv/paginas: No such file or directory"
docker run --rm alpine:3.22 ls /srv/paginas
```

Se a imagem já contiver a pasta, mas vazia, o programa mostra apenas uma pasta vazia, sem erro. Com `docker run`, a montagem é pedida com [`-v`](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#volumes-nomeados-vs-bind-mounts).

## Rebuild depois de uma mudança no Dockerfile

O Compose não reconstrói uma imagem automaticamente a cada `up` se ela já existe em cache:

```bash
docker compose up -d --build   # força a reconstrução das imagens antes de iniciar
```

Na hora de construir, este aviso pode aparecer:

```text
Docker Compose is configured to build using Bake, but buildx isn't installed
```

[Bake](https://docs.docker.com/build/bake/) é uma ferramenta de build do Docker, fornecida pela extensão [buildx](https://github.com/docker/buildx). O aviso sinaliza a ausência dela e não interrompe o build: a imagem é construída mesmo assim.

### `KeyError: 'ContainerConfig'` com `docker-compose`

`docker-compose`, com hífen, é o antigo programa da versão 1, escrito em [Python](/?c=langages-de-programmation&s=python&p=python). `docker compose`, sem hífen, é a versão 2, integrada ao comando `docker`. Com o `docker-compose` 1.29.2, um segundo `up --build` pode falhar com esta mensagem:

```text
KeyError: 'ContainerConfig'
```

`KeyError` é o erro que o Python levanta quando um programa pede uma **chave** (o nome sob o qual um dado é guardado) que não existe. O contêiner antigo pode então continuar rodando: o site responde, mas com os arquivos anteriores à reconstrução.

```bash
# primeiro remove os contêineres antigos, depois reconstrói
docker-compose down
docker-compose up --build
# ou usar a versão 2
docker compose up --build
```

## Reinício automático em caso de falha

Por padrão, um contêiner que trava permanece parado; `restart` define a conduta a seguir:

| Valor | Comportamento |
|---|---|
| `no` (padrão) | Nunca reinicia automaticamente |
| `on-failure` | Reinicia apenas se o processo principal terminar com código de erro |
| `always` | Sempre reinicia, inclusive depois de um `docker stop` seguido de um reinício do daemon Docker |
| `unless-stopped` | Como `always`, exceto se o contêiner foi explicitamente parado (`docker stop`) antes do reinício do daemon |

```yaml
services:
  api:
    build: .
    restart: unless-stopped   # reinicia após uma falha ou um reboot da máquina hospedeira
```

## Declarar explicitamente sua rede

O Compose cria uma rede padrão mesmo sem a seção `networks:` (cf. acima); declará-la explicitamente continua preferível assim que se quer dar um nome claro a ela ou usar várias redes distintas (ex. isolar o banco de dados do resto):

```yaml
services:
  api:
    networks:
      - minha-rede
  banco:
    networks:
      - minha-rede

networks:
  minha-rede:
```

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Indentar mal o YAML | A estrutura do documento pode mudar sem erro explícito |
| Supor que um serviço está pronto assim que inicia | `depends_on` só garante a ordem de inicialização |
| Esquecer de declarar um volume nomeado no fim do arquivo | `refers to undefined volume` |
| Errar o caminho de um bind mount | Uma pasta vazia é criada, sem erro |
| Executar a imagem com `docker run` esperando os ajustes do arquivo compose | Nem volume, nem porta, nem rede do serviço |

## Boas práticas

| Prática | Por quê |
|---|---|
| Prever uma nova tentativa de conexão na aplicação | O banco pode não responder já no primeiro instante |
| Declarar as redes a nomear ou isolar | Só os serviços envolvidos se enxergam |
| Executar `docker compose config` após uma modificação | O arquivo é validado sem iniciar nada |
| Acrescentar `:ro` a uma montagem que o serviço só lê | Ele não pode modificar os arquivos do hospedeiro |
| Passar as senhas por [secrets do Compose](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#secrets-do-docker-compose-vs-simples-variaveis-de-ambiente) | Um arquivo montado, não uma variável de ambiente |

## O que reter

| Noção | Resumo |
|---|---|
| Docker Compose | Vários serviços descritos em um arquivo YAML, iniciados juntos |
| Rede | Uma rede comum é criada automaticamente |
| `depends_on` | Ordena a inicialização, sem esperar que o serviço esteja pronto |
| Volumes de um serviço | Um caminho gera um bind mount, um nome simples um volume nomeado |
| Ferramentas | `docker compose up -d`, `logs -f`, `down`, `config`, `restart: unless-stopped` |
