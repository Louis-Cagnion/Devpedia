---
order: 1
---

# HTTP: requests, responses and headers

**HTTP** is a protocol (a set of exchange rules) of questions and answers: a **client** sends a **request**, a **server** sends back a **response**. This chapter opens up both messages byte by byte; the [first overview](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) is assumed read. The official definition is [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (an *RFC* is a document describing an Internet standard).

## Anatomy of an exchange

To see real messages, two small [Python](/?c=langages&s=python&p=python) programs run on the same machine, at the address `127.0.0.1` (which always means "myself"). The server, in `http_server.py`, with the [`http.server`](https://docs.python.org/3/library/http.server.html) module:

```python
from http.server import BaseHTTPRequestHandler, HTTPServer


class Page(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"          # answers in HTTP/1.1 (1.0 by default)

    def do_GET(self):                      # called for each GET request
        body = "Hello\n".encode()          # the body, turned into bytes
        self.send_response(200)            # status line, plus Server and Date
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))   # size in bytes
        self.end_headers()                 # the empty line closing the headers
        self.wfile.write(body)             # the body


HTTPServer(("127.0.0.1", 8481), Page).serve_forever()   # this machine, port 8481
```

The client, in `raw_client.py`, writes the request by hand with a [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#the-socket) (a program's network plug):

```python
import socket

lines = [
    "GET /hello HTTP/1.1",                # request line
    "Host: www.example.test",             # mandatory in HTTP/1.1
    "Connection: close",                  # "close after the response"
    "",                                   # empty line: end of headers
    "",
]
request = "\r\n".join(lines).encode()     # each line ends with CR LF

with socket.create_connection(("127.0.0.1", 8481), timeout=5) as connection:
    connection.sendall(request)           # send the text as is
    response = b""                        # accumulate the received bytes
    while chunk := connection.recv(4096):     # empty: the server closed
        response += chunk

print(repr(request))                      # repr: shows \r and \n
print(response.decode())                  # the response, in clear
```

Run `python3 http_server.py`, then `python3 raw_client.py` in a second terminal. The output (the date and Python version vary):

```text
b'GET /hello HTTP/1.1\r\nHost: www.example.test\r\nConnection: close\r\n\r\n'
HTTP/1.1 200 OK
Server: BaseHTTP/0.6 Python/3.12.3
Date: Mon, 28 Dec 2026 09:41:42 GMT
Content-Type: text/plain; charset=utf-8
Content-Length: 6

Hello
```

`CR LF` (written `\r\n`) are the two characters "carriage return" and "line feed" that end each line in HTTP/1.1 ([RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)).

| Part of the request | Example | Role |
|---|---|---|
| Method | `GET` | What you want to do |
| Target | `/hello` | The resource aimed at |
| Version | `HTTP/1.1` | The form of the message |
| Headers | `Host: www.example.test` | Information about the request |
| Empty line | | End of headers |
| Body (optional) | data sent | Absent from an ordinary `GET` |

The response has the same shape, with a **status line** (`HTTP/1.1 200 OK`) instead of the request line.

## Methods: safe, idempotent

Two properties say what you are allowed to do without risk ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110), section 9.2):

- **Safe**: the method only asks to read; the client expects no change on the server.
- **Idempotent**: sending the same request several times aims at the same effect as sending it once.

| Method | Use | Safe | Idempotent |
|---|---|---|---|
| `GET` | Read a resource | Yes | Yes |
| `HEAD` | Like `GET`, without the body | Yes | Yes |
| `OPTIONS` | Ask what is permitted | Yes | Yes |
| `POST` | Submit data (create, trigger) | No | No |
| `PUT` | Replace the resource at this address | No | Yes |
| `PATCH` | Modify a part ([RFC 5789](https://www.rfc-editor.org/rfc/rfc5789)) | No | No |
| `DELETE` | Delete | No | Yes |

This decides what a program may **replay** after a cut: a `PUT` without fear, a `POST` only with a protection ([see retries](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse)).

The test server only knows `GET`:

```bash
curl -sS -i -X DELETE http://127.0.0.1:8481/hello     # -i: headers; -X: the method
```

```text
HTTP/1.1 501 Unsupported method ('DELETE')
```

`501` means the server does not know how to handle this method. [`curl`](https://curl.se) is a tool that sends requests from a terminal; `-sS` hides the progress bar but keeps the errors.

## Headers

A **header** is a line `Name: value`; the case of the name does not matter.

| Header | Meaning | Who sends it |
|---|---|---|
| `Host` | The name of the requested site, mandatory in HTTP/1.1 ([RFC 9112](https://www.rfc-editor.org/rfc/rfc9112)) | Client |
| `User-Agent` | The client software | Client |
| `Accept` | The formats the client can read | Client |
| `Authorization` | The proof of identity | Client |
| `Content-Type` | The format of the body | Both |
| `Content-Length` | The body size in bytes | Both |
| `Location` | The address to go to (redirection) or created | Server |
| `Cache-Control` | How long to keep a copy ([RFC 9111](https://www.rfc-editor.org/rfc/rfc9111)) | Both |

With `-v`, `curl` shows both sides: `>` goes out, `<` comes back.

```bash
# --resolve: "www.example.test, port 8481" points to 127.0.0.1, for this call only
curl -v --resolve www.example.test:8481:127.0.0.1 http://www.example.test:8481/hello
```

```text
> GET /hello HTTP/1.1
> Host: www.example.test:8481
> User-Agent: curl/8.5.0
> Accept: */*
>
< HTTP/1.1 200 OK
< Content-Type: text/plain; charset=utf-8
< Content-Length: 6
```

(Excerpt: the `Server` and `Date` lines are omitted.) `*/*` means "all formats".

## Status codes

The first digit gives the family.

| Family | Meaning |
|---|---|
| `1xx` | Provisional information |
| `2xx` | Success |
| `3xx` | You must go elsewhere, or the client's copy is still good |
| `4xx` | The request is the problem |
| `5xx` | The server failed |

The detail of each code, of `Location` and `Retry-After` is in [status codes and control headers](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle).

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Modifying data with `GET` | A tool may replay it on its own | `GET` reads, the other methods act |
| Believing a message is complete at the first `recv` | [TCP does not keep boundaries](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#message-boundaries) | Read according to `Content-Length`, or use a library |
| Forgetting the empty line after the headers | The server waits for more | End with `\r\n\r\n` |
| Announcing a `Content-Length` in characters | Size is counted in **bytes** | Measure after encoding |
| Trusting a received header | The client writes what it wants | Check it before using it |

## Best practices

- Choose the method by its effect, not by convenience.
- Always send a `Content-Type` with a body.
- Go through an HTTP library; keep hand-written requests for learning and diagnosis.

## Key Takeaways

| To remember | Detail |
|---|---|
| Request | Method, target, version, headers, empty line, optional body |
| Response | Status line, headers, empty line, body |
| Safe | Only asks to read |
| Idempotent | Repetition aims at the same effect |
| Tool | `curl -v` to see both directions |
