---
order: 3
---

# Essential Commands

## Build and Run

```bash
# Builds an image named "my-app" with tag "1.0" from the Dockerfile in the current directory
# (.)
docker build -t my-app:1.0 .
docker run my-app:1.0             # Launch a container from this image
```

Common options for `docker run`:

```bash
docker run -d --name server -p 8080:80 my-app:1.0
```

| Option | Effect |
|---|---|
| `-d` | Detached: the container runs in the background, and the terminal remains available, same principle as `&` in [Bash](/?c=shells&s=bash&p=bash) |
| `--name` | Give the container an explicit name, rather than a randomly generated identifier |
| `-p 8080:80` | Publish the port: the container's port `80` becomes accessible on the host's port `8080` (see [Volumes and Networks](/?c=docker&p=volumes-et-reseaux)) |
| `-it` | Interactive + pseudo-terminal (*tty*): required for a container with which you want to interact directly (e.g., a shell) |
| `--rm` | Automatically deletes the container as soon as it stops: useful for one-time use, preventing stopped containers from piling up |
| `-e VAR=value` | Sets an environment variable in the container |

## Monitor what's running

```bash
docker ps                  # running containers
docker ps -a               # All containers, including those that have been stopped
docker logs server         # Standard/error output from the "server" container
docker logs -f server      # Monitors logs in real time (equivalent to `tail -f`)
```

From the host system’s perspective, a container is just one process among many: `docker ps` is equivalent to `ps aux` filtered to show only processes launched by Docker (see the chapter [Process Management](/?c=shells&s=bash&p=gestion-des-processus), under the Bash section).

### A finished container stays listed

The [PID 1](/?c=infrastructure-devops&s=docker&p=dockerfile#the-container-exists-for-exactly-as-long-as-its-main-process-pid-1) is the main process of the container: when it ends, the container stops. Without `--rm`, it is not removed for all that.

```bash
# echo prints a word then ends: the container stops right away
docker run --name end-test alpine:3.22 echo hello
# -a also lists stopped containers; the STATUS column shows "Exited (0) ..."
docker ps -a
# removes the stopped container
docker rm end-test
```

The number in parentheses is the **exit code**: the value a program leaves when it ends.

| `STATUS` | Meaning |
|---|---|
| `Exited (0)` | Ended without error |
| `Exited (3)` (or another number than 0) | Ended in error, here with code 3 |

The container stays in the list until `docker rm`.

## Entering a Running Container

```bash
docker exec -it server sh     # Opens an interactive shell inside the "server" container
```

Useful for inspecting the status of a container that is already running (files, environment variables, internal processes) without having to restart it.

The program launched by `docker exec` is one more process, not PID 1:

```bash
# container whose PID 1 is sleep
docker run -d --name exec-test alpine:3.22 sleep 20
# ps, launched by exec, sees itself with another PID
docker exec exec-test ps
# removes the container
docker rm -f exec-test
```

```text
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 20
    7 root      0:00 ps
```

Leaving the shell opened by `exec` therefore does not stop the container.

## Shut Down and Clean Up

```bash
# Sends SIGTERM, allowing the container to shut down properly (see [signal
# table](/?c=shells&s=bash&p=gestion-des-processus), Bash section)
docker stop server
docker kill server         # sends SIGKILL, causing an immediate and unconditional shutdown
docker rm server           # Removes a stopped container
docker rmi my-app:1.0      # removes an image
```

> **Note:** `docker stop` and `docker kill` show exactly the same SIGTERM → SIGKILL hierarchy as described in the chapter on process management: Docker does not reinvent a shutdown mechanism; it controls the host system’s mechanism.

```bash
docker system prune        # Removes stopped containers, unused images, and unused build caches
```

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Running one-off containers without `--rm` | Stopped containers pile up in `docker ps -a` |
| Never cleaning up | Stopped containers and unused images take up disk space |
| Using `docker kill` right away | The program has no time to stop cleanly |

## Best practices

| Practice | Why |
|---|---|
| `--rm` for a one-off container | It is removed as soon as it stops |
| `docker stop` before `docker kill` | Clean shutdown first, forced shutdown afterwards |
| Read the code of `Exited (...)` | It says whether the program ended in error |
| Run `docker system prune` from time to time | Unused leftovers are removed |

## Key Takeaways

| Need | Commands |
|---|---|
| Build and run | `docker build`, `docker run` |
| Observe and enter | `docker ps`, `docker ps -a`, `docker logs`, `docker exec` |
| Stop and remove | `docker stop`, `docker kill`, `docker rm`, `docker rmi`, `docker system prune` |
| `run` options | `-d` (detached), `-p` (publish a port), `-e` (environment variable), `--rm` |
