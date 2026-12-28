---
order: 6
---

# QUIC

O **QUIC** é um protocolo de transporte recente ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000), um documento oficial da Internet): confiável como o [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp), criptografado de saída e capaz de conduzir várias trocas independentes em uma única conexão. O **HTTP/3**, a versão recente do protocolo das páginas web, baseia-se nele ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114)).

Este capítulo descreve o que dizem esses documentos: nenhuma troca QUIC é executada aqui, pois a biblioteca padrão do Python não o oferece.

## Por que sobre UDP

O QUIC viaja em [datagramas UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#um-datagrama-udp) (mensagens autônomas, sem garantia). A RFC 9000 explica a escolha: isso facilita a implantação nos sistemas e redes existentes.

```text
      TCP + criptografia                      QUIC
  +----------------------+          +----------------------------+
  | aplicação (HTTP/2)   |          | aplicação (HTTP/3)         |
  +----------------------+          +----------------------------+
  | TLS (criptografia)   |          | QUIC: confiabilidade,      |
  +----------------------+          | fluxos, congestion., TLS   |
  | TCP                  |          +----------------------------+
  +----------------------+          | UDP (portas)               |
  | IP                   |          +----------------------------+
  +----------------------+          | IP                         |
                                    +----------------------------+
```

O **TLS** (*Transport Layer Security*) é a camada de criptografia da web: ela torna as trocas ilegíveis no caminho e permite ao cliente verificar com quem está falando (veja [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats)).

| Trabalho | Quem faz sob TCP | Quem faz sob QUIC |
|---|---|---|
| Designar o programa | Porta TCP | Porta UDP |
| Numerar, confirmar, retransmitir | O TCP, no sistema | O QUIC |
| Controle de fluxo e de [congestionamento](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#controle-de-congestionamento) | O TCP | O QUIC ([RFC 9002](https://www.rfc-editor.org/rfc/rfc9002)) |
| Criptografar | O TLS, à parte | O QUIC, com TLS 1.3 integrado |

O UDP só traz as portas: todo o resto, o QUIC refaz.

## Handshake com TLS

Sob TCP, é preciso primeiro o [handshake TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#tres-trocas), depois o da criptografia. O QUIC reúne os dois ([RFC 9001](https://www.rfc-editor.org/rfc/rfc9001)).

```text
 TCP e depois TLS 1.3                    QUIC
 SYN        -------->                    primeiro pacote (com TLS)  -------->
            <-------- SYN+ACK                       <--------  resposta (com TLS)
 ACK        -------->                    dados da aplicação         -------->
 início TLS -------->
            <-------- resposta TLS
 dados      -------->
```

Uma **ida e volta** (**RTT**, *Round-Trip Time*) é o tempo para uma mensagem partir e a resposta voltar.

| Modo | Antes de enviar dados | Condição |
|---|---|---|
| **1-RTT** | Uma ida e volta | Primeiro encontro |
| **0-RTT** | Nenhuma espera | O cliente já falou com esse servidor e guarda informações da vez anterior |

O 0-RTT tem um preço: um atacante pode **repetir** esses primeiros dados (enviá-los uma segunda vez). A RFC 9001 o reserva portanto aos pedidos sem efeito indesejado se forem repetidos: ler uma página, sim; fazer um pedido de compra, não.

O primeiro datagrama do cliente deve ter pelo menos 1200 octetos. E enquanto o endereço do interlocutor não é verificado, o servidor não devolve mais de três vezes o que recebeu: isso impede que se sirvam dele para inundar uma vítima cujo endereço teria sido falsificado ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)).

## Fluxos independentes

Um **fluxo** (*stream*) é uma sequência ordenada de octetos dentro da conexão. Uma conexão QUIC leva vários, numerados.

Com [HTTP/2 sobre TCP](https://www.rfc-editor.org/rfc/rfc9113), vários arquivos compartilham **um único** fluxo TCP. Se um pacote se perde, tudo o que vem depois espera a retransmissão, mesmo os arquivos sem relação: é o **bloqueio de cabeça de fila** (*head-of-line blocking*).

```text
 TCP  :  [imagem][estilo][imagem X perdido][script][estilo]   tudo para no X

 QUIC :  fluxo 0  [imagem][imagem X perdido]            só o fluxo 0 espera
         fluxo 4  [estilo][estilo]                      entregue
         fluxo 8  [script]                              entregue
```

| | HTTP/2 sobre TCP | HTTP/3 sobre QUIC |
|---|---|---|
| Trocas simultâneas | Sim, em um fluxo TCP | Sim, um fluxo QUIC cada |
| Uma perda bloqueia | Todas as trocas | Só o fluxo envolvido |
| Número de pacote depois de um reenvio | Número de sequência original | Sempre um número novo |

O último ponto ajuda a medir o tempo de ida e volta: uma confirmação designa sem ambiguidade a cópia recebida ([RFC 9002](https://www.rfc-editor.org/rfc/rfc9002)), o que o TCP não consegue fazer de saída.

## Mudança de rede

Uma conexão TCP está ligada a [quatro valores](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#a-quadrupla-de-uma-conexao): endereços e portas. Um celular que passa do [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) para a rede móvel muda de endereço, e a conexão morre.

O QUIC identifica a conexão por um **identificador de conexão**, levado nos pacotes. O endereço pode mudar: é a **migração de conexão** ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)).

```text
 antes :  192.168.1.10:50000  --- identificador A --->  203.0.113.10:443
 depois:  198.51.100.77:61000 --- identificador B --->  203.0.113.10:443
          mesma conexão: os fluxos continuam
```

| Regra | Detalhe |
|---|---|
| Quem pode migrar | Somente o **cliente**, nesta versão |
| Privacidade | O identificador muda junto com o caminho, para que um observador não ligue os dois endereços |
| Verificação | O servidor testa o novo caminho antes de enviar muito por ele |
| [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) | Uma mudança de porta feita pelo roteador é tolerada do mesmo modo |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Abrir somente a porta TCP 443 no firewall (o filtro do tráfego) | O HTTP/3 passa por **UDP** 443 (ou outra porta anunciada) | Autorizar também o UDP, ou aceitar o recuo para TCP |
| Enviar em 0-RTT uma ação que altera dados | Ela pode ser repetida | Reservar o 0-RTT para leitura |
| Achar que UDP significa "não confiável" aqui | O QUIC acrescenta a confiabilidade | Distinguir o transportador do protocolo |
| Esperar fluxos ordenados entre si | Só a ordem **dentro** de um fluxo é garantida | Não fazer um fluxo depender de outro |
| Achar que o QUIC elimina toda espera depois de uma perda | O fluxo atingido espera a retransmissão | Distribuir os dados independentes em fluxos distintos |

## Boas práticas

- Usar uma biblioteca ou um servidor web que implemente o QUIC, não escrevê-lo você mesmo.
- Manter um acesso em HTTP/2 sobre TCP: uma rede pode filtrar o UDP.
- Procurar nas ferramentas do navegador a versão usada antes de diagnosticar uma lentidão.

## O que reter

| A reter | Detalhe |
|---|---|
| Transportador | UDP; a confiabilidade e a criptografia estão no QUIC |
| Abertura | 1-RTT, ou 0-RTT se já conhecido (repetível) |
| Fluxos | Independentes: uma perda bloqueia só um |
| Migração | A conexão sobrevive a uma mudança de endereço |
| Uso | HTTP/3 |
