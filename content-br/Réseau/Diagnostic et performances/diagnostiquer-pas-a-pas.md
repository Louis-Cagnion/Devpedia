---
order: 2
---

# Diagnosticar uma falha passo a passo

A página `https://www.exemple.test` não aparece. Em vez de tentar tudo ao acaso, verificam-se as [cinco etapas](/?c=reseau&s=diagnostic-et-performances&p=diagnostic-et-performances#o-metodo-camada-por-camada) em ordem. Os comandos são para Linux; os [equivalentes Windows](#equivalentes-windows) estão no fim.

As saídas cujos valores são `192.168.1.x`, `203.0.113.10` ou `eth0` são **exemplos de documentação**. As outras foram obtidas dirigindo-se à própria máquina (`127.0.0.1`).

## IP: a máquina tem um endereço?

```bash
# -br (brief, resumido): uma linha por interface (ponto de entrada de rede da máquina)
ip -br address
```

```text
lo               UNKNOWN        127.0.0.1/8
eth0             UP             192.168.1.10/24
```

| O que se lê | Sentido |
|---|---|
| `UP` | A interface está ativa (`lo`, o loopback, exibe `UNKNOWN`, é normal) |
| `DOWN` | Interface desligada: cabo, Wi-Fi desativado |
| `192.168.1.10/24` | Endereço e [tamanho da rede](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#a-notacao-cidr-uma-escrita-abreviada-da-mascara) |
| `169.254.x.x` | A máquina se deu um endereço por falta de [DHCP](/?c=reseau&s=services-reseau&p=dhcp), o serviço que distribui endereços |
| Nenhum endereço IPv4 | Nada está configurado |

## Rotas: o pacote sabe por onde sair?

Uma **rota** diz para qual vizinho enviar um pacote (bloco de dados com seus endereços) para chegar a um destino. O **gateway** é o vizinho que leva para fora da rede local, aqui o roteador doméstico.

```bash
# qual rota serviria para este destino?
ip route get 203.0.113.10
```

```text
203.0.113.10 via 192.168.1.1 dev eth0 src 192.168.1.10 uid 1000
    cache
```

Sem rota padrão, a resposta é um erro de rede inalcançável ([ler as rotas](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#ler-ip-route)).

Depois testa-se de perto para longe com o `ping`, que envia um pedido de [eco](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#eco) e espera a resposta.

| Ordem | Alvo | Se falhar, a falha provavelmente está |
|---|---|---|
| 1 | `127.0.0.1` | Na máquina |
| 2 | `192.168.1.1`, o gateway | Na rede local (cabo, Wi-Fi, roteador) |
| 3 | `203.0.113.10`, o servidor | Além do roteador, ou o eco é filtrado |

```bash
# -c 2: dois envios; -W 1: esperar no máximo 1 segundo uma resposta
# 192.0.2.1 é reservado a exemplos: ninguém responde ali
ping -c 2 -W 1 192.0.2.1
```

```text
PING 192.0.2.1 (192.0.2.1) 56(84) bytes of data.

--- 192.0.2.1 ping statistics ---
2 packets transmitted, 0 received, 100% packet loss, time 1020ms
```

O `ping` devolve um **código de saída** (um número deixado ao fim do comando, legível com `echo $?`): `0` se recebeu pelo menos uma resposta, `1` se não recebeu nenhuma, `2` para outro erro ([manual](https://man7.org/linux/man-pages/man8/ping.8.html)).

Para ver onde o caminho para, o `tracepath` consulta os saltos um depois do outro aumentando o [TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#tempo-excedido) (o número de saltos permitidos), sem direitos especiais.

```bash
# -n: exibir endereços, não nomes
tracepath -n 127.0.0.1
```

```text
 1:  127.0.0.1                                             0.057ms reached
     Resume: pmtu 65535 hops 1 back 1
```

| Trecho | Sentido |
|---|---|
| `1:` | Primeiro salto (aqui o próprio destino) |
| `0.057ms` | Tempo de ida e volta até ele |
| `reached` | O destino foi alcançado |
| `pmtu 65535` | Maior pacote aceito em todo o caminho ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |
| `no reply` | Esse salto não respondeu (ele pode filtrar sem bloquear a passagem) |

O `traceroute` presta o mesmo serviço ([manual](https://man7.org/linux/man-pages/man8/traceroute.8.html)). Nem sempre está instalado. Por padrão ele envia mensagens **UDP** (transporte sem conexão); `-I` usa o eco e `-T` pedidos de conexão [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp), úteis quando um filtro bloqueia o resto (essas duas variantes podem exigir direitos de administrador; **não reexecutado**). Um asterisco `*` significa "sem resposta a tempo".

## DNS: o nome dá o endereço certo?

O **DNS** é a lista que traduz um nome em endereço. Um teste revelador: se `ping 203.0.113.10` responde mas `ping www.exemple.test` falha com "Name or service not known", a falha está nos nomes.

```bash
# getent segue a mesma cadeia que os programas: arquivo hosts, depois DNS
getent hosts localhost
```

```text
127.0.0.1       localhost
```

Para um nome desconhecido, o `getent` não escreve nada e devolve o código de saída `2`.

```bash
# dig consulta o DNS diretamente e exibe todo o detalhe
# .invalid é um sufixo reservado a nomes que não existem
dig naoexiste.invalid
```

Trecho da saída (o número `id` muda a cada vez):

```text
;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 44980
```

| `status` | Sentido |
|---|---|
| `NOERROR` | A pergunta foi tratada |
| `NXDOMAIN` | O nome não existe: verificar a ortografia |
| `SERVFAIL` | O servidor de nomes não conseguiu responder |

Se o servidor de nomes não responder de forma alguma, a mensagem muda:

```bash
# @: consultar este servidor; -p: sua porta; nada escuta ali
# +tries=1: uma única tentativa; +time=2: esperar no máximo 2 segundos
dig @127.0.0.1 -p 8497 www.exemple.test +tries=1 +time=2
```

```text
;; communications error to 127.0.0.1#8497: connection refused
[...]
;; no servers could be reached
```

Comparar com outro servidor de nomes (`dig @endereco nome`) separa um servidor com falha de um nome errado ([o detalhe do `dig`](/?c=reseau&s=services-reseau&p=dns-resolution#dig)). `nslookup nome` faz uma busca semelhante.

## Transporte: um programa está escutando?

O endereço responde: resta alcançar a **porta**, o número do programa visado. No **servidor**, olha-se o que está escutando. Para testar, inicie em um primeiro terminal um pequeno servidor web que vem com o [Python](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement):

```bash
# servidor de arquivos do diretório atual, alcançável apenas por esta máquina
python3 -m http.server 8495 --bind 127.0.0.1
```

Em um segundo terminal:

```bash
# -t TCP, -l escutando, -n em números; grep mantém o cabeçalho e a porta 8495
ss -tln | grep -E 'State|:8495'
```

```text
State  Recv-Q Send-Q Local Address:Port  Peer Address:PortProcess
LISTEN 0      5          127.0.0.1:8495       0.0.0.0:*
```

`LISTEN` em `127.0.0.1` quer dizer que só os programas da mesma máquina podem se conectar: é uma causa frequente de acesso impossível pela rede ([ler o `ss`](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#ler-ss)).

No **cliente**, o `nc` (netcat, [manual](https://man.openbsd.org/nc.1)) tenta uma conexão TCP sem enviar nada:

```bash
# -z: apenas testar; -v: dizer o resultado; -w 2: desistir depois de 2 s
nc -zv -w 2 127.0.0.1 8495
nc -zv -w 2 127.0.0.1 8499
```

```text
Connection to 127.0.0.1 8495 port [tcp/*] succeeded!
nc: connect to 127.0.0.1 port 8499 (tcp) failed: Connection refused
```

| Resultado | Sentido provável |
|---|---|
| Sucesso | Um programa aceita a conexão |
| Recusa imediata | A máquina está lá, nada escuta nessa porta (ou um filtro rejeita) |
| Espera e depois desistência | Pacote descartado em silêncio por um [firewall](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) (filtro), ou máquina ausente |

Com **UDP**, não há conexão a abrir: um silêncio não prova nada. No Linux, um erro "porta inalcançável" só é sinalizado ao socket (o ponto de acesso de rede de um programa) depois de um `connect`, que fixa o interlocutor ([teste completo](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#tempos-limite)).

## Resposta da aplicação: o que o servidor diz?

A conexão abre. O [`curl`](https://curl.se/docs/manpage.html) então envia um pedido [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) de verdade (o protocolo das páginas web); `-v` detalha o diálogo.

```bash
# -v: mostrar a conexão, o pedido (>) e a resposta (<)
curl -v http://127.0.0.1:8495/
```

Trecho com um arquivo `index.html` contendo `ola` (as datas e a versão mudam):

```text
*   Trying 127.0.0.1:8495...
* Connected to 127.0.0.1 (127.0.0.1) port 8495
> GET / HTTP/1.1
> Host: 127.0.0.1:8495
[...]
< HTTP/1.0 200 OK
[...]
ola
```

| Linha | O que fica provado |
|---|---|
| `Trying` | O nome foi resolvido |
| `Connected` | O transporte funciona |
| `>` | O pedido partiu |
| `< HTTP/1.0 200 OK` | O servidor responde ([códigos de status](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses#os-codigos-de-status)) |

Em caso de falha, o código de saída do `curl` indica a etapa. Esses casos foram reexecutados com `-sS` (`-s` sem barra de progresso, `-S` mantendo os erros):

| Teste | Mensagem | Código de saída | Etapa |
|---|---|---|---|
| `http://naoexiste.invalid/` | `Could not resolve host` | `6` | DNS |
| `http://127.0.0.1:8499/` | `Failed to connect` | `7` | Transporte: recusa |
| `--connect-timeout 2 http://192.0.2.1/` | `Timeout was reached` | `28` | Rota ou filtro: silêncio |
| `https://127.0.0.1:8495/` (servidor sem criptografia) | `wrong version number` | `35` | [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), a camada de criptografia |
| `-f http://127.0.0.1:8495/ausente` | `error: 404` | `22` | Aplicação |

Sem `-f`, uma página ausente devolve `0`: o pedido deu certo, é a resposta que diz não. Para ver apenas o código de status:

```bash
# -o /dev/null: descartar a página; -w: escrever o valor pedido
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8495/ausente
```

```text
404
```

Pare o servidor com `Ctrl+C` no terminal dele.

## Árvore de decisão

```text
A página não aparece
|
+-- A interface tem um endereço?  --- não ---> cabo, Wi-Fi, DHCP
|        sim
+-- O gateway responde?           --- não ---> rede local, roteador
|        sim
+-- O nome dá um endereço?        --- não ---> DNS
|        sim
+-- A porta aceita a conexão?
|        recusa ----------------------------> serviço parado, porta errada
|        silêncio --------------------------> firewall, rota
|        sim
+-- O servidor responde um código? --- não ---> aplicação travada ou TLS
         sim
         4xx: o pedido está em causa; 5xx: o servidor está em causa
```

`4xx` designa os códigos de 400 a 499, `5xx` os de 500 a 599. Um `ping` ao gateway sem resposta pode vir de uma filtragem: verifique então a tabela de [vizinhos](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#ler-a-tabela-de-vizinhos) com `ip neigh`.

## Equivalentes Windows

Os comandos a seguir **não foram reexecutados** (nenhuma máquina Windows para este capítulo); seguem a documentação da Microsoft. O `PowerShell` é o terminal do Windows.

| Etapa | Comando Windows | Documentação |
|---|---|---|
| IP | `ipconfig /all` | [ipconfig](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig) |
| Rotas | `route print` | [route](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/route_ws2008) |
| Eco | `ping /n 3 192.168.1.1` | [ping](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ping) |
| Caminho | `tracert /d 203.0.113.10` | [tracert](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert) |
| DNS | `Resolve-DnsName www.exemple.test` ou `nslookup` | [Resolve-DnsName](https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname) |
| Transporte, lado cliente | `Test-NetConnection www.exemple.test -Port 443` | [Test-NetConnection](https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection) |
| Transporte, lado servidor | `netstat -ano` | [netstat](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netstat) |

No resultado do `Test-NetConnection`, `TcpTestSucceeded : True` significa que a conexão à porta deu certo. Sem `-Port`, o comando faz um teste de eco e exibe `PingSucceeded`.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Começar pelo navegador | Ele mistura todas as etapas e guarda cópias | Testar etapa por etapa, com o `curl` |
| Concluir "servidor desligado" após um `ping` mudo | O eco pode ser filtrado | Testar a porta do serviço |
| Testar o DNS só com `dig` | O `dig` não lê o arquivo [hosts](/?c=reseau&s=services-reseau&p=dns-resolution#o-arquivo-hosts-primeiro) | Comparar com `getent hosts` |
| Testar a partir do próprio servidor | O trajeto de rede e o firewall não são atravessados | Testar também a partir do cliente |
| Modificar vários ajustes de uma vez | Não se sabe mais qual agiu | Uma mudança e depois um teste |

## Boas práticas

- Anotar a mensagem de erro exata e a hora antes de mexer em qualquer coisa.
- Comparar com uma máquina ou um serviço que funcione.
- Quando restar dúvida, [capturar a troca](/?c=reseau&s=diagnostic-et-performances&p=capturer-un-echange).

## O que reter

| A reter | Detalhe |
|---|---|
| Ordem | IP, rotas, DNS, transporte, aplicação |
| Recusa ou silêncio | Uma recusa: a máquina responde; um silêncio: filtro, rota ou ausência |
| `curl` | Seu código de saída indica a etapa que falhou |
| UDP | Um silêncio não prova nada |
| Windows | `ipconfig`, `tracert`, `Resolve-DnsName`, `Test-NetConnection` |
