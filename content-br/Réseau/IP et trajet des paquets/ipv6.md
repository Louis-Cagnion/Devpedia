---
order: 2
---

# IPv6

**IPv6** é a versão 6 do protocolo [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets). Seu endereço tem 128 bits em vez dos 32 do [IPv4](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) (um **bit** vale 0 ou 1). Ele se escreve de outra forma, e uma máquina pode fabricá-lo sozinha.

## Por quê

| Versão | Comprimento | Número de endereços possíveis |
|---|---|---|
| IPv4 | 32 bits | 2 elevado a 32, cerca de 4,3 bilhões |
| IPv6 | 128 bits | 2 elevado a 128, cerca de 3,4 × 10 elevado a 38 |

Com tão poucos endereços, o IPv4 obriga a compartilhar um entre várias máquinas pelo [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). O IPv6 permite dar um endereço público a cada máquina. Sua definição é a [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200) (uma **RFC** é um documento de referência da Internet).

## Escrever um endereço

Os 128 bits se escrevem em 8 grupos de 4 dígitos [hexadecimais](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (base 16: de 0 a 9 e depois de a a f), separados por `:`. Um grupo vale 16 bits.

```text
forma completa  :  2001:0db8:0000:0000:0000:0000:0000:0010
forma abreviada :  2001:db8::10
```

| Regra de abreviação ([RFC 5952](https://www.rfc-editor.org/rfc/rfc5952)) | Exemplo |
|---|---|
| Suprimir os zeros à esquerda de um grupo | `0db8` vira `db8`, `0010` vira `10` |
| Substituir a maior sequência de grupos nulos por `::` | `0000:0000:0000` vira `::` |
| Um só `::` por endereço | Dois `::` deixariam desconhecido o comprimento de cada sequência |
| Não usar `::` para um único grupo nulo | Escrever `0` |
| Letras minúsculas | `2001:db8::a`, não `2001:DB8::A` |

Em um endereço de página web, os colchetes evitam confundir os `:` do endereço com o que precede a **porta** (o número que designa um programa na máquina): `http://[2001:db8:2::10]:8080/`.

## Prefixo e tipos de endereços

Como no IPv4, `/64` indica quantos bits à esquerda designam a rede. Em uma rede local, a regra é `/64`: os 64 bits restantes, o **identificador de interface**, designam a placa de rede nessa rede ([RFC 4291](https://www.rfc-editor.org/rfc/rfc4291)).

```text
2001:db8:1:1  :  0000:0000:0000:0010
|__________|     |_________________|
 prefixo (64)     identificador de interface (64)
```

| Tipo | Prefixo | Alcance | Exemplo |
|---|---|---|---|
| **Unicast global** (*unicast*: um único destinatário) | `2000::/3` atualmente | Internet inteira | `2a00:...` em um provedor |
| **Link-local** | `fe80::/10` | Somente a rede local | `fe80::200:5eff:fe00:5310` |
| **Local único** (o equivalente dos endereços privados, [RFC 4193](https://www.rfc-editor.org/rfc/rfc4193)) | `fc00::/7`, na prática `fd...` | As redes de uma organização | `fd12:3456:789a::1` |
| **Multicast** (um grupo) | `ff00::/8` | As máquinas inscritas | `ff02::1` (todas as máquinas da rede local) |
| **Loopback** | `::1/128` | A própria máquina | `::1` |
| **Não especificado** | `::/128` | "Ainda sem endereço" | `::` |
| **Documentação** ([RFC 3849](https://www.rfc-editor.org/rfc/rfc3849)) | `2001:db8::/32` | Somente exemplos | `2001:db8:2::10` |

O IPv6 **não tem broadcast** (um envio a todos): o multicast o substitui.

Uma placa de rede tem, portanto, muitas vezes vários endereços ao mesmo tempo: ao menos um link-local e um ou vários globais.

## Obter o endereço

| Método | Como | Referência |
|---|---|---|
| **SLAAC** (*Stateless Address Autoconfiguration*, autoconfiguração sem estado) | Um roteador anuncia o prefixo da rede; a própria máquina acrescenta o identificador de interface | [RFC 4862](https://www.rfc-editor.org/rfc/rfc4862) |
| **[DHCPv6](/?c=reseau&s=services-reseau&p=dhcp)** | Um servidor atribui o endereço ou outros ajustes | [RFC 9915](https://www.rfc-editor.org/rfc/rfc9915) |
| **Manual** | O administrador o digita | |

```text
1. a máquina fabrica para si um endereço link-local fe80::...
2. verifica que nenhum vizinho o usa
3. pergunta: « há um roteador? »
4. o roteador anuncia o prefixo 2001:db8:1:1::/64
5. a máquina compõe 2001:db8:1:1:<seu identificador>
```

Essas mensagens são as da [descoberta de vizinhos](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#a-descoberta-de-vizinhos-ndp). Um roteador pode indicar ali que é preciso passar pelo DHCPv6.

Um identificador de interface derivado do endereço da placa permitiria reconhecer uma máquina de uma rede a outra. Os **endereços temporários** ([RFC 8981](https://www.rfc-editor.org/rfc/rfc8981)) usam um identificador aleatório, substituído depois de algumas horas ou dias, para as conexões que a máquina inicia.

```bash
# -6: exibir só os endereços IPv6; -br: exibição resumida
ip -6 -br address

# Testar a própria pilha IPv6 com o loopback; -c 1: um único envio
ping -c 1 ::1
```

```text
PING ::1 (::1) 56 data bytes
64 bytes from ::1: icmp_seq=1 ttl=64 time=0.028 ms
```

O `ping` envia um pedido de resposta, detalhado em [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp).

## IPv4 e IPv6 lado a lado

| Critério | IPv4 | IPv6 |
|---|---|---|
| Comprimento do endereço | 32 bits | 128 bits |
| Cabeçalho (as informações antes dos dados) | 20 bytes no mínimo (um **byte** vale 8 bits) | 40 bytes, tamanho fixo |
| Soma de verificação do cabeçalho (valor que detecta uma alteração) | Sim | Não |
| Encontrar a placa de um vizinho | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) | Descoberta de vizinhos (NDP) |
| Broadcast | Sim | Não, multicast |
| Fragmentação de um pacote grande demais | Pela origem ou por um roteador | Só pela origem ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |

As duas versões não se falam diretamente. A maioria das redes as faz funcionar ao mesmo tempo: é a **pilha dupla** (*dual stack*).

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Achar que um endereço `fe80::` funciona em todo lugar | Ele só é válido na sua rede local, e várias placas podem tê-lo | Especificar a placa: `fe80::1%eth0` |
| Bloquear todo o tráfego ICMPv6 | A descoberta de vizinhos e roteadores cessa | Filtrar por tipo ([ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#filtrar-icmp)) |
| Esquecer as regras de firewall IPv6 | Um firewall que só filtra IPv4 deixa a porta IPv6 aberta | Escrever as regras para as duas versões |
| Contar com o NAT para proteger as máquinas | Em IPv6, elas muitas vezes têm um endereço público | Filtrar no roteador |

## Boas práticas

- Usar a escrita abreviada em minúsculas nos arquivos e logs.
- Prever um `/64` por rede local: a autoconfiguração sem estado depende disso no Ethernet.
- Testar um serviço em IPv4 **e** em IPv6.
- Usar `2001:db8::/32` nos exemplos.

## O que reter

| A reter | Detalhe |
|---|---|
| Endereço | 128 bits, 8 grupos hexadecimais, `::` uma única vez |
| Rede local | Prefixo `/64` |
| Link-local | `fe80::/10`, sempre presente |
| Obtenção | SLAAC, DHCPv6 ou à mão |
| Coexistência | Pilha dupla com IPv4 |
