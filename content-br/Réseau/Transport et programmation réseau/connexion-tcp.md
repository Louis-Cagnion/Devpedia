---
order: 2
---

# Abrir e fechar uma conexão TCP

O **TCP** (*Transmission Control Protocol*) é o transporte confiável da Internet ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), um documento oficial). Antes do menor octeto útil, os dois lados entram em acordo; no fim, cada um anuncia que terminou. Este capítulo acompanha a conexão entre o cliente `192.168.1.10` e o servidor `203.0.113.10`, porta 443.

## Três trocas

O TCP divide os dados em **segmentos**: blocos precedidos de um [cabeçalho](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#o-encapsulamento-no-fio-condutor) (as informações de controle). O cabeçalho contém **flags**, casas com 0 ou 1.

| Flag | Significado |
|---|---|
| `SYN` | *Synchronize*: abrir, anunciando o próprio número inicial |
| `ACK` | *Acknowledgment*: confirmar o recebimento |
| `FIN` | Nada mais a enviar deste lado |
| `RST` | *Reset*: abandonar imediatamente |

Cada octeto enviado tem um **número de sequência**. Cada lado escolhe um número inicial e o comunica ao outro: esse é o papel da abertura, chamada **handshake em três vias** (*three-way handshake*).

```text
 cliente 192.168.1.10                             servidor 203.0.113.10:443
   SYN-SENT     ----- SYN, seq=100 --------------->   (escutando: LISTEN)
                <---- SYN+ACK, seq=300, ack=101 ---   SYN-RECEIVED
   ESTABLISHED  ----- ACK, seq=101, ack=301 ------>   ESTABLISHED
```

Os números 100 e 300 são os do exemplo da RFC 9293; na realidade eles são escolhidos de modo imprevisível. `ack=101` significa "agora espero o octeto 101": o `SYN` conta como um número.

| Tempo | Mensagem | O que sabe quem a recebe |
|---|---|---|
| 1 | `SYN` | O servidor conhece o número inicial do cliente |
| 2 | `SYN+ACK` | O cliente sabe que o servidor o ouviu, e conhece o número dele |
| 3 | `ACK` | O servidor sabe que o cliente o ouviu |

São precisas três mensagens para que **cada um** tenha certeza de que seu número foi recebido. Esse mecanismo também evita que um `SYN` antigo e perdido abra uma conexão por engano.

## Fechamento

Cada sentido se fecha **separadamente**: um lado pode ter terminado de enviar enquanto continua recebendo.

```text
 lado que fecha primeiro                               outro lado
   FIN-WAIT-1   ----- FIN ----------------------------->
                <---- ACK ------------------------------   CLOSE-WAIT
   FIN-WAIT-2        (o outro lado ainda pode enviar dados)
                <---- FIN ------------------------------   LAST-ACK
   TIME-WAIT    ----- ACK ----------------------------->   fechado
```

O lado que fecha primeiro é chamado **ativo**, o outro **passivo**. O `ACK` e o `FIN` do lado passivo podem viajar no mesmo segmento.

## Os estados

A todo momento, cada extremidade está em um **estado** ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)).

| Estado | Significado |
|---|---|
| `LISTEN` | Servidor esperando um pedido |
| `SYN-SENT` | Pedido enviado, ainda sem resposta |
| `SYN-RECEIVED` | Pedido recebido, resposta enviada, `ACK` esperado |
| `ESTABLISHED` | Conexão aberta, os dados circulam |
| `FIN-WAIT-1` | Enviamos `FIN`, ainda sem confirmação |
| `FIN-WAIT-2` | Nosso `FIN` foi confirmado, esperamos o do outro |
| `CLOSE-WAIT` | O outro fechou; **nosso programa** ainda não fechou |
| `CLOSING` | Os dois fecharam ao mesmo tempo |
| `LAST-ACK` | Esperamos a confirmação do nosso `FIN` |
| `TIME-WAIT` | Aguardamos antes de esquecer a conexão |
| `CLOSED` | Sem conexão |

Dá para observá-los na própria máquina. Este programa [Python](/?c=langages&s=python&p=python) abre uma conexão consigo mesmo, em `127.0.0.1` (a máquina fala consigo mesma), e exibe a saída do [`ss`](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#ler-ss) a cada etapa.

```python
import socket                                    # sockets
import subprocess                                # executar outro comando
import time                                      # esperar

endereco = ("127.0.0.1", 8474)


def mostrar(titulo):
    """Exibe as linhas do `ss` que se referem à porta 8474."""
    time.sleep(0.2)                              # deixar os segmentos chegarem
    print("#", titulo, flush=True)
    subprocess.run("ss -tan | grep :8474", shell=True)


escuta = socket.create_server(endereco)          # socket, bind e listen em uma chamada
cliente = socket.create_connection(endereco, timeout=2)
servidor, _ = escuta.accept()
mostrar("conexão aberta")
cliente.close()                                  # o cliente fecha primeiro
mostrar("o cliente fechou")
servidor.close()                                 # o servidor fecha por sua vez
mostrar("os dois fecharam")
escuta.close()
```

Saída (colunas apertadas; a porta `52878` do cliente é escolhida pelo sistema e muda a cada vez):

```text
# conexão aberta
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
ESTAB      0  0    127.0.0.1:52878   127.0.0.1:8474
ESTAB      0  0    127.0.0.1:8474    127.0.0.1:52878
# o cliente fechou
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
FIN-WAIT-2 0  0    127.0.0.1:52878   127.0.0.1:8474
CLOSE-WAIT 1  0    127.0.0.1:8474    127.0.0.1:52878
# os dois fecharam
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
TIME-WAIT  0  0    127.0.0.1:52878   127.0.0.1:8474
```

O `ss` escreve `ESTAB` para `ESTABLISHED`. Uma conexão entre dois programas da mesma máquina aparece duas vezes, uma por extremidade.

## Quando o pedido fica sem resposta

Se o `SYN` não obtém nada (máquina desligada, filtro que descarta em silêncio, fila de espera cheia), o cliente o **reenvia**, em intervalos cada vez mais longos, e depois desiste. Este programa enche a fila de um servidor que não aceita nada e depois observa um segundo pedido.

```python
import socket                                    # sockets
import subprocess                                # executar outro comando
import time                                      # esperar

endereco = ("127.0.0.1", 8477)

escuta = socket.create_server(endereco, backlog=0)  # fila de espera reduzida ao mínimo
primeiro = socket.create_connection(endereco, timeout=2)  # enche a fila
segundo = socket.socket()
segundo.setblocking(False)                       # não esperar o resultado
segundo.connect_ex(endereco)                     # pedido de conexão que ficou sem resposta
for pausa in (0.5, 3, 4):                        # observar aos 0,5, depois 3,5 e 7,5 segundos
    time.sleep(pausa)
    subprocess.run("ss -tano | grep SYN-SENT | grep :8477", shell=True)
segundo.close()
primeiro.close()
escuta.close()
```

```text
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,494ms,0)
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,552ms,3)
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,3.636ms,6)
```

`-o` acrescenta o **temporizador**: `(on, tempo restante, número de reenvios)`. O ponto de `3.636ms` separa aqui os segundos dos milissegundos, ou seja, cerca de 3,6 segundos. O contador de reenvios passa de 0 a 3 e depois a 6. O Linux começa com alguns reenvios em intervalo fixo (ajuste `tcp_syn_linear_timeouts`), depois dobra a espera; por padrão ele reenvia 6 vezes além dessas 4 e desiste após 131 segundos (ajuste `tcp_syn_retries`, [documentação do kernel](https://docs.kernel.org/networking/ip-sysctl.html)).

Um programa nunca deve portanto esperar uma conexão sem **tempo limite** (veja [os tempos limite](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#tempos-limite)).

## Reinicialização e `TIME-WAIT`

### `RST`

Um segmento `RST` corta a conexão sem cerimônia.

| Situação | O que o programa vê |
|---|---|
| Nenhum programa escuta a porta pedida: a máquina responde `RST` | `Connection refused` |
| O outro lado abandona uma conexão aberta | `Connection reset by peer` |

A diferença para a falta de resposta é nítida: `refused` chega imediatamente, o silêncio termina em um tempo limite esgotado.

### `TIME-WAIT`

O lado que fecha primeiro fica em `TIME-WAIT`, por duas razões.

| Razão | Detalhe |
|---|---|
| O último `ACK` pode se perder | O outro lado então reenvia seu `FIN`; é preciso poder responder |
| Segmentos atrasados podem circular | Eles não devem ser confundidos com os de uma nova conexão |

A RFC 9293 fixa a duração em duas vezes o **MSL** (*Maximum Segment Lifetime*, tempo máximo de vida de um segmento na rede), que ela considera igual a 2 minutos. Na máquina Linux usada aqui, o temporizador parte de 60 segundos:

```bash
# -o : exibir os temporizadores; executar logo depois de uma conexão fechada
ss -tano | grep 127.0.0.1:8478
```

```text
TIME-WAIT 0  0  127.0.0.1:8478  127.0.0.1:42748  timer:(timewait,59sec,0)
```

Consequência prática: reiniciar um servidor logo depois de pará-lo pode falhar. O ajuste `SO_REUSEADDR` da socket permite isso. No Linux, ele precisa estar ativado na socket antiga **e** na nova. O programa abaixo mostra isso.

```python
import socket                                    # sockets

endereco = ("127.0.0.1", 8478)

escuta = socket.create_server(endereco)          # ativa SO_REUSEADDR no Linux
cliente = socket.create_connection(endereco, timeout=2)
servidor, _ = escuta.accept()
servidor.close()                                 # o servidor fecha primeiro
cliente.recv(10)                                 # o cliente percebe o fim e depois fecha
cliente.close()
escuta.close()

sem = socket.socket()                            # reinício sem o ajuste
try:
    sem.bind(endereco)
except OSError as erro:
    print("sem SO_REUSEADDR :", erro)
sem.close()

with socket.create_server(endereco):             # reinício com o ajuste
    print("com SO_REUSEADDR : porta retomada")
```

```text
sem SO_REUSEADDR : [Errno 98] Address already in use
com SO_REUSEADDR : porta retomada
```

`create_server` é uma função da [biblioteca padrão do Python](https://docs.python.org/3/library/socket.html#socket.create_server): ela própria ativa `SO_REUSEADDR` no Linux.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| `CLOSE-WAIT` que se acumulam | O programa não chama `close` depois da saída do outro | Fechar a socket assim que a leitura sinalizar o fim (bloco `with`) |
| Tomar `TIME-WAIT` por um defeito | É o estado normal do lado que fechou primeiro | Deixar estar e ativar `SO_REUSEADDR` em um servidor |
| Confundir "recusado" e "sem resposta" | `RST` imediato contra silêncio | Ler a mensagem exata antes de diagnosticar |
| Esperar uma conexão sem limite | O sistema insiste por mais de dois minutos | Sempre definir um tempo limite |
| Abrir uma conexão para cada pequena mensagem | Cada abertura custa uma ida e volta antes dos dados | Reutilizar a conexão |

## Boas práticas

- Fechar cada socket em um bloco `with` (ou o equivalente da linguagem).
- Deixar o cliente fechar primeiro quando o protocolo permitir: o `TIME-WAIT` fica com ele.
- Vigiar o número de `CLOSE-WAIT` de um servidor: o aumento indica um fechamento esquecido.

## O que reter

| A reter | Detalhe |
|---|---|
| Abertura | `SYN`, `SYN+ACK`, `ACK` |
| Fechamento | Um `FIN` e um `ACK` por sentido |
| `CLOSE-WAIT` | Cabe ao nosso programa fechar |
| `TIME-WAIT` | Espera voluntária do lado ativo |
| `RST` | Corte imediato, inclusive em porta fechada |
