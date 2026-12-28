---
order: 1
---

# Basic Concepts

## Container vs. Virtual Machine

A **virtual machine** (VM) virtualizes hardware: it runs its own kernel and boots up like a full-fledged computer, which makes it resource-intensive (several GB, taking tens of seconds to boot) but completely isolated from the host. A **container** is lighter: it is a standard process on the host system that **shares the** host’s **kernel** but runs in an environment isolated from the rest of the system.

```text
Virtual machine        Container
┌─────────────────┐    ┌─────────────────┐
│   Application   │    │   Application   │
├─────────────────┤    ├─────────────────┤
│    Libraries    │    │    Libraries    │
├─────────────────┤    ├─────────────────┤
│  Guest kernel   │    │  Docker engine  │
├─────────────────┤    ├─────────────────┤
│   Hypervisor    │    │   Host kernel   │
├─────────────────┤    └─────────────────┘
│   Host kernel   │
└─────────────────┘
```

**The hypervisor** is the software layer that creates and manages virtual machines by allocating physical resources (CPU, memory) among them: it is this additional layer, which is absent in a container, that explains the difference in size between the two approaches.

> **Direct consequence:** a Linux container cannot run natively on Windows or macOS: [Docker Desktop](https://docs.docker.com/desktop/) actually launches a small Linux VM on those platforms to host the containers. On a Linux server, however, no virtualization layer is required.

## Under the Hood: Namespaces and cgroups

Container isolation relies on two mechanisms in the Linux kernel, not on a technology specific to Docker:

- **Namespaces** isolate what a process *sees*: its own process tree (it believes it is PID 1), its own file system, its own network interface... A process in one namespace cannot see or affect what is happening in another namespace.
- **Cgroups** (*control groups*) limit what a process *can consume*: CPU, memory, and disk bandwidth. This is what prevents a container from exhausting all the host machine's resources.

Docker orchestrates these two mechanisms, which are already present in the kernel, to create the illusion of an isolated machine at a lower cost.

### The proof: a host process

A **process** is a running program, identified by a number, the **PID** (see [Process management](/?c=langages&s=bash&p=gestion-des-processus)). On a Linux host, the same program can be observed from inside and from outside the container:

```bash
# starts in the background (-d) a container "test" that waits 300 seconds (sleep)
docker run -d --name test alpine:3.22 sleep 300
# runs ps (process list) INSIDE the container
docker exec test ps
# on the host: lists the processes (ps aux) and keeps the lines containing "sleep 300"
ps aux | grep "[s]leep 300"
# removes the container (-f: even while running)
docker rm -f test
```

[`alpine`](https://alpinelinux.org) is a very small Linux image. The brackets of `[s]leep` prevent `grep` from [finding its own line](/?c=infrastructure-devops&s=docker&p=dockerfile#who-is-pid-1).

```text
# seen from the container
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 300
    7 root      0:00 ps
# seen from the host (abbreviated columns)
root      694944  ...  sleep 300
```

| Point of view | PID of `sleep` | What else it sees |
|---|---|---|
| In the container | 1 | Only the container's processes |
| On the host | An ordinary number (here 694944, different at each try) | All the processes of the machine |

It is a single process, seen through two namespaces. Run without `-d`, the `docker run` client also appears in the host's list: it is the program that transmits the request, not the container.

With a [virtual machine](/?c=infrastructure-devops&s=administration-systeme&p=virtualisation-et-choix-dos), the host would not see this `sleep`: it would only see the program that runs the machine, for example [`qemu-system-x86_64`](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2). This contrast is deduced from the diagram above, it was not verified by a test.

## Image vs. Container

An **image** is an immutable, read-only template: a fixed filesystem (a minimal distribution, installed dependencies, and the application code) plus metadata (command to run at startup, exposed ports, etc.). A **container** is a running instance of this image, with a thin writable layer added on top.

```text
Image (read-only)  -->  docker run  -->  Container
                                         (image + writable layer + process)
```

A single image can therefore launch multiple independent containers, each with its own writable layer: modifying a container never alters the image from which it was created.

## Images are built in layers

An image is built up in **layers**, each corresponding to an instruction in the [Dockerfile](/?c=docker&p=dockerfile): install a package, copy code, etc. These layers are shared and cached across images: if two images share their first layers (e.g., the same base image), Docker stores and downloads them only once.

> **Note:** This is automatic content-based deduplication, based on the same principle as [Git object storage](/?c=git&p=architecture-interne): two identical layers produce the same identifier and are never duplicated on disk.

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Confusing image and container | You think you modify the image by modifying a container: it never changes |
| Taking a container for a small virtual machine | You lend it an airtightness it does not have: the kernel is [shared](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#container-isolation-is-not-the-same-as-virtual-machine-isolation) |

## Best practices

| Practice | Why |
|---|---|
| Remember that isolation comes from the Linux kernel (namespaces, cgroups) | Its security limits are better assessed |
| Modify the image (through its Dockerfile), not the container | The change applies to all containers created afterwards |

## Key Takeaways

| Notion | Summary |
|---|---|
| Container | A host process, isolated (namespaces and cgroups), that shares its kernel |
| Virtual machine | Virtualized hardware with its own kernel, heavier |
| Image | A read-only template, built in layers |
| Image and container | The container is a running instance of the image |
| Tools | No commands to master here: the vocabulary serves the following chapters |
