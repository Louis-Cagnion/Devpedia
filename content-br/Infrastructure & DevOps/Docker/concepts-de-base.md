---
order: 1
---

# Os conceitos básicos

## Contêiner vs máquina virtual

Uma **máquina virtual** (VM) virtualiza hardware: ela embarca seu próprio kernel e inicia como um computador completo, o que a torna pesada (vários GB, inicialização em dezenas de segundos) mas totalmente isolada do hospedeiro. Um **contêiner** é mais leve: é um processo comum do sistema hospedeiro, que **compartilha o kernel** desse hospedeiro mas roda em um ambiente isolado do resto do sistema.

```text
Maquina virtual                  Conteiner
┌────────────────────────┐       ┌────────────────────────┐
│       Aplicacao        │       │       Aplicacao        │
├────────────────────────┤       ├────────────────────────┤
│      Bibliotecas       │       │      Bibliotecas       │
├────────────────────────┤       ├────────────────────────┤
│    Kernel convidado    │       │      Motor Docker      │
├────────────────────────┤       ├────────────────────────┤
│       Hipervisor       │       │  Kernel do hospedeiro  │
├────────────────────────┤       └────────────────────────┘
│  Kernel do hospedeiro  │
└────────────────────────┘
```

O **hipervisor** é a camada de software que cria e gerencia as máquinas virtuais, distribuindo os recursos físicos (CPU, memória) entre elas: é essa camada extra, ausente em um contêiner, que explica a diferença de peso entre as duas abordagens.

> **Consequência direta:** um contêiner Linux não roda nativamente no Windows ou no macOS: o [Docker Desktop](https://docs.docker.com/desktop/) na verdade inicia uma pequena VM Linux ali para hospedar os contêineres. Em um servidor Linux, por outro lado, nenhuma camada de virtualização é necessária.

## Por baixo do capô: namespaces e cgroups

O isolamento de um contêiner se baseia em dois mecanismos do kernel Linux, não em uma tecnologia própria do Docker:

- Os **namespaces** isolam o que um processo *vê*: sua própria árvore de processos (ele acredita ser o PID 1), seu próprio sistema de arquivos, sua própria interface de rede... Um processo em um namespace não vê nem consegue afetar o que acontece em outro namespace.
- Os **cgroups** (*control groups*) limitam o que um processo *pode consumir*: CPU, memória, banda de disco. É isso que impede um contêiner de saturar todos os recursos da máquina hospedeira.

O Docker orquestra esses dois mecanismos, já presentes no kernel, para dar a ilusão de uma máquina isolada a um custo baixo.

### A prova: um processo do hospedeiro

Um **processo** é um programa em execução, identificado por um número, o **PID** (ver [A gestão de processos](/?c=langages&s=bash&p=gestion-des-processus)). Em um hospedeiro Linux, o mesmo programa pode ser observado de dentro e de fora do contêiner:

```bash
# inicia em segundo plano (-d) um contêiner "teste" que espera 300 segundos (sleep)
docker run -d --name teste alpine:3.22 sleep 300
# executa ps (lista de processos) DENTRO do contêiner
docker exec teste ps
# no hospedeiro: lista os processos (ps aux) e mantém as linhas com "sleep 300"
ps aux | grep "[s]leep 300"
# remove o contêiner (-f: mesmo em execução)
docker rm -f teste
```

[`alpine`](https://alpinelinux.org) é uma imagem Linux muito pequena. Os colchetes de `[s]leep` evitam que o `grep` [encontre a própria linha](/?c=infrastructure-devops&s=docker&p=dockerfile#quem-e-o-pid-1).

```text
# visto de dentro do contêiner
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 300
    7 root      0:00 ps
# visto do hospedeiro (colunas abreviadas)
root      694944  ...  sleep 300
```

| Ponto de vista | PID do `sleep` | O que mais ele vê |
|---|---|---|
| Dentro do contêiner | 1 | Só os processos do contêiner |
| No hospedeiro | Um número comum (aqui 694944, diferente a cada teste) | Todos os processos da máquina |

É um único processo, visto através de dois namespaces. Executado sem `-d`, o cliente `docker run` aparece também na lista do hospedeiro: é o programa que transmite o pedido, não o contêiner.

Com uma [máquina virtual](/?c=infrastructure-devops&s=administration-systeme&p=virtualisation-et-choix-dos), o hospedeiro não veria esse `sleep`: veria apenas o programa que faz a máquina rodar, por exemplo o [`qemu-system-x86_64`](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2). Esse contraste é deduzido do esquema acima, não foi verificado por um teste.

## Imagem vs contêiner

Uma **imagem** é um modelo imutável, somente leitura: um sistema de arquivos congelado (uma distribuição mínima, as dependências instaladas, o código da aplicação) mais metadados (comando a executar na inicialização, portas expostas...). Um **contêiner** é uma instância em execução dessa imagem, com uma fina camada gravável adicionada por cima.

```text
Imagem (somente leitura)  -->  docker run  -->  Contêiner
                                                (imagem + camada gravável + processo)
```

Uma mesma imagem pode então iniciar vários contêineres independentes, cada um com sua própria camada gravável: modificar um contêiner nunca modifica a imagem da qual ele veio.

## As imagens são construídas em camadas

Uma imagem é empilhada em **camadas** (*layers*), cada uma correspondendo a uma instrução do [Dockerfile](/?c=docker&p=dockerfile): instalar um pacote, copiar código, etc. Essas camadas são compartilhadas e armazenadas em cache entre imagens: se duas imagens compartilham suas primeiras camadas (ex. a mesma imagem base), o Docker não as armazena nem as baixa mais de uma vez.

> **Nota:** essa é uma deduplicação automática por conteúdo, no mesmo princípio do [armazenamento de objetos do Git](/?c=git&p=architecture-interne): duas camadas idênticas produzem o mesmo identificador e nunca são duplicadas em disco.

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Confundir imagem e contêiner | Pensa-se que se modifica a imagem ao modificar um contêiner: ela nunca muda |
| Tomar um contêiner por uma pequena máquina virtual | Atribui-se a ele uma estanqueidade que não tem: o kernel é [compartilhado](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#o-isolamento-de-um-conteiner-nao-e-o-de-uma-maquina-virtual) |

## Boas práticas

| Prática | Por quê |
|---|---|
| Lembrar que o isolamento vem do kernel Linux (namespaces, cgroups) | Avaliam-se melhor seus limites de segurança |
| Modificar a imagem (pelo Dockerfile), não o contêiner | A mudança vale para todos os contêineres criados depois |

## O que reter

| Noção | Resumo |
|---|---|
| Contêiner | Um processo do hospedeiro, isolado (namespaces e cgroups), que compartilha o kernel |
| Máquina virtual | Um hardware virtualizado com kernel próprio, mais pesado |
| Imagem | Um modelo somente leitura, construído em camadas |
| Imagem e contêiner | O contêiner é uma instância em execução da imagem |
| Ferramentas | Nenhum comando a dominar aqui: o vocabulário serve para os capítulos seguintes |
