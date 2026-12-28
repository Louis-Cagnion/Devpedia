---
order: 6
---

# As VLANs

Um [switch](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) (o aparelho que liga os computadores de uma rede local) coloca por padrão todas as suas tomadas na mesma rede: uma mensagem enviada a todos chega a todo mundo. As **VLANs** (*Virtual Local Area Network*, rede local virtual) dividem esse equipamento em várias redes separadas.

## Dividir uma rede local

Uma VLAN é uma rede local **lógica**: ela agrupa portas (as tomadas do switch) independentemente do cabeamento. Cada VLAN tem um número.

```text
          um único switch

   porta 1  porta 2  porta 3  porta 4
     PC       PC    câmera  impressora
     |        |        |        |
     +---VLAN 10 ---+  +--- VLAN 20 ---+
       (escritórios)      (aparelhos)
```

| Sem VLAN | Com VLAN |
|---|---|
| Uma única rede: o broadcast alcança todos os aparelhos | Um broadcast fica na sua VLAN |
| Um aparelho mal protegido vê os vizinhos | As VLANs não se veem sem um roteador |
| Separar exige mais equipamento | Um ajuste no switch basta |

O **broadcast** é um envio a todas as placas de rede de uma rede local. Cada VLAN forma seu próprio **domínio de broadcast**: o conjunto das placas que um broadcast alcança.

## A etiqueta 802.1Q

Quando um mesmo cabo transporta várias VLANs, é preciso dizer a qual VLAN pertence cada quadro (a mensagem Ethernet). O padrão [IEEE 802.1Q](https://standards.ieee.org/ieee/802.1Q/10323/) (IEEE: uma associação de engenheiros que padroniza) acrescenta para isso uma **etiqueta** (*tag*) de 4 bytes ao quadro.

```text
sem etiqueta: [MAC dest.][MAC origem][Tipo][Dados][FCS]

com etiqueta: [MAC dest.][MAC origem][0x8100][Info][Tipo][Dados][FCS]
                                     \_____ 4 bytes ____/
```

| Parte da etiqueta | Tamanho | Papel |
|---|---|---|
| Identificador de etiqueta `0x8100` | 16 bits | Sinaliza que o quadro é etiquetado (o prefixo `0x` sinaliza um número em base 16) |
| Prioridade | 3 bits | Classificar os quadros mais urgentes |
| Indicador de descarte | 1 bit | Sinalizar um quadro que pode ser descartado primeiro em caso de saturação |
| **Número da VLAN** (*VLAN ID*) | 12 bits | A VLAN do quadro |

12 bits dão 4 096 valores (2 elevado a 12), dos quais dois são reservados: sobram **4094** VLANs utilizáveis, de 1 a 4094 (o limite é lembrado pela [RFC 7348](https://www.rfc-editor.org/rfc/rfc7348)).

## Portas de acesso e portas trunk

| Tipo de porta | Ligada a | Quadros | Papel |
|---|---|---|---|
| **Acesso** | Um aparelho comum (computador, impressora) | **Sem** etiqueta: o aparelho não sabe nada das VLANs | Pertence a uma única VLAN |
| **Trunk** (ligação compartilhada por várias VLANs) | Outro switch, um roteador | **Etiquetados** | Transporta várias VLANs em um único cabo |

```text
PC --(acesso, VLAN 10)--+                       +--(acesso, VLAN 10)-- PC
                        |                       |
                    switch A ===== trunk ===== switch B
                        |     (quadros etiquetados 10 e 20)
câmera --(acesso, VLAN 20)--+                   +--(acesso, VLAN 20)-- câmera
```

Trajeto de um quadro de um PC para o outro:

| Etapa | Etiqueta | Explicação |
|---|---|---|
| PC para o switch A | Nenhuma | A porta de acesso sabe que o que entra é da VLAN 10 |
| A para B, pelo trunk | 10 | A etiqueta transporta a informação |
| B para o PC | Retirada | A porta de acesso a remove na saída |

No Linux, a **ponte** (um switch por software) sabe fazer esses dois tipos de portas. Os comandos abaixo exigem direitos de administrador (`sudo`) e **não foram reexecutados** para este capítulo. Eles supõem uma ponte existente, com a filtragem de VLAN ativada, da qual `eth1` e `eth2` são membros.

```bash
# Porta de acesso: eth1 está na VLAN 10; pvid = VLAN dos quadros que chegam sem etiqueta,
# untagged = retirar a etiqueta na saída
sudo bridge vlan add dev eth1 vid 10 pvid untagged

# Porta trunk: eth2 transporta a VLAN 10 com sua etiqueta
sudo bridge vlan add dev eth2 vid 10
# Mesma porta, VLAN 20 também etiquetada
sudo bridge vlan add dev eth2 vid 20
```

Uma máquina também pode estar ela mesma ligada a um trunk e cuidar das etiquetas (comandos não reexecutados):

```bash
# Criar uma placa virtual eth0.10 que acrescenta e retira a etiqueta 10 em eth0
sudo ip link add link eth0 name eth0.10 type vlan id 10

# Dar a ela um endereço na rede da VLAN 10
sudo ip address add 192.168.10.2/24 dev eth0.10

# Ativar a placa
sudo ip link set eth0.10 up
```

Um **endereço IP** identifica a máquina na rede, e `/24` indica que seus 24 primeiros bits designam a rede ([fundamentos](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)). Referências: manuais de [`ip link`](https://man7.org/linux/man-pages/man8/ip-link.8.html) e de [`bridge`](https://man7.org/linux/man-pages/man8/bridge.8.html).

## Passar de uma VLAN a outra

Duas VLANs são duas redes separadas: para ir de uma à outra, é preciso um **roteador** (o aparelho que liga redes diferentes) ou um switch capaz de rotear.

```text
PC (VLAN 10, 192.168.10.x) --> switch --trunk--> roteador
                                                   |
câmera (VLAN 20, 192.168.20.x) <-- switch <--------+
```

| Ponto | Consequência |
|---|---|
| Cada VLAN tem sua própria rede IP | Aqui `192.168.10.0/24` e `192.168.20.0/24` |
| A passagem é feita no roteador | Pode-se colocar ali regras de filtragem (um **firewall**) |
| Nenhum roteador entre duas VLANs | Elas não se comunicam de forma alguma |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Achar que as VLANs criptografam | Elas separam, sem esconder o conteúdo de quem acessa o trunk | Criptografar os dados sensíveis |
| Deixar uma porta em trunk para um aparelho não controlado | Ele pode alcançar várias VLANs | Colocar as tomadas dos usuários em modo acesso |
| Esquecer uma VLAN de um lado do trunk | O quadro é descartado sem mensagem clara | Verificar a lista das VLANs dos dois lados |
| Achar que separar basta se um roteador liga tudo | Sem filtragem, o roteador deixa tudo passar | Acrescentar regras no ponto de passagem |

## Boas práticas

- Agrupar por uso: computadores, aparelhos conectados, convidados, administração.
- Manter atualizada uma tabela "VLAN, número, rede IP, portas".
- Desativar as portas não usadas.
- Aplicar no roteador a recusa por padrão entre VLANs sensíveis: tudo é bloqueado, salvo o que for explicitamente autorizado.

## O que reter

| A reter | Detalhe |
|---|---|
| VLAN | Várias redes lógicas em um mesmo equipamento |
| 802.1Q | Etiqueta de 4 bytes, número em 12 bits |
| Acesso, trunk | Sem etiqueta para o aparelho, com etiqueta entre switches |
| Passagem | Somente por um roteador, onde se filtra |
