---
order: 2
---

# The Dockerfile

A **Dockerfile** is a text-based recipe: a sequence of instructions describing how to build an [image](/?c=infrastructure-devops&s=docker&p=concepts-de-base), step by step. The `docker build` command executes it (this is the *build*) and produces the image, from which containers are started.

## Essential Instructions

The example builds a web server written for [Node.js](https://nodejs.org) (a program that runs JavaScript outside a browser), on [Alpine](https://alpinelinux.org) (a minimal Linux distribution). [`npm`](https://docs.npmjs.com) is Node.js's package manager: it installs the libraries listed in `package.json`.

```dockerfile
# base image: Node.js 20 on Alpine
FROM node:20-alpine
# working directory for all the following instructions
WORKDIR /app

# copies the dependency files from the host machine to the image
COPY package*.json ./
# runs a command DURING the image build
RUN npm install

# copies the rest of the source code
COPY . .

# environment variable, available at build and at runtime
ENV NODE_ENV=production
# documents the port used, opens nothing
EXPOSE 3000

# command run when the CONTAINER starts, not during the build
CMD ["node", "server.js"]
```

| Statement | Role |
|---|---|
| `FROM` | Base image to build upon (first instruction, only `ARG` may precede it) |
| `WORKDIR` | Changes the current directory for the rest of the Dockerfile |
| `COPY` | Copies files from the **host** (the machine running Docker) to the image |
| `ADD` | Like `COPY`, and can also [unpack a local archive or download an address](https://docs.docker.com/reference/dockerfile/#add) |
| `RUN` | Executes a command during the build, its result is kept in a new layer |
| `ARG` | Value available **only during the build** |
| `ENV` | [Environment variable](/?c=langages&s=bash&p=variables-denvironnement), kept in the image and visible in the container |
| `EXPOSE` | Documents the [port](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement#launching-a-local-server) (the number an application listens on) |
| `CMD` | Default command at startup, replaceable on the command line |
| `ENTRYPOINT` | Fixed program at startup, replaceable only with `docker run --entrypoint` |

> **`RUN` vs `CMD`**: `RUN` runs once, **during** the build (installing packages, compiling code), and its result is frozen into a layer. `CMD` never runs during the build: it records the command to run **at each start** of a container.

Written without brackets (`RUN npm install`), `RUN` passes its command to a [shell](/?c=langages&s=bash&p=scripts-et-shebang) (the program that interprets a command line). The shell's pitfalls then apply, notably command injection if an external value is inserted without care into the instruction.

## `WORKDIR` creates the folder, without putting anything in it

```dockerfile
FROM alpine:3.22
# creates /srv/example if it does not exist, then moves into it
WORKDIR /srv/example
# prints the current folder then its permissions
RUN pwd && ls -ld /srv/example
```

Excerpt of the build output:

```text
/srv/example
drwxr-xr-x    2 root     root          4096 Dec 27 18:34 /srv/example
```

| What `WORKDIR` does | What it does not do |
|---|---|
| Creates the folder (owned by `root`, the administrator): a `RUN mkdir -p` before it is useless | It brings no file into it: that is `COPY`'s job |
| Applies to all the following instructions, without repeating `cd` | It touches no folder on the host |

## The base image: what it already contains

A "slim" image ships almost nothing. In `debian:bookworm-slim` (a reduced version of the [Debian](https://www.debian.org) distribution):

```bash
# command -v prints the path of a program, and nothing if it is absent
docker run --rm debian:bookworm-slim sh -c 'command -v python3 nginx php node busybox perl'
# id prints the user running the command
docker run --rm debian:bookworm-slim id
```

`--rm` removes the container at the end (see [essential commands](/?c=infrastructure-devops&s=docker&p=commandes-essentielles)).

| Program | Present |
|---|---|
| `python3`, `php`, `node` (languages) | No |
| [`nginx`](https://nginx.org) (web server), [`busybox`](https://busybox.net) (small tools gathered) | No |
| `perl` (language) | Yes, but it is not a web server |

A [web server](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web) is therefore chosen, then installed with `apt-get install` (Debian's package manager). Without a `USER` instruction, the container runs as `root` (`id` prints `uid=0`): see [Best practices and security](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite).

## The container exists for exactly as long as its main process (PID 1).

A **process** is a running program, identified by a number, the **PID**. The process launched at container startup gets PID 1 inside it (see [namespaces](/?c=infrastructure-devops&s=docker&p=concepts-de-base)): as soon as it terminates, the container stops, however many other processes are still active.

### Who is PID 1?

It is the command Docker launches, not the first program you spot in the line.

| Situation | PID 1 |
|---|---|
| `ENTRYPOINT` defined | The `ENTRYPOINT` program |
| Otherwise, command after the image name in `docker run` | That command |
| Otherwise | The `CMD` command |

Below, PID 1 is `sh` (the shell), not `sleep` (which waits a number of seconds):

```bash
# & runs sleep in the background: sh does not wait, prints, then exits
time docker run --rm alpine:3.22 sh -c 'sleep 3 & echo started'
# ; chains in the foreground: sh waits for sleep to finish before echo
time docker run --rm alpine:3.22 sh -c 'sleep 3; echo done'
```

`time` measures the duration of the command that follows it.

| Command | Measured duration | What happens to `sleep` |
|---|---|---|
| `sleep 3 & echo started` | about 0.5 s | Killed by the kernel (the core of the system) when `sh` ends |
| `sleep 3; echo done` | about 3.5 s | It runs to the end |

The check is done from the Linux host, after the container has stopped:

```bash
docker run --rm alpine:3.22 sh -c 'sleep 300 & echo started'
# ps aux lists the processes, grep keeps the lines that contain "sleep 300"
ps aux | grep "[s]leep 300"    # prints nothing: the sleep no longer exists
```

`|` sends the output of `ps` to `grep` ([redirections and pipes](/?c=langages&s=bash&p=redirections-et-pipes)). The brackets of `[s]leep` prevent `grep` from finding itself: the pattern `[s]` means "the letter s", while the `grep` command line contains the text `[s]leep`, which does not match.

### Do not occupy PID 1 with an empty command

A command that never terminates but does **nothing** (`tail -f /dev/null`, `sleep infinity`, `while true; do sleep 1; done`) is a bad habit for "keeping the container alive": it masks the real problem (the desired service has stopped, or was never started).

The best practice is to launch the desired service as PID 1, in the **foreground**. Most *daemons* (programs running as background tasks) have an option that keeps them from detaching:

```dockerfile
# nginx remains at the forefront: Docker has a process to monitor
CMD ["nginx", "-g", "daemon off;"]
```

> **Note:** PID 1 has a special role in Linux, independent of Docker (see [Process management](/?c=langages&s=bash&p=gestion-des-processus)). A **signal** is a message sent to a process; `SIGTERM` asks it to stop (see [signals](/?c=langages&s=c&p=signaux-unix)). The kernel does not apply this signal's default action to PID 1 if it has not installed its own handler: `docker stop` may thus appear to do nothing. It is also PID 1's job to *reap* the **zombies**, finished processes whose result nobody has read yet.

## Combining `ENTRYPOINT` and `CMD`: fixed setup, replaceable command

A Dockerfile can combine both:

```dockerfile
# fixed program, run at each startup
ENTRYPOINT ["/entrypoint.sh"]
# default arguments, replaceable
CMD ["node", "server.js"]
```

Docker runs `ENTRYPOINT` and passes it `CMD` (or the command given to `docker run`) as arguments: `/entrypoint.sh` receives `node server.js`.

```bash
#!/bin/sh
# Fixed preparation, run at each container startup
chown -R app:app /data   # gives the /data folder to the app user

exec "$@"                # replaces this script with the command received as arguments
```

[`exec "$@"`](/?c=langages&s=bash&p=architecture-dun-shell) replaces the script's process with the received command, instead of running it as a subprocess: the final command becomes PID 1.

| End of the script | PID 1 | Effect of a `docker stop` |
|---|---|---|
| `exec "$@"` | The service (`node server.js`) | The service receives the signal |
| `"$@"` alone | The script; the service is its child | The service may never receive the signal |

`docker run my-image another-command` replaces `CMD` without touching the `ENTRYPOINT`: the common preparation stays.

### List form or shell form

`CMD`, `ENTRYPOINT` and `RUN` are written in two ways:

```dockerfile
# list form: each element is a piece of the command, run without a shell
CMD ["echo", "version ${VERSION}"]
# shell form: Docker runs /bin/sh -c "echo ..."
CMD echo "version ${VERSION}"
```

Only one of the two lines stays in a real Dockerfile: only the last `CMD` counts. With `ENV VERSION=2.0`:

| Form | Output at startup | PID 1 |
|---|---|---|
| List | `version ${VERSION}` (nothing is replaced, for lack of a shell) | The program |
| Shell | `version 2.0` | `/bin/sh`; with a single command, some shells (including Alpine's) replace themselves with it |

In list form, `CMD ["sleep 1"]` looks for a program named `sleep 1`, space included, and fails at launch:

```text
exec: "sleep 1": executable file not found in $PATH
```

`$PATH` is the list of folders where the system looks for programs. The right way to write it is `["sleep", "1"]`.

An `ARG` exists only during the build: in the launched container, the variable of the same name is empty. To keep it, copy it into an `ENV`.

## A startup script must be re-runnable

A [`restart`](/?c=infrastructure-devops&s=docker&p=docker-compose#automatic-restart-in-the-event-of-a-crash) policy restarts **the same container**, with the files written at the previous launch. The script must therefore be **idempotent**: replaying it gives the same result as running it once.

[`set -e`](/?c=langages&s=bash&p=scripts-et-shebang#stopping-a-script-on-the-first-error-set-e) stops the script at the first failing command. This script succeeds at the first startup, then fails at all the following ones:

```bash
#!/bin/sh
set -e               # stop at the first error
mkdir /data-app      # 2nd startup: "can't create directory '/data-app': File exists"
exec "$@"            # never reached after the 1st startup
```

The fix tests the resource itself, and only publishes it once complete:

```bash
#!/bin/sh
set -e                                        # stop at the first error
if [ ! -f /data/app.conf ]; then              # is the configuration missing?
    echo "port=3000" > /data/app.conf.tmp     # writes into a temporary file
    mv /data/app.conf.tmp /data/app.conf      # renamed only if everything succeeded
fi                                            # end of the condition
exec "$@"                                     # runs the service as PID 1
```

| Condition tested | Risk |
|---|---|
| "Is this the first installation?", deduced from another clue | The resource may be missing while the clue exists |
| Configuration file written **before** the other steps | A failed first launch is masked: at restart, the file exists, everything is skipped and the service starts half prepared |
| The resource itself | Creation is retried as long as it is missing; if it fails for another reason, `set -e` stops the container, which restarts in a loop: read `docker logs` |

## Each instruction creates a layer, and the order matters

Each `RUN`, `COPY` or `ADD` adds a **layer** (the record of the files changed by the instruction), put in the **cache** (kept to be reused). If an instruction, its copied files and everything preceding it have not changed, Docker reuses the layer.

```dockerfile
# Wrong order: the slightest change in source code reruns `npm install`
COPY . .
RUN npm install

# Right order: `npm install` is only rerun if the package*.json files change
COPY package*.json ./
RUN npm install
COPY . .
```

The files that change the least (dependencies) are therefore copied and installed **before** the source code.

### The cache works per instruction, not per file

`COPY . .` is a single instruction: one modified file redoes it, **and redoes all the following ones**, even if their text has not changed.

| Instruction | Build without change | After a comment added to the code |
|---|---|---|
| `COPY deps.txt /app/` | Cached | Cached |
| `RUN` (installation) | Cached | Cached |
| `COPY . /app/` | Cached | **Redone** |
| `WORKDIR /app` | Cached | **Redone** |
| `RUN` (compilation) | Cached | **Redone** |

The terminal flags a reused step with `CACHED` (current builder, BuildKit) or `Using cache` (old builder).

> **Pitfall:** believing that Docker behaves like [`make`](/?c=langages&s=c&p=makefiles), the build tool that only recompiles modified files thanks to the intermediate files (*objects*) already produced. A `RUN make` placed after a redone copy starts from a fresh container, without the previous build's objects: it recompiles everything.

## `COPY`: a copy taken at build time

The image contains the files as they were during `docker build`. Modifying the file on the host afterwards changes neither the image nor the container.

```text
host: page.txt ("old") --docker build--> image ("old") --docker run--> container
host: page.txt ("new")                   image ("old")   still "old"
```

| Step after the change | Content served |
|---|---|
| New container, without rebuilding | Old |
| Image rebuilt, **old** container restarted | Old |
| Image rebuilt, **new** container | New |

With [Docker Compose](/?c=infrastructure-devops&s=docker&p=docker-compose), [`docker compose up -d --build`](/?c=infrastructure-devops&s=docker&p=docker-compose#rebuild-after-a-change-to-the-dockerfile) rebuilds then recreates the containers. When in doubt, open the file actually served (for example the stylesheet in the browser) and look for the change.

The other choice is the [bind mount](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#named-volumes-vs-bind-mounts), which plugs a host folder into the container at startup:

| | `COPY` | Bind mount |
|---|---|---|
| Where the files are | A copy in the image | On the host |
| To provide at runtime | Nothing, the image is self-contained | The folder, present on the machine |
| After a change | Rebuild and recreate the container | Visible right away |

## Downloading a file and verifying it

A **fingerprint** (*hash*) is a string of characters computed from a file: one modified byte changes it entirely. `sha256sum` computes it with the SHA-256 algorithm. You note the version and the expected fingerprint in `ARG`, and the build fails if they do not match.

```dockerfile
FROM alpine:3.22
# curl downloads a file; apk is Alpine's package manager
RUN apk add --no-cache curl
# wanted version and fingerprint published by the author (values to replace)
ARG VERSION=1.0
ARG FINGERPRINT=replace_with_the_published_fingerprint
# -f fails on an HTTP error, -sS stays quiet except on error, -L follows redirects,
# -o names the file; then "fingerprint, TWO spaces, name" is checked by -c
RUN curl -fsSLo tool.tar.gz "https://example.org/tool-${VERSION}.tar.gz" \
    && echo "${FINGERPRINT}  tool.tar.gz" | sha256sum -c -
```

[`curl`](https://curl.se) is the download tool; `&&` only runs what follows if the previous command succeeded. The final `-` makes it read the line to check from the command's input.

| Result | `sha256sum` message | Build |
|---|---|---|
| Identical fingerprints | `tool.tar.gz: OK` (wording varies with language and system) | Continues |
| Different fingerprints | `tool.tar.gz: FAILED` | Stops |

| Pitfall | Explanation |
|---|---|
| `sha256:` prefix | The programming interface (API) of the releases published on [GitHub](https://github.com), a code hosting service, prefixes the fingerprint this way: remove the prefix, `sha256sum -c` does not expect it |
| Believing you are protected from everything | If the file and the fingerprint are published in the same place, you detect corruption, not a [compromised source](/?c=securite&s=cybersecurite&p=securite-des-dependances) |

## Multi-stage builds

A multi-stage build separates the **compilation** environment (heavy: compiler, build tools) from the **runtime** environment (light: only the final program). The [result of a compilation](/?c=langages&s=c&p=compilation) does not need the *toolchain* that produced it.

```dockerfile
# Step 1: Compilation, using the entire Go toolchain
FROM golang:1.22 AS builder
WORKDIR /app
COPY . .
RUN go build -o serveur

# Step 2: Execution, minimal image without any compilation tools
FROM alpine:3.19
# takes back the only binary produced by the "builder" stage
COPY --from=builder /app/serveur /usr/local/bin/serveur
CMD ["server"]
```

Only the `serveur` binary (the executable file produced) goes into the final image: the [Go](https://go.dev) compiler (several hundred MB) is not part of it.

## `.dockerignore`

Works like [`.gitignore`](/?c=qualite-performance-et-outils&s=git&p=gitignore) but for `docker build`: the listed files are never sent to the Docker engine, even with a `COPY . .`.

```text
# installed libraries, reinstalled in the image
node_modules/
# Git history
.git/
# logs
*.log
# local secrets
.env
```

Excluding `node_modules/` speeds up the build; excluding `.env` avoids embedding a secret in the image (see [Best practices and security](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite)).

---

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Copying all the code before installing dependencies | They are reinstalled at each change |
| Expecting Docker to recompile only the modified file | Everything after the copy is redone |
| Modifying a file without rebuilding the image or recreating the container | The old version is still served |
| Keeping the container alive with `sleep infinity` or `tail -f` | The failure of the real service is masked |
| Leaving the service in the background behind `&` | PID 1 ends, the container stops |
| Omitting `exec` before `"$@"` | The service may not receive the stop signal |
| `CMD ["sleep 1"]` or `${VARIABLE}` in list form | Program not found, or text not replaced |
| Startup script not re-runnable | The container fails at each restart |
| Assuming a program is present in a slim image | The command does not exist |

## Best practices

| Practice | Why |
|---|---|
| Copy the dependency files before the source code | The cache avoids a reinstall |
| Run the real service in the foreground, as PID 1 | The container follows the service's state |
| End an entrypoint script with `exec "$@"` | The service receives signals |
| Write one element per argument in list form | The command is run as is |
| Test for the resource's existence in the startup script | Restarting breaks nothing |
| Verify the fingerprint of a downloaded file | An altered file stops the build |
| Use a multi-stage build | Only the final program is delivered |
| Keep a `.dockerignore` | Lighter build, secrets excluded |

## Key Takeaways

| Notion | Summary |
|---|---|
| Dockerfile | The recipe of an image, instruction by instruction |
| `RUN` / `CMD` | During the build / at each startup |
| Cache | Per instruction: a redone instruction drags all the following ones |
| `COPY` / bind mount | Copy frozen at build / host folder seen live |
| PID 1 | The container lives exactly as long as it does |
| `ENTRYPOINT` + `CMD` | Fixed preparation followed by a replaceable command |
| Tools | `FROM`, `WORKDIR`, `COPY`, `RUN`, `CMD`, multi-stage builds, `.dockerignore` |
