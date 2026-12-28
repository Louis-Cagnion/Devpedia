---
order: 5
---

# APIs: authentication, pagination and retries

A real API must know who is calling it, split its large lists and survive cuts: the network loses responses and servers are sometimes overwhelmed. The shape of [REST resources](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi) is assumed known.

## Key, Basic, token

**Authentication** proves who is calling; [authorization](/?c=securite&s=fondamentaux&p=authentification-vs-autorisation) decides what they are allowed to do.

| Means | What is sent | Remark |
|---|---|---|
| **API key** | A long secret string, in a header chosen by the API (`X-Api-Key`, for example) | Identifies a program |
| **Basic** ([RFC 7617](https://www.rfc-editor.org/rfc/rfc7617)) | `Authorization: Basic` followed by the name and password encoded in base64 (an encoding, not encryption) | [Detail](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest) |
| **Bearer token** ([RFC 6750](https://www.rfc-editor.org/rfc/rfc6750)) | `Authorization: Bearer <token>`: whoever holds the token is accepted | Often temporary: [JWT](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens), [OAuth 2.0](/?c=securite&s=delegation-et-federation-didentite&p=oauth2-et-openid-connect) |

All three only hold under [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats). A request without valid proof receives `401` with the `WWW-Authenticate` header. The rules of conduct are in [API security](/?c=securite&s=cybersecurite&p=securite-api-web).

## The sample server

`api_orders.py` requires a token, paginates, fails twice on `/unstable` and answers too slowly to some orders.

```python
import hmac
import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

TOKEN = "demo-token"                              # example value, never in production
orders = [{"id": n, "item": f"book {n}"} for n in range(1, 6)]
processed = {}                                    # idempotency key: response given
failures = [503, 503]                             # two failures before answering


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def send(self, status, data, extra=()):
        body = json.dumps(data).encode()
        self.send_response(status)
        for name, value in extra:
            self.send_header(name, value)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def authorized(self):                         # checks "Authorization: Bearer ..."
        received = self.headers.get("Authorization", "").encode()
        if hmac.compare_digest(received, f"Bearer {TOKEN}".encode()):   # constant time
            return True
        self.send(401, {"error": "token missing or wrong"}, [("WWW-Authenticate", "Bearer")])
        return False

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/unstable" and failures:
            self.send(failures.pop(), {"error": "busy"}, [("Retry-After", "1")])
        elif url.path == "/unstable":
            self.send(200, {"state": "recovered"})
        elif self.authorized():                   # everything else requires the token
            params = parse_qs(url.query)
            after = int(params.get("after", ["0"])[0])         # last id already received
            page = [o for o in orders if o["id"] > after][:2]       # 2 per page
            link = []
            if page and page[-1]["id"] < orders[-1]["id"]:     # some remain
                link = [("Link", f'</orders?after={page[-1]["id"]}>; rel="next"')]
            self.send(200, page, link)

    def do_POST(self):
        size = int(self.headers.get("Content-Length", 0))
        payload = json.loads(self.rfile.read(size))
        if not self.authorized():
            return
        key = self.headers.get("Idempotency-Key")
        if key in processed:                      # same request: same response
            self.send(201, processed[key])
            return
        order = {"id": len(orders) + 1, "item": payload["item"]}
        orders.append(order)                      # the effect happens here
        if key:
            processed[key] = order
        if payload["item"] == "slow":
            time.sleep(2)                         # response too late for the client
        try:
            self.send(201, order)
        except BrokenPipeError:                   # the client already left
            pass


ThreadingHTTPServer(("127.0.0.1", 8485), Api).serve_forever()
```

`hmac.compare_digest` compares in a time that does not depend on the first wrong character, which prevents [guessing a secret by timing](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest#comparing-secrets-in-constant-time).

## Pagination

**Pagination** returns a long list in pages.

| Method | Request | Limit |
|---|---|---|
| By **offset** | `?start=20&count=10` | An insertion at the beginning shifts everything: duplicates or omissions |
| By **cursor** | `?after=20`: "after item 20" | No direct jump to page 50 |

The next page can be announced in the `Link` header ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)):

```text
Link: </orders?after=2>; rel="next"
```

`rel="next"` says the address is the next page; the client follows it without building it, and stops when the header disappears.

## Timeouts and retries

Without a **timeout**, a call can stay blocked indefinitely. After a **transient** failure, retrying helps; retrying immediately and endlessly worsens the outage.

| Failure | Retry? |
|---|---|
| `400`, `401`, `403`, `404` | No: the same request will fail |
| `429`, `503` | Yes, after the delay of [`Retry-After`](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle#retry-after-come-back-later) if given |
| `502`, `504` | Yes, with caution |
| No response | Only if the operation is idempotent or protected |

**Exponential backoff** doubles the wait at each try; **jitter** adds a share of randomness so that clients that failed together do not come back together.

```text
 try 1 --fail--> 0.5 s --try 2 --fail--> 1 s --try 3 --fail--> 2 s --try 4
```

## Idempotency

When the response is lost, the client does not know whether the order was created.

```text
 client                                    server
   |-- POST /orders ---------------------->|  creates order 6
   |          (response too late)          |
   |-- POST /orders, same key ------------>|  known key: returns order 6
   |<------------------ 201 order 6 -------|  no second order
```

The remedy: the client creates a unique **idempotency key** per intention, and repeats it at each try; the server keeps the response under that key. The `Idempotency-Key` header is widely cited but remains an [IETF draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/) (the body that publishes RFCs), not a standard: read the documentation of the target API.

## The client that does all this

`robust_client.py`:

```python
import json
import random
import time
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:8485"
AUTH = {"Authorization": "Bearer demo-token"}


def call(path, headers=None, body=None, attempts=4):
    """Calls the API and retries transient failures."""
    for attempt in range(1, attempts + 1):
        request = urllib.request.Request(BASE + path, data=body, headers=headers or {})
        wait = 0.5 * 2 ** (attempt - 1)           # backoff: 0.5 then 1 then 2 seconds
        try:
            with urllib.request.urlopen(request, timeout=1) as response:  # 1 s at most
                return response.headers, json.load(response)
        except urllib.error.HTTPError as error:   # the server answered with an error
            if error.code not in (429, 502, 503, 504) or attempt == attempts:
                raise                             # retrying would change nothing
            wait = float(error.headers.get("Retry-After", wait))     # in seconds
            cause = f"status {error.code}"
        except (TimeoutError, urllib.error.URLError):   # no response in time
            if attempt == attempts:
                raise
            cause = "no response"
        wait += random.uniform(0, 0.2)            # jitter: staggers the clients
        print(f"  attempt {attempt}: {cause}, retrying")
        time.sleep(wait)


print("1. retries")
print(" ", call("/unstable")[1])

print("2. pagination")
path = "/orders"
while path:                                       # follows the rel="next" links
    headers, page = call(path, AUTH)
    print(" ", [order["id"] for order in page])
    link = headers.get("Link")
    path = link.split(">")[0].lstrip("<") if link else None      # a single link here

print("3. idempotency")
headers = AUTH | {"Idempotency-Key": str(uuid.uuid4())}   # one key per wanted order
print(" ", call("/orders", headers, b'{"item": "slow"}')[1])
```

Run against the server (`python3 api_orders.py`, then `python3 robust_client.py`), it displays:

```text
1. retries
  attempt 1: status 503, retrying
  attempt 2: status 503, retrying
  {'state': 'recovered'}
2. pagination
  [1, 2]
  [3, 4]
  [5]
3. idempotency
  attempt 1: no response, retrying
  {'id': 6, 'item': 'slow'}
```

Order 6 exists only once: the last page of the list ends with it.

```bash
# -H: adds the token header; after=4: the orders following the 4th
curl -s -H 'Authorization: Bearer demo-token' \
    'http://127.0.0.1:8485/orders?after=4'
```

```text
[{"id": 5, "item": "book 5"}, {"id": 6, "item": "slow"}]
```

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| No timeout | The program freezes | A timeout on every call |
| Retrying a `POST` without a key | Duplicates: two payments | Idempotency key, or do not retry |
| Retrying in a tight loop | The already overwhelmed server collapses | Backoff, jitter, bounded number of attempts |
| Secret in the address (`?key=...`) | It ends up in the [logs](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web#access-and-error-logs) | In a header |
| Two requests with the same key handled at once | Both pass the check before recording (the case of the sample server) | Uniqueness constraint in the database, `409` answer to the second |
| Same key, different body | The old response would be returned | Refuse (`422` in the draft) |

## Best practices

- Give tokens a limited lifetime and only the strictly useful rights.
- [Rate limit](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#rate-limiting) on the server side and announce `Retry-After`.
- Keep idempotency keys at least as long as clients retry.

## Key Takeaways

| To remember | Detail |
|---|---|
| Identity | Key, Basic or token, always under HTTPS |
| Pagination | Cursor and `Link: rel="next"` |
| Retries | Only transient failures, with backoff and jitter |
| Idempotency | One key per intention, response remembered |
