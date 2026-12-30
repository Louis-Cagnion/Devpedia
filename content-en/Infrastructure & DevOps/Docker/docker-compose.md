---
order: 5
---

# Docker Compose

A real-world project rarely involves just a single container: an API, its database, a cache, a **reverse proxy** (a server that receives all incoming requests and redirects them to the correct internal service, [Nginx](https://nginx.org) or [Traefik](https://doc.traefik.io/traefik/) for example, acting as a single entry point)... Chaining `docker run` commands manually quickly becomes unmanageable. **Docker Compose** describes all these services in a single declarative file in [**YAML**](https://yaml.org/spec/1.2.2/) format (*YAML Ain’t Markup Language*: a text format structured by indentation, widely used for configuration), `docker-compose.yml`, and starts them all together.

## A complete example

```yaml
services:
  api:
    build: .                    # Builds the image from the Dockerfile in the current directory
    ports:
      - "8080:3000"
    environment:
      - DATABASE_URL=mysql://base:3306/app
    depends_on:
      - base

  base:
    image: mysql:8               # Uses an existing image directly; no build required
    volumes:
      - data-mysql:/var/lib/mysql
    environment:
      - MYSQL_ROOT_PASSWORD=changeme

volumes:
  data-mysql:
```

```bash
docker compose up -d        # Builds (if necessary) and starts all background services
docker compose logs -f api  # Monitors the logs of a specific service
docker compose down         # Stops and deletes containers (named volumes remain intact)
```

> **YAML is case-sensitive**, just like [Python](/?c=langages-de-programmation&s=python&p=python): two lines at the same level must have the same indentation, and tabs are generally invalid (YAML only accepts spaces). An indentation error silently alters the document’s structure rather than causing an explicit error: this should be checked first in the event of unexpected behavior.

## What Compose automates

- **The network**: All services from the same file are automatically placed on a shared network: `base` is already accessible by name at `api`, without the need for a manual `docker network create` (see [Volumes and Networks](/?c=docker&p=volumes-et-reseaux)).
- **The startup order**: `depends_on` starts `base` before `api`. This guarantees the container’s **startup** order, but does not ensure that the internal service (in this case, [MySQL](https://dev.mysql.com/doc/)) is already ready to accept connections: an application that connects too early must still provide for a retry (see [Waiting Without Wasting Time](/?c=performance&p=attentes-et-temps-morts), under the Performance section) rather than assuming that the database will respond immediately.
- **Volumes declared once**: `data-mysql`, defined at the bottom of the file, is created automatically if it does not yet exist.

## A service's volumes

The `volumes:` key of a service [mounts](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#named-volumes-vs-bind-mounts) folders into its container. The form of the source, to the left of the `:`, decides the mount type:

| Notation | Source | Mount |
|---|---|---|
| `./pages:/srv/pages` | A path | **Bind mount**: a folder of the host (the machine running Docker) |
| `data:/srv/data` | A bare name | **Named volume**, to declare in the `volumes:` section at the bottom |
| `./pages:/srv/pages:ro` | `:ro` (*read only*) at the end of the line | The container reads the folder but cannot write to it |

```yaml
services:
  site:                              # service name
    image: alpine:3.22               # small Linux image
    volumes:
      - ./pages:/srv/pages:ro        # host folder, read-only
      - data:/srv/data               # named volume
    command: ["ls", "/srv/pages"]    # lists the mounted folder then stops

volumes:
  data:                              # declaration of the named volume
```

### Checking the file without running anything

`docker compose config` reads the file and prints its full version, paths computed.

```bash
# prints the configuration as Compose understands it
docker compose config
# keeps only errors: silent if the file is valid
docker compose -f compose.yaml config > /dev/null
```

`-f` names the file to read. `> /dev/null` [discards the normal output](/?c=langages&s=bash&p=redirections-et-pipes). Excerpt of the output for the bind mount above:

```text
      - type: bind
        source: /home/user/project/pages
        target: /srv/pages
        read_only: true
        bind:
          create_host_path: true
```

| Line | What it teaches |
|---|---|
| `source:` | `./pages` starts from the folder of the compose file, not from where the command is typed |
| `create_host_path: true` | A missing source folder is created empty (owned by `root`, the administrator) |

A typo in the path therefore causes no error: the service sees an [empty folder](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#when-the-host-folder-does-not-exist).

A named volume forgotten in the bottom section, on the other hand, makes reading the file fail (here service `a`, volume `vol`):

```text
service "a" refers to undefined volume vol: invalid compose project
```

### A service may have no volume

A **stateless** service keeps no data of its own. This is the case of a database administration tool such as [Adminer](https://www.adminer.org): its files are in the image, and it acts on the database by sending it queries over the network. The data volume concerns only the database server.

### `docker run` does not read the compose file

A service's `volumes:`, `ports:` and `networks:` only apply with `docker compose`. Launched with `docker run`, the same image has none of these settings.

```bash
# the service mounts ./pages: the list of files is printed
docker compose up
# same image without -v: "ls: /srv/pages: No such file or directory"
docker run --rm alpine:3.22 ls /srv/pages
```

If the image already contains the folder but empty, the program only shows an empty folder, without error. With `docker run`, the mount is requested with [`-v`](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#named-volumes-vs-bind-mounts).

## Rebuild after a change to the Dockerfile

Compose does not automatically rebuild an image on every `up` if it already exists in the cache:

```bash
docker compose up -d --build   # Forces the images to be rebuilt before starting
```

At build time, this warning may appear:

```text
Docker Compose is configured to build using Bake, but buildx isn't installed
```

[Bake](https://docs.docker.com/build/bake/) is a Docker build tool, provided by the [buildx](https://github.com/docker/buildx) extension. The warning reports its absence and does not stop the build: the image is still built.

### `KeyError: 'ContainerConfig'` with `docker-compose`

`docker-compose`, with a hyphen, is the old version 1 program, written in [Python](/?c=langages-de-programmation&s=python&p=python). `docker compose`, without a hyphen, is version 2, built into the `docker` command. With `docker-compose` 1.29.2, a second `up --build` can fail with this message:

```text
KeyError: 'ContainerConfig'
```

`KeyError` is the error Python raises when a program asks for a **key** (the name under which a piece of data is stored) that does not exist. The old container can then keep running: the site answers, but with the files from before the rebuild.

```bash
# first removes the old containers, then rebuilds
docker-compose down
docker-compose up --build
# or use version 2
docker compose up --build
```

## Automatic restart in the event of a crash

By default, a container that crashes remains stopped; `restart` defines the appropriate course of action:

| Value | Behavior |
|---|---|
| `no` (default) | Never restart automatically |
| `on-failure` | Restarts only if the main process terminates with an error code |
| `always` | Always restarts, even after a `docker stop` followed by a restart of the Docker daemon |
| `unless-stopped` | Same as `always`, unless the container was explicitly stopped (`docker stop`) before the daemon restarted |

```yaml
services:
  api:
    build: .
    restart: unless-stopped   # Restarts after a crash or a reboot of the host machine
```

## Explicitly declare your network

Compose creates a default network even without a `networks:` section (see above); it’s still preferable to declare it explicitly if you want to give it a clear name or set up multiple separate networks (e.g., to isolate the database from the rest):

```yaml
services:
  api:
    networks:
      - my-network
  base:
    networks:
      - my-network

networks:
  my-network:
```


## Pitfalls

| Pitfall | Consequence |
|---|---|
| Badly indenting the YAML | The structure of the document can change without an explicit error |
| Assuming a service is ready as soon as it starts | `depends_on` only guarantees the launch order |
| Forgetting to declare a named volume at the bottom of the file | `refers to undefined volume` |
| Getting a bind mount path wrong | An empty folder is created, without error |
| Running the image with `docker run` expecting the compose file settings | No volume, port or network of the service |

## Best practices

| Practice | Why |
|---|---|
| Plan for a connection retry in the application | The database may not answer at the very first moment |
| Declare the networks to be named or isolated | Only the services concerned see each other |
| Run `docker compose config` after a change | The file is validated without starting anything |
| Add `:ro` to a mount the service only reads | It cannot modify the host's files |
| Pass passwords through [Compose secrets](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#docker-compose-secrets-vs-simple-environment-variables) | A mounted file, not an environment variable |


## Key Takeaways

| Notion | Summary |
|---|---|
| Docker Compose | Several services described in a YAML file, started together |
| Network | A shared network is created automatically |
| `depends_on` | Orders the startup, without waiting for the service to be ready |
| A service's volumes | A path gives a bind mount, a bare name a named volume |
| Tools | `docker compose up -d`, `logs -f`, `down`, `config`, `restart: unless-stopped` |
