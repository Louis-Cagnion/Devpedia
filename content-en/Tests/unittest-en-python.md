---
order: 15
---

# Testing Python without a network: unittest and mocks

How do you test a function that is not there to return a value, but to display text or query a server? Python provides what you need to capture the display and replace the network with a fake response, without installing anything.

This chapter assumes you know [the terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) (the window where you type commands), [functions](/?c=langages&s=python&p=fonctions), [modules](/?c=langages&s=python&p=modules-et-environnements) (a `.py` file whose names you import), [classes](/?c=langages&s=python&p=poo) and [exceptions and `with`](/?c=langages&s=python&p=gestion-des-erreurs). [Unit tests](/?c=tests&p=tests-unitaires) (checking a single function, with no external dependency) explain what a good test is.

## `unittest`: Python's test harness

[`unittest`](https://docs.python.org/3/library/unittest.html) ships with Python. It finds tests, runs them and displays a report. Here is a first function to test: it **displays** and returns nothing.

```python
# file books.py
def print_overdue(names):
    """Displays one line per person who is overdue."""
    for name in names:                    # one person at a time
        print(f"Overdue: {name}")         # displays, and returns nothing
```

| Rule | Detail |
|---|---|
| Test file name | starts with `test`, for example `test_books.py` |
| Test group | a class that inherits from `unittest.TestCase` |
| Test | a method (function of a class) whose name starts with `test_` |
| `self` | the first parameter of each method: the test object itself |
| Check | `self.assertEqual(actual, expected)`: the test fails if the two differ |

## Capturing what a function displays

`print` writes to **standard output**, the text channel that normally ends up on screen (see [standard streams](/?c=langages&s=python&p=sous-processus-et-flux-standard)). Since the function returns nothing, the test diverts this channel to memory.

```python
# file test_books.py
import contextlib                          # tools around "with"
import io                                  # text or byte streams in memory
import unittest                            # test harness shipped with Python

from books import print_overdue            # the function to test


class TestPrintOverdue(unittest.TestCase):       # a group of tests
    def test_one_line_per_person(self):          # "test_" prefix: a test
        output = io.StringIO()                   # fake screen, in memory
        with contextlib.redirect_stdout(output): # print writes into "output"
            print_overdue(["Ana", "Leo"])        # call of the tested function
        # compare all the text received with the expected one, line breaks included
        self.assertEqual(output.getvalue(), "Overdue: Ana\nOverdue: Leo\n")
```

| Element | Role |
|---|---|
| [`io.StringIO()`](https://docs.python.org/3/library/io.html#io.StringIO) | a text "file" living in memory |
| [`contextlib.redirect_stdout(output)`](https://docs.python.org/3/library/contextlib.html#contextlib.redirect_stdout) | for the duration of the `with`, standard output is replaced by `output` |
| `output.getvalue()` | all the written text, in a single string |
| `\n` | the **line break**; `print` adds one after each call, so it must be written in the expected text |

The redirection captures neither the error output (the second channel, reserved for error messages), nor the display of another program launched by the function.

## Running the tests

In the terminal, from the folder of the files:

```bash
python3 -m unittest        # looks for test*.py files and runs their tests
python3 -m unittest -v     # same, with one line per test (v for "verbose")
```

`-m` asks Python to run a module by its name. Success is announced by `OK`; a failure displays `FAIL`, the two compared values, and gives an [exit code](/?c=langages&s=python&p=sous-processus-et-flux-standard) (the number the program leaves when it ends) other than `0`.

## The network problem

The next function queries an **API**, a server that answers programs (see [APIs and HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http)). The address is fictitious. The server answers in **JSON** (data written as text, see [reading and writing JSON](/?c=langages&s=python&p=manipuler-des-fichiers-et-dossiers#reading-and-writing-json)), and by **pages**: you ask for books 0 and 1, then 2 and 3, until you receive an empty page. This is **pagination**.

```python
# file catalog.py
import json                                  # conversion JSON text <-> Python objects
import urllib.request                        # HTTP requests, shipped with Python

ADDRESS = "https://example.invalid/books"    # fictitious address, which does not exist
SIZE = 2                                     # number of books per page


def read_titles():
    """Returns the titles of all the catalog's pages."""
    titles = []                              # result, filled page after page
    start = 0                                # position of the first book requested
    while True:                              # stops at the "return" below
        address = f"{ADDRESS}?start={start}&size={SIZE}"
        request = urllib.request.Request(address)          # describes the request
        with urllib.request.urlopen(request) as response:  # sends it
            books = json.load(response)["books"]           # reads the received JSON
        if not books:                        # empty page: nothing left
            return titles
        for book in books:
            titles.append(book["title"])     # keep only the title
        start += SIZE                        # move to the next page


def add_book(title):
    """Sends a book to the catalog and returns its number."""
    body = json.dumps({"title": title}).encode("utf-8")   # text turned into bytes
    request = urllib.request.Request(ADDRESS, data=body)  # with data: a POST
    with urllib.request.urlopen(request) as response:
        return json.load(response)["id"]
```

| Element | Meaning |
|---|---|
| `?start=0&size=2` | the **parameters** of the address: `name=value` settings separated by `&` |
| [`urlopen`](https://docs.python.org/3/library/urllib.request.html) | the function that sends the request and returns the server's response |
| `.encode("utf-8")` | turns a text into **bytes** (the numbers that travel on the network) |
| `POST` | the HTTP method that sends data; without `data`, the request is a `GET` (read) |

Calling the real server in a test would make it slow, dependent on the network, and would actually add books.

## `patch`: replacing `urlopen` for the duration of a test

A **mock** is a fake object that replaces a real one and records how it is called (see [mocks, stubs and fakes](/?c=tests&p=mocks-stubs-et-fakes-en-detail)). [`patch`](https://docs.python.org/3/library/unittest.mock.html#patch), from the `unittest.mock` module, puts that fake in place of the given name, then restores the real one on leaving the `with`.

```text
   test                 tested function              fake urlopen
    |                          |                            |
    |--- add_book() ---------->|                            |
    |                          |--- urlopen(request) ------>|  records the call
    |                          |<------ fake response ------|
    |<----- number 7 ----------|                            |
    |--- reads the fake's records (call_count, call_args) -->|
```

The test **never** calls the fake function itself: the tested function does.

```python
# file test_add.py
import io
import json
import unittest
from unittest.mock import patch              # replaces an object for the test

from catalog import add_book


class TestAddBook(unittest.TestCase):
    def test_sends_the_title_and_returns_the_number(self):
        fake_response = io.BytesIO(b'{"id": 7}')       # what the server would send
        with patch("urllib.request.urlopen") as fake:  # urlopen is replaced
            fake.return_value = fake_response          # what the fake returns
            number = add_book("Dune")                  # the function calls the fake
        # after the "with", the real urlopen is back; "fake" keeps its records
        self.assertEqual(number, 7)
        self.assertEqual(fake.call_count, 1)           # a single call
        request = fake.call_args.args[0]               # 1st argument received
        self.assertEqual(request.full_url, "https://example.invalid/books")
        self.assertEqual(json.loads(request.data), {"title": "Dune"})
        self.assertEqual(request.get_method(), "POST")
```

| Element | Role |
|---|---|
| `io.BytesIO(b'...')` | bytes in memory; like a real response, it has `read()` (read the content) and can be used with `with` |
| `b'...'` | a byte string; it only accepts unaccented characters (otherwise `"é".encode("utf-8")`) |
| `return_value` | the value the fake function returns at each call |
| `call_count` | the number of calls received |
| `call_args.args[0]` | the first argument of the **last** call: here the `Request` object |
| `.full_url`, `.data` | the full address and the data sent, read from that object |

The text given to `patch` is the path of the name **that the tested code uses**. Here the code writes `urllib.request.urlopen`. If it had written `from urllib.request import urlopen` in `catalog.py`, you would have to replace `"catalog.urlopen"`: replacing `"urllib.request.urlopen"` would leave the imported copy in place, and the test would go out on the network (see [where to patch](https://docs.python.org/3/library/unittest.mock.html#where-to-patch)).

## Several calls: `side_effect`

`read_titles` calls `urlopen` once per page. A single `return_value` is not enough: the `with` closes the response after the first read, and the second read fails with `ValueError: I/O operation on closed file`. [`side_effect`](https://docs.python.org/3/library/unittest.mock.html#unittest.mock.Mock.side_effect) receives a **list**: each call returns the next element.

```python
# file test_pages.py
import io
import json
import unittest
from unittest.mock import patch

from catalog import read_titles


def fake_response(content):
    """Builds a response: the JSON of "content", as bytes."""
    return io.BytesIO(json.dumps(content).encode("utf-8"))


class TestReadTitles(unittest.TestCase):
    def test_gathers_all_pages(self):
        pages = [                               # one response per expected call
            fake_response({"books": [{"title": "Dune"}, {"title": "Emma"}]}),
            fake_response({"books": [{"title": "Ubik"}]}),
            fake_response({"books": []}),       # empty page: end of the catalog
        ]
        with patch("urllib.request.urlopen", side_effect=pages) as fake:
            titles = read_titles()
        self.assertEqual(titles, ["Dune", "Emma", "Ubik"])
        self.assertEqual(fake.call_count, 3)
        # address requested at each of the three calls, in order
        addresses = [call.args[0].full_url for call in fake.call_args_list]
        self.assertEqual(addresses, [
            "https://example.invalid/books?start=0&size=2",
            "https://example.invalid/books?start=2&size=2",
            "https://example.invalid/books?start=4&size=2",
        ])
```

| Situation | What happens |
|---|---|
| A call, element available | the fake returns the next element of the list |
| List exhausted, new call | [`StopIteration`](/?c=langages&s=python&p=iterateurs-et-generateurs) exception ("nothing left to provide") |
| `call_args_list` | the list of all calls, whereas `call_args` keeps only the last |

A `StopIteration` error in such a test means the function called more often than expected: empty page forgotten in the list, or loop that does not stop.

## Proving a test is useful: put the bug back

A test that has never failed has proved nothing. Replace `start += SIZE` with `start += 0` (the position no longer advances) and rerun.

| Test | Result with the bug |
|---|---|
| Checks only the titles and `call_count` | **passes**: the fake `urlopen` accepts any address and serves the pages in order |
| Also checks the addresses (`test_pages.py` above) | **fails**: `AssertionError: Lists differ`, with `start=0` three times |

Then put `start += SIZE` back.

## Pitfalls

| Pitfall | What happens | What to do |
|---|---|---|
| Giving the fake response the shape of the **result** (`["Dune"]`) instead of the server's (`{"books": [...]}`) | `TypeError: list indices must be integers or slices, not str` | copy the shape described by the API documentation |
| Writing the fake JSON by hand with apostrophes (`{'title': 'Dune'}`) | `JSONDecodeError`: JSON only accepts double quotes | build the text with `json.dumps` |
| Computing the expected value with the same code as the tested function | the test always agrees with it, bug included | write the expected value out in full |
| Not checking the requested address | a page offset that does not advance goes unnoticed | check the `full_url` of each call |
| Replacing the wrong name | the real function goes out on the network | target the name the tested code uses |

```python
# Expected value copied from the tested code: a shared defect goes unnoticed
expected = "".join(f"Overdue: {name}\n" for name in names)

# Expected value written by hand: the test has its own reference
expected = "Overdue: Ana\nOverdue: Leo\n"
```

A fake response does not prove either that the real server accepts the request: see [what a fake response never checks](/?c=tests&p=mocks-stubs-et-fakes-en-detail#what-a-fake-response-never-checks).

## Best practices

| Practice | Why |
|---|---|
| `patch` in a `with` | the real `urlopen` comes back, even if the test fails |
| A `side_effect` list of exactly the length of the expected calls | an extra call is reported |
| Check the address and data sent, not only the result | the fake function accepts everything |
| Put the bug back and watch the test fail | proof that the test detects it |

## Key Takeaways

| | |
|---|---|
| **To remember** | `unittest` runs the `test_*` methods of a `TestCase` class. `redirect_stdout` captures the display. `patch` replaces a function for the duration of a `with`; the tested function calls the fake. |
| **Usable tools** | `io.StringIO`, `io.BytesIO`, `contextlib.redirect_stdout`, `unittest.mock.patch` with `return_value`, `side_effect`, `call_args`, `call_args_list`, `call_count`. |
| **Pitfalls to avoid** | A fake response of the wrong shape. An expected value computed like the tested code. An address never checked. |
| **Best practices** | Write expected values by hand, check what is sent, verify that the test fails when the bug is there. |
