---
order: 5
---

# O trajeto de um pacote, ida e volta

O cliente `192.168.1.10` pede uma página ao servidor `203.0.113.10` ([fio condutor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local)). Este capítulo acompanha o pacote salto a salto, depois a resposta.

## Encapsulamento

Um **pacote** IP leva dados, e viaja ele próprio dentro de um **quadro** (a mensagem da rede local, com os endereços MAC, ou seja, os números das placas de rede). Envolver assim um envelope em outro é o [encapsulamento](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#o-encapsulamento-no-fio-condutor).

```text
[ quadro Ethernet [ pacote IP [ segmento TCP [ requisição HTTP ] ] ] ]
```

**TCP** é o protocolo de transporte confiável, **HTTP** o das páginas web.

## Cabeçalho IP

O **cabeçalho** é a série de informações colocadas antes dos dados. O do IPv4 tem pelo menos 20 octetos (um **octeto** vale 8 bits) ([RFC 791](https://www.rfc-editor.org/rfc/rfc791)).

| Campo IPv4 | Função |
|---|---|
| Versão | 4 |
| Comprimento do cabeçalho | O cabeçalho pode conter opções |
| Tipo de serviço | Indicação de prioridade |
| Comprimento total | Tamanho do pacote, no máximo 65 535 octetos |
| Identificação, flags, posição do fragmento | Divisão de um pacote grande demais ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |
| **TTL** | Tempo de vida, em número de saltos |
| **Protocolo** | O que os dados contêm: 1 ICMP, 6 TCP, 17 UDP ([registro da IANA](https://www.iana.org/assignments/protocol-numbers/), o organismo que administra os números da Internet) |
| Soma de verificação | Detecta uma alteração do cabeçalho |
| Endereço de origem | `192.168.1.10` |
| Endereço de destino | `203.0.113.10` |

O **ICMP** leva as [mensagens de serviço](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp), o **UDP** é um transporte sem garantia. O cabeçalho [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) tem 40 octetos: o TTL se chama ali *Hop Limit*, o campo de protocolo *Next Header*, e ele não tem soma de verificação ([RFC 8200](https://www.rfc-editor.org/rfc/rfc8200)).

## De roteador em roteador

O cliente olha primeiro sua [tabela de roteamento](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage): `203.0.113.10` não está na sua rede, é preciso passar pelo gateway `192.168.1.1`. Ele procura o MAC do gateway por [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), depois envia.

A cada **salto** (passagem por um roteador), o roteador faz a mesma coisa:

| Etapa | Ação do roteador |
|---|---|
| 1 | Recebe o quadro endereçado ao seu MAC e retira o envelope |
| 2 | Lê o endereço IP de destino |
| 3 | Diminui o TTL em 1 e recalcula a soma de verificação |
| 4 | Procura a rota de prefixo mais longo |
| 5 | Monta um **novo** quadro para o próximo salto e o envia |

```text
   rede A                    rede B                     rede C
 cliente -----------> box ------------> roteador ------------> servidor

 quadro 1: MAC cliente -> MAC box
 quadro 2: MAC box (lado da operadora) -> MAC roteador
 quadro 3: MAC roteador -> MAC servidor
```

A "box" do esquema é o roteador doméstico.

| Salto | MAC de origem para destino | IP de origem para destino | TTL (se 64 no início) |
|---|---|---|---|
| Cliente para a box | `...53:10` para `...53:01` | `192.168.1.10` para `203.0.113.10` | 64 |
| Box para o roteador | `...53:02` para `...53:a1` | `198.51.100.20` para `203.0.113.10` | 63 |
| Roteador para o servidor | `...53:a2` para `...53:b1` | `198.51.100.20` para `203.0.113.10` | 62 |

Os **MAC mudam** a cada rede. Os **IP permanecem**, salvo aqui na box, que substitui o endereço privado pelo seu endereço público `198.51.100.20`: é o [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). Na Internet, os roteadores são muito mais numerosos; este esquema mantém um só.

Um roteador Linux só faz passar pacotes entre suas placas se o ajuste [`ip_forward`](https://docs.kernel.org/networking/ip-sysctl.html) estiver ativado.

## TTL

O **TTL** (*Time To Live*, tempo de vida) é um contador de 8 bits (no máximo 255). Cada roteador o diminui em pelo menos 1; em 0, o pacote é descartado e o emissor recebe uma mensagem "tempo excedido". Sem ele, um erro de roteamento faria um pacote girar sem fim.

```text
 roteador A  -->  roteador B
    ^                |
    +----------------+      laço: o TTL acaba caindo a 0
```

O Linux usa 64 por padrão (ajuste `net.ipv4.ip_default_ttl`). Pode-se observá-lo forçando um TTL de 1: o primeiro roteador responde.

```bash
# -c 1: um único envio; -t 1: TTL de 1
ping -c 1 -t 1 203.0.113.10
```

```text
From 192.168.1.1 icmp_seq=1 Time to live exceeded
```

## A resposta

O servidor responde com um pacote **novo**: os endereços (e as portas, os números que designam os programas) são invertidos.

| Campo | Ida | Volta |
|---|---|---|
| IP de origem | `198.51.100.20` (depois do NAT) | `203.0.113.10` |
| IP de destino | `203.0.113.10` | `198.51.100.20`, depois `192.168.1.10` após a box |
| TTL | Contagem a partir do cliente | Contagem a partir do servidor |

A volta segue a tabela de roteamento de cada salto, **independentemente** da ida: os dois caminhos podem ser diferentes. A box, que memorizou a troca, entrega a resposta ao computador certo.

Para ver os saltos um a um, o `tracepath` envia pacotes com TTL crescente e anota quem responde ([manual](https://man7.org/linux/man-pages/man8/tracepath.8.html)):

```bash
# -n: exibir endereços, sem procurar os nomes
tracepath -n 203.0.113.10
```

```text
 1:  192.168.1.1          1.2ms
 2:  198.51.100.1         8.4ms
 3:  203.0.113.10        12.0ms reached
     Resume: pmtu 1500 hops 3 back 3
```

Saída ilustrativa (endereços e durações inventados). A última linha dá o tamanho máximo no caminho ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) e o número de saltos. Uma linha sem resposta não prova uma falha: um roteador pode não devolver nada.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Acreditar que o cliente conhece o MAC do servidor | Ele não sai da rede do servidor | Olhar o MAC do gateway |
| Supor que a volta segue o mesmo caminho | Cada salto decide sozinho | Diagnosticar os dois sentidos |
| Tomar um número de saltos por uma distância | Um salto pode atravessar um oceano ou uma sala | Medir o tempo de resposta |
| Ler um salto mudo como um corte | A mensagem pode ser filtrada ou limitada | Ver se os saltos seguintes respondem |

## Boas práticas

- Raciocinar em duas colunas: o que muda a cada salto (MAC, TTL) e o que permanece (IP, fora o NAT).
- Antes de um diagnóstico, anotar o endereço de origem realmente visto pelo servidor: com um NAT, não é o do computador.
- Não filtrar as mensagens "tempo excedido": o diagnóstico de caminho depende delas.

## O que reter

| A reter | Detalhe |
|---|---|
| Por salto | Novo quadro, TTL diminuído |
| Endereços IP | Conservados, salvo reescrita pelo NAT |
| TTL | Impede os laços sem fim |
| Volta | Outro pacote, roteado independentemente |
