---
order: 1
---

# DHCP

Um computador novo em uma rede não tem endereço IP: não pode ser designado nem alcançar a Internet. O **DHCP** (*Dynamic Host Configuration Protocol*, protocolo de configuração automática das máquinas, [RFC 2131](https://www.rfc-editor.org/rfc/rfc2131), um documento de referência da Internet) empresta a ele um endereço e lhe dá os ajustes da rede. Em casa, é em geral o roteador que faz esse papel de **servidor DHCP**; o computador que pede é o **cliente**.

## As quatro mensagens

O cliente ainda não tem endereço. Por isso fala com toda a rede local por [broadcast](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) (um envio a todas as máquinas), no endereço `255.255.255.255`, com `0.0.0.0` como endereço de origem.

```text
cliente (sem endereço)                                  servidor (box)
  |  DHCPDISCOVER  "há um servidor DHCP?"          --->  |  broadcast
  |<---  DHCPOFFER  "proponho 192.168.1.10"              |
  |  DHCPREQUEST   "aceito esse"                   --->  |  broadcast
  |<---  DHCPACK    "concedido, eis os ajustes"          |
```

| Mensagem | Enviada por | Significado |
|---|---|---|
| `DHCPDISCOVER` | Cliente | Procurar os servidores |
| `DHCPOFFER` | Servidor | Propor um endereço e ajustes |
| `DHCPREQUEST` | Cliente | Aceitar uma oferta. Em broadcast: os outros servidores ficam sabendo que a deles foi recusada |
| `DHCPACK` | Servidor | Confirmar |
| `DHCPNAK` | Servidor | Recusar (endereço que ficou incorreto, por exemplo depois de uma mudança de rede) |
| `DHCPDECLINE` | Cliente | Sinalizar que o endereço já está em uso |
| `DHCPRELEASE` | Cliente | Devolver o endereço |

Essas mensagens viajam em [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (um transporte sem conexão a abrir). O servidor escuta na [porta](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (o número que designa um programa) `67`, o cliente na `68`.

Um broadcast não atravessa um roteador. Quando o servidor está em outra rede, um **relay DHCP** recebe o pedido e o repassa a ele.

## A concessão

O endereço não é dado, é **emprestado** por um tempo: a **concessão** (*lease*). O cliente tenta prolongá-la antes do fim.

```text
0 %                        50 % (T1)                   87,5 % (T2)        100 %
|---- endereço usado ---------|---- pedido ao servidor ----|-- a qualquer um --|
                                   que fez a concessão                   expiração
```

| Instante | Valor padrão | Ação do cliente |
|---|---|---|
| **T1** | 50 % da concessão | Pede a prorrogação ao servidor que a concedeu |
| **T2** | 87,5 % da concessão | Sem resposta, pede em broadcast a qualquer servidor |
| Expiração | 100 % | Para de usar o endereço e recomeça do início |

Na reinicialização, um cliente pode pedir diretamente o endereço antigo com um `DHCPREQUEST`, sem passar de novo pela descoberta.

## As opções: gateway, DNS

Além do endereço, o servidor envia **opções**, ajustes numerados ([RFC 2132](https://www.rfc-editor.org/rfc/rfc2132)).

| Opção | Ajuste | Valor do fio condutor |
|---|---|---|
| 1 | A [máscara](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr), que delimita a rede local | `255.255.255.0` (`/24`) |
| 3 | O **gateway** (*router*), a porta de saída da rede local | `192.168.1.1` |
| 6 | Os servidores [DNS](/?c=reseau&s=services-reseau&p=dns-resolution), que traduzem os nomes | `192.168.1.1` |
| 12 | O nome da máquina cliente | |
| 51 | A duração da concessão | |
| 42 | Os servidores de hora ([NTP](/?c=reseau&s=services-reseau&p=ntp)) | |

No Linux, esses ajustes são lidos sem direitos especiais.

```bash
# endereços de cada placa de rede, com o tempo de validade restante (valid_lft)
ip address

# tabela de roteamento: a linha "default" dá o gateway
ip route
```

Trecho da saída de `ip route` (valores de documentação):

```text
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.10
```

| Trecho | Significado |
|---|---|
| `default via 192.168.1.1` | Tudo o que sai da rede local passa pelo roteador |
| `dev eth0` | A placa de rede usada |
| `proto dhcp` | Essa rota vem do DHCP |
| `src 192.168.1.10` | O endereço do computador |

A própria troca só se observa com uma captura do tráfego, que exige direitos de administrador: ela **não foi executada de novo** aqui.

Sem nenhuma resposta, alguns sistemas escolhem para si um endereço em `169.254.x.x` ([RFC 3927](https://www.rfc-editor.org/rfc/rfc3927)), válido somente na rede local. Vê-lo em geral indica que nenhum servidor DHCP respondeu.

## DHCPv6

O [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (a versão 6 do protocolo IP) tem sua própria versão, o **DHCPv6** ([RFC 9915](https://www.rfc-editor.org/rfc/rfc9915)). Ela trabalha com os anúncios que os roteadores emitem por conta própria ([descoberta de vizinhos](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins)).

| | DHCP (IPv4) | DHCPv6 |
|---|---|---|
| Mensagens habituais | Discover, Offer, Request, Ack | Solicit, Advertise, Request, Reply |
| Troca curta possível | | Solicit e depois Reply (opção *Rapid Commit*) |
| Destino do primeiro pedido | Broadcast | Grupo `ff02::1:2` (os servidores e relays DHCPv6) |
| Portas cliente e servidor | 68 e 67 | 546 e 547 |
| Gateway | Opção 3 | Anúncios de roteador, não DHCPv6 |
| Servidores DNS | Opção 6 | DHCPv6, ou anúncios de roteador ([RFC 8106](https://www.rfc-editor.org/rfc/rfc8106)) |

## Servidor DHCP pirata

O DHCP não autentica o servidor no uso corrente: a própria RFC 2131 o declara pouco seguro. Qualquer máquina da rede pode responder aos pedidos e distribuir ajustes falsos.

```text
cliente ---- DHCPDISCOVER (broadcast) ----> servidor verdadeiro: gateway = a box
                              \----------> servidor pirata    : gateway = o pirata
```

| Ajuste falso distribuído | Efeito |
|---|---|
| Gateway | O tráfego de saída passa pela máquina do pirata |
| Servidor DNS | Os nomes levam a endereços falsos |
| Endereço já em uso | Conflito, quedas |

| Defesa | Princípio |
|---|---|
| **DHCP snooping** no switch (o aparelho que liga os cabos da rede) | As respostas de servidor só são aceitas na porta onde está ligado o servidor verdadeiro |
| **DHCPv6-Shield** ([RFC 7610](https://www.rfc-editor.org/rfc/rfc7610)) | A mesma ideia para o DHCPv6 |
| Criptografar as trocas e verificar a identidade do servidor ([certificados](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)) | Um redirecionamento já não basta para se fazer passar por um site |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Ligar mais um roteador com DHCP ativado | Dois servidores distribuem ajustes contraditórios | Um só servidor por rede local, desativar o outro |
| Fixar à mão um endereço tirado da faixa distribuída | O servidor pode emprestá-lo a outro | Reservar o endereço no servidor, ou escolhê-lo fora da faixa |
| Procurar um defeito de Internet com um endereço `169.254.x.x` | A configuração não foi recebida | Verificar o cabo, o Wi-Fi e o servidor DHCP |
| Achar que um endereço recebido nunca vai mudar | É uma concessão | Criar uma reserva para um servidor em casa |

## Boas práticas

- Atribuir os endereços fixos por reserva (o servidor associa um endereço ao [endereço MAC](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs), o número da placa de rede).
- Em uma rede compartilhada, ativar o DHCP snooping.
- Diante de um defeito, ler primeiro o endereço, depois a rota padrão, depois o DNS.

## O que reter

| A reter | Detalhe |
|---|---|
| Função | Emprestar um endereço e dar máscara, gateway e DNS |
| Troca | Discover, Offer, Request, Ack |
| Concessão | Prorrogada a partir de 50 % da duração, por padrão |
| IPv6 | DHCPv6; o gateway vem dos anúncios de roteador |
| Risco | Um servidor pirata pode desviar o tráfego |
