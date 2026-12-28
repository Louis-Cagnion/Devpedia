---
order: 3
---

# Calcular sub-redes

Uma **sub-rede** é um pedaço de um bloco de endereços, tratado como uma rede à parte. Este capítulo ensina a encontrar seus limites e a dividir um bloco. Ele supõe conhecidas a [máscara e a notação CIDR](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#a-notacao-cidr-uma-escrita-abreviada-da-mascara) (`/24`: os 24 primeiros bits designam a rede).

## Máscara em binário

Um endereço IPv4 tem 32 **bits** (cada um vale 0 ou 1), agrupados em 4 **octetos** de 8 bits. Cada posição de um octeto tem um [valor](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal), da esquerda para a direita: 128, 64, 32, 16, 8, 4, 2, 1.

| Bits em 1 em um octeto | Escrita binária | Valor |
|---|---|---|
| 0 | `00000000` | 0 |
| 1 | `10000000` | 128 |
| 2 | `11000000` | 192 |
| 3 | `11100000` | 224 |
| 4 | `11110000` | 240 |
| 5 | `11111000` | 248 |
| 6 | `11111100` | 252 |
| 7 | `11111110` | 254 |
| 8 | `11111111` | 255 |

Uma **máscara** é uma sequência de bits em 1 seguida de bits em 0. `/26` vale então `255.255.255.192`: três octetos cheios (24 bits) e mais 2 bits.

## Endereço de rede e broadcast

Em uma sub-rede, dois endereços são reservados:

| Endereço | Bits da parte de host | Função |
|---|---|---|
| **Endereço de rede** | Todos em 0 | Designa a própria sub-rede |
| **Endereço de broadcast** (*broadcast*, difusão) | Todos em 1 | Alcança todas as máquinas da sub-rede |

O endereço de rede é obtido por um **E** bit a bit entre o endereço e a máscara: o resultado vale 1 somente quando os dois bits valem 1.

```text
endereço 192.168.1.130  11000000.10101000.00000001.10000010
máscara  /26            11111111.11111111.11111111.11000000
E                       11000000.10101000.00000001.10000000  -> 192.168.1.128
broadcast (host em 1)   11000000.10101000.00000001.10111111  -> 192.168.1.191
```

O método de cabeça, sem escrever os bits:

| Etapa | Cálculo para `192.168.1.130/26` |
|---|---|
| 1. Bits de host | 32 - 26 = 6 |
| 2. Tamanho do bloco | 2 elevado a 6 = 64 endereços |
| 3. Os blocos começam nos múltiplos de 64 | 0, 64, 128, 192 |
| 4. Bloco que contém 130 | de 128 a 191 |
| 5. Resultado | rede `.128`, broadcast `.191`, máquinas de `.129` a `.190` |

O número de máquinas utilizáveis é o tamanho do bloco menos 2, ou seja, 62 aqui.

## Dividir um bloco

Cada bit adicionado ao prefixo corta o bloco em dois.

```text
192.168.1.0/24  (256 endereços)
├── 192.168.1.0/25      (128)
│     ├── 192.168.1.0/26    (64)
│     └── 192.168.1.64/26   (64)
└── 192.168.1.128/25    (128)
```

| Prefixo | Máscara | Endereços | Máquinas utilizáveis |
|---|---|---|---|
| `/24` | `255.255.255.0` | 256 | 254 |
| `/25` | `255.255.255.128` | 128 | 126 |
| `/26` | `255.255.255.192` | 64 | 62 |
| `/27` | `255.255.255.224` | 32 | 30 |
| `/28` | `255.255.255.240` | 16 | 14 |
| `/29` | `255.255.255.248` | 8 | 6 |
| `/30` | `255.255.255.252` | 4 | 2 |

Exemplo: dividir `192.168.1.0/24` para 100 computadores, 50 câmeras e 20 convidados. Atendem-se primeiro os maiores.

| Necessidade | Bloco escolhido | Faixa | Máquinas possíveis |
|---|---|---|---|
| 100 computadores | `192.168.1.0/25` | `.0` a `.127` | 126 |
| 50 câmeras | `192.168.1.128/26` | `.128` a `.191` | 62 |
| 20 convidados | `192.168.1.192/27` | `.192` a `.223` | 30 |
| Livre | `192.168.1.224/27` | `.224` a `.255` | 30 |

Cada bloco começa em um múltiplo do seu tamanho. Máquinas de duas sub-redes diferentes só se falam através de um [roteador](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) (o aparelho que liga redes).

Pode-se conferir os cálculos com o módulo [`ipaddress`](https://docs.python.org/pt-br/3/library/ipaddress.html) do Python:

```python
import ipaddress  # módulo da biblioteca padrão para os endereços

# strict=False: aceitar um endereço de máquina e encontrar a sua rede
rede = ipaddress.ip_network("192.168.1.130/26", strict=False)

print(rede)                    # 192.168.1.128/26
print(rede.broadcast_address)  # 192.168.1.191
print(rede.num_addresses)      # 64
```

## Casos /31 e /32

| Prefixo | Endereços | Uso |
|---|---|---|
| `/31` | 2 | Enlace entre dois roteadores somente: os dois endereços designam as duas pontas, sem endereço de rede nem broadcast ([RFC 3021](https://www.rfc-editor.org/rfc/rfc3021)) |
| `/32` | 1 | Uma única máquina: rota para um host específico, ou regra de firewall (filtro do tráfego) |

Sem a RFC 3021, um enlace entre dois roteadores exige um `/30` e desperdiça 2 endereços em 4.

## Prefixos IPv6

O cálculo é o mesmo sobre 128 bits ([IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6)). Uma rede local usa um `/64`; divide-se então entre o prefixo recebido e 64.

```text
2001:db8:abcd::/48            bloco recebido (exemplo)
2001:db8:abcd:0001::/64       rede dos computadores
2001:db8:abcd:0002::/64       rede das câmeras
              ^^^^ 16 bits livres: 65 536 redes /64
```

| Prefixo recebido | Número de redes `/64` |
|---|---|
| `/48` | 2 elevado a 16 = 65 536 |
| `/56` | 2 elevado a 8 = 256 |
| `/60` | 2 elevado a 4 = 16 |

Não há endereço de broadcast a retirar nem hosts a contar: um `/64` tem folga de sobra.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Dar a uma máquina o endereço de rede ou de broadcast | Ela não será alcançada corretamente | Escolher entre os dois limites |
| Começar um bloco em qualquer lugar (`192.168.1.100/26`) | Não é um início de bloco | Verificar se o início é um múltiplo do tamanho |
| Sobrepor duas sub-redes | O roteamento fica incoerente | Desenhar as faixas antes de configurar |
| Máscaras diferentes em uma mesma rede | Uma máquina acha que a outra está fora da rede | Aplicar o mesmo prefixo a todas |

## Boas práticas

- Manter atualizada uma tabela "bloco, uso, faixa".
- Deixar margem: prever o crescimento antes de escolher o prefixo.
- Atribuir os maiores blocos primeiro.
- Verificar um cálculo duvidoso com `ipaddress`.

## O que reter

| A reter | Detalhe |
|---|---|
| Tamanho de um bloco | 2 elevado a (32 menos o prefixo) |
| Endereço de rede | Endereço E máscara |
| Máquinas | Tamanho menos 2, exceto `/31` e `/32` |
| IPv6 | Redes `/64`, divididas entre o prefixo recebido e 64 |
