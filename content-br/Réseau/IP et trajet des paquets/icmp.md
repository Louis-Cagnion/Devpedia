---
order: 6
---

# ICMP, as mensagens de serviço

O [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) não garante nada, mas pode avisar. O **ICMP** (*Internet Control Message Protocol*, protocolo de mensagens de controle) transporta esses avisos e os pedidos de teste ([RFC 792](https://www.rfc-editor.org/rfc/rfc792), documento de referência da Internet).

Uma mensagem ICMP viaja **dentro de um pacote IP** e leva um **tipo** (a família) e um **código** (o detalhe).

```text
[ cabeçalho IP (protocolo 1) ][ tipo | código | soma de verificação | dados ]
```

| Tipo ICMPv4 | Nome | Sentido |
|---|---|---|
| 8 | Pedido de eco (*echo request*) | "Você está aí?" |
| 0 | Resposta de eco (*echo reply*) | "Sim" |
| 3 | Destino inalcançável | O pacote não pôde ser entregue |
| 5 | Redirecionamento | "Passe antes por este roteador" |
| 11 | Tempo excedido | O TTL chegou a 0 |

Um **roteador** é um aparelho que liga redes; o **TTL** é o contador de [saltos restantes](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl) de um pacote.

## Eco

O comando `ping` envia um pedido de eco e mede o tempo da resposta.

```bash
# -c 1: um único envio; 127.0.0.1: o loopback, a própria máquina
ping -c 1 127.0.0.1
```

```text
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.
64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=0.039 ms

--- 127.0.0.1 ping statistics ---
1 packets transmitted, 1 received, 0% packet loss, time 0ms
rtt min/avg/max/mdev = 0.039/0.039/0.039/0.000 ms
```

| Trecho | Sentido |
|---|---|
| `56(84)` | 56 bytes de dados (um **byte** vale 8 bits), 84 com os cabeçalhos ICMP (8) e IP (20) |
| `icmp_seq=1` | Número do envio, para detectar uma perda |
| `ttl=64` | TTL restante na resposta recebida |
| `time=0.039 ms` | Ida e volta, em milissegundos |
| `0% packet loss` | Parte dos pedidos sem resposta |
| `rtt` | *Round-Trip Time*, tempo de ida e volta: mínimo, média, máximo e dispersão |

Uma resposta prova que a máquina é alcançável. A falta de resposta não prova o contrário: um ajuste ou um firewall (filtro do tráfego) pode ignorar os pedidos.

## Destino inalcançável

O tipo 3 especifica o motivo, pelo código.

| Código | Sentido | Quem o envia em geral |
|---|---|---|
| 0 | Rede inalcançável | Um roteador sem rota para essa rede |
| 1 | Host inalcançável | O último roteador, que não obtém resposta da máquina |
| 2 | Protocolo inalcançável | O destino não trata esse protocolo |
| 3 | **Porta** inalcançável (o número de um programa) | O destino: nenhum programa espera ali |
| 4 | Fragmentação necessária mas proibida | Um roteador ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |

A mensagem contém o começo do pacote em causa (seu cabeçalho e pelo menos 8 bytes de dados), o que permite ao emissor reencontrar a troca envolvida. Nenhuma mensagem de **erro** ICMP é enviada a respeito de outra mensagem de erro ICMP, para evitar laços (um pedido de eco, este sim, pode provocar uma).

## Tempo excedido

O tipo 11 tem dois códigos.

| Código | Caso |
|---|---|
| 0 | TTL chegou a 0 no caminho |
| 1 | Prazo de remontagem de um pacote fragmentado esgotado |

O primeiro serve para descobrir o caminho: envia-se um pacote com TTL 1, depois 2, depois 3, e cada roteador se apresenta por sua vez. É o princípio do [`tracepath`](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#a-resposta).

```text
TTL 1  -->  roteador 1 responde « tempo excedido »
TTL 2  ----------> roteador 2 responde « tempo excedido »
TTL 3  -----------------> o destino responde
```

## ICMPv6

O [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) tem sua própria versão ([RFC 4443](https://www.rfc-editor.org/rfc/rfc4443)), indicada pelo número de protocolo 58. Ela tem um papel mais amplo: sem ela, o IPv6 não funciona.

| Tipo ICMPv6 | Sentido |
|---|---|
| 1 | Destino inalcançável |
| 2 | **Pacote grande demais** (*Packet Too Big*) |
| 3 | Tempo excedido |
| 4 | Problema de parâmetro (cabeçalho incompreensível) |
| 128, 129 | Pedido e resposta de eco |
| 133 a 136 | [Descoberta de vizinhos e roteadores](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#a-descoberta-de-vizinhos-ndp) |

Os tipos de 0 a 127 sinalizam erros; os de 128 a 255 são mensagens de informação.

## Filtrar ICMP

Bloquear todo o ICMP "por segurança" quebra funções úteis. Para o tráfego que atravessa um firewall em IPv6, a [RFC 4890](https://www.rfc-editor.org/rfc/rfc4890) recomenda **não** descartar as mensagens a seguir.

| Mensagem IPv6 a deixar passar | Se for bloqueada |
|---|---|
| Destino inalcançável (tipo 1) | Os programas esperam até expirar em vez de falhar rápido |
| Pacote grande demais (tipo 2) | Os envios grandes ficam travados sem erro |
| Tempo excedido, código 0 (tipo 3) | Os laços se tornam invisíveis |
| Problema de parâmetro, códigos 1 e 2 (tipo 4) | Os erros de cabeçalho passam despercebidos |
| Eco (128, 129) | O teste de alcance não funciona mais |

Em IPv4, a mensagem "fragmentação necessária" (tipo 3, código 4) também precisa chegar ao emissor.

No Linux, o ajuste `icmp_echo_ignore_all` faz ignorar os pedidos de eco IPv4 ([manual](https://man7.org/linux/man-pages/man7/icmp.7.html)).

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| "Sem resposta ao ping, então a máquina está desligada" | O eco pode ser filtrado | Testar também o serviço visado |
| Bloquear todo o ICMP no firewall | A descoberta do MTU e o IPv6 quebram | Filtrar por tipo |
| Acreditar em um redirecionamento ICMP sem controle | Um vizinho mal-intencionado pode desviar o tráfego | Desativá-lo nos servidores que não precisam |
| Achar que o `ping` mede a velocidade de transferência | Ele mede um atraso, com pacotes pequenos | Medir a taxa com outra ferramenta |

## Boas práticas

- Ler a mensagem exata: "rede inalcançável", "host inalcançável" e "porta inalcançável" designam três falhas diferentes.
- Autorizar no mínimo os erros ICMP necessários ao funcionamento.
- Limitar a taxa das respostas em vez de proibir tudo.

## O que reter

| A reter | Detalhe |
|---|---|
| Papel | Sinalizar problemas e testar o alcance |
| `ping` | Eco, com tempo de ida e volta |
| Tempo excedido | Base da descoberta do caminho |
| IPv6 | ICMPv6 é indispensável, vizinhos inclusive |
