---
order: 1
---

# Cliente, servidor e formas de redes

Antes de falar de cabos e endereços, é preciso saber quem faz o quê em uma troca, até onde se estende uma rede e como as máquinas são ligadas nela. Este capítulo estabelece esse vocabulário. Supõe apenas que uma [rede](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) liga máquinas que trocam dados.

## Cliente e servidor

Quando você abre uma página web, dois programas conversam: o navegador pede, um programa em outra máquina responde.

| Papel | O que faz | Exemplo |
|---|---|---|
| **Cliente** | Começa a troca pedindo um serviço | O navegador que pede uma página |
| **Servidor** | Espera os pedidos e responde a eles | O programa web que devolve a página |

```text
   cliente                                  servidor
     |  -- requisição: « me dê a página » -->   |
     |                                          |   prepara a resposta
     |  <-- resposta: « aqui está a página » -- |
```

A **requisição** é a mensagem de pedido, a **resposta** a mensagem de retorno. Essas duas palavras descrevem um **papel** e não uma máquina: o mesmo computador pode ser cliente para uma página web e servidor para o compartilhamento dos seus arquivos. A [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949), o glossário de segurança da Internet, define o cliente como a entidade que pede e usa um serviço, e o servidor como a que o fornece.

| Pergunta | Cliente | Servidor |
|---|---|---|
| Quem fala primeiro? | Ele | Ele espera |
| Quantos interlocutores? | Muitas vezes um de cada vez por troca | Muitas vezes vários ao mesmo tempo |
| Onde roda? | No computador, no celular | Em uma máquina ligada permanentemente |

Existe um modelo sem servidor central, em que cada máquina desempenha os dois papéis: o [peer-to-peer](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair).

## LAN e WAN

As redes se classificam primeiro pela extensão.

| Sigla | Nome | Extensão | Quem gerencia | Exemplo |
|---|---|---|---|---|
| **LAN** (*Local Area Network*) | Rede local | Uma moradia, um escritório, um prédio | A pessoa ou a empresa no local | Os aparelhos ligados ao seu roteador |
| **WAN** (*Wide Area Network*) | Rede de longa distância | Uma cidade, um país, o mundo | Operadoras de telecomunicação | As linhas de um provedor de acesso |

A **Internet** é a interconexão mundial de um número enorme de redes. Sua casa é uma LAN; o roteador a liga à WAN do seu **provedor de acesso** (a empresa que lhe vende a conexão à Internet).

```text
   LAN (casa)                           WAN (operadora, depois Internet)

  PC ---+
        +--- roteador ============= provedor de acesso ====== ... ====== servidor
  cel. -+
```

## As topologias

A **topologia** de uma rede é a forma das suas ligações: quem está ligado a quem. Quatro formas básicas se repetem.

```text
    ESTRELA             BARRAMENTO               ANEL              MALHA

      PC           PC    PC    PC              PC ---- PC         PC ------ PC
      |            |     |     |               |       |          |  \    / |
PC--centro--PC   ==+=====+=====+==             |       |          |    \/   |
      |              um único cabo             PC ---- PC         |    /\   |
      PC              compartilhado                               |  /    \ |
                                                                  PC ------ PC
```

| Topologia | Princípio | Vantagem | Fraqueza |
|---|---|---|---|
| **Estrela** | Cada máquina é ligada a um aparelho central | Uma ligação cortada isola só uma máquina | Se o centro cai, tudo cai |
| **Barramento** | Todas as máquinas estão em um mesmo cabo | Pouco cabo | O cabo é compartilhado: duas transmissões simultâneas se atrapalham, e um corte quebra a rede |
| **Anel** | Cada máquina é ligada a duas vizinhas, em laço | Uma ordem de passagem clara | Um corte interrompe o laço, salvo em anel duplo |
| **Malha** | Vários caminhos entre as máquinas | Uma ligação cortada é contornada | Muitas ligações a instalar |

Uma rede doméstica ou de escritório cabeada é hoje construída em **estrela**: cada computador tem seu cabo até o aparelho central, um [switch](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs). Já a Internet se parece com uma malha: muitas vezes há vários caminhos entre duas redes.

## O roteador doméstico

O **roteador doméstico** de um provedor de acesso é uma única caixa que desempenha vários papéis.

| Papel na caixa | O que faz | Detalhe |
|---|---|---|
| **Switch** | Liga os aparelhos conectados por cabo | [Ethernet e switches](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) |
| **Ponto de acesso Wi-Fi** | Liga os aparelhos sem fio à mesma rede | [O Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) |
| **Roteador** | Liga a rede da casa à do provedor | [Fundamentos de rede](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) |

No [fio condutor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local), o roteador é o gateway `192.168.1.1` e o servidor `203.0.113.10` fica além da WAN.

## As armadilhas

| Armadilha | Por que é falso | Forma certa de ver |
|---|---|---|
| "Um servidor é uma máquina grande" | É antes de tudo um programa que espera pedidos; pode rodar em um computador pequeno | Falar do papel e depois da máquina que o desempenha |
| "A caixa do provedor é um roteador, ponto" | Ela acumula switch, ponto de acesso e roteador | Nomear o papel envolvido ao procurar uma falha |
| "LAN quer dizer cabo" | Uma rede Wi-Fi doméstica também é uma LAN | LAN e WAN dizem a extensão, não o meio |
| "Estrela Wi-Fi ou estrela cabeada é a mesma coisa" | Sem fio, todos os aparelhos compartilham o mesmo ar | Veja [o Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) |

## Boas práticas

- Diante de uma falha, identificar primeiro quem é cliente e quem é servidor na troca que falha.
- Desenhar a topologia da rede (caixas e traços) antes de mudar uma conexão.
- Não expor um servidor à Internet sem querer: um servidor espera pedidos, portanto também pode recebê-los de desconhecidos.

## O que reter

| A reter | Detalhe |
|---|---|
| Cliente e servidor | Papéis: um pede, o outro espera e responde |
| LAN e WAN | Rede local contra rede de longa distância |
| Topologias | Estrela, barramento, anel, malha; o cabeado atual é em estrela |
| O roteador doméstico | Switch, ponto de acesso Wi-Fi e roteador em uma única caixa |
