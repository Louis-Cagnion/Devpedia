---
order: 3
---

# Latência, taxa, jitter e perdas

A página aparece, mas devagar, ou a voz de uma chamada picota. "Lento" abrange quatro grandezas diferentes, que não se corrigem da mesma forma.

## Definições

| Grandeza | A pergunta | Unidade comum | Imagem de um cano |
|---|---|---|---|
| **Latência** (atraso) | Quanto tempo um dado leva para chegar? | ms (milissegundo, um milésimo de segundo) | O comprimento do cano |
| **Taxa** (vazão) | Quanto passa por segundo? | Mbit/s (milhões de bits por segundo) | O que sai da torneira |
| **Jitter** | A latência é regular? | ms | Solavancos |
| **Perda** | Que parte dos pacotes nunca chega? | % | Vazamentos |

Um **pacote** é um bloco de dados com seus endereços; um **bit** vale 0 ou 1, e um **byte** vale 8 bits. A **largura de banda** (ou capacidade) é a taxa máxima que uma ligação pode carregar; a taxa medida é o que se obtém de fato.

A latência se mede de duas formas.

```text
 cliente                               servidor
   | ---------- ida ---------------------> |   latência de sentido único
   | <--------- volta -------------------- |
   |<-------------- ida e volta ------------->|   RTT (Round-Trip Time)
```

O **RTT** se mede com um único relógio. A latência de sentido único exige dois relógios bem [sincronizados](/?c=reseau&s=services-reseau&p=ntp). Os dois sentidos não seguem necessariamente o mesmo caminho: dividir o RTT por 2 é apenas uma estimativa ([RFC 2681](https://www.rfc-editor.org/rfc/rfc2681), um documento de referência da Internet).

O **jitter** não tem uma definição única. A norma [RFC 3393](https://www.rfc-editor.org/rfc/rfc3393) fala em variação do atraso entre pacotes e evita essa palavra, considerada ambígua. O protocolo de voz e vídeo ao vivo, o RTP ([RFC 3550](https://www.rfc-editor.org/rfc/rfc3550)), o calcula assim, para cada pacote:

```text
jitter = jitter anterior + (|D| - jitter anterior) / 16
```

`D` é a diferença entre o tempo de trajeto deste pacote e o do anterior; as barras `| |` retiram o sinal de menos. A divisão por 16 suaviza os solavancos isolados.

| Uso | Sensível principalmente a |
|---|---|
| Download de um arquivo grande | A taxa |
| Página web com muitos arquivos pequenos | A latência |
| Chamada de voz, jogo online | A latência, o jitter e as perdas |

## Medir

### A latência com `ping`

```bash
# -c 20: 20 envios; -i 0.2: um a cada 0,2 s; -q: apenas o resumo
ping -c 20 -i 0.2 -q 127.0.0.1
```

```text
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.

--- 127.0.0.1 ping statistics ---
20 packets transmitted, 20 received, 0% packet loss, time 3945ms
rtt min/avg/max/mdev = 0.041/0.080/0.140/0.019 ms
```

| Valor | Sentido ([manual](https://man7.org/linux/man-pages/man8/ping.8.html)) |
|---|---|
| `0% packet loss` | Nenhuma resposta faltando |
| `min`, `avg`, `max` | RTT mais curto, médio, mais longo |
| `mdev` | Desvio padrão: quanto, em média, os RTT se afastam da média |

O `mdev` indica a variabilidade, mas não é o jitter da RFC 3550. A medição aqui é feita na própria máquina (`127.0.0.1`): os valores são minúsculos.

### A taxa com `curl`

O [`curl`](https://curl.se/docs/manpage.html) baixa um endereço e pode exibir seus cronômetros. Prepare um arquivo de 10 milhões de bytes e inicie em um primeiro terminal um pequeno [servidor local](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement):

```bash
# escrever 10 000 000 de bytes nulos em um arquivo
head -c 10000000 /dev/zero > arquivo.bin

# servir o diretório atual, somente para esta máquina
python3 -m http.server 8495 --bind 127.0.0.1
```

Em um segundo terminal:

```bash
# -s: silencioso; -o /dev/null: descartar o arquivo; -w: escrever as medidas
F='%{size_download} bytes em %{time_total} s: %{speed_download} bytes/s\n'
curl -s -o /dev/null -w "$F" http://127.0.0.1:8495/arquivo.bin

# --limit-rate 1M: limitar a cerca de um mebibyte (1 048 576 bytes) por segundo
curl -s -o /dev/null -w "$F" --limit-rate 1M http://127.0.0.1:8495/arquivo.bin
```

```text
10000000 bytes em 0.009672 s: 1033912324 bytes/s
10000000 bytes em 8.701694 s: 1149201 bytes/s
```

O limite transformou uma ligação rápida em uma ligação lenta. Para passar a Mbit/s: `1 149 201 × 8 = 9 193 608 bits/s`, ou seja, cerca de 9,2 Mbit/s.

O `curl` também informa o momento em que cada etapa termina, contado desde a partida:

| Variável | Instante atingido |
|---|---|
| `time_namelookup` | O nome foi traduzido em endereço |
| `time_connect` | A conexão TCP (transporte confiável) está aberta |
| `time_appconnect` | A criptografia [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) está estabelecida (`0` sem criptografia) |
| `time_starttransfer` | O primeiro byte da resposta chega |
| `time_total` | Tudo foi recebido |

Pare o servidor com `Ctrl+C` e depois apague `arquivo.bin`.

### O jitter e as perdas com um programa

O loopback quase não mostra atraso nem perda. Este programa [Python](/?c=langages&s=python&p=python) simula uma rede ruim: um servidor [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#um-datagrama-udp) (mensagens sem garantia) responde com 20 a 30 ms de atraso e ignora cerca de uma mensagem em dez.

```python
import random
import socket
import statistics
import threading
import time

ENDERECO = ("127.0.0.1", 8496)
ENVIOS = 50

def responder(servidor, sorteio):
    """Devolve cada mensagem, com atraso variável e algumas perdas propositais."""
    while True:
        mensagem, cliente = servidor.recvfrom(100)
        if sorteio.random() < 0.1:                    # cerca de 10 % nunca devolvidas
            continue
        time.sleep(0.020 + sorteio.random() * 0.010)  # entre 20 e 30 ms
        servidor.sendto(mensagem, cliente)

servidor = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
servidor.bind(ENDERECO)
# a mesma semente (1) repete os mesmos sorteios a cada execução
threading.Thread(target=responder, args=(servidor, random.Random(1)), daemon=True).start()

cliente = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
cliente.settimeout(0.2)                              # além disso, a mensagem está perdida
atrasos = []                                         # idas e voltas, em ms
for numero in range(ENVIOS):
    partida = time.monotonic()                       # relógio que nunca volta atrás
    cliente.sendto(str(numero).encode(), ENDERECO)
    try:
        cliente.recvfrom(100)
    except TimeoutError:
        continue
    atrasos.append((time.monotonic() - partida) * 1000)

jitter = 0.0                                         # fórmula da RFC 3550
for anterior, seguinte in zip(atrasos, atrasos[1:]):
    jitter += (abs(seguinte - anterior) - jitter) / 16

perdas = (ENVIOS - len(atrasos)) / ENVIOS * 100
percentis = statistics.quantiles(atrasos, n=100)     # 99 limiares: 1 %, 2 %, ... 99 %
print(f"recebidos: {len(atrasos)} de {ENVIOS} (perda {perdas:.0f} %)")
print(f"mínimo   : {min(atrasos):.1f} ms")
print(f"mediana  : {statistics.median(atrasos):.1f} ms")
print(f"95º perc.: {percentis[94]:.1f} ms")
print(f"máximo   : {max(atrasos):.1f} ms")
print(f"jitter   : {jitter:.1f} ms")
```

```text
recebidos: 42 de 50 (perda 16 %)
mínimo   : 20.9 ms
mediana  : 25.9 ms
95º perc.: 30.3 ms
máximo   : 30.7 ms
jitter   : 3.0 ms
```

As durações variam um pouco de uma execução para outra. A perda ajustada em 10 % dá aqui 16 %: em 50 tentativas, o acaso pesa muito. O jitter é calculado sobre a ida e volta, uma aproximação da fórmula prevista para um só sentido.

### A taxa de uma ligação com iperf3

Para medir entre duas máquinas suas, o [iperf3](https://software.es.net/iperf/invoking.html) envia dados de teste (**não reexecutado**: não instalado aqui).

```bash
# na máquina A: esperar os testes (porta 5201 por padrão)
iperf3 -s

# na máquina B: enviar para A (aqui 203.0.113.10)
iperf3 -c 203.0.113.10

# -R: sentido inverso, de A para B
iperf3 -c 203.0.113.10 -R

# -u: fazer o teste em UDP em vez de TCP
iperf3 -c 203.0.113.10 -u
```

## Ler os resultados

| Indicador | O que ele diz |
|---|---|
| **Mínimo** | O trajeto sem espera: principalmente a distância e a transmissão |
| **Mediana** | O valor do meio: metade das medidas é mais rápida |
| **95º percentil** | 95 % das medidas são mais rápidas; mostra os maus momentos |
| **Máximo** | O pior caso observado, sensível a um único incidente |
| Diferença entre o mínimo e o resto | Indício de congestionamento ([RFC 2681](https://www.rfc-editor.org/rfc/rfc2681)) |

A média sozinha engana: nove medidas de 20 ms e uma de 500 ms dão 68 ms, um valor que ninguém viveu.

```text
 latência
   |                              x        <- solavancos: jitter forte
   |   x  x           x    x   x
   |  x x  xx x x  x x xxx xx x  x xx      <- piso: latência básica
   +------------------------------------> tempo
```

## Causas

A latência de um pacote é a soma de quatro partes.

| Parte | O que é | Como agir |
|---|---|---|
| **Propagação** | O tempo de percorrer a distância | Aproximar o servidor ([CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn#cdn), cópias próximas) |
| **Transmissão** | O tempo de empurrar todos os bits na ligação | Ligação mais rápida, envios menores |
| **Fila de espera** | A espera atrás de outros pacotes em um [roteador](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#switch-ou-roteador) | Reduzir o congestionamento |
| **Processamento** | O tempo de decisão de cada aparelho e do servidor | Otimizar o servidor |

Exemplo de transmissão: 10 milhões de bytes (80 milhões de bits) a 10 Mbit/s exigem pelo menos `80 000 000 / 10 000 000 = 8` segundos.

| Sintoma | Causas a procurar |
|---|---|
| Latência alta e estável | Distância, caminho desviado |
| Latência que sobe durante uma transferência grande | Filas que se enchem |
| Perdas | Ligação saturada, [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi#compartilhar-o-ar) congestionado, cabo danificado |
| Jitter | Espera variável nas filas, compartilhamento do ar |
| Taxa baixa com ligação rápida | [Janela TCP dividida pelo RTT](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#o-que-isso-muda-para-a-taxa), perdas |

O TCP reenvia o que se perde e desacelera quando aparecem perdas ([controle de congestionamento](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#controle-de-congestionamento)): algumas perdas bastam, portanto, para reduzir a taxa.

Com muitas trocas pequenas, a latência importa mais que a taxa: veja [a sobreposição de latência](/?c=qualite-performance-et-outils&s=performance&p=recouvrement-de-latence) (lançar pedidos sem esperar o anterior) e [medir antes de otimizar](/?c=qualite-performance-et-outils&s=performance&p=mesurer-avant-d-optimiser).

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Confundir Mbit/s e MB/s | Há um fator 8 (`MB`: milhão de bytes) | Escrever a unidade por extenso |
| Achar que uma ligação mais rápida sempre reduz a latência | A distância não muda | Medir as duas separadamente |
| Concluir com uma única medida | A rede varia | Repetir, em horários diferentes |
| Ler só a média | Os maus momentos desaparecem | Olhar mediana e 95º percentil |
| Medir a taxa com `ping` | Ele envia pacotes pequenos | `curl` ou iperf3 |
| Fazer um teste de taxa em uma rede compartilhada sem avisar | Ele satura a ligação dos outros | Escolher um momento e uma duração curta |

## Boas práticas

- Guardar uma medida de referência quando tudo vai bem, para comparar.
- Anotar a hora, o tamanho, o sentido e a ligação (cabo ou Wi-Fi) de cada medida.
- Mudar um único ajuste entre duas medidas.

## O que reter

| A reter | Detalhe |
|---|---|
| Latência | Um atraso; o RTT conta a ida e a volta |
| Taxa | Uma quantidade por segundo, no máximo igual à largura de banda |
| Jitter | A regularidade do atraso |
| Perda | Os pacotes que nunca chegaram |
| Leitura | Mínimo, mediana, 95º percentil em vez só da média |
