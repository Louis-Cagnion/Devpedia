---
order: 1
---

# Firewall e segmentação

Um **firewall** é um programa ou um aparelho que examina o tráfego e bloqueia o que considera inadequado ou perigoso ([RFC 2979](https://www.rfc-editor.org/rfc/rfc2979), um documento de referência da Internet). A **segmentação** consiste em dividir uma rede em pedaços, para que o firewall tenha fronteiras onde filtrar. Os comandos [UFW e firewalld](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld), para proteger um servidor, têm o próprio capítulo.

## Filtrar

Um firewall aplica uma lista de **regras**: condições, seguidas de uma decisão. As condições tratam do que os pacotes (as unidades de dados que circulam na rede) trazem no cabeçalho e da placa de rede por onde passam.

| Critério | Exemplo |
|---|---|
| Endereço de origem | `10.0.1.10` |
| Endereço de destino | `10.0.2.0/24` (um [bloco de endereços](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr)) |
| Protocolo | [TCP, UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (os dois transportes da Internet) ou [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) (as mensagens de serviço) |
| [Porta](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (número que designa um programa) | `443` |
| Placa e sentido | O que entra pela placa do lado da Internet |

Uma regra aceita o pacote ou o bloqueia. Para bloquear, há duas maneiras.

| Decisão | O que o firewall faz | O que o emissor vê |
|---|---|---|
| **Rejeitar** (*reject*) | Descarta o pacote e devolve uma mensagem de erro | O programa falha na hora ([conexão recusada](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reinicializacao-e-time-wait)) |
| **Descartar** (*drop*) | Descarta o pacote sem dizer nada | O programa espera e depois desiste ([pedido sem resposta](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#quando-o-pedido-fica-sem-resposta)) |

A filtragem que se aplica à própria requisição web (seu endereço, seus cabeçalhos, seu conteúdo) é papel de outra ferramenta, o [WAF](/?c=securite&s=cybersecurite&p=waf-pare-feu-applicatif) (firewall de aplicação).

## Com ou sem estado

Uma troca tem uma ida e uma volta. As duas famílias de firewall tratam a volta de modo diferente ([NIST SP 800-41](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf), o guia de firewalls do instituto americano de padronização).

| | **Sem estado** (*stateless*) | **Com estado** (*stateful*) |
|---|---|---|
| Princípio | Julga cada pacote sozinho | Mantém uma tabela das conexões em andamento |
| Respostas | É preciso uma regra para autorizá-las | Reconhecidas: pertencem a uma conexão aceita |
| Efeito de uma resposta "inventada" | Passa se parecer uma resposta autorizada | Bloqueada: nenhuma conexão corresponde a ela |
| Custo | Pouca memória | Memória para cada conexão |

```text
ida  : 10.0.1.10:50000 -> 10.0.2.11:3000   regra "TCP para a porta 3000": aceito
                                              o estado guarda a conexão
volta: 10.0.2.11:3000  -> 10.0.1.10:50000   conexão conhecida: aceito, sem regra
```

Sem estado, seria preciso abrir também uma larga [faixa de portas](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#as-faixas) para a volta, pois a porta do cliente é escolhida ao acaso pelo sistema dele.

## Zonas e DMZ

Uma **zona** é um grupo de redes com o mesmo nível de confiança. As regras passam então a ser descritas de zona a zona, em vez de máquina por máquina.

A **DMZ** é a zona das máquinas que se quer alcançáveis a partir da Internet (servidor web, e-mail, [proxy reverso](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit), um intermediário colocado na frente dos servidores). Se uma delas for comprometida, o firewall ainda separa o atacante do resto da rede: o tráfego entre a DMZ e o interior continua passando pelas regras ([NIST SP 800-41](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf), seção 3).

```text
              Internet
                 |
          [ firewall externo ]
                 |
      DMZ   10.0.1.0/24   (proxy reverso)
                 |
          [ firewall interno ]
                 |
   interno  10.0.2.0/24 (aplicação)     10.0.3.0/24 (banco de dados)
```

| Zona | Quem pode entrar |
|---|---|
| DMZ | A Internet, somente na porta `443` do proxy (a do [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), a Web criptografada) |
| Aplicação | O proxy da DMZ, na porta `3000` |
| Dados | Os servidores de aplicação, na porta `3306` |

A separação é feita com [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) (redes virtuais sobre um mesmo switch), cabos distintos ou redes virtuais em um [provedor de hospedagem](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud). Um único firewall com três placas também pode sustentar as duas fronteiras do esquema.

## Negação por padrão

A **política padrão** é a decisão tomada quando nenhuma regra corresponde. A **negação por padrão** (*deny by default*) bloqueia tudo o que não é explicitamente autorizado, na entrada e na saída.

| Política padrão | Efeito de um esquecimento |
|---|---|
| Aceitar tudo, depois bloquear o que é conhecido | O que não está na lista continua aberto, sem que nada o sinalize |
| Recusar tudo, depois autorizar o que é útil | O que não está na lista não funciona, e percebe-se |

No Linux, o [`nftables`](https://www.netfilter.org/projects/nftables/manpage.html) (a ferramenta `nft`) configura o filtro do kernel (o núcleo do sistema). O arquivo a seguir aplica o esquema a um firewall que **faz passar** os pacotes entre quatro placas: `eth0` (Internet), `eth1` (DMZ), `eth2` (aplicação) e `eth3` (dados). Ele exige direitos de administrador e **não foi executado de novo**.

```text
# tabela: um contêiner de regras; inet vale para IPv4 e IPv6
table inet firewall {
    # cadeia: uma lista de regras; "hook forward" = os pacotes que passam
    chain transito {
        # policy drop: tudo o que nenhuma regra aceita é descartado
        type filter hook forward priority filter; policy drop;

        # com estado: a continuação de uma conexão já aceita passa
        ct state established,related accept
        # pacotes incoerentes com qualquer conexão conhecida: descartados
        ct state invalid drop

        # Internet para o proxy da DMZ, somente em HTTPS
        iifname "eth0" oifname "eth1" ip daddr 10.0.1.10 tcp dport 443 accept
        # proxy para os dois servidores de aplicação
        iifname "eth1" oifname "eth2" ip daddr { 10.0.2.11, 10.0.2.12 } tcp dport 3000 accept
        # servidores de aplicação para o banco de dados
        iifname "eth2" oifname "eth3" ip saddr { 10.0.2.11, 10.0.2.12 } \
            ip daddr 10.0.3.10 tcp dport 3306 accept
    }
}
```

`iifname` designa a placa de entrada, `oifname` a placa de saída, `ip daddr` o endereço de destino, `tcp dport` a porta visada, `ct state` o estado da conexão, e `\` continua uma regra na linha seguinte. Uma última etapa é tratada à parte dessas regras.

| Etapa | Detalhe |
|---|---|
| Passar de `203.0.113.10` para `10.0.1.10` | Um [redirecionamento de porta](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#redirecionamento-de-entrada) (NAT), aplicado antes da filtragem: a regra visa portanto o endereço privado |

Para proteger a própria máquina (e não o que a atravessa), as regras tratam dos pacotes destinados a ela (`hook input`), ou são criadas com o [UFW](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld).

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Passar a política para `drop` à distância antes de autorizar o SSH | Você corta o próprio acesso à máquina | Autorizar primeiro o [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh), manter um console de emergência |
| Filtrar somente IPv4 | A porta [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) continua aberta | Usar `inet`, ou escrever os dois conjuntos de regras |
| Bloquear todo o ICMP | Funções de rede param de funcionar | [Filtrar por tipo](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#filtrar-icmp) |
| Publicar uma porta [Docker](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#publicar-uma-porta-para-fora) contando com o UFW | O tráfego do contêiner é desviado antes das regras do UFW ([documentação do Docker](https://docs.docker.com/engine/network/packet-filtering-firewalls/)) | Publicar em `127.0.0.1`, ou filtrar com os mecanismos previstos pelo Docker |
| Confundir NAT e firewall | O [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#limites) bloqueia por efeito colateral, sem regra explícita | Escrever regras |
| Filtrar somente na entrada | Um programa malicioso já presente sai livremente | Filtrar também a saída (*egress*) |

## Boas práticas

- Partir da recusa total e adicionar uma regra por necessidade real, anotando para que serve.
- Restringir cada regra à origem, ao destino e à porta necessários.
- Colocar em zonas diferentes o que não tem o mesmo nível de confiança.
- Reler as regras regularmente e retirar as que já não servem.
- Testar depois de cada mudança o que deve passar **e** o que deve ser bloqueado.

## O que reter

| A reter | Detalhe |
|---|---|
| Regra | Condições (endereços, protocolo, portas, placa) e uma decisão |
| Rejeitar ou descartar | Erro imediato, ou silêncio até o tempo limite |
| Com estado | As respostas de uma conexão aceita passam sozinhas |
| DMZ | As máquinas expostas, separadas do interior por regras |
| Negação por padrão | Tudo o que não é autorizado é bloqueado |
