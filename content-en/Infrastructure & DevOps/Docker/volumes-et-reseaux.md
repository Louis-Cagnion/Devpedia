---
order: 4
---

# Volumes and Networks

## A container's file system is ephemeral

A [container](/?c=infrastructure-devops&s=docker&p=concepts-de-base) writes its files into its **writable layer**, a space of its own, laid on top of its image. This layer disappears when the container is removed. What starts from scratch is the **creation** of a container, not its restart.

| Action | Writable layer |
|---|---|
| `docker stop` then `docker start` (stop, restart the same container) | Kept |
| `docker rm` (remove) then `docker run` (create) | Lost: the new container starts again from the image |
| `docker compose up -d --force-recreate` | Lost: the containers are recreated |

```bash
# creates a container named test, which keeps running 10 minutes (-d: in the background)
docker run -d --name test alpine:3.21 sleep 600
# writes a file into its writable layer
docker exec test sh -c 'echo note > /note.txt'
# stops then restarts the same container
docker stop test
docker start test
# prints "note": the file is still there
docker exec test cat /note.txt
# removes the container (-f: even while running), and its layer with it
docker rm -f test
```

[Docker Compose](/?c=infrastructure-devops&s=docker&p=docker-compose) describes and runs several containers from a file. It recreates a container when its configuration changes, or on demand with `--force-recreate`. To keep data beyond that, you need a **volume**: a storage space placed outside the container, then **mounted** (plugged) onto one of its folders.

```bash
# -d: background; -e: environment variable (the password required by the image)
# -v: mounts the my-data volume on MySQL's data folder
docker run -d -e MYSQL_ROOT_PASSWORD=test -v my-data:/var/lib/mysql mysql:8
```

Here, `my-data` is a **named volume**, managed by Docker and stored independently of any container. Removing the container does not remove the volume: a new container attached to the same volume finds the data of the [MySQL](https://dev.mysql.com/doc/) [database](/?c=donnees&s=bases-de-donnees&p=bases-de-donnees) again.

## Named volumes vs. bind mounts

A **bind mount** mounts into the container a folder of the **host**, that is, of the machine running Docker.

| | Volume name | Bind mount |
|---|---|---|
| Location | Managed by Docker; internal path not relevant | A **specific** path on the host machine |
| Syntax | `-v my-data:/path` | `-v /host/path:/path` (the host path begins with `/` or `./`) |
| Typical use | Persistent data from a database or service | Source code under development, to see changes without rebuilding the image |

```bash
# $(pwd) is replaced by the terminal's current folder, mounted here on /app
docker run -v "$(pwd):/app" mon-app:1.0
```

The difference between a bind mount and a copy into the image is detailed in [The Dockerfile](/?c=infrastructure-devops&s=docker&p=dockerfile#copy-a-copy-taken-at-build-time).

### A mount masks what the image contained

> **A common pitfall in development:** a bind mount on `/app` completely masks what the image had copied to that location at build time. If the image installs its dependencies in `/app/node_modules` (the library folder of a [Node.js](https://nodejs.org) program) and the host folder does not have them, the container starts without them.

An **empty** named volume behaves differently: at the first mount, Docker copies into it what the image contained at that location.

### When the host folder does not exist

| Way of mounting | Folder absent on the host |
|---|---|
| `-v /absent/path:/data` | Docker creates it, empty, owned by `root` |
| `--mount type=bind,source=/absent/path,target=/data` (long form) | Error `bind source path does not exist` |

With `-v`, a typo in the path therefore goes unnoticed: the container sees an empty folder.

### Who owns the written files

On Linux, each file belongs to a user, identified by a number, the **UID**. `root`, the administrator, has number 0. A container shares the [kernel](/?c=infrastructure-devops&s=docker&p=concepts-de-base#under-the-hood-namespaces-and-cgroups) (the core of the system) of the host: with the usual installation of Docker on Linux, the container's `root` is the same user 0 as the host's.

```bash
# creates on the host the folder to share
mkdir share
# the container, running as root, creates an empty file in this folder
docker run --rm -v "$(pwd)/share:/share" alpine:3.21 touch /share/note.txt
# on the host: lists the folder with owners and permissions
ls -l share
# -rw-r--r-- 1 root root 0 ... note.txt
```

`--rm` removes the container as soon as it has finished. How to read the output of `ls -l` is explained in [Permissions and files](/?c=langages&s=bash&p=permissions-et-fichiers). An ordinary user cannot modify `note.txt`. Defining a [non-`root` user](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#never-run-a-container-in-root) limits this problem.

### Do not mount a folder used for something else

At startup, some images change the owner of the mounted folder. This is the case of the [PostgreSQL](https://www.postgresql.org/docs/) image (a database): even before checking that its data folder is empty, it gives it to its `postgres` user (UID 999), with permissions `700` (only the owner can access it).

```bash
# project/ already contains two files of yours (your UID is 1000 here)
docker run --rm -e POSTGRES_PASSWORD=test \
  -v "$(pwd)/project:/var/lib/postgresql/data" postgres:17
# initdb: error: directory "/var/lib/postgresql/data" exists but is not empty
```

`initdb`, the program that prepares a new database, refuses a non-empty folder. The harm is nevertheless done:

| `project/` on the host | Before | After |
|---|---|---|
| Owner of the folder and files | UID 1000 | UID 999 |
| Folder permissions | `775` | `700` |
| `ls project` by its author | Works | `Permission denied` |

`ls -l` then shows the name of the host account that has number 999, or that number alone. The mounted path depends on the image version: the image documentation gives the right one.

## Listing and removing volumes

```bash
# lists all the volumes of the machine
docker volume ls
# lists those no container uses (dangling: "left behind")
docker volume ls -f dangling=true
# removes a volume and its data
docker volume rm my-data
```

| Situation | Result |
|---|---|
| Volume used by a container, even stopped | Refused: `volume is in use` |
| Container removed, then `docker volume rm` | Volume and data removed |
| Reusing the same name with `-v` afterwards | A **new** volume is created, without the old data |

The downside of a named volume: managed by Docker, it is less visible than a folder. Its data outlives the container, and sensitive data can be forgotten in it. Reviewing `docker volume ls` from time to time reveals them.

## A named volume pinned to a specific host path

Docker allows a hybrid: a named volume (managed and listed as such) whose **driver**, the component that handles storage, points to a chosen folder of the host. In Compose, this is written in [YAML](https://yaml.org/spec/1.2.2/), a text format structured by indentation:

```yaml
volumes:                 # volumes declared by the project
  db_data:               # volume name
    driver: local        # Docker's default driver
    driver_opts:         # options passed to the driver
      type: none         # no particular filesystem to mount
      o: bind            # mount of an existing folder
      device: /home/user/data/db   # host folder, absolute path
```

This volume appears in `docker volume ls`, while being attached to a known folder, rather than the internal path of default volumes (`/var/lib/docker/volumes/...`).

| Point to know | Behavior |
|---|---|
| Folder absent when the container starts | Error `no such file or directory`: create it first with `mkdir -p` |
| `docker volume rm` or `docker compose down -v` | The volume is removed, the host folder and its content **remain** |

`mkdir -p` creates the folder and its missing parents. `docker compose down -v` stops the project and removes its volumes.

> **Best practice:** use this technique whenever you need to know precisely where to back up a volume's data, without giving up management through the `docker volume` commands.

## Networking: Containers are identified by their names

A **Docker network** is a virtual network that links containers. Its common type, **bridge**, gives each container its own [IP address](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#the-ip-address-identifying-a-machine). Resolving a name into an address (the principle of [DNS](/?c=reseau&s=services-reseau&p=dns-resolution)) depends on the network:

| Network | Where it comes from | Reaching a neighbor by name | By IP address |
|---|---|---|---|
| `bridge`, shipped with Docker | Used when `docker run` specifies nothing | **No** | Yes |
| User-created network | `docker network create` or Compose | Yes | Yes |

`ping` sends a small message to a machine and waits for its answer.

```bash
# container a on the default bridge network
docker run -d --name a alpine:3.21 sleep 600
# another container of the same network tries to reach a by name
docker run --rm alpine:3.21 ping -c 1 a
# ping: bad address 'a'
```

```bash
# creates a network named mon-reseau
docker network create mon-reseau
# starts the database container on this network
docker run -d --network mon-reseau --name base -e MYSQL_ROOT_PASSWORD=test mysql:8
# starts the application on the same network
docker run -d --network mon-reseau --name api mon-app:1.0
```

From `api`, the database is reached by the name `base` (for example `mysql://base:3306`; 3306 is the [port](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#port-localhost-two-notions-to-know), the number that designates the targeted service). The IP address can change when a container is recreated; the name stays stable.

## Separating networks

Two networks created separately are **isolated**: on Linux, a `ping` to the IP address of a container on another network gets 100% packet loss. Knowing the address does not bypass the separation.

A container can belong to several networks and act as an intermediary. In Compose, a **service** is the description of a container to launch, and the `networks:` key lists its networks:

```yaml
services:                      # containers of the project
  client:                      # only sees the public network
    image: alpine:3.21         # minimal image for the test
    command: sleep 600         # keeps the container running
    networks: [public]
  relay:                       # present on both networks
    image: alpine:3.21
    command: sleep 600
    networks: [public, private]
  base:                        # only sees the private network
    image: alpine:3.21
    command: sleep 600
    networks: [private]
  forgotten:                   # no networks: key
    image: alpine:3.21
    command: sleep 600

networks:                      # networks created by Compose
  public:
  private:
```

```text
   public network           private network    network <project>_default
 client ----- relay ===== relay ----- base            forgotten
              (a single container, two networks)
```

```bash
# starts the four services in the background
docker compose up -d
# from client, tries to reach base
docker compose exec client ping -c 1 base
# ping: bad address 'base'
```

| From | To | Result |
|---|---|---|
| `relay` | `client` and `base` | Answer |
| `client` | `base` | Name not found |
| `forgotten` | `base` | Name not found |
| `client` | `forgotten` | Name not found |

A service without a `networks:` key joins the `<project>_default` network that Compose creates (`<project>`: the project name, by default the folder's). It is therefore no longer a neighbor of the services placed on other networks: one omission is enough to make a name not found.

`relay` forwards nothing on its own: `client` still does not reach `base`. Only a program of `relay` that relays requests bridges them.

This separation applies the **reduction of the exposure surface**: leave reachable only what must be. It differs from the [principle of least privilege](/?c=securite&s=cybersecurite&p=principes-de-developpement-securise#the-principle-of-least-privilege), which limits the rights of each actor.

## Publish a port to the outside world

`EXPOSE` in a [Dockerfile](/?c=infrastructure-devops&s=docker&p=dockerfile) only **documents** a port. `-p` on `docker run` (the `ports:` key in Compose) **publishes** it: a port of the host is redirected to the container.

```bash
# host:8080 --> container:80, on all the host's addresses
docker run -p 8080:80 mon-app:1.0
# same redirection, but reserved for the host machine itself
docker run -p 127.0.0.1:8080:80 mon-app:1.0
```

`127.0.0.1` (or `localhost`) designates the machine itself.

| Publication | Who can reach the service |
|---|---|
| None | The containers of its networks, and the Linux host via the container's internal IP address |
| `-p 8080:80` | Also anyone who reaches the machine on port 8080, local network included |
| `-p 127.0.0.1:8080:80` | The host machine alone on this port |

Two containers on the same network communicate without `-p`. A published port, on the other hand, stays reachable via the host's address from the other Docker networks: isolation does not protect it. Details in the [Docker documentation on port publishing](https://docs.docker.com/engine/network/port-publishing/).

## `host`: Directly share the host's network

```bash
# the container uses the host's network
docker run --network host mon-app:1.0
```

This mode creates no network interface specific to the container: it reuses the host machine's, without the [network namespace](/?c=infrastructure-devops&s=docker&p=concepts-de-base#under-the-hood-namespaces-and-cgroups) (the kernel's partitioning) that normally isolates each container. A port opened by the application is therefore immediately a port open on the host, without `-p` or address translation.

> **Note:** this gain in simplicity (and a bit of network performance) is paid for by the loss of an isolation barrier: a compromised container in `host` mode can reach everything listening on the host's network, like an ordinary program of that machine. For a publicly exposed service, prefer a bridge network created for the application.

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Storing data in the writable layer | Lost as soon as the container is recreated |
| Mounting a bind mount on a folder filled by the image (e.g. `node_modules`) | The image content is masked |
| Getting the host path wrong with `-v` | An empty folder is created |
| Writing as `root` in a bind mount | The files belong to `root` on the host |
| Mounting onto PostgreSQL a folder used for something else | Owner and permissions changed |
| Believing that removing a pinned volume erases the folder | The data stays on the host |
| Relying on names in the default `bridge` network | `bad address` |
| Forgetting `networks:` on a service | It no longer reaches the services of other networks |
| Publishing a port without need | The service is open beyond Docker |
| Using `--network host` | Network isolation disappears |

## Best practices

| Practice | Why |
|---|---|
| Named volume for persistent data | It outlives the container |
| Bind mount for source code under development | Changes are visible without rebuilding |
| Give each bind mount a dedicated folder | No other file is modified |
| Run the container with a non-`root` user | It bypasses the permissions of mounted files less |
| Review `docker volume ls` | Forgotten data is spotted |
| Create one network per group of services that talk to each other | Only what is needed is reachable |
| Publish only the useful ports, on `127.0.0.1` if possible | The exposure surface stays small |
| Avoid `--network host` for a public service | Isolation is kept |

## Key Takeaways

| Notion | Summary |
|---|---|
| Writable layer | Survives a stop, disappears with the container |
| Named volume / bind mount | Storage managed by Docker / specific folder of the host |
| Pinned volume (`driver_opts`) | Named volume attached to a chosen folder |
| User-created network | Containers reach each other by name |
| Default `bridge` network | By IP address only |
| Separate networks | Isolated, even knowing the IP address |
| `-p` / `ports:` | Opens the service outside Docker |
| Tools | `-v`, `--mount`, `docker volume`, `docker network create`, `-p`, `networks:` |
