---
order: 9
---

# SSE and WebSocket

In ordinary [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses), the server only speaks when asked. Two techniques let you receive news live: **SSE** (*Server-Sent Events*) and **WebSocket**.

## Polling in a loop

The client asks again at a fixed interval (*polling*). It is simple and enough when a delay of a few tens of seconds is acceptable; otherwise, most requests bring nothing back. **Long polling** keeps the request open until there is news, then the client sends another.

```text
 polling      ?  no    ?  no    ?  yes
 long polling ?.............yes  ?...........
 SSE          ?....news........news........news
 WebSocket    <==== both directions, at any time ====>
```

## SSE

SSE is an HTTP response that **does not end**: the server adds events to it over time. The format is defined by the [HTML standard](https://html.spec.whatwg.org/multipage/server-sent-events.html), of type `text/event-stream`, always UTF-8.

| Line | Meaning |
|---|---|
| `data: text` | The content of the event |
| `event: name` | Its kind |
| `id: 7` | Its number, remembered by the client |
| `retry: 1000` | Delay before reconnecting, in milliseconds |
| `: text` | Ignored comment, useful to keep the connection alive |
| Empty line | End of the event |

`sse_server.py` sends two events, then deliberately closes the response to provoke a reconnection:

```python
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

news = ["order received", "package prepared", "package shipped", "package delivered"]


class Stream(BaseHTTPRequestHandler):
    def do_GET(self):
        last = int(self.headers.get("Last-Event-ID", 0))        # where to resume
        if last >= len(news):                                   # nothing left to say
            self.send_response(204)                             # "don't come back"
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")   # the stream type
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(b"retry: 1000\n\n")                    # reconnection: 1,000 ms
        for number in range(last + 1, min(last + 2, len(news)) + 1):
            block = f"id: {number}\nevent: tracking\ndata: {news[number - 1]}\n\n"
            self.wfile.write(block.encode())                    # empty line: end
            self.wfile.flush()                                  # send without waiting
            time.sleep(0.3)
        # the response closes here: a cut provoked for the test


ThreadingHTTPServer(("127.0.0.1", 8488), Stream).serve_forever()
```

```bash
curl -sN -i http://127.0.0.1:8488/tracking   # -N: display on arrival, without buffering
```

```text
HTTP/1.0 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache

retry: 1000

id: 1
event: tracking
data: order received

id: 2
event: tracking
data: package prepared
```

(The `Server` and `Date` lines are omitted.)

## Reconnection

The browser provides the `EventSource` object, which reads the stream and **reconnects by itself** by sending the `Last-Event-ID` header.

```javascript
const source = new EventSource("/tracking");          // opens the stream
source.addEventListener("tracking", (event) => {      // events named "tracking"
  console.log(event.lastEventId, event.data);         // number and content
});
source.onerror = () => console.log("state", source.readyState);   // 0: reconnecting
```

For the server to stop these reconnections, it answers `204`. `sse_client.py` redoes this work by hand, to see it:

```python
import time
import urllib.request

URL = "http://127.0.0.1:8488/tracking"
last, delay = None, 3.0                          # what EventSource remembers

while True:
    headers = {"Accept": "text/event-stream"}
    if last:
        headers["Last-Event-ID"] = last          # "I was there"
    request = urllib.request.Request(URL, headers=headers)
    with urllib.request.urlopen(request, timeout=5) as stream:
        if stream.status == 204:                 # the server asks to stop
            break
        for line in stream:                      # reads as it arrives
            field, _, value = line.decode().rstrip("\n").partition(": ")
            if field == "id":
                last = value
            elif field == "retry":
                delay = int(value) / 1000        # milliseconds to seconds
            elif field == "data":
                print(f"event {last}: {value}")
    print(f"connection closed, resuming in {delay} s")
    time.sleep(delay)
print("done")
```

```text
event 1: order received
event 2: package prepared
connection closed, resuming in 1.0 s
event 3: package shipped
event 4: package delivered
connection closed, resuming in 1.0 s
done
```

Without `id` and without resuming on the server side, events emitted during the cut are lost.

## WebSocket

WebSocket ([RFC 6455](https://www.rfc-editor.org/rfc/rfc6455)) starts from an HTTP request then changes protocol: the connection becomes a two-way channel. How it works, Socket.IO and a game example are in [WebSocket and real time](/?c=infrastructure-devops&s=infrastructure&p=websocket-et-temps-reel). Two points specific to the network:

| Point | Detail |
|---|---|
| Proof of understanding | The server returns `Sec-WebSocket-Accept`, computed from the key sent by the client: it is **not** authentication |
| Masking | Frames sent by the client are masked, to protect poorly designed intermediaries |

The computation can be checked with the RFC's example:

```python
import base64                                                # text encoding
import hashlib                                               # fingerprints

key = b"dGhlIHNhbXBsZSBub25jZQ=="                            # client's Sec-WebSocket-Key
constant = b"258EAFA5-E914-47DA-95CA-C5AB0DC85B11"           # fixed by RFC 6455
digest = hashlib.sha1(key + constant).digest()               # SHA-1 of both joined
print(base64.b64encode(digest).decode())                     # s3pPLMBiTxaQ9kYGzzhZRbK+xOo=
```

## Choosing

| | SSE | WebSocket |
|---|---|---|
| Direction | Server to client | Both |
| Protocol | Ordinary HTTP | Own protocol after an HTTP request |
| Content | Text | Text or binary |
| Reconnection | Built into the browser | To be written |
| Typical case | Tracking, notifications, a response displayed as it flows | Messaging, game, multi-user editing |

To send data with SSE, the client makes ordinary requests alongside. Choose WebSocket when both sides talk often. For server-to-server exchange, see [webhooks](/?c=reseau&s=web-et-api-reseau&p=webhooks).

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| A [reverse proxy](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit) that buffers the response (keeps it in memory before passing it on) | Events arrive in batches or very late | Disable buffering on this route |
| Connection silent for a long time | An intermediary cuts it | A regular `:` comment (the standard suggests about 15 s) |
| One stream per tab in HTTP/1.1 | The browser's connection limit is exhausted | HTTP/2, or share one stream |
| `EventSource` with a token in a header | It does not allow adding one | [Cookie](/?c=securite&s=sessions-et-tokens&p=sessions-et-cookies), or `fetch` (the browser's HTTP call function) reading the stream |
| Forgetting missed messages | Reconnection alone does not replay them | Number them and keep a history |

## Best practices

- Start with the simplest thing that meets the need: polling, then SSE, then WebSocket.
- Authenticate on opening and re-check rights on each message.
- Plan reconnection with backoff and jitter, as for [any retry](/?c=reseau&s=web-et-api-reseau&p=api-authentification-et-robustesse#timeouts-and-retries).

## Key Takeaways

| To remember | Detail |
|---|---|
| SSE | HTTP stream from server to client, reconnection and `Last-Event-ID` |
| WebSocket | Two-way channel after an HTTP request |
| Stopping SSE | Answer `204` |
| Choice | According to who must speak, and how often |
