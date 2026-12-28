---
order: 2
---

# IP e trajeto dos pacotes

A [subseção anterior](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) parava na porta da rede local. Aqui, os dados a atravessam: como um endereço designa uma máquina em qualquer lugar, como cada salto escolhe a continuação do caminho e como a resposta volta.

## O papel do IP

**IP** (*Internet Protocol*) é o protocolo (um conjunto de regras de troca) que dá um endereço a cada máquina e leva os dados de uma rede a outra, cortados em blocos chamados **pacotes**.

| O IP faz | O IP não faz |
|---|---|
| Endereçar a origem e o destino | Garantir que o pacote chegue |
| Fazer o pacote avançar de rede em rede | Garantir que os pacotes cheguem em ordem |
| Aceitar redes de naturezas diferentes (cabo, Wi-Fi, fibra) | Reenviar um pacote perdido |

O que falta é acrescentado por cima, pela camada de [transporte](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) (a que liga dois programas, com o TCP em particular).

Há duas versões em uso: o **IPv4**, com endereços de 32 bits (um **bit** vale 0 ou 1), e o **IPv6**, com endereços de 128 bits.

## Esquema de ida e volta

O [fio condutor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) do curso: o cliente `192.168.1.10` pede uma página ao servidor `203.0.113.10`.

```text
                    ida: origem 192.168.1.10, destino 203.0.113.10
   cliente ----> roteador ----> roteadores da Internet ----> servidor
   cliente <---- roteador <---- roteadores da Internet <---- servidor
                    volta: os dois endereços são trocados
```

Um **roteador** é um aparelho que liga redes diferentes e faz os pacotes passarem de uma a outra. O roteador doméstico substitui de passagem o endereço privado do cliente: é o [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

## Nesta subseção

| Ordem | Capítulo | A pergunta tratada |
|---|---|---|
| 1 | [Fundamentos de rede](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) | Endereço IP, máscara, gateway: o que é? |
| 2 | [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) | Como escrever e obter um endereço de 128 bits? |
| 3 | [Calcular sub-redes](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) | Como dividir um bloco de endereços? |
| 4 | [Escolher uma rota](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) | Por onde enviar um pacote? |
| 5 | [O trajeto de um pacote](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet) | O que muda a cada salto e como a resposta volta? |
| 6 | [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) | Como a rede sinaliza um problema? |
| 7 | [O NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) | Como um roteador compartilha um único endereço público? |
| 8 | [MTU e fragmentação](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) | O que fazer com um pacote grande demais? |
| 9 | [OSPF e BGP](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage-dynamique-ospf-bgp) | Como os roteadores aprendem os caminhos? |
