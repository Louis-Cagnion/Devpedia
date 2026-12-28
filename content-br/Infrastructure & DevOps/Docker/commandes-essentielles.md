---
order: 3
---

# Os comandos essenciais

## Construir e iniciar

```bash
# constroi uma imagem chamada "meu-app", tag "1.0", a partir do Dockerfile do diretório atual
# (.)
docker build -t meu-app:1.0 .
docker run meu-app:1.0         # inicia um contêiner a partir dessa imagem
```

Opções comuns de `docker run`:

```bash
docker run -d --name servidor -p 8080:80 meu-app:1.0
```

| Opção | Efeito |
|---|---|
| `-d` | Destacado (*detached*): o contêiner roda em segundo plano, o terminal continua disponível, mesmo princípio do `&` em [Bash](/?c=shells&s=bash&p=bash) |
| `--name` | Dá um nome explícito ao contêiner, em vez de um identificador gerado aleatoriamente |
| `-p 8080:80` | Publica a porta: a porta `80` do contêiner fica acessível na porta `8080` do hospedeiro (veja [Volumes e redes](/?c=docker&p=volumes-et-reseaux)) |
| `-it` | Interativo + pseudo-terminal (*tty*): necessário para um contêiner com o qual se quer interagir diretamente (ex. um shell) |
| `--rm` | Remove automaticamente o contêiner assim que ele para: prático para um uso pontual, sem deixar contêineres parados se acumularem |
| `-e VAR=valor` | Define uma variável de ambiente no contêiner |

## Observar o que está rodando

```bash
docker ps               # contêineres em execução
docker ps -a            # todos os contêineres, incluindo os parados
docker logs servidor    # saída padrão/erro do contêiner "servidor"
docker logs -f servidor # acompanha os logs em tempo real (equivalente a `tail -f`)
```

Um contêiner é, do ponto de vista do sistema hospedeiro, apenas mais um processo entre outros: `docker ps` é o equivalente do `ps aux` filtrado pelos processos iniciados pelo Docker (cf. capítulo [O gerenciamento de processos](/?c=shells&s=bash&p=gestion-des-processus), tópico Bash).
### Um contêiner encerrado continua listado

O [PID 1](/?c=infrastructure-devops&s=docker&p=dockerfile#o-conteiner-vive-exatamente-enquanto-seu-processo-principal-pid-1) é o processo principal do contêiner: quando ele termina, o contêiner para. Sem `--rm`, nem por isso é removido.

```bash
# echo exibe uma palavra e termina: o contêiner para imediatamente
docker run --name teste-fim alpine:3.22 echo ola
# -a lista também os contêineres parados; a coluna STATUS mostra "Exited (0) ..."
docker ps -a
# remove o contêiner parado
docker rm teste-fim
```

O número entre parênteses é o **código de saída**: o valor que um programa deixa ao terminar.

| `STATUS` | Significado |
|---|---|
| `Exited (0)` | Término sem erro |
| `Exited (3)` (ou outro número diferente de 0) | Término com erro, aqui com o código 3 |

O contêiner continua na lista até o `docker rm`.


## Entrar em um contêiner em execução

```bash
docker exec -it servidor sh    # abre um shell interativo dentro do contêiner "servidor"
```

Útil para inspecionar o estado de um contêiner que já está rodando (arquivos, variáveis de ambiente, processos internos) sem precisar reiniciá-lo.
O programa iniciado por `docker exec` é um processo a mais, não o PID 1:

```bash
# contêiner cujo PID 1 é sleep
docker run -d --name teste-exec alpine:3.22 sleep 20
# ps, iniciado por exec, aparece com outro PID
docker exec teste-exec ps
# remove o contêiner
docker rm -f teste-exec
```

```text
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 20
    7 root      0:00 ps
```

Sair do shell aberto pelo `exec`, portanto, não para o contêiner.


## Parar e limpar

```bash
# envia SIGTERM, deixa o contêiner parar de forma limpa (cf. tabela de sinais, topico Bash)
docker stop servidor
docker kill servidor    # envia SIGKILL, parada imediata e incondicional
docker rm servidor      # remove um contêiner parado
docker rmi meu-app:1.0  # remove uma imagem
```

> **Nota:** `docker stop` seguido de `docker kill` reproduz exatamente a mesma hierarquia SIGTERM → SIGKILL vista no capítulo sobre gerenciamento de processos: o Docker não reinventa um mecanismo de parada, ele pilota o do sistema hospedeiro.

```bash
# remove contêineres parados, imagens não usadas, caches de build não usados
docker system prune
```

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Executar sem `--rm` contêineres pontuais | Os contêineres parados se acumulam em `docker ps -a` |
| Nunca limpar | Contêineres parados e imagens não usadas ocupam o disco |
| Usar `docker kill` de cara | O programa não tem tempo de parar de forma limpa |

## Boas práticas

| Prática | Por quê |
|---|---|
| `--rm` para um contêiner pontual | Ele é removido assim que para |
| `docker stop` antes de `docker kill` | Primeiro a parada limpa, depois a forçada |
| Ler o código de `Exited (...)` | Ele diz se o programa terminou com erro |
| Executar de vez em quando `docker system prune` | Os restos não usados são removidos |

## O que reter

| Necessidade | Comandos |
|---|---|
| Construir e executar | `docker build`, `docker run` |
| Observar e entrar | `docker ps`, `docker ps -a`, `docker logs`, `docker exec` |
| Parar e remover | `docker stop`, `docker kill`, `docker rm`, `docker rmi`, `docker system prune` |
| Opções do `run` | `-d` (destacado), `-p` (publicar uma porta), `-e` (variável de ambiente), `--rm` |
