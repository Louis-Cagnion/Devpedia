---
order: 4
---

# Redes dos contêineres e da nuvem

As noções vistas até aqui (rede privada, rotas, filtragem, distribuição) existem também onde nenhum cabo é visível: entre **contêineres** (programas isolados com seus arquivos, veja [os conceitos do Docker](/?c=infrastructure-devops&s=docker&p=concepts-de-base)) e em um provedor de hospedagem on-line, a [nuvem](/?c=infrastructure-devops&s=infrastructure&p=le-cloud). A rede ali é fabricada por software.

## Docker

**Docker** é a ferramenta que executa os contêineres. Ele cria redes virtuais para eles; o uso delas é explicado em [Volumes e redes](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#redes-os-conteineres-se-enxergam-pelo-nome). Uma instalação oferece três logo de saída.

```bash
# lista as redes fornecidas pelo Docker; --filter mantém as pré-instaladas
# --format escolhe as colunas: o nome da rede e seu driver
docker network ls --filter type=builtin --format '{{.Name}} : driver {{.Driver}}'
```

```text
bridge : driver bridge
host : driver host
none : driver null
```

O **driver** é o componente que implementa a rede.

| Driver | O que ele dá ao contêiner ([documentação](https://docs.docker.com/engine/network/drivers/)) |
|---|---|
| `bridge` | Um endereço em uma rede privada da máquina (o driver padrão) |
| `host` | A rede da própria máquina, sem isolamento |
| `none` | Nenhuma rede |
| `overlay` | Uma rede que liga contêineres colocados em várias máquinas |
| `macvlan`, `ipvlan` | Uma presença direta na rede local da máquina |

Sair da rede privada passa por uma [tradução de endereços](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat), e entrar exige [publicar uma porta](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#publicar-uma-porta-para-fora).

## Kubernetes

**Kubernetes** distribui contêineres por várias máquinas, chamadas **nós**, e os reinicia quando caem ([conceitos básicos](/?c=infrastructure-devops&s=kubernetes&p=concepts-de-base)). Um **pod** é o seu menor elemento: um ou vários contêineres que compartilham um endereço.

| Regra do modelo de rede | Detalhe ([documentação](https://kubernetes.io/docs/concepts/services-networking/)) |
|---|---|
| Um endereço por pod | Único em todo o **cluster** (o conjunto das máquinas) |
| Pods entre si | Alcançam-se diretamente, sem tradução de endereços, salvo separação voluntária |
| Ponto de entrada estável | O [Service](/?c=infrastructure-devops&s=kubernetes&p=services-et-ingress), que distribui entre os pods |
| Nomes | Os Services e os pods recebem um nome [DNS](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) |

Um Service pode ser exposto de várias maneiras.

| Tipo de Service | Alcançável a partir de |
|---|---|
| `ClusterIP` (padrão) | O interior do cluster |
| `NodePort` | O exterior, por uma mesma porta em cada nó |
| `LoadBalancer` | O exterior, por um balanceador fornecido (muitas vezes pelo provedor) |

Uma **política de rede** (*NetworkPolicy*) faz o papel de firewall entre pods ([documentação](https://kubernetes.io/docs/concepts/services-networking/network-policies/)). Por padrão, tudo é autorizado, na entrada e na saída. Assim que uma política mira um pod em um sentido, só passa nesse sentido o que uma política autoriza. Ela só tem efeito se a extensão de rede instalada a suportar.

```yaml
# versão da interface do Kubernetes para este tipo de objeto
apiVersion: networking.k8s.io/v1
# tipo de objeto: uma política de rede
kind: NetworkPolicy
metadata:
  # nome escolhido para a política
  name: recusa-entrada
spec:
  # {} : a política mira todos os pods do namespace (um grupo de objetos)
  podSelector: {}
  # nenhuma regra "ingress" está listada: todo o tráfego de entrada é recusado
  policyTypes:
    - Ingress
```

## Nuvem

Em um provedor, uma rede privada virtual se chama **VPC** (*Virtual Private Cloud*). Os exemplos a seguir são os da [Amazon Web Services](https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html) (AWS, um dos grandes provedores); os outros têm equivalentes com outros nomes.

| Elemento (AWS) | Função | Equivalente visto antes |
|---|---|---|
| VPC | Uma rede isolada, com seus blocos de endereços | A rede local |
| Sub-rede **pública** | Tem uma rota direta para a Internet | A DMZ |
| Sub-rede **privada** | Não tem; sai, se preciso, por um gateway NAT | A rede interna |
| [Gateway de Internet](https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html) | Liga o VPC à Internet | O roteador de casa |
| [Grupo de segurança](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html) | Filtro em volta de um recurso, **com estado** | Um firewall de máquina |
| [ACL de rede](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html) (lista de controle de acesso) | Filtro na entrada de uma sub-rede, **sem estado** | Um firewall entre zonas |

[Com ou sem estado](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation#com-ou-sem-estado) tem aqui uma consequência direta: com uma ACL de rede, as respostas precisam ser autorizadas por sua própria regra.

```text
 Internet
    |
 gateway de Internet
    |
 [ VPC 10.0.0.0/16 ]
    |-- sub-rede pública 10.0.1.0/24 : balanceador, gateway NAT
    |-- sub-rede privada 10.0.2.0/24 : servidores de aplicação
    |-- sub-rede privada 10.0.3.0/24 : banco de dados
```

## Tabela de correspondência

| Necessidade | Rede física | Docker | Kubernetes | Nuvem (AWS) |
|---|---|---|---|---|
| Uma rede privada | [LAN](/?c=reseau&s=bases-et-reseau-local&p=client-serveur-lan-wan-et-topologies) (rede local) | Rede `bridge` | Rede dos pods | VPC |
| Separar | VLAN | Redes distintas | Política de rede | Sub-redes |
| Filtrar | Firewall | Redes distintas | Política de rede | Grupo de segurança, ACL de rede |
| Entrar de fora | Redirecionamento de porta | Porta publicada (`-p`) | `NodePort`, `LoadBalancer`, Ingress | Gateway de Internet e balanceador |
| Encontrar pelo nome | DNS | Nome do contêiner (rede criada) | Nome DNS do Service | DNS |

O [**Ingress**](/?c=infrastructure-devops&s=kubernetes&p=services-et-ingress#ingress-rotear-por-nome-de-dominio) é um proxy reverso do cluster, que escolhe o Service de acordo com o nome de domínio pedido.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Escolher um bloco de endereços que se sobrepõe ao do escritório | Uma [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) já não sabe para onde enviar | Manter um plano de endereçamento comum |
| Achar que os pods são isolados por padrão | Tudo passa sem política | Criar uma negação por padrão e depois autorizar |
| Escrever uma política sem extensão que a aplique | Nenhum erro, nenhuma filtragem | Testar se um fluxo proibido falha |
| Publicar uma porta de banco de dados em todas as interfaces | Ele fica alcançável de fora | Não publicar nada, ou em `127.0.0.1` |
| Abrir um grupo de segurança para `0.0.0.0/0` (toda a Internet) para resolver um problema | A abertura continua depois do teste | Restringir a um endereço e remover a regra |

## Boas práticas

- Colocar o banco de dados em uma rede sem acesso a partir da Internet, em todos os níveis.
- Designar os serviços pelo nome, nunca por um endereço que muda.
- Descrever as redes e as regras em arquivos versionados em vez de fazê-las à mão.
- Verificar o que é realmente alcançável de fora.

## O que reter

| A reter | Detalhe |
|---|---|
| Docker | Redes virtuais por máquina; uma porta publicada abre o acesso |
| Kubernetes | Um endereço por pod, tudo aberto sem política de rede |
| Nuvem | VPC, sub-redes públicas e privadas, filtros com e sem estado |
| Ideia comum | As mesmas noções, implementadas por software |
