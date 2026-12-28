---
order: 8
---

# Webhooks

A **webhook** reverses the roles: instead of querying a service in a loop to know whether something happened, you give it an address, and it calls you with an [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) request when the event occurs.

## The server calls

```text
 polling in a loop                     webhook
 you ----> "paid?" ----> no            you                     payment service
 you ----> "paid?" ----> no              |   (you registered your address)
 you ----> "paid?" ----> yes             |<---- POST "order paid" -----------|
                                         |----- 204 "received" ------------->|
```

| | Polling | Webhook |
|---|---|---|
| Who initiates | You | The service |
| Delay before knowing | Up to one interval | As soon as sent |
| Useless requests | Many | None |
| Requirement | Outbound access | An address reachable from the service |

## Receiving

A receiver does four things, in this order.

| Step | Why |
|---|---|
| 1. Verify the **signature** | Anyone can call a public address |
| 2. Spot a duplicate by the event identifier | The same event may arrive several times |
| 3. Record the work | Not to lose it |
| 4. Answer `2xx` quickly | Otherwise the service believes it failed and starts again |

The signature is an **HMAC** (a secret-key computation) of the body: the principle, safe comparisons and replay are in [webhook security](/?c=securite&s=cybersecurite&p=securite-des-webhooks).

`receiver.py`:

```python
import hashlib
import hmac
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

SECRET = b"demo-secret"                         # shared with the sender
seen = set()                                    # identifiers of events already handled


class Receiver(BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        expected = hmac.new(SECRET, body, hashlib.sha256).hexdigest()
        received = self.headers.get("X-Signature", "")
        if not hmac.compare_digest(received.encode(), expected.encode()):
            self.reply(401)                     # wrong signature: nothing is handled
            return
        event = json.loads(body)                # read AFTER verification
        if event["id"] in seen:                 # already received: acknowledge, no redo
            print("duplicate ignored:", event["id"], flush=True)
        else:
            seen.add(event["id"])
            print("handled:", event["id"], event["type"], flush=True)
        self.reply(204)                         # "received"

    def reply(self, status):
        self.send_response(status)
        self.end_headers()

    def log_message(self, *args):               # turns off the default log
        pass


HTTPServer(("127.0.0.1", 8487), Receiver).serve_forever()
```

## Redeliveries and duplicates

If the answer does not come back, the sender does not know whether the event arrived: it sends it again. The number of tries and their spacing depend on each service, to be read in its documentation.

```text
 sender                                  receiver
   |---- evt-1 -------------------------->|  handled
   |         (answer lost)                |
   |---- evt-1 (redelivery) ------------->|  duplicate: ignored, "204" anyway
```

Arrival order is not guaranteed either: a redelivered event may come after a more recent one.

`sender.py`, which plays the service:

```python
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request

URL = "http://127.0.0.1:8487/webhooks/orders"


def deliver(event, secret=b"demo-secret", attempts=3):
    """Sends the event; retries as long as no 2xx is received."""
    body = json.dumps(event).encode()
    signature = hmac.new(secret, body, hashlib.sha256).hexdigest()
    headers = {"Content-Type": "application/json", "X-Signature": signature}
    for attempt in range(1, attempts + 1):
        request = urllib.request.Request(URL, data=body, headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=2) as response:
                print(f"  {event['id']} attempt {attempt}: {response.status}")
                return
        except urllib.error.HTTPError as error:        # 4xx or 5xx response
            print(f"  {event['id']} attempt {attempt}: {error.code}")
        except urllib.error.URLError:                  # receiver unreachable
            print(f"  {event['id']} attempt {attempt}: unreachable")
        time.sleep(attempt)                            # waits 1 s, then 2 s


payment = {"id": "evt-1", "type": "order.paid"}
deliver(payment)                                       # first delivery
deliver(payment)                                       # the same, redelivered
deliver({"id": "evt-2", "type": "order.paid"}, secret=b"wrong", attempts=1)
```

With `receiver.py` running, `python3 sender.py` displays:

```text
  evt-1 attempt 1: 204
  evt-1 attempt 1: 204
  evt-2 attempt 1: 401
```

and the receiver:

```text
handled: evt-1 order.paid
duplicate ignored: evt-1
```

`evt-2`, signed with a wrong secret, is refused without being handled. With the receiver stopped, the sender displays `unreachable` and tries three times.

## Testing without a public address

An outside service cannot reach `127.0.0.1`, nor a machine behind a [router that translates addresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). During development, simulating the sender as above is enough for the logic; for a real test, deploy to a server reachable over HTTPS.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Not verifying the signature | Fake events | Verify it before reading the body |
| Signing or verifying a rewritten JSON | One space of difference changes the HMAC | Compute on the **bytes received** |
| Processing for long before answering | Cascading redeliveries | Answer, then process in the background |
| Keeping seen identifiers in memory only | Lost on restart | Record them in the database, with a uniqueness constraint |
| Relying on arrival order | Not guaranteed | Ask the API for the current state when in doubt |

## Best practices

- Expose the receiver over HTTPS only.
- Log each received event with its identifier.
- Plan a catch-up (query the API) for permanently lost events.

## Key Takeaways

| To remember | Detail |
|---|---|
| Direction | The service calls you |
| Security | HMAC signature on the raw body |
| Reliability | Redeliveries: handle idempotently |
| Answer | `2xx` quickly |
