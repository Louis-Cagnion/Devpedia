---
order: 2
---

# HTTP versions

HTTP has changed shape several times without changing meaning: methods, codes and headers are the same ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)). What changes is the way they are **carried**. [Requests and responses](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) are assumed known.

## HTTP/1.0 and 1.1

Messages are text, sent over a [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) connection. [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) describes HTTP/1.1.

| Point | HTTP/1.0 | HTTP/1.1 |
|---|---|---|
| Connection | One per request, unless explicitly asked | **Persistent** by default: it serves several requests |
| `Host` header | Optional | Mandatory: a server may host several sites |
| Body of unknown size | Closing the connection | Sending in **chunks** (*chunked*), each preceded by its size |

A persistent connection avoids redoing the [three-exchange opening](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#three-exchanges) for each file. But responses arrive **in the order of the requests**: a slow response blocks the following ones. This is **head-of-line blocking**.

## HTTP/2

[RFC 9113](https://www.rfc-editor.org/rfc/rfc9113) keeps TCP and replaces text with binary **frames** (small labeled blocks).

```text
 HTTP/1.1, one connection         HTTP/2, one connection
 request A  -------->             [A][B][C]  --------->   three mixed "streams"
            <-------- response A             <---------   [B][A][B][C][A]
 request B  -------->
            <-------- response B
```

| Contribution | Definition |
|---|---|
| **Multiplexing** | Several simultaneous exchanges, each in its numbered **stream** |
| **HPACK** ([RFC 7541](https://www.rfc-editor.org/rfc/rfc7541)) | Compression of headers repeated from one request to another |
| Per-stream flow control | A stream whose reader does not absorb it stops being fed, without taking up the whole connection |
| *Server push* | The server sends a resource before it is requested (the client can disable it); the major browsers have since abandoned it ([Chrome](https://developer.chrome.com/blog/removing-push), [Firefox](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/132)) |

HTTP/2 removes blocking between responses, but not TCP's: a lost packet delays **all** streams ([see QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic#independent-streams)).

## HTTP/3 over QUIC

**HTTP/3** ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114)) carries the same HTTP over [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic), itself carried by [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#a-udp-datagram). Headers are compressed with **QPACK** ([RFC 9204](https://www.rfc-editor.org/rfc/rfc9204)), a variant of HPACK suited to streams arriving out of order.

| | HTTP/1.1 | HTTP/2 | HTTP/3 |
|---|---|---|---|
| Format | Text | Binary | Binary |
| Transport | TCP | TCP | QUIC (over UDP) |
| Simultaneous exchanges per connection | No | Yes | Yes |
| A loss blocks | The connection | The whole connection | Only the affected stream |
| Encryption | Optional | TLS in practice, clear `h2c` possible | Always |

## Version negotiation

Client and server must agree.

| Case | Mechanism |
|---|---|
| HTTP/2 or 1.1 over HTTPS | **ALPN** ([RFC 7301](https://www.rfc-editor.org/rfc/rfc7301)): during the [TLS handshake](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), the client offers `h2` and `http/1.1`, the server chooses |
| Moving to HTTP/3 | The server announces it with the `Alt-Svc: h3=":443"` header; the client then tries over QUIC |
| UDP port filtered | The client falls back to HTTP/2 or 1.1 |

### Seeing the negotiation

A [Node.js](/?c=langages&s=javascript&p=javascript) test server (a program that runs JavaScript outside the browser), to be saved as `versions_server.js`, accepts both versions. It needs a certificate: the files `server.key`, `server.pem` and `ca.pem` are built [in the next chapter](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats#building-a-test-chain).

```javascript
const http2 = require("node:http2");                  // HTTP/2, with HTTP/1.1 fallback
const fs = require("node:fs");                        // file reading

const options = {
  key: fs.readFileSync("server.key"),                 // private key
  cert: fs.readFileSync("server.pem"),                // certificate
  allowHTTP1: true,                                   // also accept HTTP/1.1
};

const server = http2.createSecureServer(options, (request, response) => {
  response.setHeader("content-type", "text/plain");   // response header
  response.end(`you speak HTTP/${request.httpVersion}\n`);    // version used
});

server.listen(8482, "127.0.0.1");                     // this machine, port 8482
```

```bash
node versions_server.js &    # &: the server runs in the background
# --cacert: trusts the test authority; -v: displays the dialogue
curl -sv --cacert ca.pem --resolve www.example.test:8482:127.0.0.1 \
    --http1.1 https://www.example.test:8482/
curl -sv --cacert ca.pem --resolve www.example.test:8482:127.0.0.1 \
    --http2 https://www.example.test:8482/
```

Useful lines of the two outputs:

```text
* ALPN: curl offers http/1.1
* ALPN: server accepted http/1.1
> GET / HTTP/1.1
< HTTP/1.1 200 OK
you speak HTTP/1.1

* ALPN: curl offers h2,http/1.1
* ALPN: server accepted h2
> GET / HTTP/2
< HTTP/2 200
you speak HTTP/2.0
```

### Counting connections

Three addresses requested in parallel (`-Z`); `%{num_connects}` displays the number of connections opened for each.

```bash
# {a,b,c}: curl builds three addresses; -o /dev/null: discard the body
curl -s -Z --http1.1 --cacert ca.pem --resolve www.example.test:8482:127.0.0.1 \
    -o /dev/null -w '%{url_effective}: %{num_connects}\n' \
    'https://www.example.test:8482/{a,b,c}'
# the same command over HTTP/2
curl -s -Z --http2 --cacert ca.pem --resolve www.example.test:8482:127.0.0.1 \
    -o /dev/null -w '%{url_effective}: %{num_connects}\n' \
    'https://www.example.test:8482/{a,b,c}'
```

| Version | Connections opened for `a`, `b`, `c` |
|---|---|
| HTTP/1.1 | 1, 1, 1: one connection per simultaneous request |
| HTTP/2 | 1, 0, 0: all three share the same one |

HTTP/3 is not tried here: the `curl` used (8.5.0) answers that the `--http3` option is not supported.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing an application must be rewritten for HTTP/2 | The meaning of messages does not change | Enable the version on the server or [proxy](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit) |
| Keeping HTTP/1.1 tricks (bundled files, images on several domains) | Multiplexing reduces their value, and several domains force several connections | Measure before keeping them |
| Opening only TCP 443 for HTTP/3 | QUIC goes over UDP | Also allow UDP |
| Sending `Connection: close` everywhere | Each request pays for a new opening | Reuse connections |

## Best practices

- Let the web server negotiate the version ([Caddy, nginx, Apache](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web)).
- In a program, reuse the same connection object for several requests.
- Check the version actually used (`curl -v`, browser tools) before concluding.

## Key Takeaways

| To remember | Detail |
|---|---|
| Meaning | Identical in all versions |
| HTTP/1.1 | Text, persistent connection, one response at a time |
| HTTP/2 | Binary frames, streams multiplexed over TCP |
| HTTP/3 | Over QUIC: a loss blocks only one stream |
| Choice | ALPN for `h2`, `Alt-Svc` to announce `h3` |
