---
order: 1
---

# Exchanging Data: API and HTTP

Two programs running on different machines (a phone and a remote server, for example) share neither memory nor files: to exchange information, they have to send messages over a network, following shared rules that both understand. **HTTP** (*HyperText Transfer Protocol*) is the most widely used set of rules for these exchanges.

> **Analogy:** ordering at a restaurant. The customer (the dining room) sends a precise order to the kitchen; the kitchen responds with a dish, or with a message if the order can't be fulfilled ("out of stock"). Neither party needs to know how the other works internally, only how to phrase the order and read the response.

## Client and server: who asks, who answers

```text
Client (browser, application, script...)          Server (remote machine)

        ------------- request ------------->
        <------------ response --------------
```

The **client** is the one who initiates the exchange (a request); the **server** is the one who receives it and responds. The same program can be a client in one exchange and a server in another.

## A request: a method, an address, sometimes data

Every HTTP request specifies a **method** (what you want to do) and an address (the resource involved):

| Method | Role | Example |
|---|---|---|
| `GET` | Retrieve information, without modifying it | Loading a web page, reading a shop's product list |
| `POST` | Send new data, generally to create it | Submitting a form, creating a user account |
| `PUT` | Replace existing data | Updating a profile's information |
| `DELETE` | Delete data | Deleting a message |

> **Pitfall:** using `GET` for an action that modifies data (for example, deleting an item via a simple clickable link). A `GET` is supposed to be repeatable with no consequence (reloading a page shouldn't change anything); many tools (site crawlers, link previews) trigger `GET`s automatically, with no intent from the user.
>
> **Best practice:** reserve `GET` for reading only, and use `POST`/`PUT`/`DELETE` for any action that actually modifies data.

## The response: a status code, sometimes data

The server always responds with a **status code** (a number indicating whether the request succeeded, and if not, why):

| Code | Category | Example |
|---|---|---|
| `200` | Success | The request was processed correctly |
| `301` / `302` | Redirect | The requested resource is at another address |
| `404` | Client-side error | The requested resource doesn't exist |
| `500` | Server-side error | The server ran into an internal problem while processing the request |

> **Pitfall:** ignoring the status code and assuming a request succeeded simply because a response arrived. A server in error (`500`) still returns a response, often with content that can look deceptively like a normal response if the code isn't checked.
>
> **Best practice:** always check a response's status code before using its content, and explicitly plan for error cases rather than only coding the success path.

## An API: a server designed for a program, not a human

An **API** (*Application Programming Interface*) in this context refers to a server that responds with structured data meant to be read by a program, rather than a web page meant to be displayed in a browser (see the most common format for this data, [JSON](/?c=infrastructure&p=json)):

```text
Request:  GET https://api.example.com/weather?city=Lyon

Response (status 200):
{
  "city": "Lyon",
  "temperature": 18,
  "conditions": "cloudy"
}
```

A program can then read `temperature` or `conditions` directly, without having to extract that information from a web page designed for display.

> **Pitfall:** confusing "the server isn't responding" (timeout, network down) with "the server is responding with an error" (`4xx`/`5xx` code); the two need different handling, but look like a similar failure from the caller's point of view if the two cases aren't distinguished explicitly in the code.
>
> **Best practice:** explicitly distinguish, in the code that calls an API, the absence of a response (timeout) from an explicit refusal of the request (error code); the two call for different reactions (retry, or fix the request).

## The same contract as an API in C

An API is not reserved for the web. A **library** (a set of already written functions, reusable by other programs) also has an API: what can be called, and how. A **function** is a piece of program that you call by its name, with input values (the arguments), and which returns a result.

The contract is the same on both sides, only the channel changes. Here is a function `triple`, which multiplies a number by 3:

| Contract | [API in C](/?c=langages&s=c&p=api-abi-et-lecture-d-un-binaire) | Web API |
|---|---|---|
| Channel | function call, within the same running program | HTTP request, across the network |
| Name | `triple` | the path `/triple` |
| Argument | `triple(14)` | `GET /triple?n=14` |
| Result | the value `42` | `{"result": 42}` in JSON, status `200` |
| Error case | an agreed value or signal | status `400` (malformed request), with a message |

What follows the `?` in the address is a **parameter**: a name and a value (`n=14`).

Here is this server in Python, with its [`http.server`](https://docs.python.org/3/library/http.server.html) module, in a file `server.py`:

```python
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse


def triple(n):
    """The function the API makes available."""
    return 3 * n


class Api(BaseHTTPRequestHandler):
    def do_GET(self):                                # called on every GET request
        address = urlparse(self.path)                # separates path from parameters
        n = parse_qs(address.query).get("n", [""])[0]
        if address.path != "/triple":
            self.reply(404, {"error": "unknown path"})
        elif not n.isdecimal():
            self.reply(400, {"error": "n must be a positive integer"})
        else:
            self.reply(200, {"result": triple(int(n))})

    def reply(self, status, data):
        self.send_response(status)                   # the status code
        self.send_header("Content-Type", "application/json")   # the body format
        self.end_headers()                           # end of headers
        text = json.dumps(data, ensure_ascii=False) + "\n"
        self.wfile.write(text.encode())              # the response body


# listens on this machine only, on port 8000
HTTPServer(("127.0.0.1", 8000), Api).serve_forever()
```

A **header** is a line of information placed before the content of the response (the **body**). You run `python3 server.py`, then, in a second terminal, you query the server with [`curl`](https://curl.se), a tool that sends requests from the command line:

```bash
curl -i 'http://127.0.0.1:8000/triple?n=14'   # -i: also prints status and headers
curl -i 'http://127.0.0.1:8000/triple'        # without parameter: status 400
```

The first response is the following (the `Server` and `Date` lines vary):

```text
HTTP/1.0 200 OK
Server: BaseHTTP/0.6 Python/3.12.3
Date: Mon, 28 Dec 2026 08:49:20 GMT
Content-Type: application/json

{"result": 42}
```

### Where to read the contract

| API | Documentation |
|---|---|
| C function, for example `atoi` | the manual page `man 3 atoi` and the `.h` [header file](/?c=langages&s=c&p=headers) |
| Web API | its provider's site, an [OpenAPI](/?c=ia&s=nlp-llm&p=openapi) file (a description readable by a program), sometimes the root address of the API |

### Two APIs one on top of the other

[libcurl](https://curl.se/libcurl/) is the C library `curl` is built on. A C program calls its API (`curl_easy_init`, `curl_easy_setopt`, `curl_easy_perform`), and libcurl in turn calls the server's web API. Here is `client.c`:

```c
#include <curl/curl.h>   /* the C API of libcurl */
#include <stdio.h>       /* for printf */

int main(void)
{
    CURL *request = curl_easy_init();                 /* prepares a request */
    long status = 0;

    if (request == NULL)                              /* preparation impossible */
        return 1;
    curl_easy_setopt(request, CURLOPT_URL, "http://127.0.0.1:8000/triple?n=14");
    CURLcode result = curl_easy_perform(request);     /* sends; prints the body */
    if (result == CURLE_OK)                           /* a response arrived */
    {
        curl_easy_getinfo(request, CURLINFO_RESPONSE_CODE, &status);
        printf("HTTP status: %ld\n", status);
    }
    else                                              /* no response */
        printf("no response: %s\n", curl_easy_strerror(result));
    curl_easy_cleanup(request);                       /* frees the request */
    return result == CURLE_OK ? 0 : 1;
}
```

Compiling requires the libcurl development files (package `libcurl4-openssl-dev` on Ubuntu). The `-lcurl` option links the program to the [shared library](/?c=langages&s=c&p=bibliotheques) `libcurl.so`.

```bash
gcc -Wall -Wextra client.c -o client -lcurl   # compiles and links with libcurl
./client                                      # the server must be running
```

```text
{"result": 42}
HTTP status: 200
```

With the server stopped, the same program prints `no response: Couldn't connect to server`.

### Breaking the contract

If the server renames the `result` field to `value`, it still answers `200`, but a client that reads `result` fails: in Python, with `KeyError: 'result'`. It is the web equivalent of an [ABI](/?c=langages&s=c&p=bibliotheques#api-and-abi-what-can-break-on-update) break (the contract between already compiled programs): those who depended on the old form no longer work. Protecting a web API against abuse is covered in [API security](/?c=securite&s=cybersecurite&p=securite-api-web).

## Routing a Request to the Right Rule: Longest Prefix Match

A web server often configures several rules based on the request's path (`/`, `/api`, `/uploads`...) for a single address. To choose which one applies to a given request, the server compares its path against the start of each configured rule, and keeps the one whose matching prefix is the **longest**:

```text
Configured rules: "/", "/uploads", "/uploads/images"
Request: "/uploads/images/photo.png"

All rules match at the start of the path ("/" matches everything),
but "/uploads/images" is the longest -> that's the one that applies.
```

This **longest prefix match** is the same algorithmic principle as an [IP routing table](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) choosing the most specific route among several that match the same address: here applied to URL paths rather than subnets.

> **Best practice:** sort or compare rules by prefix length (or a dedicated structure like a *trie*) rather than stopping at the first rule that matches in declaration order: the order rules were declared should never influence which one applies.

## Key takeaways

| | |
|---|---|
| **Key takeaways** | HTTP is the most common protocol for exchanging data between a client and a server. A request specifies a method (`GET`/`POST`/`PUT`/`DELETE`); a response always carries a status code. An API is a server designed to be used by a program rather than a human; like that of a C library, it is a contract (name, arguments, result, errors). |
| **Tools you can use** | A browser (for a simple `GET`), or a dedicated tool ([`curl`](https://curl.se), [Postman](https://www.postman.com), an HTTP library in the language of your choice) to build a complete request. Longest prefix match to route a request to the right configured rule. |
| **Pitfalls to avoid** | Using `GET` for an action that modifies data. Ignoring a response's status code. Confusing an absent response with an explicit error response. Renaming a response field without warning the clients. |
| **Best practices** | Reserve `GET` for read-only use. Systematically check the status code before using a response's content. Explicitly handle error cases, not just the success case. |
