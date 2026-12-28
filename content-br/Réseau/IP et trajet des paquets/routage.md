---
order: 4
---

# Escolher uma rota

**Rotear** um pacote é decidir por onde enviá-lo. Cada máquina e cada roteador (um aparelho que liga redes) toma essa decisão sozinho, apenas para o próximo salto, consultando sua **tabela de roteamento**.

## Tabela de roteamento

Uma **rota** é uma linha "para tal destino, passar por ali". O destino é um bloco de endereços escrito com um [prefixo](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) (`192.168.1.0/24`).

| Destino | Próximo salto | Placa | Significado |
|---|---|---|---|
| `192.168.1.0/24` | nenhum | `eth0` | A rede local: envio direto à máquina visada |
| `default` | `192.168.1.1` | `eth0` | Todo o resto: entregar ao gateway (o roteador de casa) |

O **próximo salto** (*next hop*) é o roteador vizinho a quem entregar o pacote. A **placa** é a interface de rede pela qual ele sai.

## Prefixo mais longo

Várias rotas podem corresponder ao mesmo destino. A regra: a mais específica vence, ou seja, a de **prefixo mais longo** ([RFC 1812](https://www.rfc-editor.org/rfc/rfc1812), documento de referência dos roteadores).

| Rota | Cobre `10.1.2.3`? | Prefixo |
|---|---|---|
| `0.0.0.0/0` | Sim (tudo) | 0 |
| `10.0.0.0/8` | Sim | 8 |
| `10.1.0.0/16` | Sim | 16 |
| `10.1.2.0/24` | Sim | 24, **escolhida** |
| `10.9.0.0/16` | Não | Descartada |

```text
pacote para 10.1.2.3
  -> 0.0.0.0/0, /8, /16, /24 correspondem
  -> /24 é a mais específica: é ela que decide
```

Quando duas rotas têm o **mesmo** prefixo, o Linux prefere aquela cuja **métrica** (um custo numérico) é a mais baixa.

## Rota padrão

A rota `0.0.0.0/0` (`default` na tela, `::/0` em IPv6) tem um prefixo de comprimento 0: ela corresponde a qualquer endereço e perde para qualquer outra rota. Sem ela, um roteador descarta o pacote de um destino desconhecido e avisa o emissor com uma mensagem [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#destino-inalcancavel) (as mensagens de serviço do IP); na máquina que envia, o programa recebe diretamente um erro "rede inalcançável".

Uma máquina comum costuma ter só dois tipos de rotas: sua rede local e a rota padrão.

## Ler `ip route`

No Linux, estes comandos são executados sem direitos especiais ([manual](https://man7.org/linux/man-pages/man8/ip-route.8.html)).

```bash
# Exibir a tabela de roteamento IPv4
ip route

# Perguntar ao kernel (o núcleo do sistema) qual rota serviria para este endereço
ip route get 203.0.113.10

# -6: a tabela IPv6
ip -6 route
```

Exemplo de saída (valores de documentação):

```text
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.10 metric 600
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.10 metric 600
```

```text
203.0.113.10 via 192.168.1.1 dev eth0 src 192.168.1.10 uid 1000
    cache
```

| Trecho | Significado |
|---|---|
| `default` | A rota padrão |
| `via 192.168.1.1` | O próximo salto |
| `dev eth0` | A placa de saída |
| `scope link` | O destino está diretamente na rede local |
| `src 192.168.1.10` | O endereço de origem usado |
| `proto dhcp` | Rota recebida por [DHCP](/?c=reseau&s=services-reseau&p=dhcp) (o serviço que configura a máquina quando ela chega) |
| `proto kernel` | Rota adicionada pelo kernel quando a placa recebeu seu endereço |
| `proto ra` | Rota recebida de um anúncio de roteador [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) |
| `metric 600` | Custo; o mais baixo é preferido |
| `linkdown` | A placa dessa rota não tem mais enlace |
| `uid 1000` | Número do usuário que fez a pergunta |

Adicionar ou remover uma rota exige direitos de administrador (`sudo`); comandos **não executados de novo** aqui:

```bash
# Enviar a rede 10.20.0.0/16 a um segundo roteador da rede local
sudo ip route add 10.20.0.0/16 via 192.168.1.2

# Remover essa rota
sudo ip route del 10.20.0.0/16
```

Uma rota adicionada assim desaparece na reinicialização: para mantê-la, é preciso declará-la na configuração de rede do sistema.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Verificar só a ida | A volta segue a tabela do outro lado | Conferir as rotas das duas extremidades |
| Duas rotas padrão (cabo e Wi-Fi) | A métrica decide, às vezes não como previsto | Ler `ip route get` |
| Indicar um salto fora da rede local | A máquina não consegue lhe entregar um quadro (a mensagem da rede local) | Escolher um salto diretamente alcançável |
| Adicionar uma rota ampla demais | Ela desvia outros destinos | Usar o prefixo útil mais específico |

## Boas práticas

- Diante de um destino inalcançável, executar primeiro `ip route get <endereço>`.
- Documentar cada rota adicionada à mão e o motivo.
- Manter a tabela curta: um único prefixo largo em vez de dez pequenos contíguos, quando levam ao mesmo salto.

## O que reter

| A reter | Detalhe |
|---|---|
| Decisão | Local, apenas para o próximo salto |
| Prioridade | Prefixo mais longo, depois menor métrica |
| Rota padrão | `0.0.0.0/0`, como último recurso |
| Comandos | `ip route`, `ip route get`, `ip -6 route` |

Como um roteador preenche sua tabela sozinho: [OSPF e BGP](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage-dynamique-ospf-bgp).
