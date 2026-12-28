---
order: 4
---

# Serviços de rede

Uma máquina que entra numa rede precisa de um endereço, de traduzir nomes em endereços e de uma hora certa. Programas presentes na rede prestam esses serviços automaticamente: esta subseção os apresenta, junto com outras formas de as máquinas se encontrarem e compartilharem.

## O que uma rede faz automaticamente

Um **serviço de rede** é um programa que responde aos pedidos de outras máquinas, cada um segundo um **protocolo** (um conjunto de regras de troca).

| Necessidade do computador | Sem serviço | Serviço | Sigla por extenso |
|---|---|---|---|
| Um [endereço IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) | Digitá-lo à mão em cada máquina | **DHCP** | *Dynamic Host Configuration Protocol* |
| Traduzir um nome em endereço | Decorar os endereços | **DNS** | *Domain Name System* |
| Uma hora certa | Acertar cada relógio | **NTP** | *Network Time Protocol* |
| Encontrar uma impressora vizinha | Saber o endereço dela | **mDNS** e **DNS-SD** | *Multicast DNS*, *DNS-Based Service Discovery* |

## A chegada de um computador

O cliente do [fio condutor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) se conecta em casa. Eis, numa ordem típica, o que ele pede antes de exibir a página de `www.exemple.test`.

```text
cliente                             box 192.168.1.1            servidores distantes
  |  1. DHCP: "um endereço?"  ------------>|
  |<-- 192.168.1.10, gateway, DNS ---------|
  |  2. ARP: "o MAC da box?" ------------->|
  |  3. DNS: "www.exemple.test?" --------->| ------------------> servidores de nomes
  |<-- 203.0.113.10 -----------------------|
  |  4. NTP: "que horas são?" ----------------------------------> servidor de hora
  |  5. conexão com o servidor web, porta 443 ------------------> 203.0.113.10
```

| Etapa | Capítulo |
|---|---|
| 1 | [DHCP](/?c=reseau&s=services-reseau&p=dhcp) |
| 2 | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), que encontra o número da placa de rede (**endereço MAC**) |
| 3 | [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) |
| 4 | [NTP](/?c=reseau&s=services-reseau&p=ntp) |
| 5 | [Conexão TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) |

## Nesta subseção

| Ordem | Capítulo | A questão tratada |
|---|---|---|
| 1 | [DHCP](/?c=reseau&s=services-reseau&p=dhcp) | De onde vem o endereço de um computador? |
| 2 | [DNS: resolver um nome](/?c=reseau&s=services-reseau&p=dns-resolution) | Quem sabe a que endereço corresponde um nome? |
| 3 | [DNS: registros e cache](/?c=reseau&s=services-reseau&p=dns-enregistrements-et-cache) | O que o DNS contém, e por quanto tempo é guardado? |
| 4 | [Sincronizar o relógio com NTP](/?c=reseau&s=services-reseau&p=ntp) | Como acertar um relógio através de uma rede? |
| 5 | [Broadcast e multicast](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) | Como falar com várias máquinas de uma vez? |
| 6 | [A descoberta de serviços](/?c=reseau&s=services-reseau&p=decouverte-de-services) | Como encontrar um serviço sem saber o endereço dele? |
| 7 | [Os protocolos ponto a ponto (P2P)](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair) | Como compartilhar entre máquinas que são ao mesmo tempo clientes e servidores? |
