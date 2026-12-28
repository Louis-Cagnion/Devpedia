---
order: 5
---

# Broadcast e multicast

A maioria das trocas vai de uma máquina a outra. Algumas se dirigem a várias ao mesmo tempo: procurar um servidor [DHCP](/?c=reseau&s=services-reseau&p=dhcp) (o que distribui os endereços), encontrar uma impressora, enviar o mesmo vídeo a uma sala.

## Um, todos, um grupo

| Modo | Destinatários | Exemplo |
|---|---|---|
| **Unicast** | Uma máquina | Carregar uma página |
| **Broadcast** (difusão) | Todas as máquinas da rede local | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), que procura o número de uma placa de rede |
| **Multicast** | As máquinas inscritas em um **grupo** | Descoberta de serviços |

```text
unicast     A ----> C
broadcast   A ----> B, C, D, E          (toda a rede local)
multicast   A ----> C, E                (somente as inscritas no grupo)
```

## Broadcast IPv4

| Endereço | Nome | Alcance |
|---|---|---|
| `255.255.255.255` | Broadcast **limitado** | A rede local; um roteador nunca o transmite ([RFC 919](https://www.rfc-editor.org/rfc/rfc919), um documento de referência da Internet) |
| `192.168.1.255` | Broadcast **direcionado** à rede `192.168.1.0/24` | O último endereço da [sub-rede](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) |

Os roteadores não devem, por padrão, repassar um broadcast direcionado vindo de longe ([RFC 2644](https://www.rfc-editor.org/rfc/rfc2644)): ele servia para afogar uma vítima com as respostas de uma rede inteira.

Na placa de rede, o broadcast visa o endereço MAC (o número da placa) `ff:ff:ff:ff:ff:ff`. Cada máquina da rede local o recebe e precisa tratá-lo.

Um programa precisa pedir explicitamente o direito de fazer broadcast. Sem isso, o sistema recusa:

```python
import socket                          # acesso à rede a partir do Python

# uma socket é o ponto de entrada de um programa para a rede
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)   # SOCK_DGRAM : UDP
try:
    s.sendto(b"a todos", ("255.255.255.255", 50007))   # mensagem, depois (endereço, porta)
except PermissionError as erro:
    print("recusado :", erro.strerror)
```

```text
recusado : Permission denied
```

A autorização é pedida com a opção `SO_BROADCAST` da [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets). Essa proteção evita inundar uma rede inteira por engano.

## Multicast e IGMP

Os grupos IPv4 ocupam o bloco `224.0.0.0/4`, de `224.0.0.0` a `239.255.255.255` ([RFC 1112](https://www.rfc-editor.org/rfc/rfc1112)). Um endereço de grupo nunca é o de uma máquina.

| Endereço ou bloco | Uso |
|---|---|
| `224.0.0.0/24` | Controle da rede local, nunca repassado por um roteador ([RFC 5771](https://www.rfc-editor.org/rfc/rfc5771)) |
| `224.0.0.1` | Todas as máquinas da rede local |
| `224.0.0.251` | [Descoberta por mDNS](/?c=reseau&s=services-reseau&p=decouverte-de-services) |
| `239.0.0.0/8` | Uso interno de uma organização ([RFC 2365](https://www.rfc-editor.org/rfc/rfc2365)) |

O **IGMP** (*Internet Group Management Protocol*, [RFC 9776](https://www.rfc-editor.org/rfc/rfc9776) para a versão 3) serve para dizer aos roteadores quais grupos interessam às máquinas de uma rede.

```text
máquina  --- "entro no grupo 239.255.0.1"  --->  roteador
roteador --- "quem ainda escuta o quê?"    --->  rede local
máquina  --- "saio do grupo"               --->  roteador
```

Entre várias redes, os roteadores precisam de um protocolo a mais para encaminhar os grupos, por exemplo o **PIM** ([RFC 7761](https://www.rfc-editor.org/rfc/rfc7761)).

Um switch (o aparelho que liga os cabos) pode escutar o IGMP para enviar um grupo só às tomadas interessadas: o **IGMP snooping** ([RFC 4541](https://www.rfc-editor.org/rfc/rfc4541)). Sem ele, em geral trata o multicast como um broadcast.

Teste que se pode refazer em uma única máquina, pela interface local `127.0.0.1`, sem direitos especiais:

```python
import socket

GRUPO = "239.255.0.1"   # endereço de grupo escolhido no bloco 239.0.0.0/8
PORTA = 50007

receptor = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)   # SOCK_DGRAM : UDP
receptor.bind((GRUPO, PORTA))                                 # escuta o grupo
# inscrição no grupo na interface local 127.0.0.1
# inet_aton : endereço escrito em texto -> seus 4 octetos
pedido = socket.inet_aton(GRUPO) + socket.inet_aton("127.0.0.1")
receptor.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, pedido)
receptor.settimeout(2)                                        # esperar só 2 s

emissor = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
emissor.setsockopt(
    socket.IPPROTO_IP,
    socket.IP_MULTICAST_IF,              # por qual interface enviar
    socket.inet_aton("127.0.0.1"),
)
emissor.sendto(b"ola grupo", (GRUPO, PORTA))

dados, (endereco, _) = receptor.recvfrom(100)     # 100 octetos no máximo
print(endereco, dados.decode())                   # decode : octetos -> texto
```

```text
127.0.0.1 ola grupo
```

Os grupos de uma interface são lidos com `ip maddr` (trecho para a interface local `lo`):

```bash
# maddr : endereços de multicast; dev lo : somente a interface local
ip maddr show dev lo
```

```text
1:  lo
    inet  224.0.0.1
    inet6 ff02::1
```

## IPv6 sem broadcast

O [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (a versão 6 do IP) **não tem broadcast**: grupos o substituem. Todos começam com `ff`.

| Grupo | Membros ([RFC 4291](https://www.rfc-editor.org/rfc/rfc4291)) |
|---|---|
| `ff02::1` | Todas as máquinas da rede local |
| `ff02::2` | Todos os roteadores da rede local |
| `ff02::1:ffXX:XXXX` | O grupo calculado para procurar um vizinho ([NDP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#a-descoberta-de-vizinhos-ndp)) |

| | IPv4 | IPv6 |
|---|---|---|
| Broadcast | Sim | Não |
| Inscrição nos grupos | IGMP | **MLD** (*Multicast Listener Discovery*, [RFC 9777](https://www.rfc-editor.org/rfc/rfc9777)) |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Esperar que um broadcast atravesse um roteador | Ele fica na própria rede local | Usar um relay (como no DHCP) ou um endereço específico |
| Esperar que uma mensagem de grupo sempre chegue | Ela muitas vezes viaja em UDP, sem confirmação de recebimento | Prever a perda e a repetição |
| Fazer muito multicast em Wi-Fi | Essas mensagens muitas vezes saem na taxa mais lenta ([Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi)) | Limitar o volume |
| Esquecer a interface ao se inscrever | O sistema escolhe outra | Indicá-la quando a máquina tem várias |

## Boas práticas

- Preferir um grupo ao broadcast: as máquinas não envolvidas não são incomodadas.
- Escolher um grupo privado em `239.0.0.0/8`.
- Separar as redes com [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) para limitar o alcance dos broadcasts.

## O que reter

| A reter | Detalhe |
|---|---|
| Três modos | Um, todos, um grupo |
| Alcance | O broadcast fica na rede local |
| Grupos IPv4 | `224.0.0.0/4`, inscrição por IGMP |
| IPv6 | Sem broadcast, grupos e MLD |
