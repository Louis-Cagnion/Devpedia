---
order: 3
---

# Ethernet, quadros e switches

Em uma rede local cabeada, os dados viajam quase sempre segundo as regras do **Ethernet**. Este capítulo mostra como eles são empacotados, endereçados e encaminhados até a tomada certa. Ele sucede [Do disco ao sinal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal).

## Ethernet

**Ethernet** é a família de padrões das redes locais cabeadas, publicada pelo IEEE (uma associação de engenheiros que padroniza) sob o número [802.3](https://standards.ieee.org/ieee/802.3/10422/). Ela define os cabos, os sinais e o formato das mensagens.

| Elemento | Papel |
|---|---|
| **Placa de rede** | O componente da máquina que emite e recebe o sinal |
| **Cabo** | O meio; o cobre carrega tensões, a fibra carrega luz |
| **Switch** (comutador) | O aparelho central ao qual as máquinas são conectadas |
| **Quadro** (*frame*) | A mensagem Ethernet completa, endereços incluídos |

## O endereço MAC

Cada placa de rede tem um **endereço MAC** (*Media Access Control*, controle de acesso ao meio): um número de 48 bits, ou seja, 6 bytes, escrito em seis grupos de dois dígitos [hexadecimais](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (uma escrita na base 16, com os algarismos 0 a 9 e depois as letras a a f).

```text
00:00:5e:00:53:10
|______| |______|
prefixo     número dentro desse prefixo
```

| Endereço | Significado |
|---|---|
| `00:00:5e:00:53:10` | A placa do cliente do nosso fio condutor (endereço reservado à documentação) |
| `00:00:5e:00:53:01` | A placa do roteador doméstico, do lado da casa |
| `ff:ff:ff:ff:ff:ff` | **Broadcast** (difusão): todas as placas da rede local recebem o quadro |

A MAC serve **somente dentro de uma rede local**. Para ir mais longe, é o endereço IP que conta ([fundamentos de rede](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)). A comparação: o IP é o endereço postal do destinatário final, a MAC é o nome na porta do próximo vizinho a quem entregar o pacote.

Um endereço MAC pode ser alterado por software em muitas placas: não é uma prova de identidade.

## O quadro campo por campo

Um **quadro** é um envelope: um **cabeçalho** (as informações colocadas na frente), os dados transportados e um final de controle.

```text
+---------------+---------------+-----------+------------------------+------+
| MAC           | MAC           | Tipo      | Dados                  | FCS  |
| destino       | origem        |           | (o pacote IP etc.)     |      |
| 6 bytes       | 6 bytes       | 2 bytes   | 46 a 1500 bytes        | 4 b. |
+---------------+---------------+-----------+------------------------+------+
 <----------- cabeçalho: 14 bytes ---------->
```

| Campo | Tamanho | Papel |
|---|---|---|
| MAC de destino | 6 bytes | A qual placa entregar o quadro |
| MAC de origem | 6 bytes | Quem o envia |
| **Tipo** (*EtherType*) | 2 bytes | O que os dados contêm |
| **Dados** | 46 a 1500 bytes | A carga útil; completada com zeros se for curta demais |
| **FCS** (*Frame Check Sequence*, sequência de verificação) | 4 bytes | Valor calculado sobre o quadro; o destinatário o recalcula para detectar um quadro danificado |

| Valor do tipo | Conteúdo |
|---|---|
| `0x0800` | Um **pacote** (a mensagem do protocolo IP) IPv4 (o [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) versão 4) |
| `0x86DD` | Um pacote IPv6 (a versão 6) |
| `0x0806` | Uma mensagem [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) |
| `0x8100` | Um quadro etiquetado para uma [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) |

O prefixo `0x` sinaliza um número escrito em hexadecimal.

O tamanho máximo dos dados, **1500 bytes**, é o **MTU** (*Maximum Transmission Unit*, unidade máxima de transmissão) usual do Ethernet. Um quadro completo vai, portanto, de 64 a 1518 bytes (14 de cabeçalho, os dados, 4 de FCS). A forma de transportar IP sobre Ethernet é descrita pela [RFC 894](https://www.rfc-editor.org/rfc/rfc894) (uma RFC é um documento de referência da Internet).

## O switch e sua tabela

Um switch não copia tudo para todo lado. Ele **aprende** qual MAC está atrás de qual tomada (ou **porta**: aqui uma tomada física, que não deve ser confundida com o número de porta de um programa).

```text
                 +---------------------------+
   PC A ---- 1 --|                           |-- 3 ---- roteador
                 |          switch           |
   PC B ---- 2 --|                           |
                 +---------------------------+
```

| Etapa | O switch recebe | O que faz |
|---|---|---|
| 1. Ele aprende | Um quadro de A chega pela porta 1 | Anota "a MAC de A está na porta 1" (a MAC de **origem**) |
| 2. Ele procura | A MAC de destino | Consulta sua tabela |
| 3a. Conhecida | Está na porta 3 | Envia o quadro só para a porta 3 |
| 3b. Desconhecida | Não está na tabela | Envia para todas as outras portas (**inundação**) |
| 3c. Broadcast | Destino `ff:ff:ff:ff:ff:ff` | Envia para todas as outras portas |

A tabela se parece com isto:

| MAC aprendida | Porta |
|---|---|
| `00:00:5e:00:53:10` | 1 |
| `00:00:5e:00:53:20` | 2 |
| `00:00:5e:00:53:01` | 3 |

Em uma rede com switch, cada cabo é um canal separado: as máquinas não precisam esperar a vez para emitir, ao contrário de um único cabo compartilhado.

No Linux, existe um switch por software: a **ponte** (*bridge*), cujo aprendizado e inundação são os dois ajustes `learning` e `flood` da ferramenta [`bridge`](https://man7.org/linux/man-pages/man8/bridge.8.html).

## Switch ou roteador

Os dois encaminham dados, em níveis diferentes.

| Critério | Switch | **Roteador** |
|---|---|---|
| Liga | Máquinas de **uma mesma** rede local | Redes **diferentes** |
| Decide pelo | Endereço MAC | Endereço IP (a parte de rede) |
| Altera o quadro? | Não, repassa como está | Sim: retira o quadro e fabrica um novo para a rede seguinte |
| Exemplo | Ligar os computadores de um escritório | Ligar a casa à Internet |

```text
mesma rede local:        A ---[switch]--- B
redes diferentes:        A ---[switch]--- [roteador] ======== outra rede
```

A "caixa" do provedor reúne os dois em um mesmo aparelho, com um [ponto de acesso Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi).

## Observar as próprias placas

O comando `ip`, em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) Linux, lista as placas sem direitos especiais.

```bash
# -br: exibição resumida, uma linha por placa; link: as placas de rede
ip -br link
```

Exemplo de saída (valores de documentação):

```text
lo    UNKNOWN  00:00:00:00:00:00 <LOOPBACK,UP,LOWER_UP>
eth0  UP       00:00:5e:00:53:10 <BROADCAST,MULTICAST,UP,LOWER_UP>
```

| Coluna | Sentido |
|---|---|
| `lo`, `eth0` | O nome da placa; `lo` é o **loopback**, uma placa virtual pela qual a máquina fala consigo mesma |
| `UP`, `DOWN` | A placa funciona ou não; `UNKNOWN` é habitual para `lo` |
| `00:00:5e:...` | O endereço MAC |
| `<...>` | Flags: `UP` ativada, `BROADCAST` capaz de difusão, `NO-CARRIER` (quando aparece) nenhum sinal no meio |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Achar que uma MAC identifica uma pessoa | Ela pode ser alterada por software | Nunca usá-la sozinha para autorizar um acesso |
| Achar que a MAC viaja até o servidor | Cada roteador a substitui | Procurá-la só na rede local |
| Confundir porta de um switch e porta de um programa | A primeira é uma tomada, a segunda um número | Especificar qual se designa |
| Pensar que um switch esconde o tráfego dos vizinhos | Ele inunda endereços desconhecidos e o broadcast | Criptografar as trocas sensíveis |

## Boas práticas

- Verificar que a placa está `UP` e sem `NO-CARRIER` antes de procurar mais acima (cabo desconectado).
- Evitar ligar duas portas de um mesmo switch entre si: um quadro de broadcast pode então ficar em laço se o switch não souber detectar esse caso.
- Etiquetar os cabos de uma rede que se administra.

## O que reter

| A reter | Detalhe |
|---|---|
| Quadro | MAC de destino, MAC de origem, tipo, 46 a 1500 bytes de dados, FCS |
| MAC | 48 bits, local à rede |
| Switch | Aprende as MACs de origem, inunda quando o destino é desconhecido |
| Roteador | Liga redes e decide pelo endereço IP |
