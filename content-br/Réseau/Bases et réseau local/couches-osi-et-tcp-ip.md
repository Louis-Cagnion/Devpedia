---
order: 7
---

# As camadas OSI e TCP/IP em uma troca

Os capítulos anteriores viram sinais, quadros e endereços. As **camadas** organizam tudo isso: cada uma tem uma tarefa e se apoia na de baixo. Este capítulo as aplica ao pedido de página do [fio condutor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local).

## Por que camadas

Um **protocolo** é um conjunto de regras de troca. Em vez de um único protocolo gigante, empilham-se vários, cada um com uma responsabilidade.

| Vantagem | Exemplo |
|---|---|
| Trocar uma camada sem tocar nas outras | Passar do cabo ao [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi): a página web não muda |
| Reaproveitar | O mesmo protocolo IP carrega a web, o e-mail, os jogos |
| Diagnosticar | Procurar a falha camada por camada |

É como o envio de um pacote: você escreve a carta, ela é posta em um envelope, depois em um malote dos correios, depois em um caminhão. O caminhão não lê a carta.

## Os dois modelos frente a frente

Há duas divisões comuns. O **modelo OSI** (*Open Systems Interconnection*), padronizado pela [UIT](https://www.itu.int/rec/T-REC-X.200) (a agência de telecomunicações das Nações Unidas, recomendação X.200), tem 7 camadas. O **modelo TCP/IP**, o da Internet, tem 4 ([RFC 1122](https://www.rfc-editor.org/rfc/rfc1122), um documento de referência da Internet).

| Camada OSI | Camada TCP/IP | Papel | Exemplos |
|---|---|---|---|
| 7. Aplicação | Aplicação | O protocolo do programa | HTTP (web), DNS (nomes) |
| 6. Apresentação | Aplicação | Formato e criptografia dos dados | TLS, neste lugar por aproximação |
| 5. Sessão | Aplicação | Abrir e acompanhar uma conversa | Raramente um protocolo à parte |
| 4. Transporte | Transporte | Trocar entre dois programas | **TCP**, **UDP** |
| 3. Rede | Internet | Endereçar e encaminhar entre redes | **IP**, o roteador |
| 2. Enlace | Enlace | Entregar a um vizinho da rede local | Ethernet, endereços MAC, switch |
| 1. Física | Enlace | O sinal no meio | Cabo, fibra, ondas de rádio |

A RFC 1122 especifica que sua camada de aplicação reúne as funções das camadas de apresentação e de aplicação do OSI. Na prática, fala-se em números OSI ("um problema de camada 2"), mesmo que a Internet siga TCP/IP.

| Sigla | Sentido |
|---|---|
| **HTTP** | *HyperText Transfer Protocol*, o protocolo das páginas web ([API e HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http)) |
| **[DNS](/?c=reseau&s=services-reseau&p=dns-resolution)** | *Domain Name System*, traduz um nome como `www.exemple.test` em endereço IP |
| **TLS** | *Transport Layer Security*, criptografa as trocas |
| **TCP** | *Transmission Control Protocol*, transporte confiável: numera e reenvia o que se perde ([sockets](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante)) |
| **UDP** | *User Datagram Protocol*, transporte sem garantia de chegada |
| **IP** | *Internet Protocol*, os endereços e o encaminhamento ([fundamentos](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |

## O encapsulamento no fio condutor

No envio, cada camada acrescenta seu **cabeçalho** (informações colocadas antes dos dados) em volta do que recebe da camada superior. É o **encapsulamento**. O destinatário faz o inverso: retira os cabeçalhos um a um, o **desencapsulamento**.

```text
aplicação                                        [ requisição HTTP ]
transporte                           [ cabeçalho TCP ][ requisição HTTP ]
internet             [ cabeçalho IP ][ cabeçalho TCP ][ requisição HTTP ]
enlace    [ cab. Ethernet ][ cabeçalho IP ][ cabeçalho TCP ][ requisição HTTP ][ FCS ]
física                          sinal no cabo ou no ar
```

O **FCS** é o valor de controle colocado no fim do [quadro](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs). Cada nível tem um nome para sua unidade.

| Camada | Nome da unidade | Endereço usado | Valor no fio condutor |
|---|---|---|---|
| Aplicação | Mensagem | Nome | `www.exemple.test` |
| Transporte | **Segmento** (TCP) ou **datagrama** (UDP) | **Porta**, número do programa visado | 443 |
| Internet | **Pacote** | Endereço IP | `192.168.1.10` para `203.0.113.10` |
| Enlace | **Quadro** | Endereço MAC | `...53:10` para `...53:01` |

Os cabeçalhos IPv4 e TCP têm cada um pelo menos 20 bytes ([RFC 791](https://www.rfc-editor.org/rfc/rfc791), [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)). Um quadro transporta no máximo 1500 bytes de dados: sobram, portanto, no máximo 1460 bytes para a aplicação quando os dois cabeçalhos são mínimos.

O trajeto completo:

| Etapa | Quem | Camadas lidas | O que muda |
|---|---|---|---|
| 1 | Cliente `192.168.1.10` | 7 até 1 | Acrescenta todos os cabeçalhos; MAC de destino = a do roteador |
| 2 | Switch | 1 e 2 | Nada, ele repassa conforme a MAC |
| 3 | Roteador doméstico | 1 a 3 | Descarta o quadro e fabrica um novo para a rede seguinte |
| 4 | Roteadores da Internet | 1 a 3 | Idem a cada **salto** (passagem por um roteador) |
| 5 | Servidor `203.0.113.10` | 1 até 7 | Retira os cabeçalhos e lê a requisição |

Duas regras a reter dessa tabela:

| Endereço | Durante o trajeto |
|---|---|
| **MAC** | Muda a cada rede atravessada |
| **IP** | Permanece o mesmo de ponta a ponta, **exceto** quando um equipamento o reescreve: é o **NAT**, que o roteador doméstico faz para endereços privados como `192.168.1.10` ([NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat)) |

Antes do primeiro quadro, dois outros mecanismos agiram: o DNS traduziu o nome em `203.0.113.10`, e o [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) encontrou a MAC do roteador.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Achar que os modelos são uma lei estrita | Alguns protocolos atravessam camadas (TLS, ARP) | Usá-los como um mapa, não como uma regra |
| Confundir pacote, quadro e segmento | Designam níveis diferentes | Usar o nome do nível envolvido |
| Dizer que o endereço IP nunca muda | O NAT o reescreve | Verificar se há NAT no caminho |
| Procurar a falha no alto quando o cabo está desconectado | As camadas altas dependem das baixas | Subir a partir de baixo |

## Boas práticas

- Diagnosticar de baixo para cima: enlace (placa `UP`), IP, transporte, aplicação.
- Em uma mensagem de erro, identificar a camada envolvida (endereço não encontrado, conexão recusada, página com erro).
- Criptografar no nível de aplicação ou transporte (HTTPS) sem contar com as camadas baixas.

## O que reter

| A reter | Detalhe |
|---|---|
| Dois modelos | OSI em 7 camadas, TCP/IP em 4 |
| Encapsulamento | Cada camada acrescenta seu cabeçalho, o destinatário os retira |
| Unidades | Mensagem, segmento ou datagrama, pacote, quadro |
| Trajeto | A MAC muda a cada salto, o IP só com um NAT |
