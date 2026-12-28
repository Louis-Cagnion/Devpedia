---
order: 1
---

# Fundamentos de rede

Uma **rede de computadores** é um conjunto de máquinas ligadas entre si, capazes de trocar dados. Antes de saber como dois programas se comunicam (veja [Sockets e E/S não bloqueante](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante)), é preciso entender como uma máquina é identificada nessa rede e como seus dados encontram o caminho até o destino certo. Um **roteador** é um aparelho que liga redes diferentes ([switch ou roteador](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#switch-ou-roteador)).

## O endereço IP: identificar uma máquina

Um **endereço IP** (*Internet Protocol*) identifica de forma única uma máquina em uma rede, um pouco como um número de telefone identifica um interlocutor. A versão mais difundida, o **IPv4**, se escreve como 4 números entre 0 e 255, separados por pontos. Cada um ocupa 8 **bits** (um bit vale 0 ou 1), ou seja, um **byte**:

```text
192.168.1.10
 |    |  | |
 └────┴──┴─┴─ 4 blocos de 8 bits (0-255) = 32 bits no total
```

> **Nota:** o IPv4 permite apenas ~4,3 bilhões de endereços distintos (2 elevado a 32), pouco demais para todos os aparelhos conectados. Sua versão mais recente, o [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (endereços de 128 bits, ex. `2001:db8::1`), remove esse limite; este capítulo trata do IPv4.

## A máscara de sub-rede: dividir um endereço em duas partes

Um endereço IP sozinho não diz quais máquinas estão na **mesma** rede local. A **máscara de sub-rede** (*subnet mask*) responde a essa pergunta: ela divide o endereço IP em uma parte **rede** (idêntica para todas as máquinas da mesma rede local) e uma parte **host** (única para cada máquina dessa rede).

```text
Endereço IP   :  192.168.1  .  10
Máscara       :  255.255.255.0
                 └─────────┘ └┘
                  parte        parte
                  rede         host
```

| Elemento | Papel | Exemplo |
|---|---|---|
| Parte rede | Identifica a própria rede local | `192.168.1` |
| Parte host | Identifica uma máquina específica dentro dessa rede | `10` |

Duas máquinas cuja parte rede (aplicada a máscara) é idêntica podem falar **diretamente**, sem passar por um roteador. Se a parte rede difere, seus dados precisam obrigatoriamente passar por um roteador para se encontrar.

## A notação CIDR: uma escrita abreviada da máscara

Em vez de escrever a máscara em notação decimal com pontos (`255.255.255.192`), pode-se expressá-la como um simples número de bits em 1 a partir da esquerda: a **notação CIDR** (*Classless Inter-Domain Routing*).

```text
255.255.255.192
= 11111111.11111111.11111111.11000000  (em binário)
= 26 bits em 1 (parte rede) + 6 bits em 0 (parte host)
-> escreve-se /26
```

Um endereço se escreve então diretamente com a máscara colada: `192.168.1.10/26`. Essa notação é a mais comum na prática (configuração de uma placa de rede, regras de um **firewall**, o filtro do tráfego de rede, ou tabelas de roteamento), muito preferida à escrita decimal da máscara.

| Máscara decimal | Notação CIDR | Bits de rede |
|---|---|---|
| `255.255.255.0` | `/24` | 24 |
| `255.255.255.128` | `/25` | 25 |
| `255.255.255.192` | `/26` | 26 |

> **Armadilha:** confundir o número depois da `/` com o número de endereços disponíveis. `/26` designa o número de bits de **rede**, não o número de hosts: um `/26` deixa 6 bits para a parte host, ou seja, 2⁶ = 64 endereços (dos quais 2 reservados, rede e broadcast). O cálculo completo está em [as sub-redes](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr).

## Endereços privados e públicos

Nem todos os endereços podem ser usados em todo lugar. Um endereço **público** é roteado na Internet; um endereço **privado** só serve dentro de uma rede, e milhares de casas podem usar o mesmo.

| Bloco reservado a redes privadas | De | Até |
|---|---|---|
| `10.0.0.0/8` | `10.0.0.0` | `10.255.255.255` |
| `172.16.0.0/12` | `172.16.0.0` | `172.31.255.255` |
| `192.168.0.0/16` | `192.168.0.0` | `192.168.255.255` |

Esses três blocos vêm da [RFC 1918](https://www.rfc-editor.org/rfc/rfc1918) (uma **RFC** é um documento de referência que define as regras da Internet). Outros blocos têm um uso particular:

| Bloco | Uso |
|---|---|
| `127.0.0.0/8` | O **loopback**: a máquina fala consigo mesma (`127.0.0.1`) |
| `169.254.0.0/16` | Endereço **link-local**, válido só na rede local, que uma máquina pode se dar sem configuração ([RFC 3927](https://www.rfc-editor.org/rfc/rfc3927)) |
| `100.64.0.0/10` | Reservado às operadoras, entre elas e seus assinantes ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598)) |
| `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | Documentação e exemplos ([RFC 5737](https://www.rfc-editor.org/rfc/rfc5737)) |

Uma máquina com endereço privado alcança a Internet graças ao [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

Para ver os próprios endereços no Linux, em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), sem direitos especiais:

```bash
# -br: exibição resumida, uma linha por placa; address: os endereços das placas
ip -br address
```

Exemplo de saída (valores de documentação):

```text
lo      UNKNOWN  127.0.0.1/8 ::1/128
eth0    UP       192.168.1.10/24 2001:db8:1:1::10/64 fe80::200:5eff:fe00:5310/64
```

| Coluna | Sentido |
|---|---|
| `lo`, `eth0` | O nome da placa de rede; `lo` é o loopback |
| `UP`, `UNKNOWN` | O estado da placa; `UNKNOWN` é habitual para `lo` |
| O resto | Os endereços, IPv4 e [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), com seu prefixo |

## O gateway padrão: a saída da rede local

O **gateway padrão** (*default gateway*) é o endereço IP para o qual uma máquina envia seus dados quando o destino **não** está na sua rede local (parte rede diferente). É quase sempre o endereço do roteador local.

```text
Computador (192.168.1.10)
        |
        | destino na mesma rede (192.168.1.x)  -> envio direto
        | destino fora da rede (ex.: um site)  -> envio para o gateway
        v
Gateway / roteador (192.168.1.1) --------> resto da Internet
```

## A tabela de roteamento: várias rotas possíveis

Assim que uma rede tem mais de um roteador, uma máquina não conhece mais um único gateway, mas uma **tabela de roteamento**: uma lista de entradas, cada uma associando uma sub-rede de destino ao gateway a usar para alcançá-la.

| Destino | Gateway |
|---|---|
| `10.0.0.0/24` | `192.168.1.5` |
| `172.16.0.0/16` | `192.168.1.9` |
| `0.0.0.0/0` (rota padrão) | `192.168.1.1` |

O pacote segue a entrada cuja sub-rede de destino corresponde com mais precisão ao endereço visado. A **rota padrão** (`0.0.0.0/0`, que corresponde a qualquer endereço, pois não impõe nenhum bit de prefixo) é usada como último recurso, quando nenhuma rota mais específica corresponde: é a generalização do gateway padrão único visto acima para o caso de várias rotas explícitas concorrentes. O detalhe está em [Escolher uma rota](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage).

> **Boa prática:** diante de um problema de conectividade entre duas redes através de vários roteadores, verificar a tabela de roteamento de cada máquina envolvida antes de suspeitar de uma falha de hardware: uma rota ausente ou errada produz exatamente os mesmos sintomas de um cabo desconectado.

## Dois mecanismos complementares: DHCP e NAT

| Serviço | O que ele automatiza |
|---|---|
| **[DHCP](/?c=reseau&s=services-reseau&p=dhcp)** (*Dynamic Host Configuration Protocol*, [RFC 2131](https://www.rfc-editor.org/rfc/rfc2131)) | Atribui um endereço IP, uma máscara e um gateway a cada máquina que entra na rede |
| **[NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat)** (*Network Address Translation*, tradução de endereços) | Faz várias máquinas de endereço privado compartilharem um endereço público; é o trabalho do roteador doméstico |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Ler `/26` como 26 endereços | É o número de bits de rede | Calcular 2 elevado a (32 menos 26) = 64 endereços |
| Achar que um endereço privado identifica uma máquina no mundo | Milhares de redes usam `192.168.1.10` | Especificar de qual rede se fala |
| Dar o mesmo endereço a duas máquinas de uma rede | As mensagens da rede local vão ora para uma, ora para a outra | Deixar o DHCP atribuir, ou reservar uma faixa para endereços fixos |
| Esquecer o gateway | A rede local responde, a Internet não | Verificar a linha `default` de `ip route` |

## Boas práticas

- Verificar primeiro se duas máquinas têm a mesma parte rede antes de procurar por que não se comunicam diretamente.
- Escolher os endereços internos nos blocos da RFC 1918, nunca ao acaso.
- Escrever os exemplos de uma documentação com os blocos reservados a esse uso.

## O que reter

| A reter | Detalhe |
|---|---|
| Endereço IPv4 | 32 bits, 4 números de 0 a 255 |
| Máscara e CIDR | Separam a parte rede da parte host (`/24`) |
| Endereços privados | `10/8`, `172.16/12`, `192.168/16` |
| Gateway | O roteador a quem se entrega o que sai da rede local |
| Tabela de roteamento | Uma lista destino e gateway; `0.0.0.0/0` como último recurso |
