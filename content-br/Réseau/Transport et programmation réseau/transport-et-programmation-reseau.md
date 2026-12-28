---
order: 3
---

# Transporte e programação de rede

A [subseção anterior](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) leva um pacote de uma máquina a outra. Falta entregá-lo ao **programa** certo e depois decidir o que fazer se ele se perder. Esse é o trabalho do **transporte**, e esta subseção mostra como um programa faz uso dele.

## A função do transporte

Uma máquina executa muitos programas ao mesmo tempo: navegador, e-mail, jogo. O endereço IP designa a máquina; a **porta**, um número, designa o programa.

```text
   cliente 192.168.1.10                         servidor 203.0.113.10
  +---------------------+                     +---------------------+
  | navegador :50000  --|----- IP (pacotes) --|--> :443 servidor web|
  | e-mail    :50001    |                     |    :22  acesso SSH  |
  +---------------------+                     +---------------------+
        programas             a máquina              programas
```

SSH é o protocolo que permite abrir uma [sessão remota](/?c=reseau&s=acces-distant-et-transferts&p=ssh) em uma máquina.

| Camada | Pergunta | Resposta |
|---|---|---|
| [Enlace](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) | A qual vizinho entregar? | O endereço MAC, o número da placa de rede |
| [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) | A qual máquina? | O endereço IP |
| **Transporte** | A qual programa? E se se perder? | A porta, e o protocolo de transporte |

## TCP, UDP, QUIC

Um **protocolo** é um conjunto de regras de troca. Três protocolos de transporte aparecem em toda parte.

| | **TCP** | **UDP** | **QUIC** |
|---|---|---|---|
| Nome completo | *Transmission Control Protocol* | *User Datagram Protocol* | QUIC (um nome, não uma sigla) |
| Conexão a abrir antes de enviar | Sim | Não | Sim |
| Chegada e ordem garantidas | Sim | Não | Sim, fluxo a fluxo |
| O que o programa recebe | Um fluxo contínuo de octetos | Mensagens separadas (**datagramas**) | Vários fluxos independentes |
| Criptografia incluída | Não | Não | Sim |
| Transportado por | IP | IP | UDP |
| Exemplo de uso | Páginas web, SSH, e-mail | Resolução de nomes, voz e vídeo ao vivo | HTTP/3, a versão recente do protocolo da web |
| Referência (documento oficial, uma **RFC**) | [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293) | [RFC 768](https://www.rfc-editor.org/rfc/rfc768) | [RFC 9000](https://www.rfc-editor.org/rfc/rfc9000) |

Um **octeto** vale 8 bits (8 algarismos que valem 0 ou 1). Um **fluxo** é uma sequência de octetos que chega na ordem de envio, sem separação entre os envios.

## Nesta subseção

| Ordem | Capítulo | A questão tratada |
|---|---|---|
| 1 | [Portas e sockets](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) | Como designar um programa? |
| 2 | [Abrir e fechar uma conexão TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) | O que se troca antes e depois dos dados? |
| 3 | [Confirmações, retransmissões e taxa do TCP](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp) | Como nada se perde, e a que velocidade? |
| 4 | [Fazer dois programas conversarem](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp) | Como escrever uma troca UDP e uma troca TCP? |
| 5 | [Sockets e E/S não bloqueante](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante) | Como atender vários clientes ao mesmo tempo? |
| 6 | [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) | O que traz um transporte construído sobre UDP? |
