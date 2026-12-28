---
order: 2
---

# As VPNs

Uma **VPN** (*Virtual Private Network*, rede privada virtual) faz o tráfego de uma rede privada passar por uma rede que não se controla, como a Internet, **criptografando-o** (tornando-o ilegível para quem o capturar). "Virtual" quer dizer que nenhum cabo dedicado é puxado: o enlace é fabricado por software.

## Túnel criptografado

Um **túnel** coloca um pacote (uma unidade de dados com seu endereço de partida e de chegada) dentro de outro pacote. O pacote interno, com seus endereços privados, é criptografado; o pacote externo leva os endereços públicos que permitem atravessar a Internet. Essa colocação em envelope se chama **encapsulamento** (veja [as camadas em uma troca](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip)).

```text
 pacote original           [ 10.0.9.2 -> 10.0.2.11 | dados ]

 dentro do túnel  [ 198.51.100.20 -> 203.0.113.10 | ##### cifrado ##### ]
                    endereço público    gateway VPN
                    da box

 saído do túnel            [ 10.0.9.2 -> 10.0.2.11 | dados ]
```

O **gateway VPN** é a máquina que abre o envelope na chegada e reenvia o pacote na rede interna. Os endereços públicos do exemplo vêm da [tradução de endereços](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) do roteador de casa (a "box" do esquema).

| Efeito do túnel | Consequência |
|---|---|
| Conteúdo e endereços internos criptografados | Quem observa a Internet vê apenas dois endereços públicos trocando dados |
| Cada extremidade prova sua identidade | Um desconhecido não pode se fazer passar pela rede |
| O envelope ocupa espaço | O [MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) (tamanho máximo de um pacote) útil diminui |

## Acesso remoto ou site a site

| | **Acesso remoto** | **Site a site** |
|---|---|---|
| Quem é ligado | Um aparelho e uma rede | Duas redes (dois escritórios) |
| Quem sustenta o túnel | Um software no aparelho | O gateway de cada local |
| Os computadores sabem? | Sim: ativa-se a VPN | Não: os pacotes deles são tratados pelo gateway |
| Uso | Trabalhar de casa | Reunir instalações distantes |

```text
acesso remoto :   notebook ====túnel==== gateway -- rede da empresa

site a site   :   rede A -- gateway ====túnel==== gateway -- rede B
```

Um acesso remoto também escolhe o que passa pelo túnel.

| Modo | O que passa pela VPN | Consequência |
|---|---|---|
| Túnel completo | Todo o tráfego | A Internet também sai pelo gateway: a taxa e a confidencialidade dependem dele |
| Túnel dividido (*split tunneling*) | Apenas as redes listadas | O resto sai diretamente; o aparelho fica ligado às duas ao mesmo tempo |

Tecnicamente, essa escolha se traduz em [rotas](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage): uma rota padrão para o túnel, ou rotas somente para as redes internas.

## IPsec, TLS, WireGuard

Encontram-se três famílias.

| Família | Princípio | Transporte | Detalhe |
|---|---|---|---|
| **IPsec** ([RFC 4301](https://www.rfc-editor.org/rfc/rfc4301)) | Protege diretamente os pacotes IP | **ESP** (um formato de pacote criptografado), chaves negociadas por **IKEv2** ([RFC 7296](https://www.rfc-editor.org/rfc/rfc7296)) nas portas UDP 500 e 4500 | Norma da Internet, com muitos ajustes |
| **VPN sobre TLS** (por exemplo [OpenVPN](https://openvpn.net/community-docs/)) | Apoia-se no [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), a criptografia da Web | TCP ou UDP | Consegue passar por um proxy ou uma tradução de endereços ([manual do OpenVPN](https://openvpn.net/community-docs/)) |
| **[WireGuard](https://www.wireguard.com/)** | Chaves públicas trocadas com antecedência, como no SSH | Somente UDP | Pouquíssimos ajustes, integrado ao kernel (o núcleo do sistema) Linux |

[TCP e UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) são os dois principais transportes da Internet. A [RFC 9484](https://www.rfc-editor.org/rfc/rfc9484) descreve além disso como fazer pacotes IP passarem em HTTP.

O IPsec tem dois modos.

| Modo IPsec | O que é protegido | Uso |
|---|---|---|
| **Transporte** | O conteúdo do pacote, não o endereçamento | Entre duas máquinas |
| **Túnel** | O pacote inteiro, em um novo pacote | Entre dois gateways, ou uma máquina e um gateway |

### Ler uma configuração WireGuard

Cada participante, chamado **par** (*peer*), possui um [par de chaves](/?c=securite&s=cybersecurite&p=cryptographie-appliquee): uma chave privada mantida em segredo, uma chave pública entregue aos outros. O arquivo a seguir configura o notebook; as chaves foram substituídas por nomes, e ele **não foi executado de novo** (o WireGuard exige direitos de administrador).

```ini
# Ajustes da placa virtual criada neste computador
[Interface]
# chave secreta deste computador, nunca compartilhar
PrivateKey = <chave privada do notebook>
# endereço do computador dentro do túnel
Address = 10.0.9.2/32

# Um bloco por par: aqui o gateway VPN
[Peer]
# chave pública do gateway: só quem a detém pode decifrar
PublicKey = <chave pública do gateway>
# endereço e porta públicos para onde enviar (51820: porta de exemplo)
Endpoint = 203.0.113.10:51820
# redes a enviar pelo túnel; 0.0.0.0/0 faria um túnel completo
AllowedIPs = 10.0.2.0/24, 10.0.9.1/32
# uma pequena mensagem a cada 25 s: mantém aberta a entrada NAT da box
PersistentKeepalive = 25
```

`AllowedIPs` serve nos dois sentidos: no envio, escolhe o par conforme o destino; na recepção, só aceita de um par os endereços de origem que ali figuram ([apresentação do WireGuard](https://www.wireguard.com/)). `Address` é lido pela ferramenta `wg-quick`, que cria a placa virtual ([manual do wg-quick](https://man7.org/linux/man-pages/man8/wg-quick.8.html)).

Um [túnel SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) também criptografa, mas para portas escolhidas uma a uma.

| | Túnel SSH | VPN |
|---|---|---|
| Alcance | Uma porta, ou um proxy para um programa | Redes inteiras, para todos os programas |
| Direitos de administrador | Não | Sim, para criar uma placa de rede |

## O que uma VPN não protege

| Limite | Explicação | Complemento |
|---|---|---|
| Depois da saída do túnel | O gateway decifra: o resto do trajeto já não é coberto pela VPN | Usar [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) de ponta a ponta |
| Quem detém o gateway | Ele vê para onde vai o tráfego | Escolher um operador de confiança |
| Aparelho infectado | O programa malicioso passa pelo túnel como os outros | Atualizar, controlar os aparelhos admitidos |
| Direitos amplos demais | Uma vez dentro, toda a rede está ao alcance | [Filtrar](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) depois do gateway |
| Identidade nos sites | Um site onde se fez login continua reconhecendo a conta | A VPN não é anonimato |

Um [firewall](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) colocado no trajeto do túnel não consegue ler o que ele transporta: ele filtra depois do gateway.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Duas redes com o mesmo bloco (`192.168.1.0/24` em casa e no escritório) | A máquina já não sabe por onde passar | Escolher blocos internos pouco comuns |
| Requisições pequenas funcionam, transferências grandes travam | O MTU do túnel é grande demais | Reduzir o MTU da placa virtual |
| Esquecer os nomes internos | Os endereços respondem, os nomes não | Indicar o [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) interno na VPN |
| Deixar ativo o acesso de uma pessoa que saiu | A chave dela ainda abre a porta | Remover o par ou a conta no dia da saída |
| Expor a interface de administração da VPN | O gateway é um alvo preferido | Limitá-la à rede interna e atualizá-la |

## Boas práticas

- Dar a cada aparelho a própria chave ou conta, para poder retirar apenas um.
- Exigir um segundo fator de autenticação quando o software permitir.
- Abrir a um acesso remoto somente as redes necessárias.
- Manter o gateway atualizado: ele está exposto à Internet.

## O que reter

| A reter | Detalhe |
|---|---|
| Princípio | Um pacote privado criptografado, envolvido em um pacote público |
| Dois usos | Acesso remoto (um aparelho) ou site a site (duas redes) |
| Famílias | IPsec, VPN sobre TLS, WireGuard |
| Limite | A proteção termina na saída do túnel |
