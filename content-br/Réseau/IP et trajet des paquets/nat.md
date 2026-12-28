---
order: 7
---

# A tradução de endereços (NAT)

O roteador de uma casa recebe em geral um único endereço IPv4 [público](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#enderecos-privados-e-publicos) (utilizável na Internet) para todos os seus aparelhos. O **NAT** (*Network Address Translation*, tradução de endereços) reescreve os endereços na passagem para que sejam compartilhados ([RFC 3022](https://www.rfc-editor.org/rfc/rfc3022), documento de referência da Internet).

## A necessidade

Os endereços privados (`192.168.1.10`) não são encaminhados na Internet. O servidor não poderia responder a um endereço que milhares de redes usam.

```text
  192.168.1.10 ---+
                   \
  192.168.1.20 ------ box (NAT) ---- 198.51.100.20 ----> servidor 203.0.113.10
                   /
  192.168.1.30 ---+
```

| Forma | O que é reescrito |
|---|---|
| **NAT simples** (*Basic NAT*) | Somente o endereço IP: um endereço público por máquina ativa |
| **NAPT** (*Network Address Port Translation*) | O endereço **e a porta**: um único endereço público para todos. É o que faz um roteador doméstico (a "box" do esquema) |

Uma **porta** é um número que designa um programa em uma máquina.

## A tabela de tradução

Quando um pacote sai, o roteador anota a correspondência. Na volta, ele a lê ao contrário.

| Endereço e porta privados | Endereço e porta públicos | Destino |
|---|---|---|
| `192.168.1.10:50000` | `198.51.100.20:50000` | `203.0.113.10:443` |
| `192.168.1.20:50000` | `198.51.100.20:50001` | `203.0.113.10:443` |

Os dois computadores escolheram a mesma porta `50000`: o roteador muda uma delas para distingui-los.

```text
ida   : origem 192.168.1.10:50000   -> reescrita como 198.51.100.20:50000
volta : destino 198.51.100.20:50000 -> reescrito como 192.168.1.10:50000
```

Uma entrada sem uso é apagada depois de um tempo. Para **UDP** (um transporte sem conexão), a [RFC 4787](https://www.rfc-editor.org/rfc/rfc4787) pede que ele não seja inferior a 2 minutos, salvo exceções. Um programa que fica em silêncio por mais tempo envia pequenas mensagens periódicas para manter sua entrada.

A reescrita modifica o cabeçalho: o roteador recalcula as somas de verificação (os valores que detectam uma alteração) do IP e do TCP ou UDP.

## Redirecionamento de entrada

Sem entrada na tabela, um pacote vindo da Internet não sabe para qual computador ir: ele é descartado. Para hospedar um serviço em casa, cria-se uma entrada fixa, o **redirecionamento de porta** (*port forwarding*).

```text
Internet -> 198.51.100.20:8443  ==redirecionamento==>  192.168.1.20:443
```

| Ajuste de um redirecionamento | Exemplo |
|---|---|
| Porta externa | `8443` |
| Máquina interna | `192.168.1.20` (endereço **fixo**) |
| Porta interna | `443` |
| Protocolo | TCP |

Ele é configurado na interface de administração do roteador. Em um roteador Linux, a ferramenta [`nft`](https://www.netfilter.org/projects/nftables/manpage.html) o cria; os comandos a seguir exigem direitos de administrador (`sudo`) e **não foram executados de novo**. `eth1` designa aqui a placa do lado da Internet.

```bash
# Autorizar o roteador a fazer passar pacotes entre suas placas
sudo sysctl -w net.ipv4.ip_forward=1

# Criar uma tabela "nat" para IPv4
sudo nft add table ip nat

# Cadeia aplicada na saída, depois da escolha da rota
sudo nft add chain ip nat postrouting '{ type nat hook postrouting priority srcnat; }'

# Saída por eth1: substituir a origem pelo endereço dessa placa
sudo nft add rule ip nat postrouting oifname "eth1" masquerade

# Cadeia aplicada na chegada, antes da escolha da rota
sudo nft add chain ip nat prerouting '{ type nat hook prerouting priority dstnat; }'

# Chegada em eth1, TCP porta 8443: enviar para a máquina interna
sudo nft add rule ip nat prerouting iifname "eth1" tcp dport 8443 dnat to 192.168.1.20:443
```

A mesma ideia existe entre uma máquina e suas máquinas virtuais: veja [QEMU e os redirecionamentos](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2). O [túnel SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) redireciona portas sem mexer no roteador.

## Limites

| Limite | Explicação |
|---|---|
| Nenhuma conexão de entrada espontânea | É preciso um redirecionamento, ou que o lado de dentro tenha falado primeiro |
| Protocolos que escrevem um endereço nos próprios dados (FTP, uma transferência de arquivos) | O roteador precisa entendê-los e corrigi-los, o que a criptografia impede |
| **NAT duplo** | Dois aparelhos em série: dois redirecionamentos a criar |
| **NAT de operadora** (*CGNAT*) | A própria operadora compartilha um endereço entre assinantes, com o bloco `100.64.0.0/10` ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598)): o redirecionamento no seu roteador já não basta para ser alcançado |
| Logs | O servidor vê um único endereço para uma casa inteira |

O NAT **não é um firewall**: ele bloqueia as chegadas imprevistas por efeito colateral, sem regra de segurança explícita. Em [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), os endereços públicos tornam esse compartilhamento inútil: a proteção cabe ao firewall (o filtro do tráfego).

As aplicações [ponto a ponto](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair), em que dois particulares se conectam diretamente, são as primeiras prejudicadas pelo NAT.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Redirecionar para um endereço atribuído ao acaso | Ele pode mudar | Reservar um endereço fixo para a máquina |
| Testar o redirecionamento de dentro da própria rede | Alguns roteadores não o tratam por dentro | Testar a partir de uma conexão externa |
| Abrir uma porta para um serviço desatualizado | Toda a Internet pode alcançá-lo | Atualizar, autenticar ou passar por um túnel criptografado |
| Confundir o endereço do computador com o endereço visto pelo servidor | O roteador o substitui | Olhar os dois |

## Boas práticas

- Abrir somente as portas necessárias e fechá-las depois do uso.
- Listar de tempos em tempos os redirecionamentos ativos.
- Para um acesso remoto, preferir um túnel criptografado a uma porta exposta.

## O que reter

| A reter | Detalhe |
|---|---|
| Função | Compartilhar um endereço público entre várias máquinas |
| Mecanismo | Uma tabela "privado, público", lida nos dois sentidos |
| Entrada | Somente por redirecionamento explícito |
| Segurança | O NAT não substitui um firewall |
