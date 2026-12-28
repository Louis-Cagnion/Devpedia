---
order: 1
---

# Portas e sockets

Um servidor recebe, no mesmo endereço IP, pedidos destinados a programas diferentes. Este capítulo explica como eles são separados.

## A porta

Uma **porta** é um número de 0 a 65535 (cabe em 16 **bits**, algarismos que valem 0 ou 1) colocado no [cabeçalho](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#o-encapsulamento-no-fio-condutor) de transporte, as informações que precedem os dados. Cada envio leva duas: a porta de **origem** (o remetente) e a porta de **destino** (o programa visado).

O endereço IP é o de um prédio, a porta a de um apartamento. O **TCP** (transporte confiável) e o **UDP** (transporte sem garantia) contam cada um as suas portas: a porta 53 em TCP e a porta 53 em UDP são duas portas diferentes.

```text
  pedido ao servidor 203.0.113.10
                                  +--> porta 22  : programa SSH (sessão remota)
  pacote --> endereço IP ---------+--> porta 443 : programa web criptografado
                                  +--> porta 53  : programa dos nomes (DNS)
```

O [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) traduz um nome como `www.exemple.test` em endereço IP.

## As faixas

A [IANA](https://www.iana.org/assignments/service-names-port-numbers/), o organismo que mantém os registros de números da Internet, divide as portas em três faixas ([RFC 6335](https://www.rfc-editor.org/rfc/rfc6335), um documento oficial da Internet).

| Faixa | Nome | Uso |
|---|---|---|
| 0 a 1023 | Portas de sistema (*System Ports*, chamadas "bem conhecidas") | Serviços clássicos, atribuídos pela IANA |
| 1024 a 49151 | Portas de usuário (*User Ports*, chamadas "registradas") | Atribuídas a aplicações mediante pedido |
| 49152 a 65535 | Portas dinâmicas (*Dynamic Ports*) | Nunca atribuídas: livres |

| Porta | Serviço | Transporte |
|---|---|---|
| 22 | SSH, conexão criptografada a uma máquina remota | TCP |
| 53 | DNS, nomes | UDP e TCP |
| 80 | HTTP, o protocolo das páginas web | TCP |
| 443 | HTTPS, HTTP criptografado | TCP, e UDP para o [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) |

Um cliente não escolhe sua porta de origem: o sistema pega uma livre, chamada **efêmera** (usada durante uma troca). O Linux a sorteia por padrão entre 32768 e 60999, ajuste `ip_local_port_range` ([documentação do kernel](https://docs.kernel.org/networking/ip-sysctl.html), sendo o kernel o núcleo do sistema). Essa faixa difere da da IANA.

```bash
# Exibe a faixa das portas efêmeras desta máquina Linux
cat /proc/sys/net/ipv4/ip_local_port_range
```

```text
32768	60999
```

No Linux, reservar uma porta abaixo de 1024 exige por padrão direitos de administrador (ajuste `ip_unprivileged_port_start`). Teste sem esses direitos, em [Python](/?c=langages&s=python&p=python) (uma linguagem de programação), depois de criar uma socket (definida mais abaixo):

```python
import socket                        # biblioteca padrão de sockets

sock = socket.socket()               # uma socket TCP
sock.bind(("127.0.0.1", 80))         # reservar a porta 80
```

```text
PermissionError: [Errno 13] Permission denied
```

`127.0.0.1` é o endereço de [loopback](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#porta-localhost-duas-nocoes-a-conhecer): a máquina fala consigo mesma.

## A quádrupla de uma conexão

Um servidor web tem só uma porta 443, e mesmo assim milhares de clientes falam com ele ao mesmo tempo. Uma conexão TCP é identificada por **quatro** valores ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)): endereço e porta de cada lado.

| Conexão | Endereço de origem | Porta de origem | Endereço de destino | Porta de destino |
|---|---|---|---|---|
| Aba 1 | `192.168.1.10` | 50000 | `203.0.113.10` | 443 |
| Aba 2 | `192.168.1.10` | **50001** | `203.0.113.10` | 443 |
| Outro computador | **`192.168.1.20`** | 50000 | `203.0.113.10` | 443 |

Basta um valor diferente: são três conexões distintas. É também o que usa o [roteador com o NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#a-tabela-de-traducao), que substitui o endereço privado e às vezes a porta.

## A socket

Uma **socket** é o ponto de acesso à rede que o sistema dá a um programa. O programa escreve e lê nela; o sistema cuida dos pacotes. É um [descritor de arquivo](/?c=langages&s=c&p=appels-systeme-et-descripteurs), ou seja, um número que designa um recurso aberto.

```text
 programa  <--- escreve / lê --->  socket  <--->  sistema (TCP ou UDP, depois IP)  <--->  rede
```

| Tipo de socket | Nome em Python | Transporte |
|---|---|---|
| Fluxo | `SOCK_STREAM` | TCP |
| Datagrama (mensagem separada) | `SOCK_DGRAM` | UDP |

Um servidor **associa** sua socket a um endereço e uma porta (`bind`), para que se saiba onde alcançá-lo. O ciclo completo do lado do servidor é detalhado em [Sockets e E/S não bloqueante](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante#o-ciclo-de-vida-de-uma-socket-servidora), e os programas completos em [Fazer dois programas conversarem](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp).

## Ler `ss`

O comando [`ss`](https://man7.org/linux/man-pages/man8/ss.8.html) do Linux lista as sockets da máquina. Ele é digitado em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

| Opção | Efeito |
|---|---|
| `-t` | Sockets TCP |
| `-u` | Sockets UDP |
| `-l` | Somente as que **escutam** (esperam pedidos) |
| `-a` | Todas, escutando ou não |
| `-n` | Exibir os números, sem traduzi-los em nomes de serviço |
| `-p` | Indicar o programa dono |

Saída obtida com um servidor TCP na porta 8472 e um servidor UDP na porta 8471, as outras linhas retiradas pelo `grep` (um filtro que mantém as linhas que contêm um texto):

```bash
# -t TCP, -u UDP, -l escutando, -n em números ; grep mantém as portas 8471 a 8479
ss -tuln | grep ':847'
```

```text
udp   UNCONN 0      0          127.0.0.1:8471       0.0.0.0:*
tcp   LISTEN 0      128        127.0.0.1:8472       0.0.0.0:*
```

| Coluna | Exemplo | Significado |
|---|---|---|
| Netid | `tcp` | Transporte |
| State | `LISTEN` | Escutando (TCP); `UNCONN`: sem conexão (UDP) |
| Recv-Q, Send-Q | `0`, `128` | Em uma socket que escuta: conexões em espera, e tamanho máximo dessa fila |
| Local Address:Port | `127.0.0.1:8472` | Endereço e porta deste lado |
| Peer Address:Port | `0.0.0.0:*` | Interlocutor: nenhum por enquanto |

Com `-p`, o `ss` acrescenta o programa e seu número (o **PID**, identificador de um [processo](/?c=langages&s=c&p=processus), um programa em execução):

```text
users:(("python3",pid=1234,fd=3))
```

`1234` é um exemplo; `fd=3` é o descritor da socket.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Achar que uma porta só tem um usuário por vez | Milhares de conexões compartilham a porta 443 do servidor | Raciocinar com os quatro valores |
| `Address already in use` na inicialização | A porta já está reservada, ou uma conexão antiga continua | Procurar com `ss -tlnp`, veja [`TIME-WAIT`](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reinicializacao-e-time-wait) |
| Escutar em `0.0.0.0` (todos os endereços) por hábito | A rede inteira pode alcançar o programa | Escutar em `127.0.0.1` enquanto se desenvolve |
| Escolher uma porta abaixo de 1024 para um teste | É preciso ter direitos de administrador | Usar uma porta acima |
| Achar que uma porta "aberta" é segura | O programa atrás dela pode ser vulnerável | Expor somente o necessário ([firewall](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld)) |

## Boas práticas

- Tornar a porta de um programa configurável, com um valor padrão fora da faixa de sistema.
- Verificar com `ss -tln` o que a máquina realmente escuta, em vez de supor.
- Não escrever uma porta efêmera fixa no código: ela muda a cada execução.

## O que reter

| A reter | Detalhe |
|---|---|
| Porta | Número de 0 a 65535 que designa um programa |
| Faixas | 0-1023 sistema, 1024-49151 usuário, 49152-65535 dinâmicas |
| Conexão TCP | Quatro valores: dois endereços, duas portas |
| Socket | Ponto de acesso à rede dado ao programa |
| `ss` | Lista as sockets e seu estado |
