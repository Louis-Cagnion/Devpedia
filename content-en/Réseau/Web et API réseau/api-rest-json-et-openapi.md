---
order: 4
---

# REST APIs, JSON and OpenAPI

A **REST API** organizes its data into **resources**, each at an address, that you handle with the [HTTP methods](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses#methods-safe-idempotent). This style comes from [Roy Fielding's dissertation](https://roy.gbiv.com/pubs/dissertation/rest_arch_style.htm); the notion of resource is detailed [here](/?c=securite&s=cybersecurite&p=authentification-http-basic-et-ressource-rest#what-a-rest-resource-is). Data most often travels as [JSON](/?c=infrastructure-devops&s=infrastructure&p=json).

## Resources, verbs and codes

Example: a library. The address designates the thing (a noun), the method the action.

| Request | Effect | Success code |
|---|---|---|
| `GET /books` | Read the collection | `200` |
| `GET /books/1` | Read one item | `200` |
| `POST /books` | Create; the server chooses the number | `201`, with `Location` |
| `PUT /books/2` | Replace the whole item | `200` |
| `DELETE /books/2` | Delete | `204`, no body |

The [error codes](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle) are part of the contract: `400` for an invalid body, `404` for a missing resource.

## A sample server

`api_books.py`, with the Python standard library; data lives in memory and disappears on stop.

```python
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

books = {1: {"id": 1, "title": "Networks", "year": 2024}}        # data in memory


class Api(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def send(self, status, data=None, type_="application/json", extra=()):
        body = b"" if data is None else json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        for name, value in extra:                 # headers specific to this case
            self.send_header(name, value)
        if data is not None:
            self.send_header("Content-Type", type_)
        if status != 204:                         # 204: response with no body
            self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def error(self, status, title, detail):       # error format of RFC 9457
        problem = {"title": title, "status": status, "detail": detail}
        self.send(status, problem, "application/problem+json")

    def number(self):                             # /books/7 gives 7, otherwise None
        parts = self.path.strip("/").split("/")
        if len(parts) == 2 and parts[0] == "books" and parts[1].isdecimal():
            return int(parts[1])
        return None

    def read_book(self):                          # verified JSON body, or None
        size = int(self.headers.get("Content-Length", 0))
        try:
            book = json.loads(self.rfile.read(size))
        except ValueError:                        # text that is not JSON
            return None
        if not isinstance(book, dict) or not isinstance(book.get("title"), str):
            return None
        return {"title": book["title"], "year": book.get("year")}

    def do_GET(self):
        if self.path == "/books":                 # the collection
            self.send(200, list(books.values()))
        elif self.number() in books:              # one item
            self.send(200, books[self.number()])
        else:
            self.error(404, "Book not found", f"{self.path} does not exist")

    def do_POST(self):
        book = self.read_book()
        if self.path != "/books":
            self.error(404, "Unknown path", self.path)
        elif book is None:
            self.error(400, "Invalid body", "JSON object with a title expected")
        else:
            number = max(books, default=0) + 1    # the server chooses the number
            books[number] = {"id": number, **book}
            location = [("Location", f"/books/{number}")]
            self.send(201, books[number], extra=location)

    def do_PUT(self):
        number, book = self.number(), self.read_book()
        if number not in books:
            self.error(404, "Book not found", f"{self.path} does not exist")
        elif book is None:
            self.error(400, "Invalid body", "JSON object with a title expected")
        else:
            books[number] = {"id": number, **book}        # replaces the whole item
            self.send(200, books[number])

    def do_DELETE(self):
        if books.pop(self.number(), None) is None:
            self.error(404, "Book not found", f"{self.path} does not exist")
        else:
            self.send(204)


HTTPServer(("127.0.0.1", 8484), Api).serve_forever()
```

## Errors

[RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) gives a common format, `application/problem+json`, so the client does not have to guess.

| Field | Content |
|---|---|
| `type` | An address identifying the kind of error (absent: `about:blank`) |
| `title` | Readable summary of the kind of error |
| `status` | The HTTP code, repeated |
| `detail` | Explanation specific to this case |

```bash
B=http://127.0.0.1:8484   # shortcut: the server address
curl -s -i $B/books/1                                   # read
curl -s -i -X POST $B/books -H 'Content-Type: application/json' \
    -d '{"title": "TCP", "year": 2025}'                 # create (-d: the body sent)
curl -s -i -X PUT $B/books/2 -H 'Content-Type: application/json' \
    -d '{"title": "TCP and UDP"}'                       # replace
curl -s -i -X DELETE $B/books/2                         # delete
curl -s -i -X DELETE $B/books/2                         # delete again
```

Excerpts of the five responses (the `Server`, `Date` lines and lengths are omitted):

```text
HTTP/1.1 200 OK
{"id": 1, "title": "Networks", "year": 2024}

HTTP/1.1 201 Created
Location: /books/2
{"id": 2, "title": "TCP", "year": 2025}

HTTP/1.1 200 OK
{"id": 2, "title": "TCP and UDP", "year": null}

HTTP/1.1 204 No Content

HTTP/1.1 404 Not Found
Content-Type: application/problem+json
{"title": "Book not found", "status": 404, "detail": "/books/2 does not exist"}
```

Two remarks:

- The `PUT` without `year` sets it to `null`: it **replaces**, it does not merge.
- The second `DELETE` answers `404`: the response differs, but the server's state is the same. Idempotency concerns the effect.

## JSON: limits to know

The [syntax](/?c=infrastructure-devops&s=infrastructure&p=json) is assumed known. [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259) specifies what matters between two programs:

| Rule | Consequence |
|---|---|
| Text exchanged between systems encoded in **UTF-8** (the universal character encoding) | No other encoding on the network |
| The names of an object **should** be unique | Otherwise the result depends on the reader: Python keeps the last |
| Integers beyond 2^53 are not read exactly everywhere | Send large identifiers **as text** |

The last point, verified: JavaScript reads `9007199254740993` as `9007199254740992`.

```bash
# node -e runs the text; JSON.parse turns the JSON into an object
node -e 'console.log(JSON.parse("{\"id\": 9007199254740993}").id)'
```

## A concrete OpenAPI contract

[OpenAPI](/?c=ia&s=nlp-llm&p=openapi) describes an HTTP API in a file, readable by humans and tools ([specification](https://spec.openapis.org/oas/latest.html)). Excerpt for `GET /books/{id}`, in **YAML** format (a data format where indentation marks nesting), to be saved as `openapi.yaml`:

```yaml
openapi: 3.1.0                          # version of the OpenAPI specification
info:
  title: Sample library                 # API name
  version: 1.0.0                        # version of THIS contract
paths:                                  # served paths
  /books/{id}:                          # {id}: variable part of the path
    get:                                # the described method
      parameters:
        - name: id                      # describes the variable part
          in: path                      # it is in the path
          required: true                # mandatory
          schema: {type: integer}       # an integer
      responses:
        "200":                          # success
          description: The requested book
          content:
            application/json:           # body format
              schema: {$ref: "#/components/schemas/Book"}   # reference to the model
        "404":                          # expected error
          description: Unknown book
          content:
            application/problem+json:
              schema: {$ref: "#/components/schemas/Problem"}
components:
  schemas:                              # reusable models
    Book:
      type: object
      required: [id, title]             # fields always present
      properties:
        id: {type: integer}
        title: {type: string}
        year: {type: [integer, "null"]}    # integer, or null if unknown
    Problem:                               # error format of RFC 9457
      type: object
      properties:
        title: {type: string}
        status: {type: integer}
        detail: {type: string}
```

A contract can be checked. Here with [`openapi-spec-validator`](https://pypi.org/project/openapi-spec-validator/), installed in a [virtual environment](/?c=langages&s=python&p=modules-et-environnements):

```bash
pip install openapi-spec-validator    # installs the checking tool
python3 -c "
import yaml                                        # reads the YAML format
from openapi_spec_validator import validate        # checks the shape of the contract
validate(yaml.safe_load(open('openapi.yaml')))     # raises an error if it is wrong
print('contract valid')
"
```

This check verifies the **shape** of the file, not that the server does what it announces: you also need tests that call the API.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Verbs in the address (`/deleteBook`) | The method already says it | Nouns: `DELETE /books/2` |
| Answering `200` with an error in the body | Clients and caches believe in success | The right status code |
| Reading a field without checking its type | A hostile input brings the server down | Validate every body received |
| Very large numeric identifiers | Rounded in JavaScript | Transmit them as text |
| Contract written beside the code and never tested | It drifts | Generate it or test it |

## Best practices

- Renaming or removing a field breaks clients: adding one is the least risky change.
- Cap the size of accepted bodies and of returned lists.
- One single error format for the whole API.

## Key Takeaways

| To remember | Detail |
|---|---|
| Resource | A noun at an address, handled by methods |
| Creation | `201` with `Location` |
| Errors | Correct code, `application/problem+json` body |
| JSON | UTF-8, large integers as text |
| Contract | OpenAPI, validated and tested |
