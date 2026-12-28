---
order: 3
---

# Proxies, distribuição de carga e CDN

Quando os pedidos se multiplicam, uma única máquina não basta mais. Colocam-se então **intermediários** entre os clientes e os servidores: programas que recebem os pedidos e os repassam. Este capítulo os situa uns em relação aos outros; os detalhes estão nos capítulos ligados.

## Direto ou reverso

Um **proxy** (*procurador*) fala no lugar de outro. A diferença entre suas duas formas é o lado que ele representa; [proxy direto contra proxy reverso](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#proxy-direto-contra-proxy-reverso) os detalha com os esquemas.

```text
 proxy direto  :  computadores ---> [ proxy ] ---> Internet ---> site
 proxy reverso :  clientes ---> Internet ---> [ proxy ] ---> servidores do site
```

| | Proxy direto | Proxy reverso |
|---|---|---|
| Fala em nome de | Os clientes | Os servidores |
| Escolhido por | A organização dos computadores | A equipe do site |
| O cliente sabe | Sim, ele é configurado para usá-lo | Não, ele acha que fala com o site |

Uma forma de proxy direto é o **SOCKS** ([RFC 1928](https://www.rfc-editor.org/rfc/rfc1928)): o cliente pede que ele abra uma conexão até o destino que escolher, e o proxy repassa os octetos sem interpretá-los. É o que oferece [`ssh -D`](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#as-tres-formas-de-redirecionamento).

Um proxy corta a conexão em duas: o servidor vê o endereço do proxy e não o do cliente, a menos que o proxy o transmita ([essa armadilha](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#a-armadilha-do-endereco-visto-atras-de-um-proxy)).

## Distribuir

Um **balanceador de carga** (*load balancer*) é o proxy reverso que escolhe, para cada pedido, um entre vários servidores idênticos. As estratégias (em rodízio, por menos conexões) são explicadas em [a distribuição de carga](/?c=infrastructure-devops&s=conception-a-grande-echelle&p=autoscaling-et-repartition-de-charge#o-balanceador-de-carga-load-balancer).

```text
                             +--> 10.0.2.11:3000
 cliente --> balanceador ----+
             10.0.1.10       +--> 10.0.2.12:3000
```

Ele pode decidir em dois níveis.

| Nível | O que ele lê | O que pode fazer | Exemplo |
|---|---|---|---|
| **Transporte** (chamado "camada 4") | Endereços e [portas](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) | Repassar qualquer troca TCP ou UDP | [Módulo `stream` do nginx](https://nginx.org/en/docs/stream/ngx_stream_proxy_module.html) |
| **Aplicação** (chamado "camada 7") | A requisição [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) (o protocolo da Web): caminho, cabeçalhos | Enviar `/api` a um grupo e `/images` a outro | [Proxy reverso](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#um-exemplo-com-nginx) |

Os números de camada são os do [modelo OSI](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip), uma divisão da rede em sete níveis. Uma aplicação que guarda na memória os dados de um visitante dá problema assim que ele muda de servidor: veja [os tokens de sessão](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens).

## Verificações de saúde

Uma **verificação de saúde** (*health check*) testa cada servidor para deixar de enviar pedidos ao que está com defeito.

| Tipo | Como a falha é detectada | Exemplo |
|---|---|---|
| **Passiva** | Os pedidos reais que falham | nginx: `max_fails` (1 falha por padrão) em `fail_timeout` (10 s por padrão) afasta o servidor pelo mesmo tempo |
| **Ativa** | Um pedido de teste enviado regularmente | Depende do software; no nginx, reservada à versão paga |

Os valores do nginx vêm da documentação do [módulo `upstream`](https://nginx.org/en/docs/http/ngx_http_upstream_module.html).

Este programa mostra o princípio com três "servidores" na sua máquina (`127.0.0.1`), um deles fora do ar. Ele não é um balanceador: apenas exibe a porta que seria escolhida. Uma [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) é a porta por onde um programa se comunica na rede.

```python
import socket                                    # as conexões de rede

# três servidores de aplicação: (endereço, porta); aqui a própria máquina
servidores = [("127.0.0.1", 8491), ("127.0.0.1", 8492), ("127.0.0.1", 8493)]


def esta_saudavel(servidor):
    """
    @brief Testa se uma conexão TCP se abre em menos de um segundo.

    @param servidor par (endereço, porta)

    @returns True se a conexão se abre, False caso contrário
    """
    try:
        # abre a conexão e a fecha logo em seguida (bloco with)
        with socket.create_connection(servidor, timeout=1):
            return True
    except OSError:                              # recusa, silêncio, rede inalcançável
        return False


# 8491 e 8493 escutam (servidores no ar); nada escuta em 8492 (servidor fora do ar)
escutas = [socket.create_server(servidores[0]), socket.create_server(servidores[2])]
saudaveis = [s for s in servidores if esta_saudavel(s)]
print("saudáveis :", [porta for _, porta in saudaveis])
for numero in range(1, 5):                       # quatro requisições a distribuir
    # % é o resto da divisão: percorremos os servidores saudáveis em rodízio
    _, porta = saudaveis[(numero - 1) % len(saudaveis)]
    print(f"requisição {numero} -> porta {porta}")
escutas[0].close()                               # o servidor 8491 cai por sua vez
print("saudáveis :", [porta for host, porta in servidores if esta_saudavel((host, porta))])
escutas[1].close()                               # fim do teste
```

```text
saudáveis : [8491, 8493]
requisição 1 -> porta 8491
requisição 2 -> porta 8493
requisição 3 -> porta 8491
requisição 4 -> porta 8493
saudáveis : [8493]
```

Uma porta aberta prova que o programa aceita conexões, não que responde corretamente. Uma verificação mais fina pede uma página dedicada (muitas vezes `/health`) que confere também aquilo de que a aplicação depende.

## CDN

Um **CDN** (*Content Delivery Network*, rede de distribuição de conteúdo) guarda cópias dos arquivos em servidores espalhados pelo mundo, para entregá-los perto de cada visitante. O princípio é detalhado em [CDN e transmissão adaptativa](/?c=infrastructure-devops&s=conception-a-grande-echelle&p=cdn-et-diffusion-adaptative#o-cdn-copias-do-conteudo-distribuidas-pelo-mundo-todo).

```text
 visitante --> nó CDN próximo --(somente se a cópia falta)--> balanceador --> servidores
```

| Intermediário | Onde está | O que traz |
|---|---|---|
| Proxy reverso | Na frente dos servidores do site | Um ponto de entrada único, a criptografia, um cache |
| Balanceador de carga | No mesmo lugar | A divisão dos pedidos e o afastamento das falhas |
| CDN | Perto dos visitantes | Distâncias mais curtas e menos pedidos à origem |

O **servidor de origem** é o que detém a versão de referência. O tempo de vida de uma cópia é definido pelos [cabeçalhos de cache](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle) da resposta.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Um único balanceador | A falha dele para tudo | Prever pelo menos dois |
| Verificação de saúde exigente demais | Uma dependência lenta faz afastar todos os servidores de uma vez | Testar o que o servidor pode resolver sendo retirado |
| Colocar em cache uma página personalizada | Um visitante recebe a página de outro | Colocar em cache só os conteúdos comuns |
| Achar que a origem fica escondida atrás de um CDN | Se o endereço dela é conhecido, pode-se contatá-la diretamente | Aceitar na origem somente os [endereços do CDN](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |

## Boas práticas

- Tornar os servidores intercambiáveis, sem dado de sessão na memória local.
- Retirar um servidor do balanceador antes de atualizá-lo, depois recolocá-lo.
- Transmitir o endereço do cliente em um cabeçalho e só acreditar nele quando vier do proxy.
- Verificar regularmente se uma falha simulada é bem detectada.

## O que reter

| A reter | Detalhe |
|---|---|
| Direto ou reverso | Representa os clientes, ou os servidores |
| Distribuição | No nível de transporte (portas) ou de aplicação (requisições) |
| Saúde | Passiva (falhas reais) ou ativa (testes regulares) |
| CDN | Cópias perto dos visitantes, para os conteúdos comuns |
