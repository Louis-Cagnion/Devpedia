---
order: 8
---

# The Local Server: Testing a Web Page Without Putting It Online

Opening an `index.html` file directly in the browser (double-clicking it, or an address starting with `file://`) works fine for a very simple page. As soon as it loads other files (`fetch`, JavaScript modules, certain fonts), the browser silently blocks these loads: what's missing is a **local server**, a program that serves the project's files the way a real website online would, but from its own machine.

## Why `file://` Isn't Enough

A browser applies different security rules depending on whether the page comes from an `http://`/`https://` address (a real server) or from `file://` (a local file). Several common features are restricted or disabled under `file://`:

| What the page needs | Under `file://` | With a local server |
|---|---|---|
| Load another file with `fetch` | Blocked (CORS error) | Works |
| Load a JavaScript module (`<script type="module">`) | Blocked in most browsers | Works |
| Reload the page on every change (live reload) | Impossible | Possible (depending on the tool) |

> **Pitfall:** seeing a `CORS` error or `Failed to fetch` in the console and looking for the problem in your own code. The most common cause is simply the absence of a local server: the page is open under `file://`.
>
> **Best practice:** as soon as a page loads another file (JSON, a JS module...), test it from a local server rather than by double-clicking it directly.

## Local Server, Production Server: Same Role, Different Reach

A local server responds to the same kinds of requests as a production server (see [API and HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) for the details of the request/response exchange): receive an address, return the requested file. The difference lies in who can access it.

```text
Local server (localhost)           Production server
      │                                    │
Responds only to this              Responds to anyone on the
machine (127.0.0.1)                Internet, with a real domain
      │                                    │
Serves as a draft during     →     Receives the finished result,
development                        once it's ready
```

> **Pitfall:** thinking a site "is live" once it's running locally, and neglecting the deployment step. `localhost` is only reachable from the machine running it: no one else has access until the site is deployed to a real server.

## Launching a Local Server

Several tools provide the same service; the choice mostly comes down to what's already installed.

| Tool | Command | Prerequisite |
|---|---|---|
| Python (already present on macOS/Linux) | `python3 -m http.server 8000` | Python installed |
| Node.js | `npx serve` | Node.js installed |
| PHP | `php -S localhost:8000` | PHP installed |
| Live Server (VS Code extension) | Right-click `index.html` → "Open with Live Server" | VS Code |

Once launched, the terminal displays an address (often `http://localhost:8000` or `http://127.0.0.1:5500`) to open in the browser.

> **Learn more:** `localhost` and `127.0.0.1` both refer to "this machine itself"; the number after the `:` (the **port**) distinguishes between several servers that might be running at the same time on the same machine.

## Which address the server listens on

A server **listens** on an address of the machine: only the requests arriving through it are received. `127.0.0.1` is reachable only from the machine itself; `0.0.0.0` means all its addresses, therefore also those that other machines on the network see.

`python3 -m http.server`, with nothing else specified, listens on **all** addresses. On a shared network, you limit it to your machine:

```bash
python3 -m http.server 8000 --bind 127.0.0.1   # --bind: the address listened on
```

In a [Docker container](/?c=infrastructure-devops&s=docker&p=concepts-de-base) (an isolated program, with its own network), it is the opposite: a server that only listens on `127.0.0.1` does not answer on the port published to the machine. It must listen on `0.0.0.0`.

## Which folder the server shows

An address breaks into four pieces: in `http://127.0.0.1:8000/pages/a.html`, you read the **protocol** (`http`, the language of the dialogue), the **machine** (`127.0.0.1`), the **port** (`8000`) and the **path** (`/pages/a.html`). The server follows the path from its **root folder**, the one it received at launch (failing that, the terminal's current folder).

```bash
python3 -m http.server 8000 --directory pages   # serves the pages folder
php -S localhost:8000 -t pages                  # same idea with PHP, option -t
```

| Situation | `python3 -m http.server` | `php -S` with `-t` |
|---|---|---|
| `/` with an `index.html` in the folder | shows that file | shows that file (or `index.php`) |
| `/` without an index file | `Directory listing for /` page: the list of files | `404`, `The requested resource / was not found on this server.` |
| The given folder does not exist | starts, then answers `404 File not found` | refuses to start: `Directory absent does not exist.` (for a folder `absent`) |

`-t` expects a **folder**: giving it a file stops PHP at launch with `outil.php is not a directory.`.

The number `404` is the [status code](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) that means "not found". A line like this is normal in the server's terminal: the browser asks on its own for `/favicon.ico`, the small tab icon, even if the page does not mention it.

```text
127.0.0.1 - - [28/Dec/2026 09:48:33] "GET /favicon.ico HTTP/1.1" 404 -
```

These servers are development tools. The [Python documentation](https://docs.python.org/3/library/http.server.html) advises against `http.server` in production, that is, for a site open to the public.

## Page memory or browser cache

A game written in [JavaScript](/?c=langages&s=javascript&p=dom-et-evenements) keeps its score and the position of its characters in variables. These variables live in the **page memory** and disappear on every reload. You can observe it in the browser console (the tab of its developer tools where you type JavaScript):

```js
window.test = 42;   // creates a variable in the page
window.test;        // 42
// reload the page (F5), then:
window.test;        // undefined: the variable disappeared with the old page
```

| | Page memory | Browser cache |
|---|---|---|
| Contains | the state of the running program (variables) | copies of downloaded files (script, stylesheet) |
| After a reload | empty | may be kept |

> **Pitfall:** calling the state of a running program "cache". To keep a state after a reload, you have to write it somewhere that survives: on a server, or in the [browser storage](/?c=langages&s=javascript&p=dom-et-evenements#persistent-browser-storage-sessionstorage-and-localstorage).

## Automatic or Manual Reload

Some tools (Live Server) reload the page automatically every time a file is modified and saved; others (`http.server`, `php -S`) never do, so you have to reload it yourself (`F5`).

> **Pitfall:** an automatic reload happening in the middle of a test that depends on timing (an animation, audio playback, an ongoing connection) interrupts it without warning, invalidating the test.
>
> **Best practice:** for a timing-sensitive test, prefer a tool without automatic reload (`http.server`, `php -S`): the page only changes when you reload it yourself, at the moment you choose.

> **Pitfall:** assuming a plain F5, or even a full reload (`Ctrl+Shift+R`, or `Cmd+Shift+R` on macOS), always empties the browser's **cache** (its copy of some files, kept to avoid requesting them again every time). With `python3 -m http.server` or `php -S`, which don't specify how long to keep those copies, it can keep serving an old version of a file loaded via `fetch` or a JS module despite a full reload, even after "clearing site data" from the address bar's padlock (which doesn't always empty that cache, depending on the browser).
>
> **Best practice:** the simplest and most reliable fix is to change the local server's port (`python3 -m http.server 8001` instead of `8000`): a different port is a different address to the browser, so an automatically empty cache, nothing to clean up. Otherwise, clear the cache from the browser's own settings rather than from the padlock (in Chrome: `chrome://settings/clearBrowserData`, time range "All time", check "Cached images and files").

---

## 📋 Summary

| | |
|---|---|
| **Key Points** | A file opened under `file://` has no access to `fetch`, to JS modules, or to automatic reload: a **local server** lifts these restrictions by serving files the way a real server would. Limited to `127.0.0.1` (`localhost`), it is reachable only from its own machine; `python3 -m http.server` listens on all addresses as long as you do not specify `--bind 127.0.0.1`. |
| **Available tools** | `python3 -m http.server`, `npx serve`, `php -S`, the Live Server extension for VS Code. |
| **Pitfalls to Avoid** | Looking for a bug in your code when faced with a CORS error/`Failed to fetch` while the page is running under `file://`. Using a tool with automatic reload for a timing-sensitive test (audio, animation): the reload can interrupt it mid-way. Assuming an F5, or even a full reload, always empties the browser's cache. |
| **Best Practices** | Always test from a local server as soon as the page loads another file. Choose a tool without automatic reload for a timing-sensitive test. If a change still doesn't show up, change the local server's port (automatically empty cache) rather than fighting to clear the existing one. |
