---
order: 4
---

# Volumes e redes

## O sistema de arquivos de um contêiner é efêmero

Um [contêiner](/?c=infrastructure-devops&s=docker&p=concepts-de-base) grava seus arquivos na sua **camada gravável**, um espaço próprio dele, colocado sobre a imagem. Essa camada desaparece quando o contêiner é removido. O que recomeça do zero é a **criação** de um contêiner, não a sua reinicialização.

| Ação | Camada gravável |
|---|---|
| `docker stop` e depois `docker start` (parar e reiniciar o mesmo contêiner) | Conservada |
| `docker rm` (remover) e depois `docker run` (criar) | Perdida: o novo contêiner parte da imagem |
| `docker compose up -d --force-recreate` | Perdida: os contêineres são recriados |

```bash
# cria um contêiner chamado teste, que fica em execução por 10 minutos (-d: em segundo plano)
docker run -d --name teste alpine:3.21 sleep 600
# grava um arquivo na sua camada gravável
docker exec teste sh -c 'echo nota > /nota.txt'
# para e depois reinicia o mesmo contêiner
docker stop teste
docker start teste
# exibe "nota": o arquivo continua lá
docker exec teste cat /nota.txt
# remove o contêiner (-f: mesmo em execução), e a camada dele junto
docker rm -f teste
```

O [Docker Compose](/?c=infrastructure-devops&s=docker&p=docker-compose) descreve e inicia vários contêineres a partir de um arquivo. Ele recria um contêiner quando a configuração muda, ou a pedido com `--force-recreate`. Para manter dados além disso, é preciso um **volume**: um espaço de armazenamento fora do contêiner, depois **montado** (conectado) em uma de suas pastas.

```bash
# -d: segundo plano; -e: variável de ambiente (a senha exigida pela imagem)
# -v: monta o volume meus-dados na pasta dos dados do MySQL
docker run -d -e MYSQL_ROOT_PASSWORD=teste -v meus-dados:/var/lib/mysql mysql:8
```

Aqui, `meus-dados` é um **volume nomeado**, gerenciado pelo Docker e armazenado independentemente de qualquer contêiner. Remover o contêiner não remove o volume: um novo contêiner ligado ao mesmo volume reencontra os dados do [banco de dados](/?c=donnees&s=bases-de-donnees&p=bases-de-donnees) [MySQL](https://dev.mysql.com/doc/).

## Volumes nomeados vs bind mounts

Um **bind mount** monta no contêiner uma pasta do **hospedeiro**, ou seja, da máquina que roda o Docker.

| | Volume nomeado | Bind mount |
|---|---|---|
| Localização | Gerenciado pelo Docker, caminho interno irrelevante | Um caminho **preciso** da máquina hospedeira |
| Sintaxe | `-v meus-dados:/caminho` | `-v /caminho/hospedeiro:/caminho` (o caminho do hospedeiro começa com `/` ou `./`) |
| Uso típico | Dados persistentes de um banco de dados, de um serviço | Código-fonte em desenvolvimento, para ver as mudanças sem reconstruir a imagem |

```bash
# $(pwd) é substituído pela pasta atual do terminal, montada aqui em /app
docker run -v "$(pwd):/app" meu-app:1.0
```

A diferença entre bind mount e cópia na imagem é detalhada em [O Dockerfile](/?c=infrastructure-devops&s=docker&p=dockerfile#copy-uma-copia-tirada-no-momento-do-build).

### Uma montagem esconde o que a imagem continha

> **Armadilha frequente em desenvolvimento:** um bind mount em `/app` esconde por completo o que a imagem havia copiado ali na construção. Se a imagem instala as dependências em `/app/node_modules` (a pasta das bibliotecas de um programa [Node.js](https://nodejs.org)) e a pasta do hospedeiro não as tem, o contêiner inicia sem elas.

Um volume nomeado **vazio** se comporta de outra forma: na primeira montagem, o Docker copia para ele o que a imagem continha nesse lugar.

### Quando a pasta do hospedeiro não existe

| Forma de montar | Pasta ausente no hospedeiro |
|---|---|
| `-v /caminho/ausente:/data` | O Docker a cria, vazia, em nome do `root` |
| `--mount type=bind,source=/caminho/ausente,target=/data` (escrita longa) | Erro `bind source path does not exist` |

Com `-v`, portanto, um erro de digitação no caminho passa despercebido: o contêiner vê uma pasta vazia.

### A quem pertencem os arquivos gravados

No Linux, cada arquivo pertence a um usuário, identificado por um número, o **UID**. O `root`, o administrador, tem o número 0. Um contêiner compartilha o [kernel](/?c=infrastructure-devops&s=docker&p=concepts-de-base#por-baixo-do-capo-namespaces-e-cgroups) (o núcleo do sistema) do hospedeiro: com a instalação habitual do Docker no Linux, o `root` do contêiner é o mesmo usuário 0 do hospedeiro.

```bash
# cria no hospedeiro a pasta a compartilhar
mkdir compartilhado
# o contêiner, que roda como root, cria um arquivo vazio nessa pasta
docker run --rm -v "$(pwd)/compartilhado:/compartilhado" alpine:3.21 touch /compartilhado/nota.txt
# no hospedeiro: lista a pasta com proprietários e permissões
ls -l compartilhado
# -rw-r--r-- 1 root root 0 ... nota.txt
```

`--rm` remove o contêiner assim que ele termina. A leitura da saída do `ls -l` é explicada em [Permissões e arquivos](/?c=langages&s=bash&p=permissions-et-fichiers). Um usuário comum não consegue modificar `nota.txt`. Definir um [usuário não `root`](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#nunca-rodar-um-conteiner-como-root) limita esse problema.

### Não montar uma pasta que serve para outra coisa

Na inicialização, algumas imagens mudam o proprietário da pasta montada. É o caso da imagem [PostgreSQL](https://www.postgresql.org/docs/) (um banco de dados): antes mesmo de verificar se a pasta de dados está vazia, ela a entrega ao seu usuário `postgres` (UID 999), com as permissões `700` (só o proprietário acessa).

```bash
# projeto/ já contém dois arquivos seus (seu UID aqui é 1000)
docker run --rm -e POSTGRES_PASSWORD=teste \
  -v "$(pwd)/projeto:/var/lib/postgresql/data" postgres:17
# initdb: error: directory "/var/lib/postgresql/data" exists but is not empty
```

O `initdb`, o programa que prepara um banco novo, recusa uma pasta não vazia. O estrago, porém, já está feito:

| `projeto/` no hospedeiro | Antes | Depois |
|---|---|---|
| Proprietário da pasta e dos arquivos | UID 1000 | UID 999 |
| Permissões da pasta | `775` | `700` |
| `ls projeto` pelo autor | Funciona | `Permissão negada` |

O `ls -l` exibe então o nome da conta do hospedeiro que tem o número 999, ou apenas esse número. O caminho montado depende da versão da imagem: a documentação da imagem indica o correto.

## Listar e remover os volumes

```bash
# lista todos os volumes da máquina
docker volume ls
# lista os que nenhum contêiner usa (dangling: "deixado solto")
docker volume ls -f dangling=true
# remove um volume e seus dados
docker volume rm meus-dados
```

| Situação | Resultado |
|---|---|
| Volume usado por um contêiner, mesmo parado | Recusa: `volume is in use` |
| Contêiner removido e depois `docker volume rm` | Volume e dados removidos |
| Reutilizar depois o mesmo nome com `-v` | Um volume **novo** é criado, sem os dados antigos |

A contrapartida de um volume nomeado: gerenciado pelo Docker, ele é menos visível que uma pasta. Seus dados sobrevivem ao contêiner, e dados sensíveis podem ficar esquecidos nele. Reler de tempos em tempos o `docker volume ls` os revela.

## Um volume nomeado fixado a um caminho de hospedeiro preciso

O Docker permite um híbrido: um volume nomeado (gerenciado e listado como tal) cujo **driver**, o componente que gerencia o armazenamento, aponta para uma pasta escolhida do hospedeiro. No Compose, isso se escreve em [YAML](https://yaml.org/spec/1.2.2/), um formato de texto estruturado pela indentação:

```yaml
volumes:                 # volumes declarados pelo projeto
  dados_bd:              # nome do volume
    driver: local        # driver padrão do Docker
    driver_opts:         # opções passadas ao driver
      type: none         # nenhum sistema de arquivos particular a montar
      o: bind            # montagem de uma pasta existente
      device: /home/usuario/dados/bd          # pasta do hospedeiro, caminho absoluto
```

Esse volume aparece em `docker volume ls`, estando ao mesmo tempo ligado a uma pasta conhecida, em vez do caminho interno dos volumes padrão (`/var/lib/docker/volumes/...`).

| Ponto a conhecer | Comportamento |
|---|---|
| Pasta ausente na inicialização do contêiner | Erro `no such file or directory`: crie-a antes com `mkdir -p` |
| `docker volume rm` ou `docker compose down -v` | O volume é removido, a pasta do hospedeiro e seu conteúdo **permanecem** |

`mkdir -p` cria a pasta e as pastas pai que faltarem. `docker compose down -v` para o projeto e remove seus volumes.

> **Boa prática:** usar essa técnica sempre que for preciso saber exatamente onde fazer backup dos dados de um volume, sem abrir mão do gerenciamento pelos comandos `docker volume`.

## Redes: os contêineres se enxergam pelo nome

Uma **rede Docker** é uma rede virtual que liga contêineres. Seu tipo comum, **bridge** (ponte), dá a cada contêiner seu próprio [endereço IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#o-endereco-ip-identificar-uma-maquina). A resolução de um nome em endereço (o princípio do [DNS](/?c=reseau&s=services-reseau&p=dns-resolution)) depende da rede:

| Rede | De onde vem | Alcançar um vizinho pelo nome | Pelo endereço IP |
|---|---|---|---|
| `bridge`, que vem com o Docker | Usada quando o `docker run` não especifica nada | **Não** | Sim |
| Rede criada pelo usuário | `docker network create` ou Compose | Sim | Sim |

O `ping` envia uma pequena mensagem a uma máquina e espera a resposta.

```bash
# contêiner a na rede bridge padrão
docker run -d --name a alpine:3.21 sleep 600
# outro contêiner da mesma rede tenta alcançar a pelo nome
docker run --rm alpine:3.21 ping -c 1 a
# ping: bad address 'a'
```

```bash
# cria uma rede chamada minha-rede
docker network create minha-rede
# inicia o contêiner banco nessa rede
docker run -d --network minha-rede --name banco -e MYSQL_ROOT_PASSWORD=teste mysql:8
# inicia a aplicação na mesma rede
docker run -d --network minha-rede --name api meu-app:1.0
```

A partir de `api`, o banco é alcançado pelo nome `banco` (por exemplo `mysql://banco:3306`; 3306 é a [porta](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#porta-localhost-duas-nocoes-a-conhecer), o número que designa o serviço visado). O endereço IP pode mudar quando um contêiner é recriado; o nome, por sua vez, permanece estável.

## Separar as redes

Duas redes criadas separadamente são **isoladas**: no Linux, um `ping` para o endereço IP de um contêiner de outra rede recebe 100 % de pacotes perdidos. Conhecer o endereço não contorna a separação.

Um contêiner pode pertencer a várias redes e servir de intermediário. No Compose, um **serviço** é a descrição de um contêiner a iniciar, e a chave `networks:` lista suas redes:

```yaml
services:                      # contêineres do projeto
  cliente:                     # só enxerga a rede pública
    image: alpine:3.21         # imagem mínima para o teste
    command: sleep 600         # mantém o contêiner em execução
    networks: [publica]
  intermediario:               # presente nas duas redes
    image: alpine:3.21
    command: sleep 600
    networks: [publica, privada]
  banco:                       # só enxerga a rede privada
    image: alpine:3.21
    command: sleep 600
    networks: [privada]
  esquecido:                   # nenhuma chave networks:
    image: alpine:3.21
    command: sleep 600

networks:                      # redes criadas pelo Compose
  publica:
  privada:
```

```text
      rede publica                                  rede privada            rede <projeto>_default
 cliente ----- intermediario ===== intermediario ----- banco                    esquecido
                      (um único contêiner, duas redes)
```

```bash
# inicia os quatro serviços em segundo plano
docker compose up -d
# a partir de cliente, tenta alcançar banco
docker compose exec cliente ping -c 1 banco
# ping: bad address 'banco'
```

| De | Para | Resultado |
|---|---|---|
| `intermediario` | `cliente` e `banco` | Respondem |
| `cliente` | `banco` | Nome não encontrado |
| `esquecido` | `banco` | Nome não encontrado |
| `cliente` | `esquecido` | Nome não encontrado |

Um serviço sem a chave `networks:` entra na rede `<projeto>_default` que o Compose cria (`<projeto>`: o nome do projeto, por padrão o da pasta). Ele deixa então de ser vizinho dos serviços colocados em outras redes: um esquecimento basta para tornar um nome impossível de encontrar.

`intermediario` não repassa nada sozinho: `cliente` continua sem alcançar `banco`. Só um programa de `intermediario` que retransmita os pedidos faz a ponte.

Essa separação aplica a **redução da superfície de exposição**: deixar alcançável apenas o que precisa ser. Ela se distingue do [princípio do menor privilégio](/?c=securite&s=cybersecurite&p=principes-de-developpement-securise#o-principio-do-menor-privilegio), que limita os direitos de cada ator.

## Publicar uma porta para fora

O `EXPOSE` em um [Dockerfile](/?c=infrastructure-devops&s=docker&p=dockerfile) apenas **documenta** uma porta. O `-p` no `docker run` (chave `ports:` no Compose) a **publica**: uma porta do hospedeiro é redirecionada para o contêiner.

```bash
# hospedeiro:8080 --> contêiner:80, em todos os endereços do hospedeiro
docker run -p 8080:80 meu-app:1.0
# mesmo redirecionamento, mas reservado à própria máquina hospedeira
docker run -p 127.0.0.1:8080:80 meu-app:1.0
```

`127.0.0.1` (ou `localhost`) designa a própria máquina.

| Publicação | Quem pode alcançar o serviço |
|---|---|
| Nenhuma | Os contêineres das suas redes, e o hospedeiro Linux pelo endereço IP interno do contêiner |
| `-p 8080:80` | Também qualquer um que alcance a máquina na porta 8080, inclusive a rede local |
| `-p 127.0.0.1:8080:80` | Só a máquina hospedeira nessa porta |

Dois contêineres de uma mesma rede se comunicam sem `-p`. Já uma porta publicada continua alcançável pelo endereço do hospedeiro a partir das outras redes Docker: o isolamento não a protege. Detalhes na [documentação do Docker sobre a publicação de portas](https://docs.docker.com/engine/network/port-publishing/).

## O modo `host`: compartilhar diretamente a rede do hospedeiro

```bash
# o contêiner usa a rede do hospedeiro
docker run --network host meu-app:1.0
```

Esse modo não cria nenhuma interface de rede própria do contêiner: ele reutiliza a da máquina hospedeira, sem o [namespace de rede](/?c=infrastructure-devops&s=docker&p=concepts-de-base#por-baixo-do-capo-namespaces-e-cgroups) (o compartimento do kernel) que normalmente isola cada contêiner. Uma porta aberta pela aplicação é, portanto, imediatamente uma porta aberta no hospedeiro, sem `-p` nem tradução de endereço.

> **Nota:** esse ganho de simplicidade (e de um pouco de desempenho de rede) se paga com a perda de uma barreira de isolamento: um contêiner comprometido em modo `host` pode alcançar tudo o que escuta na rede do hospedeiro, como um programa comum dessa máquina. Para um serviço exposto publicamente, prefira uma rede bridge criada para a aplicação.

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Guardar dados na camada gravável | Perdidos assim que o contêiner é recriado |
| Montar um bind mount em uma pasta preenchida pela imagem (ex. `node_modules`) | O conteúdo da imagem fica escondido |
| Errar o caminho do hospedeiro com `-v` | Uma pasta vazia é criada |
| Escrever como `root` em um bind mount | Os arquivos pertencem ao `root` no hospedeiro |
| Montar no PostgreSQL uma pasta que serve para outra coisa | Proprietário e permissões modificados |
| Achar que remover um volume fixado apaga a pasta | Os dados continuam no hospedeiro |
| Contar com os nomes na rede `bridge` padrão | `bad address` |
| Esquecer `networks:` em um serviço | Ele deixa de alcançar os serviços das outras redes |
| Publicar uma porta sem necessidade | O serviço fica aberto para além do Docker |
| Usar `--network host` | O isolamento de rede desaparece |

## Boas práticas

| Prática | Por quê |
|---|---|
| Volume nomeado para os dados persistentes | Eles sobrevivem ao contêiner |
| Bind mount para o código-fonte em desenvolvimento | As mudanças ficam visíveis sem reconstruir |
| Reservar uma pasta dedicada a cada bind mount | Nenhum outro arquivo é modificado |
| Rodar o contêiner com um usuário não `root` | Ele contorna menos as permissões dos arquivos montados |
| Revisar o `docker volume ls` | Os dados esquecidos são identificados |
| Criar uma rede por grupo de serviços que conversam | Só o necessário fica alcançável |
| Publicar só as portas úteis, em `127.0.0.1` se possível | A superfície de exposição continua reduzida |
| Evitar `--network host` para um serviço público | O isolamento é conservado |

## O que reter

| Noção | Resumo |
|---|---|
| Camada gravável | Sobrevive à parada, desaparece com o contêiner |
| Volume nomeado / bind mount | Armazenamento gerenciado pelo Docker / pasta precisa do hospedeiro |
| Volume fixado (`driver_opts`) | Volume nomeado ligado a uma pasta escolhida |
| Rede criada pelo usuário | Os contêineres se alcançam nela pelo nome |
| Rede `bridge` padrão | Somente por endereço IP |
| Redes separadas | Isoladas, mesmo conhecendo o endereço IP |
| `-p` / `ports:` | Abre o serviço para fora do Docker |
| Ferramentas | `-v`, `--mount`, `docker volume`, `docker network create`, `-p`, `networks:` |
