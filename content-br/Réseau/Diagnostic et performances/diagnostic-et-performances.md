---
order: 8
---

# Diagnóstico e desempenho

"Não funciona" pode vir de qualquer etapa de uma troca. Esta subseção ensina a observar essa troca, a isolar a falha etapa por etapa e a medir a qualidade de uma ligação.

## O método, camada por camada

Uma troca atravessa [camadas](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip), ou seja, etapas empilhadas em que cada uma se apoia na de baixo. **Diagnosticar** (procurar a origem de uma falha) consiste em verificá-las uma a uma, da mais baixa à mais alta. A primeira etapa que falha indica a zona a examinar.

Aqui está o trajeto do fio condutor: o cliente `192.168.1.10` pede uma página a `www.exemple.test` (`203.0.113.10`, porta 443), passando pelo roteador `192.168.1.1`.

```text
 cliente 192.168.1.10 ---- roteador 192.168.1.1 ---- Internet ---- servidor 203.0.113.10

 a verificar, de baixo para cima:
   5. Aplicação     o servidor responde corretamente?
   4. Transporte    a porta 443 aceita a conexão?
   3. DNS           www.exemple.test dá 203.0.113.10?
   2. Rotas         o pacote sabe por onde sair?
   1. IP            o cliente tem mesmo 192.168.1.10?
```

| Etapa | Pergunta feita | Principal ferramenta Linux |
|---|---|---|
| 1. IP | A máquina tem um endereço? | `ip address` |
| 2. Rotas | Ela sabe por onde enviar o pacote? | `ip route`, `ping`, `tracepath` |
| 3. DNS (a lista que traduz um nome em endereço) | O nome dá o endereço certo? | `getent`, `dig` |
| 4. Transporte | Um programa escuta na porta? | `ss`, `nc` |
| 5. Aplicação | O que o servidor responde? | `curl` |

Um **pacote** é um pequeno bloco de dados com seu endereço de origem e de destino. Uma **porta** é o número que designa um programa em uma máquina. Essas ferramentas são digitadas em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

## Nesta subseção

| Ordem | Capítulo | A pergunta tratada |
|---|---|---|
| 1 | [Observar uma troca com tcpdump e Wireshark](/?c=reseau&s=diagnostic-et-performances&p=capturer-un-echange) | O que realmente circula na rede? |
| 2 | [Diagnosticar uma falha passo a passo](/?c=reseau&s=diagnostic-et-performances&p=diagnostiquer-pas-a-pas) | Em que etapa a troca para? |
| 3 | [Latência, taxa, jitter e perdas](/?c=reseau&s=diagnostic-et-performances&p=latence-debit-gigue-et-pertes) | Funciona, mas é bom o bastante? |
