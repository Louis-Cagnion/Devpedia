---
order: 1
---

# Fundamentos e rede local

Uma **rede de computadores** é um conjunto de máquinas ligadas para trocar dados. Esta subseção parte das máquinas de um mesmo lugar: quem pede e quem responde, como os dados passam por um cabo ou pelas ondas e como uma máquina encontra outra ao seu lado.

## O que é uma rede

Para trocar dados, as máquinas precisam de três coisas.

| Necessidade | O que é | Exemplo |
|---|---|---|
| Um **meio** | O que transporta o sinal de uma máquina a outra | Um cabo, ou as ondas de rádio do Wi-Fi |
| Um **endereço** | Um número que designa a máquina visada | `192.168.1.10` |
| Um **protocolo** | Um conjunto de regras que os dois lados seguem para se entender | HTTP, o protocolo das páginas web |

É a mesma lógica de uma carta: um meio de transporte, um endereço no envelope e uma língua que o destinatário lê.

```text
computador ---- meio ---- aparelho de ligação ---- meio ---- outra máquina
(endereço)                (repassa)                          (endereço)
```

## O fio condutor

Todo o curso de Redes acompanha a mesma troca: um computador da casa pede uma página a um servidor distante. Todos os endereços abaixo são **reservados à documentação**: não designam nenhuma máquina real, podem ser copiados sem risco.

```text
  rede local (a casa)                                   Internet

  cliente                        roteador                 servidor
  192.168.1.10/24 ------------ 192.168.1.1 ---- ... ---- www.exemple.test
  MAC 00:00:5e:00:53:10        MAC 00:00:5e:00:53:01      203.0.113.10, porta 443
```

| Elemento | Valor | Sentido, em uma frase |
|---|---|---|
| Cliente | `192.168.1.10/24` | O computador que pede; `/24` diz que os 24 primeiros bits do endereço designam a rede local ([ver os fundamentos](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |
| **Gateway** | `192.168.1.1` | A porta de saída da rede local, aqui o roteador doméstico |
| Servidor | `www.exemple.test`, `203.0.113.10` | A máquina que responde; um nome legível e seu endereço |
| **Porta** | `443` | Um número que designa o programa visado na máquina (aqui o servidor web criptografado) |
| **Endereço MAC** | `00:00:5e:00:53:10` | O número da placa de rede, que serve dentro da rede local |

Os endereços `203.0.113.x` são reservados à documentação pela [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737) e os nomes terminados em `.test` pela [RFC 6761](https://www.rfc-editor.org/rfc/rfc6761). Uma **RFC** é um documento publicado pela IETF, o organismo que define os protocolos da Internet. Os endereços MAC em `00:00:5e:00:53:..` são reservados pela [RFC 9542](https://www.rfc-editor.org/rfc/rfc9542).

## Nesta subseção

| Ordem | Capítulo | A pergunta tratada |
|---|---|---|
| 1 | [Cliente, servidor e formas de redes](/?c=reseau&s=bases-et-reseau-local&p=client-serveur-lan-wan-et-topologies) | Quem pede, quem responde e como as máquinas são ligadas? |
| 2 | [Do disco ao sinal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal) | Como um arquivo se torna corrente, luz ou onda? |
| 3 | [Ethernet, quadros e switches](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) | Como os dados viajam por um cabo? |
| 4 | [O Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) | O que muda sem fio? |
| 5 | [ARP e a descoberta de vizinhos](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) | Como encontrar a placa de rede de um endereço IP vizinho? |
| 6 | [As VLANs](/?c=reseau&s=bases-et-reseau-local&p=vlan) | Como dividir uma rede local em várias? |
| 7 | [As camadas OSI e TCP/IP](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) | Como tudo se encaixa em uma troca completa? |
