---
order: 2
---

# As versões do HTTP

O HTTP mudou de forma várias vezes sem mudar de sentido: métodos, códigos e cabeçalhos são os mesmos ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)). O que muda é o modo de **transportá-los**. As [requisições e respostas](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) são supostas conhecidas.

## HTTP/1.0 e 1.1

As mensagens são texto, enviado em uma conexão [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp). A [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) descreve o HTTP/1.1.

| Ponto | HTTP/1.0 | HTTP/1.1 |
|---|---|---|
| Conexão | Uma por requisição, salvo pedido explícito | **Persistente** por padrão: serve para várias requisições |
| Cabeçalho `Host` | Opcional | Obrigatório: um servidor pode hospedar vários sites |
| Corpo de tamanho desconhecido | Fechamento da conexão | Envio **em pedaços** (*chunked*), cada um precedido do tamanho |

Uma conexão persistente evita refazer a [abertura em três trocas](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#tres-trocas) a cada arquivo. Mas as respostas chegam **na ordem dos pedidos**: uma resposta lenta bloqueia as seguintes. É o **bloqueio de cabeça de fila** (*head-of-line blocking*).

## HTTP/2

A [RFC 9113](https://www.rfc-editor.org/rfc/rfc9113) mantém o TCP e substitui o texto por **quadros** (*frames*) binários (pequenos blocos etiquetados).

```text
 HTTP/1.1, uma conexão            HTTP/2, uma conexão
 requisição A -------->           [A][B][C]  --------->   três "fluxos" misturados
            <-------- resposta A             <---------   [B][A][B][C][A]
 requisição B -------->
            <-------- resposta B
```

| Contribuição | Definição |
|---|---|
| **Multiplexação** | Várias trocas simultâneas, cada uma em seu **fluxo** (*stream*) numerado |
| **HPACK** ([RFC 7541](https://www.rfc-editor.org/rfc/rfc7541)) | Compressão dos cabeçalhos repetidos de uma requisição para outra |
| Controle de fluxo por fluxo | Um fluxo que seu leitor não absorve deixa de ser alimentado, sem ocupar toda a conexão |
| *Server push* | O servidor envia um recurso antes de ser pedido (o cliente pode desativá-lo); os principais navegadores o abandonaram desde então ([Chrome](https://developer.chrome.com/blog/removing-push), [Firefox](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/132)) |

O HTTP/2 elimina o bloqueio entre respostas, mas não o do TCP: um pacote perdido atrasa **todos** os fluxos ([veja QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic#fluxos-independentes)).

## HTTP/3 sobre QUIC

O **HTTP/3** ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114)) transporta o mesmo HTTP sobre [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic), ele próprio levado por [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#um-datagrama-udp). Os cabeçalhos são comprimidos com **QPACK** ([RFC 9204](https://www.rfc-editor.org/rfc/rfc9204)), uma variante do HPACK adaptada a fluxos que chegam fora de ordem.

| | HTTP/1.1 | HTTP/2 | HTTP/3 |
|---|---|---|---|
| Formato | Texto | Binário | Binário |
| Transporte | TCP | TCP | QUIC (sobre UDP) |
| Trocas simultâneas por conexão | Não | Sim | Sim |
| Uma perda bloqueia | A conexão | Toda a conexão | Só o fluxo atingido |
| Criptografia | Opcional | TLS na prática, `h2c` em texto puro possível | Sempre |

## Negociação da versão

Cliente e servidor precisam entrar em acordo.

| Caso | Mecanismo |
|---|---|
| HTTP/2 ou 1.1 em HTTPS | **ALPN** ([RFC 7301](https://www.rfc-editor.org/rfc/rfc7301)): durante o [handshake TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), o cliente propõe `h2` e `http/1.1`, o servidor escolhe |
| Passagem para HTTP/3 | O servidor o anuncia com o cabeçalho `Alt-Svc: h3=":443"`; o cliente tenta depois em QUIC |
| Porta UDP filtrada | O cliente recua para HTTP/2 ou 1.1 |

### Ver a negociação

Um servidor de teste [Node.js](/?c=langages&s=javascript&p=javascript) (um programa que executa JavaScript fora do navegador), a salvar como `servidor_versoes.js`, aceita as duas versões. Ele precisa de um certificado: os arquivos `servidor.key`, `servidor.pem` e `ca.pem` são fabricados [no capítulo seguinte](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats#fabricar-uma-cadeia-de-teste).

```javascript
const http2 = require("node:http2");                  // HTTP/2, com recuo para HTTP/1.1
const fs = require("node:fs");                        // leitura dos arquivos

const opcoes = {
  key: fs.readFileSync("servidor.key"),               // chave privada
  cert: fs.readFileSync("servidor.pem"),              // certificado
  allowHTTP1: true,                                   // aceita também HTTP/1.1
};

const servidor = http2.createSecureServer(opcoes, (requisicao, resposta) => {
  resposta.setHeader("content-type", "text/plain");   // cabeçalho de resposta
  resposta.end(`você fala HTTP/${requisicao.httpVersion}\n`);   // versão usada
});

servidor.listen(8482, "127.0.0.1");                   // esta máquina, porta 8482
```

```bash
node servidor_versoes.js &   # & : o servidor roda em segundo plano
# --cacert : confia na autoridade de teste ; -v : exibe o diálogo
curl -sv --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    --http1.1 https://www.exemple.test:8482/
curl -sv --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    --http2 https://www.exemple.test:8482/
```

Linhas úteis das duas saídas:

```text
* ALPN: curl offers http/1.1
* ALPN: server accepted http/1.1
> GET / HTTP/1.1
< HTTP/1.1 200 OK
você fala HTTP/1.1

* ALPN: curl offers h2,http/1.1
* ALPN: server accepted h2
> GET / HTTP/2
< HTTP/2 200
você fala HTTP/2.0
```

### Contar as conexões

Três endereços pedidos em paralelo (`-Z`); `%{num_connects}` exibe o número de conexões abertas para cada um.

```bash
# {a,b,c} : o curl monta três endereços ; -o /dev/null : descarta o corpo
curl -s -Z --http1.1 --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    -o /dev/null -w '%{url_effective} : %{num_connects}\n' \
    'https://www.exemple.test:8482/{a,b,c}'
# o mesmo comando em HTTP/2
curl -s -Z --http2 --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    -o /dev/null -w '%{url_effective} : %{num_connects}\n' \
    'https://www.exemple.test:8482/{a,b,c}'
```

| Versão | Conexões abertas para `a`, `b`, `c` |
|---|---|
| HTTP/1.1 | 1, 1, 1: uma conexão por pedido simultâneo |
| HTTP/2 | 1, 0, 0: os três compartilham a mesma |

O HTTP/3 não é testado aqui: o `curl` usado (8.5.0) responde que a opção `--http3` não é suportada.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Achar que é preciso reescrever uma aplicação para HTTP/2 | O sentido das mensagens não muda | Ativar a versão no servidor ou no [proxy](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit) |
| Manter truques do HTTP/1.1 (arquivos agrupados, imagens em vários domínios) | A multiplexação reduz o interesse deles, e vários domínios obrigam a várias conexões | Medir antes de mantê-los |
| Abrir somente TCP 443 para HTTP/3 | O QUIC passa por UDP | Autorizar também o UDP |
| Enviar `Connection: close` em tudo | Cada requisição paga uma nova abertura | Reutilizar as conexões |

## Boas práticas

- Deixar o servidor web negociar a versão ([Caddy, nginx, Apache](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web)).
- Em um programa, reutilizar o mesmo objeto de conexão para várias requisições.
- Verificar a versão realmente usada (`curl -v`, ferramentas do navegador) antes de concluir.

## O que reter

| A reter | Detalhe |
|---|---|
| Sentido | Idêntico em todas as versões |
| HTTP/1.1 | Texto, conexão persistente, uma resposta por vez |
| HTTP/2 | Quadros binários, fluxos multiplexados sobre TCP |
| HTTP/3 | Sobre QUIC: uma perda bloqueia um só fluxo |
| Escolha | ALPN para `h2`, `Alt-Svc` para anunciar `h3` |
