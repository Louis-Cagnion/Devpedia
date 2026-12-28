---
order: 6
---

# GraphQL

**GraphQL** is a query language for APIs: the client writes the list of fields it wants, and receives exactly that shape ([specification](https://spec.graphql.org/October2021/)). It compares with [REST APIs](/?c=reseau&s=web-et-api-reseau&p=api-rest-json-et-openapi).

## The need

A screen displays a list of books with the name of each author.

| With REST resources | Problem | With GraphQL |
|---|---|---|
| `GET /books`, then `GET /authors/a`, `GET /authors/b`... | Several round trips | One request |
| Each book returns all its fields | Useless data | Only the requested fields |

```text
 request                          response (same shape)
 { books {                        {"data": {"books": [
     title                            {"title": "...",
     author { name }                   "author": {"name": "..."}}
 } }                              ]}}
```

## Schema, query, resolver

| Term | Role |
|---|---|
| **Schema** | The contract: the types and their fields |
| **Type** | A shape of data (`Book`); `String`, `Int`, `ID` are basic types |
| **Query** | The type of reads; writes go through `Mutation` |
| **Resolver** | The server function that provides the value of a field |

The example uses [`graphql-core`](https://pypi.org/project/graphql-core/) (`pip install graphql-core`), a Python library; everything runs in a single program, without network, to focus on the language. File `graphql_demo.py`:

```python
import json

from graphql import build_schema, graphql_sync

schema = build_schema("""
  type Author { name: String! }                 # !: never absent
  type Book   { id: ID!, title: String!, year: Int, stock: Int, author: Author! }
  type Query  { books: [Book!]!, book(id: ID!): Book }        # entry points
""")

books = [
    {"id": "1", "title": "Networks", "year": 2024, "author_id": "a"},
    {"id": "2", "title": "TCP", "year": 2025, "author_id": "b"},
    {"id": "3", "title": "DNS", "year": 2026, "author_id": "a"},
]
authors = {"a": {"name": "Ada"}, "b": {"name": "Blaise"}}
author_reads = []                                # traces accesses to authors


def read_author(book, info):                     # "resolver" of the author field
    author_reads.append(book["author_id"])       # one more read
    return authors[book["author_id"]]


def read_book(root, info, id):                   # resolver of book(id:)
    return next((b for b in books if b["id"] == id), None)


def read_stock(book, info):                      # simulates a service that is down
    raise ValueError("stock unavailable")


schema.query_type.fields["books"].resolve = lambda root, info: books
schema.query_type.fields["book"].resolve = read_book
schema.type_map["Book"].fields["author"].resolve = read_author
schema.type_map["Book"].fields["stock"].resolve = read_stock


def ask(query):                                  # executes and prints the JSON response
    result = graphql_sync(schema, query)
    print(json.dumps(result.formatted, ensure_ascii=False))


ask('{ book(id: "1") { title } }')               # only the title
ask('{ book(id: "9") { title } }')               # unknown book: null
ask('{ book(id: "1") { title price } }')         # field absent from the schema
ask('{ book(id: "1") { title stock } }')         # a failing field
ask("{ books { title author { name } } }")       # related data
print("author reads:", len(author_reads))
```

`python3 graphql_demo.py` displays (long lines are split here):

```text
{"data": {"book": {"title": "Networks"}}}
{"data": {"book": null}}
{"data": null, "errors": [{"message": "Cannot query field 'price' on type 'Book'.",
    "locations": [{"line": 1, "column": 25}]}]}
{"data": {"book": {"title": "Networks", "stock": null}},
    "errors": [{"message": "stock unavailable",
        "locations": [{"line": 1, "column": 25}], "path": ["book", "stock"]}]}
{"data": {"books": [{"title": "Networks", "author": {"name": "Ada"}},
    {"title": "TCP", "author": {"name": "Blaise"}},
    {"title": "DNS", "author": {"name": "Ada"}}]}}
author reads: 3
```

## On the network

The server generally exposes **a single address** (often `/graphql`). The client sends a `POST` whose JSON body carries the query:

```json
{"query": "{ book(id: \"1\") { title } }"}
```

The language specification imposes no transport; the [official guide](https://graphql.org/learn/serving-over-http/) describes the use of HTTP.

## Errors

The response has two fields: `data` and `errors`.

| Case | Response | Example above |
|---|---|---|
| The query does not respect the schema | An error, nothing is executed | `price` field |
| A field fails during execution | That field is `null`, the rest is returned, `path` says where | `stock` |
| The requested item does not exist | `null`, without error (schema's choice) | `book(id: "9")` |

A field marked `!` cannot be `null`: if it fails, the `null` bubbles up to the parent field.

A partial result can arrive with HTTP code `200`: read `errors`, never just the status code.

## The cost of queries

The `author` resolver is called **once per book**: three reads for two authors. With a thousand books, a thousand database reads: this is the so-called **N+1** problem (one query for the list, then N for its items). The remedy is to group or memoize reads for the duration of a request.

File `batch_demo.py`:

```python
from graphql import graphql_sync

from graphql_demo import author_reads, authors, schema


def read_author_cached(book, info):
    key = book["author_id"]
    if key not in info.context:                  # not yet read for THIS request
        author_reads.append(key)                 # the only real read
        info.context[key] = authors[key]
    return info.context[key]


schema.type_map["Book"].fields["author"].resolve = read_author_cached
author_reads.clear()                             # reset the counter
graphql_sync(schema, "{ books { author { name } } }", context_value={})   # empty memory
print("author reads:", len(author_reads))
```

`python3 batch_demo.py` displays, after the lines of the imported example:

```text
author reads: 2
```

The client chooses the shape, so it can choose a ruinous shape. The [security guide](https://graphql.org/learn/security/) cites these limits:

| Protection | Principle |
|---|---|
| Maximum depth | Refuse overly long nestings |
| Paginated lists | Cap the number of items per field |
| Breadth and aliases | Limit the number of root fields and **aliases** (a field requested again under another name) |
| Trusted documents | Only accept queries registered in advance |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| No cost limit | One query can saturate the server | Depth, pagination, rate |
| Testing only the HTTP code | `200` with errors | Read `errors` |
| Checking rights only at the entrance | A query traverses types | Check in the resolvers |
| Hoping for the HTTP cache of a REST API | A `POST` to a single address does not lend itself to caching | Reads via `GET`, or an application cache |
| Believing hiding the schema is enough (**introspection**, which lets you request it) | It is only a nuisance | Real authorization |

## Best practices

- Add fields rather than modifying existing ones.
- Group reads (the *DataLoader* pattern, [reference library](https://github.com/graphql/dataloader)).
- Do not choose GraphQL for a small API with stable needs: REST is enough.

## Key Takeaways

| To remember | Detail |
|---|---|
| Principle | The client chooses the fields, the schema says which exist |
| Transport | Often a `POST` to a single address |
| Errors | `data` and `errors` can coexist |
| Cost | N+1 and giant queries: limit |
