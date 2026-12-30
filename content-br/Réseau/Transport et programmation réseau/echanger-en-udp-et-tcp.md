---
order: 4
---

# Fazer dois programas conversarem

Este capítulo faz dois programas de uma mesma máquina dialogarem, primeiro em **UDP** (mensagens separadas, sem garantia), depois em **TCP** (fluxo confiável). Os programas são escritos em [Python](/?c=langages&s=python&p=python), uma linguagem de programação, com seu módulo [`socket`](https://docs.python.org/3/library/socket.html) que já vem incluído.

| Elemento | Escolha |
|---|---|
| Endereço | `127.0.0.1`, o [loopback](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#porta-localhost-duas-nocoes-a-conhecer): nada sai da máquina |
| Portas | 8471 (UDP), 8472 (TCP) |
| Execução | Dois [terminais](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal): o servidor primeiro, depois o cliente |

Em uma rede real, só o endereço muda: o cliente visaria `203.0.113.10` em vez de `127.0.0.1`.

## Um datagrama UDP

Um **datagrama** é uma mensagem autônoma: ele parte sem conexão prévia ([RFC 768](https://www.rfc-editor.org/rfc/rfc768), um documento oficial da Internet). Seu cabeçalho cabe em quatro campos.

```text
 +----------------+------------------+
 | porta de origem| porta de destino |
 +----------------+------------------+
 |  comprimento   | soma de verific. |   depois os dados
 +----------------+------------------+
      (cada campo ocupa 16 bits, ou seja, 8 octetos no total)
```

A **soma de verificação** é um valor calculado que detecta uma alteração.

O servidor, `servidor_udp.py`:

```python
import socket                                   # biblioteca padrão de sockets

with socket.socket(socket.AF_INET,              # AF_INET : endereços IPv4
                   socket.SOCK_DGRAM) as sock:  # SOCK_DGRAM : datagramas, portanto UDP
    sock.bind(("127.0.0.1", 8471))              # reservar o endereço e a porta
    sock.settimeout(30)                         # desistir depois de 30 segundos de silêncio
    print("servidor UDP esperando em 127.0.0.1:8471", flush=True)

    dados, cliente = sock.recvfrom(2048)        # um datagrama e o endereço do remetente
    print("recebido :", dados.decode())         # octetos recebidos, convertidos em texto
    sock.sendto(b"recebido", cliente)           # responder a esse endereço
```

O cliente, `cliente_udp.py`:

```python
import socket                                   # biblioteca padrão de sockets

with socket.socket(socket.AF_INET,               # AF_INET : endereços IPv4
                   socket.SOCK_DGRAM) as sock:   # SOCK_DGRAM : UDP
    sock.settimeout(2)                           # não esperar mais de 2 segundos
    sock.sendto(b"bom dia", ("127.0.0.1", 8471)) # enviar, sem conexão prévia
    print("minha porta :", sock.getsockname()[1])  # porta escolhida pelo sistema

    dados, servidor = sock.recvfrom(2048)       # esperar a resposta
    print("resposta :", dados.decode(), "de", servidor)
```

Comandos:

```bash
python3 servidor_udp.py   # terminal 1
python3 cliente_udp.py    # terminal 2
```

Saída do terminal 1:

```text
servidor UDP esperando em 127.0.0.1:8471
recebido : bom dia
```

Saída do terminal 2 (a porta muda de uma execução para outra):

```text
minha porta : 60844
resposta : recebido de ('127.0.0.1', 8471)
```

`b"bom dia"` é uma sequência de octetos, não um texto: [a rede só transporta octetos](/?c=donnees&s=representation-des-donnees&p=encodage-des-textes). `encode()` e `decode()` fazem a conversão.

## Um fluxo TCP

O TCP exige primeiro uma [conexão](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp). O servidor obtém depois **uma socket por cliente**, distinta da que escuta.

| Etapa | Servidor | Cliente |
|---|---|---|
| 1 | `socket`, `bind`, `listen` | |
| 2 | `accept` (espera) | `connect` |
| 3 | `recv` e depois `sendall` | `sendall` e depois `recv` |
| 4 | `close` | `close` |

O servidor, `servidor_tcp.py`:

```python
import socket                                   # biblioteca padrão de sockets

with socket.socket(socket.AF_INET,              # IPv4
                   socket.SOCK_STREAM) as escuta:  # SOCK_STREAM : fluxo de octetos, TCP
    escuta.setsockopt(socket.SOL_SOCKET,        # ajuste da própria socket:
                      socket.SO_REUSEADDR, 1)   # poder reiniciar o servidor sem esperar
    escuta.bind(("127.0.0.1", 8472))            # reservar o endereço e a porta
    escuta.listen()                             # aceitar os pedidos de conexão
    escuta.settimeout(30)                       # desistir depois de 30 segundos sem cliente
    print("servidor TCP escutando em 127.0.0.1:8472", flush=True)

    conexao, cliente = escuta.accept()          # nova socket, própria deste cliente
    with conexao:                               # fechada na saída do bloco
        conexao.settimeout(30)                  # tempo limite das leituras desta conexão
        recebido = b""                          # buffer: os octetos já chegados
        while pedaco := conexao.recv(1024):     # b"" significa: o cliente terminou de enviar
            print("pedaço de", len(pedaco), "octetos")
            recebido += pedaco                  # acumular
        print("mensagem completa :", recebido.decode())
        conexao.sendall(b"recebido")            # sendall envia tudo
```

| Notação | Significado |
|---|---|
| `with ... as escuta` | A socket é fechada automaticamente no fim do bloco |
| `while pedaco := ...` | Guardar o resultado em `pedaco` e continuar enquanto não estiver vazio |
| `recv(1024)` | Ler **no máximo** 1024 octetos |

O cliente, `cliente_tcp.py`:

```python
import socket                                   # biblioteca padrão de sockets

# create_connection cria a socket TCP e conecta, com um tempo limite de 5 segundos
with socket.create_connection(("127.0.0.1", 8472), timeout=5) as sock:
    print("minha porta :", sock.getsockname()[1])  # porta escolhida pelo sistema
    sock.sendall(b"bom dia, ")                  # primeiro envio
    sock.sendall(b"servidor")                   # segundo envio, mesmo fluxo
    sock.shutdown(socket.SHUT_WR)               # "terminei de enviar"

    resposta = b""                              # buffer da resposta
    while pedaco := sock.recv(1024):            # ler até o servidor fechar
        resposta += pedaco
    print("resposta :", resposta.decode())
```

Saída do servidor:

```text
servidor TCP escutando em 127.0.0.1:8472
pedaço de 17 octetos
mensagem completa : bom dia, servidor
```

Saída do cliente:

```text
minha porta : 45436
resposta : recebido
```

O cliente fez **dois** envios, o servidor recebeu **um** pedaço de 17 octetos. `shutdown(SHUT_WR)` envia o `FIN`: sem ele, o servidor ficaria esperando o resto e o cliente a resposta.

## Fronteiras das mensagens

A diferença essencial entre os dois transportes: o UDP mantém as mensagens separadas, o TCP só mantém a **ordem dos octetos**. Este programa envia as mesmas coisas das duas maneiras.

```python
import socket                                    # sockets

endereco = ("127.0.0.1", 8473)

# UDP : dois envios
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as receptor, \
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as emissor:
    receptor.bind(endereco)
    receptor.settimeout(2)
    emissor.sendto(b"um", endereco)
    emissor.sendto(b"dois", endereco)
    print("UDP :", receptor.recv(1024), receptor.recv(1024))
    emissor.sendto(b"abcdefgh", endereco)        # 8 octetos
    emissor.sendto(b"xy", endereco)
    print("buffer pequeno demais :", receptor.recv(4), receptor.recv(4))

# TCP : dois envios
with socket.create_server(endereco) as escuta, \
        socket.create_connection(endereco, timeout=2) as emissor:
    receptor, _ = escuta.accept()
    with receptor:
        receptor.settimeout(2)
        emissor.sendall(b"um")
        emissor.sendall(b"dois")
        emissor.shutdown(socket.SHUT_WR)         # nada mais a enviar
        recebido = b""
        while pedaco := receptor.recv(1024):
            recebido += pedaco
        print("TCP :", recebido)
```

```text
UDP : b'um' b'dois'
buffer pequeno demais : b'abcd' b'xy'
TCP : b'umdois'
```

| Constatação | Explicação |
|---|---|
| O UDP devolve `um` e depois `dois` | Um datagrama por leitura |
| `efgh` desapareceu | Um datagrama maior que o **buffer** (a área de memória onde `recv` guarda os octetos, aqui 4) é truncado, o resto é descartado ([`recv`](https://man7.org/linux/man-pages/man2/recv.2.html)) |
| O TCP devolve `umdois` | Nenhuma fronteira: cabe à aplicação marcá-la |

Um datagrama também tem um tamanho máximo: 65507 octetos de dados em IPv4 (o pacote tem no máximo 65535, menos 20 do cabeçalho IP e 8 do cabeçalho UDP). Com 65508, o Python responde `[Errno 90] Message too long`. Em uma rede real, acima do [MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) o pacote é dividido, e a perda de um pedaço perde tudo: fique abaixo desse tamanho.

### Marcar as mensagens em um fluxo TCP

| Método | Princípio | Limite |
|---|---|---|
| Separador | Terminar cada mensagem com um caractere, muitas vezes uma quebra de linha | A mensagem não pode contê-lo |
| Comprimento no início | Enviar primeiro o tamanho, depois o conteúdo | É preciso limitar o tamanho anunciado |
| Uma conexão por mensagem | O fechamento marca o fim | Custa uma abertura a cada vez |

O segundo método, completo. `socketpair` fornece duas sockets já ligadas, práticas para testar sem servidor.

```python
import socket                                    # sockets
import struct                                    # converter um número em octetos


def enviar_mensagem(sock, texto):
    """Envia um texto precedido do seu comprimento."""
    dados = texto.encode()                       # o texto vira octetos
    cabecalho = struct.pack("!I", len(dados))    # comprimento em 4 octetos, ordem de rede
    sock.sendall(cabecalho + dados)              # cabeçalho e depois conteúdo


def receber_exatamente(sock, tamanho):
    """Lê exatamente `tamanho` octetos em um fluxo TCP."""
    recebido = b""
    while len(recebido) < tamanho:               # um único recv pode entregar menos
        pedaco = sock.recv(tamanho - len(recebido))  # nunca ler além da mensagem
        if not pedaco:                           # b"" : conexão fechada cedo demais
            raise ConnectionError("fluxo cortado antes do fim da mensagem")
        recebido += pedaco
    return recebido


def receber_mensagem(sock):
    """Lê uma mensagem: primeiro o comprimento, depois o conteúdo."""
    (comprimento,) = struct.unpack("!I", receber_exatamente(sock, 4))
    if comprimento > 1_000_000:                  # limite: o comprimento vem da outra ponta
        raise ValueError("mensagem grande demais")
    return receber_exatamente(sock, comprimento).decode()


a, b = socket.socketpair()                       # duas sockets ligadas, para o teste
with a, b:
    a.settimeout(2)
    b.settimeout(2)
    enviar_mensagem(a, "um")                     # dois envios seguidos
    enviar_mensagem(a, "dois")
    print(receber_mensagem(b))                   # duas mensagens bem separadas
    print(receber_mensagem(b))
```

```text
um
dois
```

`"!I"` pede ao [`struct`](https://docs.python.org/3/library/struct.html) um inteiro positivo de 4 octetos, na ordem de rede (o octeto mais significativo, o maior, primeiro). Aqui `socketpair` liga as sockets dentro da máquina sem passar pelo TCP; as três funções são usadas tal qual em uma conexão TCP.

## Tempos limite

Por padrão, `recv` e `accept` esperam **sem limite**. `settimeout` limita a espera, e um erro é levantado no vencimento. Eis o que acontece quando nenhum programa escuta a porta visada.

```python
import socket                                    # sockets

endereco = ("127.0.0.1", 8476)                   # nenhum programa escuta esta porta

try:
    socket.create_connection(endereco, timeout=2)
except ConnectionRefusedError as erro:
    print("TCP :", erro)

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
    sock.settimeout(1)
    sock.sendto(b"x", endereco)                  # nenhum erro no envio
    try:
        sock.recvfrom(100)
    except TimeoutError as erro:
        print("UDP :", erro)

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
    sock.settimeout(1)
    sock.connect(endereco)                       # fixa o interlocutor, sem enviar nada
    sock.send(b"x")
    try:
        sock.recv(100)
    except ConnectionRefusedError as erro:
        print("UDP depois de connect :", erro)
```

```text
TCP : [Errno 111] Connection refused
UDP : timed out
UDP depois de connect : [Errno 111] Connection refused
```

| Caso | Por quê |
|---|---|
| TCP recusado | A máquina responde com um [`RST`](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reinicializacao-e-time-wait) |
| UDP silencioso | O envio sempre tem êxito; a mensagem [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) "porta inalcançável" não é informada a uma socket sem interlocutor |
| UDP depois de `connect` | A socket tem um interlocutor fixo: o sistema lhe informa o erro (constatado no Linux) |

Com UDP, nada garante a chegada: cabe ao programa reenviar depois de um tempo, um número limitado de vezes, e reconhecer uma resposta duplicada (por exemplo com um número em cada mensagem). Ele também deve moderar a taxa de envio, pois o UDP não tem nenhum [controle de congestionamento](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#controle-de-congestionamento) ([RFC 8085](https://www.rfc-editor.org/rfc/rfc8085)).

Os servidores acima atendem **um único** cliente e depois param. Para atender vários: a [multiplexação](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante#a-multiplexacao-de-e-s-monitorar-varias-sockets-ao-mesmo-tempo), [threads](/?c=langages&s=c&p=threads) (várias linhas de execução em um programa) ou [processos](/?c=langages&s=c&p=processus) separados.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Um `recv` = uma mensagem | O TCP não mantém nenhuma fronteira | Separador ou comprimento no início, e laço de leitura |
| `send` no lugar de `sendall` | `send` pode enviar só uma parte | Usar `sendall` |
| Esquecer o caso `b""` | O laço roda sem fim depois do fechamento | Sair quando `recv` devolver uma sequência vazia |
| Nenhum tempo limite | O programa fica bloqueado para sempre | `settimeout` em cada socket |
| Confiar em um comprimento recebido | Um interlocutor pode anunciar bilhões de octetos | Limitá-lo antes de ler |
| Esperar uma resposta UDP sem reenvio | Um datagrama pode se perder | Tempo limite e reenvio limitado |
| Enviar dados sensíveis em texto puro | Nem TCP nem UDP criptografam | Criptografar com [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), a camada de criptografia da web |

## Boas práticas

- Fechar as sockets com `with`.
- Escrever o protocolo antes do código: quem fala primeiro, onde termina uma mensagem, quanto tempo esperar.
- Testar com mensagens cortadas em vários envios e maiores que o buffer de leitura.

## O que reter

| A reter | Detalhe |
|---|---|
| UDP | `sendto` / `recvfrom`, uma mensagem por leitura, sem garantia |
| TCP | `connect` / `accept`, depois um fluxo sem fronteiras |
| Fim de um fluxo | `recv` devolve uma sequência vazia |
| Sempre | Um tempo limite e um limite para os tamanhos |
