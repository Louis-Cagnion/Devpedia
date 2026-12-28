---
order: 5
---

# ARP e a descoberta de vizinhos IPv6

O cliente do nosso [fio condutor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) conhece o endereço IP do roteador doméstico, `192.168.1.1`. Mas, para lhe entregar um [quadro](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) (a mensagem da rede local), ele precisa do **endereço MAC** dele (o número da placa de rede). Este capítulo explica como ele o encontra.

## Dois endereços a ligar

| Endereço | Alcance | Serve para |
|---|---|---|
| **IP** (por exemplo `192.168.1.1`) | De ponta a ponta | Dizer **quem** se quer alcançar ([fundamentos](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |
| **MAC** (por exemplo `00:00:5e:00:53:01`) | Somente a rede local | Dizer a **qual placa** entregar o quadro |

Uma máquina na **mesma rede** é alcançada diretamente: procura-se sua MAC. Uma máquina em **outra rede** não é alcançada diretamente: procura-se a MAC do gateway (o roteador doméstico), e o IP de destino continua sendo o do servidor.

```text
destino 192.168.1.20 (mesma rede)  -->  procurar a MAC de 192.168.1.20
destino 203.0.113.10 (outro lugar) -->  procurar a MAC de 192.168.1.1 (o roteador)
```

## ARP

O **ARP** (*Address Resolution Protocol*, protocolo de resolução de endereços) responde à pergunta "qual placa tem este endereço IPv4?" ([RFC 826](https://www.rfc-editor.org/rfc/rfc826), um documento de referência da Internet). O **IPv4** é a versão 4 do protocolo IP, a dos endereços de quatro números.

```text
cliente 192.168.1.10                         roteador 192.168.1.1
     |                                              |
     |  quadro para ff:ff:ff:ff:ff:ff (broadcast)   |
     |  « quem tem 192.168.1.1? avise o .10 »   --->|  (toda a rede local recebe)
     |                                              |
     |<---  « 192.168.1.1 está em 00:00:5e:00:53:01 » |  (resposta só para o .10)
     |                                              |
     +-- anota o par na sua tabela e depois envia o quadro
```

O **broadcast** (difusão) é um envio para todas as placas da rede local. A resposta, por sua vez, vai só para a máquina que perguntou.

| Campo da mensagem ARP | Pergunta (requisição) | Resposta |
|---|---|---|
| Operação | 1 (requisição) | 2 (resposta) |
| MAC do emissor | `00:00:5e:00:53:10` | `00:00:5e:00:53:01` |
| IP do emissor | `192.168.1.10` | `192.168.1.1` |
| MAC visada | Desconhecida, é o que se procura | `00:00:5e:00:53:10` |
| IP visado | `192.168.1.1` | `192.168.1.10` |

O destinatário da requisição registra de passagem o par do emissor: vai precisar dele para responder. A tabela assim preenchida é o **cache ARP**: uma memória temporária dos pares IP e MAC, que evita perguntar de novo a cada quadro.

## A descoberta de vizinhos (NDP)

O **IPv6** (a versão 6 do IP, cujos endereços se escrevem com grupos hexadecimais separados por `:`) não usa ARP. Usa o **NDP** (*Neighbor Discovery Protocol*, protocolo de descoberta de vizinhos, [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861)). As mensagens NDP são transportadas pelo **ICMPv6**, o protocolo das mensagens de serviço do IPv6.

Para procurar uma MAC, o NDP não envia para todo mundo: envia para um **grupo** (o **multicast**: um envio apenas para as máquinas inscritas nesse grupo). Esse grupo é calculado a partir dos 24 últimos bits do endereço procurado.

```text
endereço procurado    : fe80::20
grupo solicitado      : ff02::1:ff00:20      (prefixo fixo + 24 últimos bits)
MAC do quadro         : 33:33:ff:00:00:20    (33:33 + 4 últimos bytes do grupo)

cliente --- solicitação de vizinho (« quem tem fe80::20? ») ---> grupo
cliente <-- anúncio de vizinho (« sou eu, MAC ...:20 ») -------- vizinho
```

| Mensagem NDP | Número ICMPv6 | Papel |
|---|---|---|
| Solicitação de roteador | 133 | "Há um roteador?" |
| Anúncio de roteador | 134 | O roteador informa seus parâmetros |
| **Solicitação de vizinho** | 135 | "Quem tem este endereço?" |
| **Anúncio de vizinho** | 136 | "Sou eu, aqui está minha MAC" |

Um endereço **link-local** começa com `fe80::` e só é válido na rede local. A [RFC 4862](https://www.rfc-editor.org/rfc/rfc4862) especifica que uma máquina o fabrica sozinha na inicialização e depois verifica, com uma solicitação de vizinho, que nenhuma outra já o usa (**detecção de endereço duplicado**). A tradução do grupo para a MAC `33:33:...` vem da [RFC 2464](https://www.rfc-editor.org/rfc/rfc2464).

| Critério | ARP (IPv4) | NDP (IPv6) |
|---|---|---|
| Envio da requisição | Broadcast para todos | Multicast para o grupo solicitado |
| Transporte | Diretamente no quadro | No ICMPv6, portanto em um pacote IPv6 |
| Também encontra os roteadores | Não | Sim |

## Ler a tabela de vizinhos

No Linux, a tabela ARP e a tabela NDP são lidas com `ip`, sem direitos especiais.

```bash
# neigh (neighbour, vizinho): a tabela dos pares endereço IP / endereço MAC
ip neigh

# -6: exibir apenas os vizinhos IPv6
ip -6 neigh
```

Exemplo de saída (valores de documentação):

```text
192.168.1.1 dev eth0 lladdr 00:00:5e:00:53:01 REACHABLE
192.168.1.20 dev eth0 lladdr 00:00:5e:00:53:20 STALE
fe80::1 dev eth0 lladdr 00:00:5e:00:53:01 router REACHABLE
```

| Trecho | Sentido |
|---|---|
| `192.168.1.1` | O endereço IP do vizinho |
| `dev eth0` | A placa de rede pela qual ele é alcançado |
| `lladdr` | *Link layer address*: seu endereço MAC |
| `router` | Esse vizinho é um roteador |
| Estado final | O grau de confiança no par |

| Estado | Significado |
|---|---|
| `INCOMPLETE` | A requisição partiu, ainda sem resposta |
| `REACHABLE` | O vizinho foi alcançado recentemente |
| `STALE` | Par conhecido mas não mais verificado; será reverificado quando usado |
| `DELAY`, `PROBE` | Verificação pendente e depois em andamento |
| `FAILED` | Nenhuma resposta depois das tentativas |
| `PERMANENT` | Entrada fixada à mão, sem expiração |

Detalhes no [manual do `ip neighbour`](https://man7.org/linux/man-pages/man8/ip-neighbour.8.html).

## Falsificação de ARP

O ARP e o NDP **não verificam quem responde**. Uma máquina da rede local pode, portanto, responder no lugar de outra, por exemplo "o roteador sou eu".

```text
normal:          cliente ----------------------> roteador ---> Internet
falsificação:    cliente ---> máquina pirata --> roteador ---> Internet
                             (ela lê ou altera na passagem)
```

É a **falsificação de ARP** (*ARP spoofing*), uma forma de [ataque man-in-the-middle](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls) (um terceiro se interpõe entre dois interlocutores). Ela supõe que o atacante já está na mesma rede local. A [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861) aponta o mesmo risco para o NDP.

| Defesa | Efeito |
|---|---|
| Criptografar as trocas (HTTPS na web, [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) no acesso remoto) | O interceptador não lê o conteúdo e não consegue se passar pelo servidor sem alerta |
| Separar as redes ([VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan)) | Reduz o número de vizinhos capazes de atacar |
| Controlar quem entra na rede | Uma senha de Wi-Fi forte, nenhuma tomada livre |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Procurar a MAC do servidor remoto | O ARP não sai da rede local | Olhar a MAC do gateway |
| Ler `STALE` como uma falha | É um estado normal depois de um tempo sem tráfego | Preocupar-se com um `FAILED` ou `INCOMPLETE` persistente |
| Bloquear todo o ICMPv6 em um firewall (o filtro do tráfego de rede) | O NDP deixa de funcionar | Deixar passar as mensagens 133 a 136 na rede local |
| Confiar na tabela ARP | Ela aceita respostas não verificadas | Criptografar, não confiar na MAC |

## Boas práticas

- Diante de uma máquina inalcançável, ler `ip neigh`: um estado `FAILED` indica que a placa não responde na rede local.
- Não ignorar um alerta sobre a identidade de um servidor (certificado de um site, chave de um servidor SSH): pode sinalizar uma interceptação.
- Administrar com VLAN as redes onde circulam dados sensíveis.

## O que reter

| A reter | Detalhe |
|---|---|
| Objetivo | Encontrar a MAC correspondente a um IP vizinho |
| IPv4 | ARP: requisição em broadcast, resposta direta |
| IPv6 | NDP, no ICMPv6, em multicast |
| Fora da rede | Procura-se a MAC do gateway |
| Risco | Nenhuma verificação de identidade: falsificação possível |
