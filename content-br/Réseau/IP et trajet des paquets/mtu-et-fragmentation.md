---
order: 8
---

# MTU e fragmentação

Cada rede limita o tamanho do que transporta de uma vez. Quando um [pacote](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet) (um bloco de dados com seu cabeçalho IP) ultrapassa esse limite, é preciso cortá-lo ou enviar um menor.

## MTU

O **MTU** (*Maximum Transmission Unit*, unidade máxima de transmissão) é o tamanho do maior pacote IP que um enlace pode transportar, em **bytes** (grupos de 8 bits). No [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#o-quadro-campo-por-campo), costuma valer 1500.

| Valor | Sentido | Referência |
|---|---|---|
| 1500 | MTU usual do Ethernet | [RFC 894](https://www.rfc-editor.org/rfc/rfc894) (uma RFC é um documento de referência da Internet) |
| 1280 | MTU mínimo exigido de todo enlace IPv6 | [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200) |
| 68 | Tamanho que todo equipamento IPv4 deve poder repassar sem fragmentar | [RFC 791](https://www.rfc-editor.org/rfc/rfc791) |
| 576 | Tamanho de pacote que toda máquina IPv4 deve poder receber | [RFC 791](https://www.rfc-editor.org/rfc/rfc791) |

O **MTU do caminho** (*Path MTU*) é o menor MTU encontrado entre a origem e o destino. Um **túnel** (um pacote transportado dentro de outro, por exemplo para uma rede privada criptografada) acrescenta cabeçalhos e, portanto, o faz diminuir.

```text
cliente --(1500)-- roteador --(1400)-- roteador --(1500)-- servidor
                             ^^^^^^ o caminho tem um MTU de 1400
```

```bash
# Exibe as placas e seu MTU (aqui o loopback, a própria máquina)
ip link show lo
```

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN [...]
```

## Fragmentação IPv4

No IPv4, uma origem ou um roteador pode cortar um pacote em **fragmentos**, cada um com seu cabeçalho. **Só o destino** os remonta.

| Campo do cabeçalho | Papel |
|---|---|
| Identificação | O mesmo número para todos os fragmentos de um pacote |
| Flag **MF** (*More Fragments*) | "Outros fragmentos vêm a seguir" |
| **Posição** (*offset*) | Lugar dos dados no pacote original, em blocos de 8 bytes |
| Flag **DF** (*Don't Fragment*) | Proíbe a fragmentação |

Exemplo: um pacote de 4000 bytes (20 de cabeçalho, 3980 de dados) em um enlace de MTU 1500.

| Fragmento | Dados | Cabeçalho + dados | Posição | MF |
|---|---|---|---|---|
| 1 | 1480 bytes | 1500 | 0 | 1 |
| 2 | 1480 bytes | 1500 | 185 (1480 / 8) | 1 |
| 3 | 1020 bytes | 1040 | 370 (2960 / 8) | 0 |

Essa fragmentação custa caro: a perda de um único fragmento faz perder o pacote inteiro, e o prazo de remontagem acaba expirando.

## Os roteadores IPv6 não fragmentam

No [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), **um roteador nunca fragmenta**. Grande demais, o pacote é descartado e o roteador responde *Packet Too Big* com o MTU do enlace, por [ICMPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#icmpv6) (as mensagens de serviço do IPv6). Só a origem pode fragmentar, com um cabeçalho adicional.

| Caso | IPv4 | IPv6 |
|---|---|---|
| Quem pode fragmentar | A origem e os roteadores | Só a origem |
| Pacote grande demais no caminho | Fragmentado, salvo com DF | Descartado, com mensagem à origem |
| MTU mínimo | 68 | 1280 |

## Descoberta do MTU

Para evitar a fragmentação, o emissor procura o MTU do caminho: é a **descoberta do MTU do caminho** (*Path MTU Discovery*, [RFC 1191](https://www.rfc-editor.org/rfc/rfc1191) no IPv4, [RFC 8201](https://www.rfc-editor.org/rfc/rfc8201) no IPv6).

```text
1. o emissor envia 1500 bytes, com DF (no IPv4)
2. um roteador com enlace de 1400 descarta o pacote
3. ele responde: « grande demais, MTU 1400 » (ICMP tipo 3 código 4, ou Packet Too Big)
4. o emissor passa a enviar pacotes de 1400
```

Pode-se testar um tamanho com o `ping` ([manual](https://man7.org/linux/man-pages/man8/ping.8.html)). É preciso tirar 28 bytes do MTU: 20 do cabeçalho IPv4 e 8 do [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp).

```bash
# -M do: proibir a fragmentação; -s 1472: 1472 bytes de dados, ou seja, 1500 no total
ping -c 1 -M do -s 1472 192.0.2.1

# Um byte a mais ultrapassa o MTU de 1500
ping -c 1 -M do -s 1473 192.0.2.1
```

O segundo comando, em uma placa de MTU 1500, exibe sem nem enviar o pacote:

```text
ping: local error: message too long, mtu=1500
```

`192.0.2.1` é um endereço de documentação, que não responde: substitua-o por uma máquina real para medir um caminho. O [`tracepath`](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#a-resposta) também exibe o MTU encontrado (`pmtu`).

Essa descoberta depende das mensagens ICMP. Se um firewall (filtro do tráfego) as bloqueia, os pacotes grandes desaparecem sem erro: é o **buraco negro** ([RFC 2923](https://www.rfc-editor.org/rfc/rfc2923)). A conexão abre e depois trava na primeira transferência grande. Um método de reserva sonda tamanhos crescentes sem contar com o ICMP ([RFC 4821](https://www.rfc-editor.org/rfc/rfc4821), [RFC 8899](https://www.rfc-editor.org/rfc/rfc8899)).

O TCP (o transporte confiável) limita ainda o tamanho dos seus blocos, o **MSS** (*Maximum Segment Size*): no máximo 1460 bytes em um enlace de 1500 no IPv4 (20 de cabeçalho IP e 20 de cabeçalho TCP).

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Pedidos pequenos funcionam, transferências grandes travam | Buraco negro de MTU | Testar com `ping -M do` reduzindo o tamanho |
| Bloquear todas as mensagens ICMP | A descoberta deixa de funcionar | Deixar passar "grande demais" |
| Esquecer o custo de um túnel | Ele reduz o espaço disponível | Baixar o MTU da placa do túnel |
| Aumentar o MTU de uma única máquina | As outras não o suportam | Ajustá-lo na rede inteira, equipamentos incluídos |

## Boas práticas

- Manter 1500 no Ethernet enquanto nenhuma razão precisa impuser outro valor.
- Verificar o MTU do caminho quando um túnel ou uma [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (rede privada através de outra) estiver envolvido.
- Evitar a fragmentação: enviar mensagens UDP (transporte sem fragmentação nem retransmissão) menores que o MTU do caminho.

## O que reter

| A reter | Detalhe |
|---|---|
| MTU | Tamanho máximo de um pacote em um enlace; 1500 no Ethernet |
| IPv4 | Fragmentação possível, remontagem na chegada |
| IPv6 | Nunca pelos roteadores, mínimo 1280 |
| Descoberta | Por mensagens ICMP "grande demais"; bloqueá-las cria um buraco negro |
