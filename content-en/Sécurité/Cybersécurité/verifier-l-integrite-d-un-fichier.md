---
order: 26
---
# Verifying the integrity of a downloaded file

A download may arrive damaged, or have been replaced by someone malicious. Verifying its **integrity** means checking that the file received is, byte for byte, the one its author published.

## The fingerprint of a file

A **fingerprint** (or **checksum**) is a short string of characters computed from a file's content by a [hash function](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage). The same content always gives the same fingerprint; a single changed byte gives a completely different one.

```bash
printf 'hello\n' > archive.tar    # creates a test file containing the word "hello"
sha256sum archive.tar             # computes and displays its SHA-256 fingerprint
printf 'x' >> archive.tar         # appends a single character at the end
sha256sum archive.tar             # the fingerprint has nothing in common with the first
```

The first `sha256sum` command displays:

```text
5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03  archive.tar
```

Each **algorithm** (computation method) has its command:

| Command | Algorithm | Length displayed | To protect against forgery |
|---|---|---|---|
| `md5sum` | MD5 | 32 characters | No |
| `sha1sum` | SHA-1 | 40 characters | No |
| `sha256sum` | SHA-256 | 64 characters | Yes, if the reference is trustworthy |

A **collision** is two different contents with the same fingerprint. People know how to craft them on purpose for MD5 ([RFC 6151](https://www.rfc-editor.org/rfc/rfc6151), an **RFC** being an Internet technical reference document) and for SHA-1: the author of a file can thus prepare a second one with the same fingerprint. Crafting a file that imitates the fingerprint of a file **already published by someone else** is a different, far harder attack. When in doubt, choose SHA-256.

## Comparing with the reference

The **reference** is the fingerprint published by the file's author. It is often provided in a **checksum file** (often named `SHA256SUMS`), one line per file:

| Part of a line | Content |
|---|---|
| Start | The expected fingerprint |
| Separator | Two spaces |
| End | The file name |

The `-c` option (*check*) reads these lines, recomputes each fingerprint and compares it. Put the archive and the checksum file in the same folder, then:

```bash
sha256sum -c SHA256SUMS                   # checks all listed files
sha256sum -c --ignore-missing SHA256SUMS  # silently skips the files not downloaded
```

When the download page only shows the fingerprint, you compose the line yourself, instead of comparing 64 characters by eye:

```bash
# the fingerprint copied from the page, TWO spaces, then the file name;
# the final dash makes it read this line from the command's input (here the "|" pipe)
echo "5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03  archive.tar" \
  | sha256sum -c -
```

| Display (system in English) | On a French system | Meaning |
|---|---|---|
| `archive.tar: OK` | `Réussi` | Identical fingerprints |
| `archive.tar: FAILED` | `Échec` | Different content: do not use the file |
| `FAILED open or read` | `Échec d'ouverture ou de lecture` | File listed but missing or unreadable |

The command also reports the result through its [exit code](/?c=langages&s=bash&p=scripts-et-shebang#exit-codes-exit): `0` if everything matches, another number otherwise. A script can therefore stop before using a doubtful file:

```bash
# "&&" only starts the extraction (tar -xf) if the verification succeeded
sha256sum -c SHA256SUMS && tar -xf archive.tar
```

To go further: the same command with MD5 in [the basic commands](/?c=langages&s=bash&p=commandes-de-base), the [pipe pitfall with a checksum](/?c=langages&s=bash&p=redirections-et-pipes), and verification during the [building of a Docker image](/?c=infrastructure-devops&s=docker&p=dockerfile#downloading-a-file-and-verifying-it).

## Where does the reference come from?

If an attacker controls the server, they replace the archive **and** the fingerprint displayed beside it: the verification succeeds on a fake file.

```text
Same source:       hacked server ──> fake file + fake fingerprint ──> "OK"

Separate sources:  hacked server ──> fake file ──────────────┐
                                                             ├──> "FAILED"
                   other source  ──> real fingerprint ───────┘
```

| Origin of the reference | Detects a damaged file | Detects a replaced file |
|---|---|---|
| Same server as the file | Yes | No |
| Another source (official site distinct from the download server, documentation) | Yes | Yes, if that source is not compromised too |
| Checksum file signed by the author | Yes | Yes, if the public key is authentic |

An **HTTPS** connection (encrypted web, with checking of the server's identity) protects the path between the server and you, not against a server whose files have been replaced. See also [disabling TLS verification](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls).

## Signing the checksum file

A [digital signature](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) is computed with the author's **private key**, which they keep secret, and is verified with their **public key**, which they distribute. An attacker who replaces the checksum file cannot redo the signature. The `gpg` tool (GnuPG) performs this verification.

```bash
gpg --import author.asc                 # records the author's public key
gpg --fingerprint                       # displays the long identifier of each key
gpg --verify SHA256SUMS.asc SHA256SUMS  # does the signature match the file?
sha256sum -c SHA256SUMS                 # then: does the archive match the checksums?
```

| `gpg --verify` message | Meaning |
|---|---|
| `Good signature from ...` | The checksum file was signed with this key and has not changed |
| `BAD signature from ...` | File modified or signature of another file: reject everything |
| Warning: key not certified | Nothing proves yet that the key belongs to the author |

The identifier displayed by `--fingerprint` (the **key fingerprint**) is compared with the one the author publishes elsewhere. Without this check, an attacker can provide their own key with their own signature.

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Taking the fingerprint from the same place as the file | Corruption is detected, not replacement |
| Relying on MD5 or SHA-1 against an attacker | Collisions can be crafted |
| Comparing only the first and last characters | A difference in the middle goes unnoticed |
| Renaming the downloaded file | The name listed in the checksum file can no longer be found |
| Using the file before verifying it | A malicious program may already have run |
| `--ignore-missing` on a misnamed file | Read the output: the wanted file must appear with `OK` |

## Best practices

| Best practice | Effect |
|---|---|
| Verify before extracting, installing or running | A doubtful file is never used |
| Prefer SHA-256 when several fingerprints are published | Algorithm with no known collision |
| Look for the reference on a distinct source, or signed | A hacked server is no longer enough to deceive |
| In a script, chain with `&&` or check the exit code | Failure blocks what follows |
| For a project's libraries, keep the file that locks their versions | See [dependency security](/?c=securite&s=cybersecurite&p=securite-des-dependances) |

## Key Takeaways

| Question | Answer |
|---|---|
| What is a fingerprint for? | To know whether content has changed |
| Which command? | `sha256sum -c` with a checksum file |
| What does `OK` prove? | That the file matches the reference, and nothing more |
| Where to get the reference? | From a distinct source, or a signed file whose key was checked |
