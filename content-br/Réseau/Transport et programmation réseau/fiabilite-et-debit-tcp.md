---
order: 3
---

# Confirmações, retransmissões e taxa do TCP

O [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) pode perder, duplicar ou embaralhar os pacotes. O **TCP** (o transporte confiável) conserta tudo isso, sem que o programa perceba, e ainda regula a velocidade de envio. Este capítulo parte de uma [conexão já aberta](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp).

## Números de sequência

Cada **octeto** (8 bits) do fluxo tem um número. Um **segmento** (bloco TCP) anuncia o número do seu primeiro octeto ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), um documento oficial da Internet). O destinatário coloca os blocos em ordem e elimina as duplicatas.

```text
 fluxo a enviar:   octetos 101 ............................................ 3100
                   [ segmento seq=101 ][ segmento seq=1101 ][ segmento seq=2101 ]
                        1000 octetos        1000 octetos         1000 octetos
```

O tamanho máximo dos dados de um segmento é o **MSS** (*Maximum Segment Size*): 1460 octetos em uma rede [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) em IPv4 (veja [o MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation), o tamanho máximo de um pacote). Os exemplos abaixo usam 1000 para simplificar.

## Confirmações

O destinatário devolve uma **confirmação de recebimento** (`ACK`): o número do **próximo octeto esperado**. Ela é **cumulativa**: `ack=2101` quer dizer "tenho tudo até 2100".

```text
 emissor                                    receptor
   seq=101   (1000 octetos) ------------->
   seq=1101  (1000 octetos) ------------->
                            <-------------  ack=2101
```

| Mecanismo | O que faz |
|---|---|
| Confirmação adiada | O receptor não confirma cada segmento: pelo menos um a cada dois cheios, e dentro de 500 ms ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)) |
| Confirmação seletiva (**SACK**) | Informa além disso os blocos recebidos depois de um buraco ([RFC 2018](https://www.rfc-editor.org/rfc/rfc2018)) |

Sem SACK, o emissor só descobre uma perda por ida e volta. Com ele, reenvia apenas o que falta.

## Retransmissão

O emissor guarda uma cópia de tudo o que não foi confirmado. Ele a reenvia em dois casos.

### O temporizador expira

O **RTT** (*Round-Trip Time*) é o tempo de uma ida e volta. O TCP o mede o tempo todo, suaviza o valor e sua variação, e deles tira o **RTO** (*Retransmission TimeOut*), o prazo depois do qual um segmento é considerado perdido ([RFC 6298](https://www.rfc-editor.org/rfc/rfc6298)).

| Regra da RFC 6298 | Detalhe |
|---|---|
| Antes de qualquer medida | RTO de 1 segundo |
| Depois de medir | RTO = RTT suavizado + 4 vezes a variação |
| Mínimo recomendado | 1 segundo (o Linux desce mais: cerca de 0,2 s observado abaixo) |
| A cada expiração | O RTO **dobra** |
| Medida | Nunca em um segmento retransmitido: não se sabe a qual cópia a confirmação responde (algoritmo de Karn) |

O Linux abandona uma conexão aberta depois de 15 retransmissões não confirmadas (ajuste `tcp_retries2`, [documentação do kernel](https://docs.kernel.org/networking/ip-sysctl.html), sendo o kernel o núcleo do sistema), ou seja, pelo menos 924 segundos.

### Três confirmações idênticas

Se um segmento se perde mas os seguintes chegam, o receptor repete a mesma confirmação a cada um. Na **terceira confirmação duplicada**, o emissor reenvia sem esperar o temporizador: é a **retransmissão rápida** (*fast retransmit*, [RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)).

```text
 seq=101   ---->                    <---- ack=1101
 seq=1101  ----X  (perdido)
 seq=2101  ---->                    <---- ack=1101   (duplicada 1)
 seq=3101  ---->                    <---- ack=1101   (duplicada 2)
 seq=4101  ---->                    <---- ack=1101   (duplicada 3)
 seq=1101  ----> (reenviado)        <---- ack=5101
```

## Controle de fluxo

Ele protege o **receptor**: um remetente rápido não deve transbordar um programa que lê devagar. Cada confirmação anuncia uma **janela** (*window*): o número de octetos que o receptor ainda aceita.

| Elemento | Valor |
|---|---|
| Campo janela | 16 bits, portanto no máximo 65535 |
| Opção de ampliação (*window scale*) | Multiplica por 2 elevado a n, n de 0 a 14, ou seja, no máximo cerca de 1 GiB (aproximadamente um bilhão de octetos) ([RFC 7323](https://www.rfc-editor.org/rfc/rfc7323)) |
| Janela em 0 | O emissor para e depois envia **sondas** periódicas para saber quando ela reabre |

Dá para ver: este programa [Python](/?c=langages&s=python&p=python) envia sem que ninguém leia.

```python
import socket                                    # sockets
import subprocess                                # executar outro comando
import time                                      # esperar

endereco = ("127.0.0.1", 8475)

escuta = socket.create_server(endereco)
emissor = socket.create_connection(endereco, timeout=2)
receptor, _ = escuta.accept()                    # este lado não lê nada
emissor.setblocking(False)                       # send falha em vez de esperar

aceito = 0
try:
    while True:
        aceito += emissor.send(b"x" * 65536)     # encher enquanto for aceito
except BlockingIOError:                          # não há mais espaço
    print("aceito antes de travar :", aceito, "octetos", flush=True)
time.sleep(1)
subprocess.run("ss -tano | grep :8475 | grep ESTAB", shell=True)

receptor.settimeout(1)
lido = 0
try:
    while True:
        lido += len(receptor.recv(65536))        # o receptor enfim começa a ler
except TimeoutError:                             # mais nada durante 1 segundo
    print("lido :", lido, "octetos", flush=True)
emissor.close()
receptor.close()
escuta.close()
```

Saída na máquina Linux de teste (os tamanhos dependem dos ajustes do sistema):

```text
aceito antes de travar : 2612608 octetos
ESTAB 0  2485440  127.0.0.1:51740  127.0.0.1:8475  timer:(persist,693ms,1)
ESTAB 127168  0   127.0.0.1:8475   127.0.0.1:51740
lido : 2612608 octetos
```

| Trecho | Significado |
|---|---|
| `2485440` (2ª coluna, Send-Q) | Octetos que o emissor ainda guarda: enviados ou não, não confirmados |
| `127168` (Recv-Q) | Octetos chegados ao receptor, ainda não lidos |
| `persist` | Temporizador das sondas de janela zero |
| `lido` igual a `aceito` | Nada se perdeu: o envio só foi freado |

## Controle de congestionamento

Ele protege a **rede**: roteadores sobrecarregados descartam pacotes. O emissor mantém um segundo limite, a **janela de congestionamento** (`cwnd`, *congestion window*), que ele ajusta conforme as perdas. Ele nunca envia mais que o menor dos dois: janela do receptor e `cwnd` ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)).

| Fase | Quando | Evolução de `cwnd` |
|---|---|---|
| Partida lenta (*slow start*) | No começo, abaixo do limiar `ssthresh` | Cresce no máximo um segmento por confirmação: cerca do dobro a cada ida e volta |
| Prevenção de congestionamento | Acima do limiar | Cresce cerca de um segmento por ida e volta |
| Três confirmações duplicadas | Perda isolada provável | O limiar passa a ser a metade dos dados em trânsito, `cwnd` recomeça daí |
| Temporizador expirado | Perda grave | `cwnd` cai a 1 segmento, depois partida lenta |

```text
 cwnd
  |                  perda (3 confirmações duplicadas)
  |                 /|          /|
  |               /  |        /  |
  |          ___/    |______/    |______
  |        /
  |      /  partida lenta e depois prevenção
  |    /
  +------------------------------------------------> tempo
```

Este esquema é o modelo clássico, chamado **Reno**. O algoritmo real é substituível; o Linux usa por padrão o **CUBIC** ([RFC 9438](https://www.rfc-editor.org/rfc/rfc9438)), que faz a janela crescer segundo uma curva cúbica (o tempo decorrido elevado a 3: t × t × t) a partir do último recuo. A janela inicial padrão é de 2 a 4 segmentos; a [RFC 6928](https://www.rfc-editor.org/rfc/rfc6928), experimental, propõe 10.

## Ler as medidas do TCP

O `ss` exibe esses valores para cada conexão. Este programa envia 100 000 octetos e depois olha.

```python
import socket                                    # sockets
import subprocess                                # executar outro comando
import time                                      # esperar

endereco = ("127.0.0.1", 8473)

escuta = socket.create_server(endereco)
emissor = socket.create_connection(endereco, timeout=2)
receptor, _ = escuta.accept()
emissor.sendall(b"x" * 100000)                   # enviar 100 000 octetos
time.sleep(0.3)
receptor.recv(65536)                             # ler só uma parte
# -t : TCP ; -n : números ; -i : detalhes internos do TCP
subprocess.run("ss -tni dport = :8473", shell=True)
emissor.close()
receptor.close()
escuta.close()
```

`dport = :8473` mantém apenas as conexões cuja porta de destino é 8473. Trecho da saída (a linha de detalhes é longa):

```text
cubic wscale:7,7 rto:206 rtt:5.12/10.174 mss:47168 cwnd:10
bytes_sent:100000 bytes_acked:100001 segs_out:6
```

| Campo | Significado ([manual do ss](https://man7.org/linux/man-pages/man8/ss.8.html)) |
|---|---|
| `cubic` | Algoritmo de congestionamento |
| `wscale:7,7` | Janelas multiplicadas por 2 elevado a 7, ou seja, 128, em cada sentido |
| `rto:206` | Prazo de retransmissão, em milissegundos |
| `rtt:5.12/10.174` | Ida e volta média / variação, em milissegundos |
| `mss:47168` | Tamanho de um segmento; muito grande aqui, porque o enlace interno tem um MTU de 65536 |
| `cwnd:10` | Janela de congestionamento, em segmentos |
| `bytes_acked:100001` | Octetos confirmados; o 100001º é o número ocupado pelo `SYN` |

## O que isso muda para a taxa

O emissor só pode ter **uma janela** de dados sem confirmação. A **taxa** (quantidade transmitida por segundo) é portanto no máximo a **janela dividida pelo RTT**.

| Janela | RTT | Taxa máxima |
|---|---|---|
| 65535 octetos | 10 ms | cerca de 52 Mbit/s (milhões de bits por segundo) |
| 65535 octetos | 100 ms | cerca de 5,2 Mbit/s |

É por isso que a ampliação de janela existe: em uma longa distância, um enlace rápido ficaria subutilizado.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Achar que um `send` bem-sucedido prova o recebimento | Os dados só foram entregues ao sistema | Fazer a aplicação responder (uma confirmação própria) |
| Enviar a um interlocutor que já não lê | O envio acaba travando | Ler continuamente e definir um tempo limite |
| Confundir controle de fluxo e de congestionamento | Um protege o receptor, o outro a rede | Olhar o `Recv-Q` e depois as perdas |
| Esperar a taxa de um enlace rápido em uma grande distância | Janela e RTT a limitam | Medir o RTT, enviar blocos grandes |
| Enviar muitas mensagens minúsculas | O cabeçalho custa mais que os dados | Agrupar antes de enviar |

## Boas práticas

- Deixar o TCP retransmitir: não reinventar suas confirmações, mas responder no nível da aplicação quando o resto depender disso.
- Definir um tempo limite para as trocas: o TCP pode insistir por minutos antes de desistir.
- Diante de uma lentidão, comparar RTT, janela e retransmissões antes de culpar a rede.

## O que reter

| A reter | Detalhe |
|---|---|
| Confirmação | Número do próximo octeto esperado, cumulativo |
| Perda | Temporizador (RTO) ou três confirmações duplicadas |
| Fluxo | A janela anunciada pelo receptor |
| Congestionamento | `cwnd`, cresce e depois recua após uma perda |
| Taxa | No máximo uma janela por ida e volta |
