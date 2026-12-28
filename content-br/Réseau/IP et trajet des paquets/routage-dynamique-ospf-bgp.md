---
order: 9
---

# O roteamento dinâmico: OSPF e BGP

Uma [tabela de roteamento](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) (a lista "para tal destino, passar por ali") é preenchida à mão em uma rede pequena. Quando os roteadores são numerosos, eles mesmos trocam o que sabem.

## Estático ou dinâmico

Um **roteador** é um aparelho que liga redes. Um **protocolo de roteamento** é a linguagem com que os roteadores anunciam os destinos que sabem alcançar.

| Critério | Roteamento **estático** | Roteamento **dinâmico** |
|---|---|---|
| Quem escreve as rotas | O administrador | Os roteadores, por troca |
| Falha de um enlace | A rota continua errada | Outro caminho é calculado |
| Custo | Nada para rodar, mas tudo para manter | Um protocolo para configurar e vigiar |
| Uso | Casa, rede pequena, uma única saída | Redes com vários caminhos |

```text
        R1 -------- R2
        |            |          o enlace R1-R2 cai:
        |            |          R1 ainda pode alcançar R2 por R3 e R4
        R3 -------- R4
```

## Sistemas autônomos

A Internet é um conjunto de redes independentes. Um **sistema autônomo** (*AS*, *Autonomous System*) é um conjunto de blocos de endereços administrado com uma política de roteamento única: uma operadora, um grande provedor de hospedagem, uma universidade ([RFC 1930](https://www.rfc-editor.org/rfc/rfc1930), sendo uma RFC um documento de referência da Internet). Cada AS tem um número.

| Faixa de números | Uso |
|---|---|
| `64496` a `64511` | Documentação ([RFC 5398](https://www.rfc-editor.org/rfc/rfc5398)) |
| `64512` a `65534` | Uso privado ([RFC 6996](https://www.rfc-editor.org/rfc/rfc6996)) |

Daí decorrem duas famílias de protocolos:

| Família | Onde | Protocolo principal |
|---|---|---|
| **IGP** (*Interior Gateway Protocol*, protocolo interno) | Dentro de um AS | OSPF |
| **EGP** (*Exterior Gateway Protocol*, protocolo externo) | Entre AS | BGP |

```text
  AS 64496                              AS 64497
 [ R -- R -- R ]  <---- BGP ---->  [ R -- R ]
   OSPF dentro                       OSPF dentro
```

## OSPF

**OSPF** (*Open Shortest Path First*, "o caminho mais curto primeiro") é um protocolo **de estado de enlace**: cada roteador descreve seus enlaces, todos recebem essas descrições e constroem o **mesmo mapa**, depois cada um calcula nele seus caminhos mais curtos ([RFC 2328](https://www.rfc-editor.org/rfc/rfc2328) para IPv4, [RFC 5340](https://www.rfc-editor.org/rfc/rfc5340) para IPv6).

| Etapa | O que acontece |
|---|---|
| 1 | Os vizinhos se descobrem com mensagens *Hello* ("olá, estou aqui") |
| 2 | Eles sincronizam o mapa (a base de estado dos enlaces) |
| 3 | Cada mudança é propagada a todos os roteadores da área |
| 4 | Cada um aplica o **algoritmo de Dijkstra**, que encontra os caminhos de custo mínimo |

Cada enlace tem um **custo**: quanto mais baixo, mais o caminho é preferido.

```text
        R1 ---(1)--- R2 ---(1)--- R4          R1 até R4 por R2: custo 2
         \                        /           R1 até R4 por R3: custo 11
          ------(10)--- R3 --(1)--            -> o caminho por R2 é escolhido
```

Para continuar eficiente, uma rede grande é dividida em **áreas** (*areas*) ligadas a uma área central, a **área 0** (*backbone*). O OSPF viaja diretamente em pacotes IP (número de protocolo 89), sem passar por TCP nem UDP, os protocolos de transporte.

## BGP

**BGP** (*Border Gateway Protocol*, protocolo de gateway de borda) liga os AS. Dois roteadores vizinhos, os **pares** (*peers*), abrem uma conexão [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante) (o transporte confiável) na **porta** 179 (um número que designa o programa visado) e anunciam prefixos, ou seja, [blocos de endereços](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) ([RFC 4271](https://www.rfc-editor.org/rfc/rfc4271)).

Cada anúncio leva a lista dos AS atravessados, o atributo `AS_PATH`:

```text
AS 64496 anuncia 203.0.113.0/24
AS 64497 o repassa:  203.0.113.0/24, AS_PATH = 64497 64496
AS 64498 o repassa:  203.0.113.0/24, AS_PATH = 64498 64497 64496
```

| Regra | Efeito |
|---|---|
| Um AS recusa um anúncio que já contém o seu número | Sem laços |
| Cada AS escolhe segundo sua **política** (acordos, custos) | O caminho adotado não é necessariamente o mais curto |
| Um anúncio pode ser **retirado** | O destino desaparece por essa via |
| Mensagens *keepalive* ("ainda estou aqui") mantêm a sessão | Sem elas, as rotas do par são abandonadas |

| Critério | OSPF | BGP |
|---|---|---|
| Alcance | Dentro de um AS | Entre AS |
| Conhecimento | O mapa completo da área | Os caminhos anunciados pelos vizinhos |
| Critério de escolha | Menor custo | Política, depois atributos, entre eles o comprimento do `AS_PATH` |
| Transporte | Diretamente sobre IP | Sobre TCP |

O BGP não prevê por si só verificar se um AS tem o direito de anunciar um prefixo ([RFC 4272](https://www.rfc-editor.org/rfc/rfc4272)). Um anúncio errado e mais específico atrai o tráfego, porque o [prefixo mais longo](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#prefixo-mais-longo) vence. A **validação de origem** por RPKI, declarações assinadas que dizem qual AS pode anunciar qual prefixo, serve para filtrá-lo ([RFC 6811](https://www.rfc-editor.org/rfc/rfc6811)).

## Falha e convergência

A **convergência** é o momento em que todos os roteadores voltam a ter uma visão coerente depois de uma mudança. Enquanto isso, pacotes podem ser perdidos ou ficar em laço (o [TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl), contador de saltos restantes, os detém).

| Etapa depois de um corte | |
|---|---|
| 1 | A falha é detectada (enlace caído ou silêncio do vizinho) |
| 2 | A informação é difundida aos outros roteadores |
| 3 | Cada um recalcula suas rotas |
| 4 | As tabelas são atualizadas |

Para experimentar esses protocolos em uma máquina Linux, existem softwares livres, como o [FRRouting](https://frrouting.org/). Nenhuma configuração foi executada de novo para este capítulo.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Acreditar que o BGP escolhe o caminho mais rápido | Ele segue a política e os AS, não os atrasos | Medir a latência (o tempo de transmissão), não deduzi-la |
| Anunciar por engano os prefixos de outra rede | O tráfego é desviado | Filtrar os anúncios de entrada e de saída |
| Lançar um protocolo de roteamento em direção a uma rede desconhecida | Um vizinho mal-intencionado pode injetar rotas | Limitar os vizinhos e autenticá-los |
| Usar o dinâmico em uma rede com uma única saída | Complexidade sem benefício | Uma rota padrão basta |

## Boas práticas

- Ficar no estático enquanto houver um único caminho.
- Documentar as áreas e os números de AS.
- Vigiar as sessões de roteamento como um serviço crítico.
- Usar os números e blocos de documentação nos exemplos.

## O que reter

| A reter | Detalhe |
|---|---|
| Dinâmico | Os roteadores trocam rotas e se adaptam às falhas |
| AS | Uma rede sob uma política única, com um número |
| OSPF | Interno, de estado de enlace, custo mínimo |
| BGP | Entre AS, caminhos de AS e políticas |
| Convergência | Tempo para voltar a ter tabelas coerentes |
