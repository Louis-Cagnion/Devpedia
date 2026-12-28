---
order: 6
---

# A descoberta de serviços

Como encontrar a impressora da sala sem saber o endereço dela, numa rede em que ninguém mantém um catálogo? A **descoberta de serviços** permite que uma máquina pergunte "quem oferece impressão?" e obtenha um nome, um endereço e uma porta (o número que designa o programa, veja [portas](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets)).

## mDNS e `.local`

O **mDNS** (*Multicast DNS*, [RFC 6762](https://www.rfc-editor.org/rfc/rfc6762), um documento de referência da Internet) retoma as perguntas do [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) (o catálogo dos nomes), mas as envia a um [grupo de multicast](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) (as máquinas inscritas da rede local). Não há servidor: **a própria máquina em questão responde**.

```text
computador --- "quem é impressora.local?" ---> grupo 224.0.0.251 (toda a rede local escuta)
computador <-- "sou eu: 192.168.1.30" -------- impressora
```

| | DNS clássico | mDNS |
|---|---|---|
| Quem responde | Servidores | A máquina que tem o nome |
| Destino da pergunta | Um servidor específico | `224.0.0.251` (IPv4) ou `ff02::fb` (IPv6) |
| Porta | 53 | 5353 (UDP) |
| Alcance | A Internet | Somente a rede local |
| Nomes | Todos os domínios | Os que terminam em `.local` |

Na inicialização, uma máquina verifica que ninguém já usa o seu nome; em caso de conflito, ela escolhe outro.

No Linux, o suporte depende dos programas instalados, muitas vezes o [Avahi](https://avahi.org/). A linha `mdns4_minimal` de `/etc/nsswitch.conf`, explicada junto com [o arquivo hosts](/?c=infrastructure-devops&s=infrastructure&p=environnement-local-php-sql-server#o-arquivo-hosts-dar-um-nome-a-127-0-0-1), acrescenta-o à resolução de nomes.

```bash
# pede às fontes do sistema o endereço de um nome em .local (nome de exemplo)
getent hosts impressora.local
```

Este comando **não foi executado de novo**: ele depende de uma máquina que tenha esse nome.

## DNS-SD

O mDNS encontra uma máquina cujo nome se conhece. O **DNS-SD** (*DNS-Based Service Discovery*, [RFC 6763](https://www.rfc-editor.org/rfc/rfc6763)) encontra as máquinas que oferecem um **serviço**, com os registros DNS. Ele funciona com mDNS ou com um DNS clássico.

Um tipo de serviço é escrito `_nome._tcp` ou `_nome._udp`: `_ipp._tcp` para impressão, `_http._tcp` para um site.

| Etapa | Registro pedido | Resposta |
|---|---|---|
| 1. Quais impressoras? | `PTR` em `_ipp._tcp.local` | A lista das instâncias (`Impressora sala`) |
| 2. Onde está esta? | `SRV` em `Impressora sala._ipp._tcp.local` | O nome da máquina e a porta ([RFC 2782](https://www.rfc-editor.org/rfc/rfc2782)) |
| 3. Quais detalhes? | `TXT` no mesmo nome | Ajustes (`chave=valor`) |
| 4. Qual endereço? | `A` ou `AAAA` no nome da máquina | O endereço IP |

```text
_ipp._tcp.local            PTR  Impressora sala._ipp._tcp.local
Impressora sala._ipp...    SRV  0 0 631 impressora.local
Impressora sala._ipp...    TXT  "note=sala"
impressora.local           A    192.168.1.30
```

Os dois `0` do `SRV` são a prioridade e o peso, que desempatam vários servidores; `631` é a porta.

Com o Avahi, a ferramenta `avahi-browse` lista os serviços anunciados (**não executado de novo**, ferramenta ausente da máquina de verificação).

## Em uma rede de contêineres

Um **contêiner** é um programa isolado com seus arquivos, que tem o próprio endereço. Os contêineres de uma mesma rede Docker criada pelo usuário se alcançam pelo nome, sem mDNS: veja [as redes do Docker](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#redes-os-conteineres-se-enxergam-pelo-nome).

| Contexto | Quem mantém o catálogo |
|---|---|
| Rede doméstica | Ninguém: cada máquina se anuncia (mDNS) |
| Rede de empresa | O DNS, eventualmente com DNS-SD |
| Rede de contêineres | A plataforma de contêineres |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Esperar que o mDNS atravesse um roteador ou uma [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (rede privada através da Internet) | Ele fica na rede local | Usar um DNS, ou um repetidor mDNS |
| Usar `.local` para um domínio interno em um servidor DNS | Esses nomes são reservados ao mDNS | Escolher outro nome |
| Confiar em uma resposta | Qualquer máquina pode responder | Verificar a identidade do serviço (certificado, chave) |
| Anunciar em uma rede pública | Os nomes e serviços ficam visíveis para todos | Desligar a descoberta em redes desconhecidas |

## Boas práticas

- Dar a cada aparelho um nome que não revele nada de pessoal.
- Anunciar somente os serviços realmente destinados aos vizinhos.
- Nos servidores, desativar a descoberta se ela não for usada.

## O que reter

| A reter | Detalhe |
|---|---|
| mDNS | Perguntas DNS em multicast, para os nomes `.local` |
| DNS-SD | Encontrar um serviço: PTR, depois SRV e TXT, depois o endereço |
| Alcance do mDNS | A rede local |
| Segurança | As respostas não são autenticadas |
