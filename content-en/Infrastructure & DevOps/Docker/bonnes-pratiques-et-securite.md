---
order: 6
---

# Best Practices and Security

## A minimal image

Every package installed in an image is a **potential attack surface** (one more potential entry point that an attacker could exploit: a vulnerability in a package that is never used is still a vulnerability) and adds extra weight to the download. Opt for a minimal base image ([`alpine`](https://alpinelinux.org), or a variant `-slim`) and a [multi-stage build](/?c=docker&p=dockerfile) to deliver only what is strictly necessary for execution, never the compilation tools.

## Pin versions; never use `latest` in production

```dockerfile
# avoid: the actual content of "latest" changes over time, without notice
FROM node:latest
# reproducible: the same Dockerfile always builds the same thing
FROM node:20.11.1
```

An image `latest` that silently changes during a deployment fails in the worst possible way: the build succeeds, but with content different from the last time; it would be better if a missing version caused the build to fail explicitly rather than building anyway with unpredictable content.

## Never run a container in `root`

By default, a process in a container runs as `root`; an explicit `USER` in the Dockerfile limits the damage if the container is compromised:

```dockerfile
RUN adduser -D monapp
USER monapp
```

This precaution aligns with the [principle of least privilege](/?c=domain-specific-languages-dsl&p=sql) previously discussed in the context of a database login account, under the SQL section: a process should never have more privileges than it actually needs.

A container running as `root` bypasses the permissions on everything [mounted from the host](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#who-owns-the-written-files) into it: limiting mounts and defining `USER` reduces this risk.

### Isolation and least privilege: two defenses

| Defense | What it limits | Example |
|---|---|---|
| Container isolation | What the program **sees** | It does not see the host's processes |
| Least privilege | What the program is **allowed to do** | A non-`root` `USER` cannot modify `root`'s files |

They complement each other: if a program is compromised (an attacker takes control of it), each one reduces the possible damage.

## Never embed secrets in an image

A value passed via `ENV` or `ARG` remains readable in the image's metadata (`docker history`), even after a multi-stage build that does not copy it into the final image: the secret existed in an intermediate layer, and that layer remains inspectable.

```dockerfile
# AVOID: The password remains visible in the image history
ARG DB_PASSWORD=motdepasse123
```

Secrets must be injected **at runtime** (environment variables passed to `docker run -e`, files mounted via a volume, or a dedicated secret manager), never hardcoded into any layer of the image, the same principle as never committing an API key to the source code (see the chapter [Securing Your Data](/?c=langages-de-programmation&s=php&p=securite), [PHP](/?c=langages-de-programmation&s=php&p=php) section).

### Docker Compose Secrets vs. Simple Environment Variables

An environment variable (`environment:` in Compose) remains readable by anyone who can inspect the container (`docker inspect`, or read `/proc/<pid>/environ` from the host), sufficient for ordinary configuration, but not well-suited for a password. Compose **secrets** are instead stored in a file, mounted as read-only only in containers that explicitly declare it:

```yaml
services:
  base:
    secrets:
      - db_password        # Mounted as read-only in /run/secrets/db_password

secrets:
  db_password:
    file: ./secrets/db_password.txt   # Never committed; see .gitignore
```

The application then reads the password as a regular file (`cat /run/secrets/db_password`) rather than as an environment variable: a secret set up this way does not appear in `docker inspect` or in the process's environment variables.

## `.dockerignore` systematic

Without a [`.dockerignore`](/?c=docker&p=dockerfile), a `COPY . .` will include everything in the directory, including a local `.env`, a complete `.git/`, or forgotten configuration credentials. The minimum list of items to exclude: `.git/`, `.env`, `node_modules/` (or equivalent), and any log files.

## Container isolation is not the same as virtual machine isolation

A container shares the host machine's kernel (see [Basic Concepts](/?c=docker&p=concepts-de-base)): a vulnerability in this kernel, or a misconfiguration (container launched in privileged mode `--privileged`, Docker socket mounted inside a container) could allow an attacker to escape and gain direct access to the host. A VM provides a much more secure hardware boundary. For a publicly exposed and particularly sensitive service, this difference should be a key factor in choosing between a container and a VM: Docker isolates processes, not kernels.

Kernel sharing can be observed on a Linux host:

```bash
# uname -r prints the kernel version: here the host's
uname -r
# same command in a container: same version
docker run --rm alpine:3.22 uname -r
```

A kernel flaw therefore affects all the containers of the host. A virtual machine has its own kernel.

## A database in a container?

Keeping a production database in a container is a trade-off, not a rule. The data remain if they are placed in a [volume](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux), a storage space outside the container.

| To weigh | Question to ask |
|---|---|
| Storage | How does the container access the disk? |
| Network | How do the applications reach the database? |
| Performance | Does access to disk and network remain fast enough? |
| Maintenance | Does the container simplify the team's updates and backups? |

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Using `latest` in production | Unpredictable content from one build to the next |
| Passing a secret via `ARG` or `ENV` | Readable in the image history, even after a multi-stage build |
| Leaving the container as `root` with host folders mounted | File permissions are bypassed |
| Running with `--privileged` or mounting the Docker socket | The host can be reached |
| Taking a container for a virtual machine | A kernel flaw affects all containers |

## Best practices

| Practice | Why |
|---|---|
| Start from a minimal image, built in several stages | Smaller attack surface |
| Pin the version of each base image | The build stays reproducible |
| Define a non-`root` `USER` and limit mounts | A compromised program does less damage |
| Inject secrets at runtime (variable at launch, mounted file, dedicated manager) | They are not baked into the image |
| Keep a `.dockerignore` | `.env` and `.git/` stay out of the image |

## Key Takeaways

| Notion | Summary |
|---|---|
| Minimal image | Reduces the attack surface |
| `root` and secrets | Neither `root` in the container, nor secrets in the layers |
| Isolation and least privilege | What is seen / what one is allowed to do |
| Shared kernel | The boundary is less airtight than that of a virtual machine |
| Tools | `USER`, Docker Compose secrets, `.dockerignore` |
