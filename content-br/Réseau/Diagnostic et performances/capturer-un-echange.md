---
order: 1
---

# Observar uma troca com tcpdump e Wireshark

Um programa diz apenas "conexão impossível". Uma **captura** (cópia dos pacotes que passam por uma placa de rede) mostra o que realmente saiu e o que voltou. Um **pacote** é um bloco de dados com seus endereços de origem e de destino; a **placa de rede** é o componente, com fio ou sem fio, que liga a máquina à rede.

| Ferramenta | Forma | Uso típico |
|---|---|---|
| [`tcpdump`](https://www.tcpdump.org/manpages/tcpdump.1.html) | Comando de [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) | Em um servidor, sem tela gráfica |
| [Wireshark](https://www.wireshark.org/docs/wsug_html_chunked/) | Janela com menus | Explorar uma captura pacote por pacote |

Os dois leem o mesmo formato de arquivo, **pcap** (um arquivo de captura, extensão `.pcap`). Pode-se, portanto, capturar com um e ler com o outro.

## Capturar

Capturar exige direitos especiais, pois então se veem passar os dados de outros programas. Sem eles, no Linux:

```bash
# -i lo: escutar a interface de loopback (a máquina que fala consigo mesma)
# -c 1 : parar depois de um pacote
tcpdump -i lo -c 1
```

```text
tcpdump: lo: You don't have permission to perform this capture on that device
(socket: Operation not permitted)
```

Uma **interface** é um ponto de entrada de rede da máquina: `lo` é o loopback (`127.0.0.1`), `eth0` um nome comum de placa cabeada.

Com os direitos de administrador (`sudo`, que executa um comando como administrador), os comandos a seguir **não foram reexecutados** aqui.

```bash
# listar as interfaces em que se pode capturar
sudo tcpdump -D

# exibir ao vivo os pacotes da porta 8495 no loopback
# -n: manter endereços e portas em números, sem traduzir em nomes
sudo tcpdump -i lo -n port 8495

# gravar 100 pacotes em um arquivo, para lê-los depois
sudo tcpdump -i eth0 -c 100 -w captura.pcap

# reler o arquivo (nenhum direito especial se o arquivo for seu)
tcpdump -n -r captura.pcap
```

| Opção | Efeito ([manual](https://man7.org/linux/man-pages/man8/tcpdump.8.html)) |
|---|---|
| `-i` | Escolher a interface |
| `-n` | Não traduzir endereços e portas em nomes |
| `-c` | Parar depois desse número de pacotes |
| `-w` | Escrever os pacotes em um arquivo |
| `-r` | Ler um arquivo em vez de escutar a rede |
| `-v` | Exibir mais detalhes ([TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl), tamanho, verificações) |
| `-e` | Acrescentar o cabeçalho do [quadro](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#o-quadro-campo-por-campo) (endereços MAC) |
| `-A` | Exibir o conteúdo dos pacotes em texto |

Um **endereço MAC** é o identificador de uma placa de rede na rede local. Um **cabeçalho** é a parte de um pacote que precede os dados e diz para quem vão.

No Wireshark, escolhe-se uma interface na lista inicial para começar a captura. No Linux, a captura passa por um pequeno programa separado, o `dumpcap`, ao qual se dão os direitos; não execute toda a interface gráfica como administrador ([direitos de captura](https://wiki.wireshark.org/CaptureSetup/CapturePrivileges)).

## Filtros

Uma máquina troca dados sem parar. Um **filtro** mantém apenas os pacotes que atendem a uma condição. tcpdump e Wireshark não usam a mesma escrita.

| Sentido do filtro | `tcpdump` ([sintaxe](https://www.tcpdump.org/manpages/pcap-filter.7.html)) | Exibição do Wireshark ([sintaxe](https://www.wireshark.org/docs/wsug_html_chunked/ChWorkBuildDisplayFilterSection.html)) |
|---|---|---|
| Um endereço | `host 192.168.1.1` | `ip.addr == 192.168.1.1` |
| Uma porta TCP | `tcp port 80` | `tcp.port == 80` |
| O DNS | `udp port 53` | `dns` |
| Os pedidos de conexão | `tcp[tcpflags] & tcp-syn != 0` | `tcp.flags.syn == 1` |
| Duas condições | `host 192.168.1.1 and udp` | `ip.addr == 192.168.1.1 and dns` |

**TCP** é o transporte que abre uma conexão e reenvia o que se perde; **UDP** envia mensagens sem garantia; o **DNS** traduz um nome em endereço. `tcp-syn` designa a flag `SYN` (um campo do cabeçalho que pede a abertura de uma [conexão TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#tres-trocas)).

O Wireshark também tem um [**filtro de captura**](https://www.wireshark.org/docs/wsug_html_chunked/ChCapCaptureFilterSection.html), definido antes de capturar, que usa a sintaxe do `tcpdump`. Já o **filtro de exibição** da tabela esconde pacotes já gravados sem apagá-los.

## Ler uma troca local

Sem direitos de administrador, pode-se treinar em um arquivo fabricado. O programa [Python](/?c=langages&s=python&p=python) (uma linguagem de programação) abaixo escreve `troca.pcap`: uma troca falsa do fio condutor, com o pedido do nome e depois uma página pedida em **HTTP** (o protocolo das páginas web), na porta 80 e portanto em texto puro. **Não** é uma captura: os endereços são valores de documentação.

```python
import socket
import struct

CLIENTE, ROTEADOR, SERVIDOR = "192.168.1.10", "192.168.1.1", "203.0.113.10"
MAC_CLIENTE, MAC_ROTEADOR = "00005e005310", "00005e005301"
SYN, ACK, PSH, FIN = 0x02, 0x10, 0x08, 0x01      # as flags TCP

def ip(src, dst, protocolo, conteudo):
    """Envolve o conteúdo em um cabeçalho IPv4 e depois em um cabeçalho Ethernet."""
    # struct.pack guarda números em bytes (um byte = 8 bits); TTL = 64
    cabecalho = struct.pack("!BBHHHBBH4s4s", 0x45, 0, 20 + len(conteudo), 0, 0, 64,
                            protocolo, 0, socket.inet_aton(src), socket.inet_aton(dst))
    # o quadro vai da máquina para o roteador, ou do roteador para a máquina
    macs = MAC_ROTEADOR + MAC_CLIENTE if src == CLIENTE else MAC_CLIENTE + MAC_ROTEADOR
    return bytes.fromhex(macs + "0800") + cabecalho + conteudo

def udp(src, ps, dst, pd, dados):
    """Um datagrama UDP (uma mensagem) de src:ps para dst:pd."""
    cabecalho = struct.pack("!HHHH", ps, pd, 8 + len(dados), 0)
    return ip(src, dst, 17, cabecalho + dados)

def tcp(src, ps, dst, pd, seq, ack, flags, dados=b""):
    """Um segmento TCP; a soma de verificação (antierro) fica em zero."""
    cabecalho = struct.pack("!HHIIBBHHH", ps, pd, seq, ack, 5 << 4, flags, 64240, 0, 0)
    return ip(src, dst, 6, cabecalho + dados)

nome = b"\x03www\x07exemple\x04test\x00"
pergunta = nome + struct.pack("!HH", 1, 1)                 # tipo A, classe Internet
pedido = struct.pack("!6H", 4242, 0x0100, 1, 0, 0, 0) + pergunta
resposta = struct.pack("!6H", 4242, 0x8180, 1, 1, 0, 0) + pergunta
resposta += struct.pack("!HHHIH", 0xC00C, 1, 1, 300, 4) + socket.inet_aton(SERVIDOR)
get = b"GET / HTTP/1.1\r\nHost: www.exemple.test\r\n\r\n"
ok = b"HTTP/1.1 200 OK\r\nContent-Length: 7\r\n\r\nbom dia"

c, s = (CLIENTE, 50000, SERVIDOR, 80), (SERVIDOR, 80, CLIENTE, 50000)
fim_get, fim_ok = 1 + len(get), 1 + len(ok)

# cada par: (instante em milissegundos, quadro)
troca = [
    (0, udp(CLIENTE, 53124, ROTEADOR, 53, pedido)),
    (3, udp(ROTEADOR, 53, CLIENTE, 53124, resposta)),
    (4, tcp(*c, 0, 0, SYN)),
    (24, tcp(*s, 0, 1, SYN | ACK)),
    (24, tcp(*c, 1, 1, ACK)),
    (25, tcp(*c, 1, 1, PSH | ACK, get)),
    (45, tcp(*s, 1, fim_get, ACK)),
    (47, tcp(*s, 1, fim_get, PSH | ACK, ok)),
    (47, tcp(*c, fim_get, fim_ok, ACK)),
    (48, tcp(*c, fim_get, fim_ok, FIN | ACK)),
    (68, tcp(*s, fim_ok, fim_get + 1, FIN | ACK)),
    (68, tcp(*c, fim_get + 1, fim_ok + 1, ACK)),
]

with open("troca.pcap", "wb") as arquivo:
    # cabeçalho do formato pcap; o último número, 1, significa "Ethernet"
    arquivo.write(struct.pack("<IHHiIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1))
    for instante, quadro in troca:
        tamanho = len(quadro)
        arquivo.write(struct.pack("<IIII", 1, instante * 1000, tamanho, tamanho) + quadro)
```

Salve com o nome `fabricar.py` e depois:

```bash
# fabricar o arquivo troca.pcap
python3 fabricar.py

# -n: números; -r: ler o arquivo; -ttttt: tempo decorrido desde o primeiro pacote
tcpdump -n -r troca.pcap -ttttt
```

```text
reading from file troca.pcap, link-type EN10MB (Ethernet), snapshot length 65535
 00:00:00.000000 IP 192.168.1.10.53124 > 192.168.1.1.53: 4242+ A? www.exemple.test. (34)
 00:00:00.003000 IP 192.168.1.1.53 > 192.168.1.10.53124: 4242 1/0/0 A 203.0.113.10 (50)
 00:00:00.004000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [S], seq 0, win 64240, length 0
 00:00:00.024000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [S.], seq 0, ack 1, win 64240, length 0
 00:00:00.024000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 1, win 64240, length 0
 00:00:00.025000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [P.], seq 1:43, ack 1, win 64240, length 42: HTTP: GET / HTTP/1.1
 00:00:00.045000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [.], ack 43, win 64240, length 0
 00:00:00.047000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [P.], seq 1:46, ack 43, win 64240, length 45: HTTP: HTTP/1.1 200 OK
 00:00:00.047000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 46, win 64240, length 0
 00:00:00.048000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [F.], seq 43, ack 46, win 64240, length 0
 00:00:00.068000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [F.], seq 46, ack 44, win 64240, length 0
 00:00:00.068000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 47, win 64240, length 0
```

Cada linha segue o mesmo modelo.

```text
 hora          IP  origem.porta    >  destino.porta : detalhes
 00:00:00.004 IP 192.168.1.10.50000 > 203.0.113.10.80 : Flags [S], seq 0, ...
                 \__________/ \___/   \__________/ \_/
                  endereço    porta     endereço   porta
```

| Trecho | Sentido |
|---|---|
| `4242+ A?` | Pergunta DNS número 4242; `+` pede que se busque a resposta completa; `A?` pede o endereço IPv4 |
| `1/0/0` | 1 resposta, 0 servidor autoritativo, 0 informação adicional |
| `[S]`, `[S.]`, `[.]` | `SYN`, `SYN` com confirmação de recebimento (`ACK`, anotado `.`), só a confirmação |
| `[P.]`, `[F.]` | Dados a transmitir imediatamente (`PSH`), fim do envio (`FIN`), com confirmação |
| `seq 1:43` | Bytes 1 a 42 do envio ([números de sequência](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#numeros-de-sequencia)) |
| `ack 43` | "Recebi tudo até o 42, envie o 43" |
| `win 64240` | Espaço disponível no remetente para receber, em bytes |
| `length 42` | Número de bytes de dados |

Por padrão, `seq` e `ack` são contados a partir do início da conexão e não com os valores reais; `-S` exibe os reais.

Três leituras imediatas nesse arquivo:

| Observação | O que ela diz |
|---|---|
| `[S]`, `[S.]`, `[.]` | A conexão está aberta |
| 20 ms entre `[S]` e `[S.]` | Tempo de ida e volta até o servidor |
| `HTTP: HTTP/1.1 200 OK` | O servidor aceitou o pedido |

E o que se veria se isso falhasse:

| O que se vê | Leitura provável |
|---|---|
| O `[S]` se repete sem resposta | Pacote perdido, máquina desligada ou filtro mudo ([retransmissões](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#quando-o-pedido-fica-sem-resposta)) |
| `[S]` e depois `[R.]` | Conexão recusada: `R` (`RST`, reinicialização), nenhum programa na porta |
| A pergunta DNS sem resposta | O servidor de nomes está inalcançável |
| A conexão abre, o pedido parte, nada volta | A falha está do lado da aplicação |

Para manter só uma parte, acrescenta-se um filtro ao fim do comando:

```bash
# apenas os pacotes que levam SYN (os dois primeiros da conexão)
tcpdump -n -r troca.pcap -t 'tcp[tcpflags] & tcp-syn != 0'
```

```text
reading from file troca.pcap, link-type EN10MB (Ethernet), snapshot length 65535
IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [S], seq 0, win 64240, length 0
IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [S.], seq 0, ack 1, win 64240, length 0
```

E `-A` mostra o texto transportado:

```bash
# para a porta 80, pacotes de pelo menos 90 bytes (os que levam o pedido)
tcpdump -n -r troca.pcap -t -A 'dst port 80 and greater 90'
```

```text
reading from file troca.pcap, link-type EN10MB (Ethernet), snapshot length 65535
IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [P.], seq 1:43, ack 1, win 64240, length 42: HTTP: GET / HTTP/1.1
E..R....@......
..q
.P.P........P.......GET / HTTP/1.1
Host: www.exemple.test
```

As primeiras linhas ilegíveis são os bytes dos cabeçalhos, exibidos como texto. Depois vem o pedido.

Com o Wireshark, abra `troca.pcap`: cada linha se torna clicável e detalhada camada por camada. O menu `Analyze` e depois [`Follow`](https://www.wireshark.org/docs/wsug_html_chunked/ChAdvFollowStreamSection.html) reúnem os dados de uma conexão em ordem (**não reexecutado**: o Wireshark não está instalado na máquina de redação).

Na porta 443, a mesma troca estaria criptografada por [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats): veríamos os endereços, as portas e os tamanhos, mas não a página pedida.

## Privacidade e autorização

Uma captura contém o que as pessoas enviam: nomes dos sites pedidos e, em texto puro, senhas ou mensagens. É um arquivo sensível.

| Regra | Por quê |
|---|---|
| Capturar somente as próprias máquinas, ou com autorização por escrito | Escutar a rede alheia sem acordo não é um teste ([quadro legal](/?c=securite&s=cybersecurite&p=signaler-une-faille-trouvee)) |
| Filtrar já na captura (`host`, `port`) | Não se guarda o que não é necessário |
| Nunca publicar um `.pcap` bruto | Pode conter identificadores e endereços privados |
| Apagar o arquivo depois do diagnóstico | Uma cópia esquecida continua sendo um [dado pessoal](/?c=securite&s=cybersecurite&p=donnees-personnelles-dans-les-journaux) a proteger |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Capturar na interface errada | Nenhum pacote, conclui-se por engano que nada sai | Verificar a rota com [`ip route get`](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#ler-ip-route) |
| Procurar uma troca local em `eth0` | As trocas com `127.0.0.1` passam por `lo` | `-i lo` |
| Capturar sem filtro em um servidor carregado | Arquivo enorme, difícil de ler | Filtro e `-c` |
| Achar que se vê o conteúdo de uma página HTTPS | Está criptografado | Olhar do lado da aplicação (logs, ferramentas do navegador) |
| Executar toda a interface do Wireshark com `sudo` | Um programa complexo recebe todos os direitos | Dar os direitos apenas ao `dumpcap` |

## Boas práticas

- Anotar a hora e o filtro de cada captura.
- Capturar dos dois lados (cliente e servidor) quando possível: vê-se onde o pacote some.
- Treinar no loopback com o próprio servidor.

## O que reter

| A reter | Detalhe |
|---|---|
| Captura | Cópia dos pacotes, no formato pcap |
| Direitos | Necessários para capturar, não para ler um arquivo |
| Linha do tcpdump | Origem, destino, flags, números, tamanho |
| Filtros | Duas sintaxes: tcpdump e exibição do Wireshark |
| Cautela | Autorização, filtro, exclusão |
