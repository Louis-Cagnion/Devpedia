---
order: 3
---

# DNS: registros e cache

O [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) (o catálogo dos nomes) não contém só endereços. Cada informação é um **registro**: um nome, um tempo de vida, um tipo e um valor ([RFC 1035](https://www.rfc-editor.org/rfc/rfc1035), um documento de referência da Internet).

## A, AAAA, CNAME, MX, TXT, NS, PTR

| Tipo | Contém | Exemplo |
|---|---|---|
| `A` | Um endereço IPv4 | `www.exemple.test. A 203.0.113.10` |
| `AAAA` | Um endereço [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) ([RFC 3596](https://www.rfc-editor.org/rfc/rfc3596)) | `www.exemple.test. AAAA 2001:db8::10` |
| `CNAME` | Outro nome: este é um **apelido** (*alias*) | `loja.exemple.test. CNAME www.exemple.test.` |
| `MX` | O servidor que recebe o e-mail, com uma prioridade (o menor número primeiro) | `exemple.test. MX 10 correio.exemple.test.` |
| `TXT` | Um texto livre, lido por programas | `exemple.test. TXT "v=spf1 -all"` |
| `NS` | Um servidor com autoridade sobre a zona | `exemple.test. NS ns1.exemple.test.` |
| `PTR` | O nome de um endereço (resolução **reversa**) | `10.113.0.203.in-addr.arpa. PTR www.exemple.test.` |
| `SOA` | A ficha da zona (servidor principal, contato, prazos) | Um por zona |

O `TXT` do exemplo é uma regra **SPF** (*Sender Policy Framework*, [RFC 7208](https://www.rfc-editor.org/rfc/rfc7208)): aqui, nenhuma máquina tem o direito de enviar e-mail por esse domínio.

Um nome que tem um `CNAME` não deve ter nenhum outro dado ([RFC 1034](https://www.rfc-editor.org/rfc/rfc1034)). O resolvedor segue o apelido até o endereço.

```text
loja.exemple.test  --CNAME-->  www.exemple.test  --A-->  203.0.113.10
```

A resolução reversa escreve o endereço ao contrário em um ramo reservado: `in-addr.arpa` em IPv4, `ip6.arpa` em IPv6.

```bash
# MX : servidores de e-mail do domínio
dig +noall +answer example.com MX

# TXT : textos publicados pelo domínio
dig +noall +answer example.com TXT

# NS : servidores com autoridade
dig +noall +answer example.com NS

# -x : resolução reversa de um endereço (aqui um resolvedor público)
dig +noall +answer -x 1.1.1.1
```

Trecho das saídas obtidas em 28/12/2026:

```text
example.com.             300     IN   MX    0 .
example.com.             300     IN   TXT   "v=spf1 -all"
example.com.             76554   IN   NS    hera.ns.cloudflare.com.
1.1.1.1.in-addr.arpa.    913     IN   PTR   one.one.one.one.
```

O `MX` reduzido a `.` declara que o domínio não recebe nenhum e-mail ([RFC 7505](https://www.rfc-editor.org/rfc/rfc7505)).

## TTL

O **TTL** (*Time To Live*, tempo de vida) é o número de segundos durante os quais um resolvedor pode guardar a resposta na memória: o **cache**. Ele evita refazer todo o caminho a cada vez.

```text
t = 0 s      pergunta -> servidor com autoridade: "203.0.113.10, TTL 300"
t = 100 s    pergunta -> cache: mesma resposta, TTL restante 200
t = 200 s    o endereço muda no dono do domínio
t = 250 s    pergunta -> cache: ainda o endereço antigo
t = 300 s    a entrada expira; a pergunta seguinte obtém o novo
```

| TTL | Vantagem | Desvantagem |
|---|---|---|
| Curto (alguns minutos) | Uma mudança aparece depressa | Mais perguntas, portanto mais carga |
| Longo (um dia) | Menos tráfego, respostas rápidas | Uma mudança demora a aparecer |

Antes de mudar um servidor de lugar, reduz-se o TTL, espera-se o TTL antigo e depois muda-se o endereço.

O cache tem vários níveis: resolvedor recursivo, sistema, às vezes o próprio programa (um navegador). No Linux com `systemd-resolved` (um serviço de resolução fornecido por algumas distribuições), o comando [`resolvectl flush-caches`](https://man7.org/linux/man-pages/man1/resolvectl.1.html) esvazia o cache local (**não executado de novo**).

## Cache negativo

A falta de resposta também fica guardada ([RFC 2308](https://www.rfc-editor.org/rfc/rfc2308)).

| Caso | Significado |
|---|---|
| `NXDOMAIN` | O nome não existe |
| `NOERROR` sem resposta (*NODATA*) | O nome existe, mas não para esse tipo |

A duração é o menor de dois valores da ficha `SOA` da zona: seu TTL e seu último campo.

```bash
# +authority : exibe a seção "autoridade", onde está a ficha SOA
dig +noall +authority naoexiste.example.com A
```

Saída obtida em 28/12/2026 (cortada aqui em duas linhas entre parênteses):

```text
example.com. 1800 IN SOA elliott.ns.cloudflare.com. dns.cloudflare.com. (
    2422151317 10000 2400 604800 1800 )
```

| Campo da ficha | Valor | Significado |
|---|---|---|
| Servidor principal | `elliott.ns.cloudflare.com.` | A referência da zona |
| Contato | `dns.cloudflare.com.` | Um endereço de e-mail, com o primeiro ponto no lugar do `@` |
| Número de série | `2422151317` | Muda a cada modificação da zona |
| Três prazos | `10000 2400 604800` | Cópia para os servidores secundários: releitura, nova tentativa, expiração |
| Último campo | `1800` | Limita a duração do cache negativo |

Aqui a resposta "não existe" pode ser guardada por 1800 segundos, ou seja, 30 minutos. Um nome pedido **antes** de ser criado fica portanto inalcançável por um tempo.

## DNS criptografado

Uma pergunta DNS clássica circula em texto puro: qualquer um que veja o tráfego passar lê os nomes pedidos.

| Variante | Transporte | Porta | Referência |
|---|---|---|---|
| DNS clássico | UDP ou TCP, em texto puro | 53 | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| **DoT** (*DNS over TLS*) | TCP, criptografado por TLS | 853 | [RFC 7858](https://www.rfc-editor.org/rfc/rfc7858) |
| **DoH** (*DNS over HTTPS*) | No protocolo criptografado da web | 443 | [RFC 8484](https://www.rfc-editor.org/rfc/rfc8484) |
| **DoQ** (*DNS over QUIC*) | [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) | 853 (UDP) | [RFC 9250](https://www.rfc-editor.org/rfc/rfc9250) |

**TLS** (*Transport Layer Security*) é o protocolo de criptografia que também protege as páginas `https` ([princípios da criptografia](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)).

| O que a criptografia protege | O que ela não faz |
|---|---|
| A leitura e a alteração entre o computador e o resolvedor | Esconder os nomes do próprio resolvedor |
| | Provar que os dados vêm mesmo do dono do domínio: esse é o papel do **DNSSEC** ([RFC 4033](https://www.rfc-editor.org/rfc/rfc4033)), que assina os registros |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Achar que uma mudança de DNS é imediata | Os caches guardam o valor antigo até o fim do TTL | Reduzir o TTL com antecedência |
| Testar um nome antes de tê-lo criado | A resposta negativa fica em cache | Criar e depois consultar; se preciso, perguntar ao servidor com autoridade (`dig @servidor`) |
| Adicionar um `CNAME` ao lado de um `MX` ou de um `A` | Um apelido não tem mais nada | Usar um `A` / `AAAA` |
| Colocar um segredo em um `TXT` | Ele é público | Não escrever nada confidencial nele |
| Confundir criptografia com autenticidade | DoT e DoH não assinam os dados | Verificar também o certificado do site |

## Boas práticas

- Publicar `A` e `AAAA` quando o servidor responde de fato em IPv4 e em IPv6.
- Escolher o TTL conforme a frequência das mudanças previstas.
- Verificar uma alteração no servidor com autoridade e depois em um resolvedor.

## O que reter

| A reter | Detalhe |
|---|---|
| Registro | Nome, duração, tipo, valor |
| Tipos comuns | A, AAAA, CNAME, MX, TXT, NS, PTR |
| TTL | Duração máxima em cache, em segundos |
| Cache negativo | A inexistência também fica guardada |
| Criptografia | DoT, DoH, DoQ protegem o trajeto até o resolvedor |
