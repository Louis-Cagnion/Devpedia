---
order: 3
---

# HTTPS, TLS and certificates

**HTTPS** is HTTP carried in **TLS** (*Transport Layer Security*), the layer that encrypts exchanges. Version 1.3 is defined by [RFC 9846](https://www.rfc-editor.org/rfc/rfc9846). The chapter [web servers](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web#ports-80-and-443-and-https) shows how to enable HTTPS on a server; here, we look at what the protocol guarantees and how it checks it.

## Three guarantees

| Guarantee | Question | Means |
|---|---|---|
| **Confidentiality** | Can an intermediary read? | Encryption |
| **Integrity** | Can it modify without this showing? | Authenticity check of each block |
| **Server authentication** | Is this really `www.example.test`? | Certificate |

TLS says nothing about the site's honesty, nor about what the server does with the data received.

A **certificate** is a public file that binds a name to a **public key**, with the signature of a **certificate authority** (CA). The public key goes together with a **private key** that only the server holds ([applied cryptography](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)).

## The handshake

The **handshake** is the opening exchange that precedes the data, after the [TCP opening](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#three-exchanges).

```text
 client                                             server
   | ClientHello  (name requested, ephemeral key) --->|
   |<---------- ServerHello  (ephemeral key)          |
   |<---------- EncryptedExtensions  (encrypted now)  |
   |<---------- Certificate                           |
   |<---------- CertificateVerify  (proof of key)     |
   |<---------- Finished                              |
   | Finished ---------------------------------------->|
   |====== encrypted HTTP request ===================>|
```

| Message | What it brings |
|---|---|
| `ClientHello`, `ServerHello` | The **ephemeral keys** (disposable, specific to this connection) from which both sides derive the same secret |
| `EncryptedExtensions` | Settings, already encrypted |
| `Certificate` | The certificate chain |
| `CertificateVerify` | A signature proving the server owns the private key |
| `Finished` | A check that no one altered the exchange |

These disposable keys give **forward secrecy**: stealing the server's private key later does not decrypt the old recorded conversations (RFC 9846). The 0 or 1 round-trip modes are reused by [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic#handshake-with-tls).

## The chain of trust

Your system and browser keep a list of **root authorities** they trust. A site's certificate is most often signed by an **intermediate authority**, itself signed by a root.

```text
 root authority         (already in the machine's trust store)
      | signs
 intermediate authority (sent by the server)
      | signs
 site certificate       (sent by the server)
```

The client checks each link ([RFC 5280](https://www.rfc-editor.org/rfc/rfc5280)):

| Check | Typical failure |
|---|---|
| Each certificate's signature leads back to a known root | Unknown authority |
| Today's date is within the validity period | Expired certificate |
| The requested name is in the **SAN** field (*Subject Alternative Name*) | Wrong name |
| The certificate has not been revoked (cancelled before term), depending on the software | Cancelled certificate |

### Building a test chain

[`openssl`](https://docs.openssl.org) is a command-line toolbox for these files. We create an authority, then a site certificate signed by it.

```bash
# test authority: key ca.key and certificate ca.pem, valid 30 days, no password
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -keyout ca.key -out ca.pem \
    -subj "/CN=Test authority"
# site key and signing request (server.csr)
openssl req -newkey rsa:2048 -nodes -keyout server.key -out server.csr \
    -subj "/CN=www.example.test"
# covered names (SAN) and "this is not an authority"
printf 'subjectAltName=DNS:www.example.test\nbasicConstraints=CA:FALSE\n' > server.ext
# the authority signs the request
openssl x509 -req -in server.csr -CA ca.pem -CAkey ca.key -CAcreateserial -days 30 \
    -extfile server.ext -out server.pem
```

Here there is no intermediate. Reading the certificate obtained:

```bash
# -noout: do not display the file itself; -ext: display the requested extension
openssl x509 -in server.pem -noout -subject -issuer -dates -ext subjectAltName
```

```text
subject=CN = www.example.test
issuer=CN = Test authority
notBefore=Dec 28 09:41:49 2026 GMT
notAfter=Jan 27 09:41:49 2027 GMT
X509v3 Subject Alternative Name:
    DNS:www.example.test
```

### Observing the checks

`openssl s_server` plays a test server, `openssl s_client` a client.

```bash
# test server on port 8483; -www: it answers with a diagnostic page
openssl s_server -accept 127.0.0.1:8483 -cert server.pem -key server.key -www -quiet &
# -servername: the requested name; -verify_hostname: the name to check
openssl s_client -connect 127.0.0.1:8483 -servername www.example.test \
    -CAfile ca.pem -verify_hostname www.example.test </dev/null
```

`</dev/null` closes input at once so the command ends. Useful lines:

```text
 0 s:CN = www.example.test
   i:CN = Test authority
Verification: OK
Verified peername: www.example.test
New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384
```

`s:` is the certificate's subject, `i:` its issuer. With `-msg`, the same command lists the messages of the previous diagram, in order.

Three ways to fail:

| Test | Message obtained |
|---|---|
| Without `-CAfile` (unknown authority) | `unable to verify the first certificate` |
| `-verify_hostname bank.example.test` | `hostname mismatch` |
| Date set after expiry (`openssl verify -attime`) | `certificate has expired` |

`curl` refuses the same way:

```bash
# the name bank.example.test leads to the test server: the certificate does not cover it
curl -sS --cacert ca.pem --resolve bank.example.test:8483:127.0.0.1 \
    https://bank.example.test:8483/
# without --cacert: our test authority is unknown to the machine
curl -sS --resolve www.example.test:8483:127.0.0.1 https://www.example.test:8483/
```

```text
curl: (60) SSL: no alternative certificate subject name matches
    target host name 'bank.example.test'
curl: (60) SSL certificate problem: unable to get local issuer certificate
```

The temptation is to disable the check: [see what that really cuts](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls).

## The requested name: SNI

A single IP address may host several sites. The client announces the wanted name in the `ClientHello` with **SNI** (*Server Name Indication*, [RFC 6066](https://www.rfc-editor.org/rfc/rfc6066)), so the server picks the right certificate.

```bash
# -cert2 and -key2: second certificate, served when the name is other.example.test
openssl s_server -accept 127.0.0.1:8483 -cert server.pem -key server.key \
    -servername other.example.test -cert2 other.pem -key2 other.key -www -quiet &
```

`other.pem` and `other.key` are built like those of the site, with the other name (first stop the first server, which holds the port: `kill %1` stops the background job).

| `-servername` sent | Subject of the certificate received |
|---|---|
| `www.example.test` | `CN = www.example.test` |
| `other.example.test` | `CN = other.example.test` |

SNI is sent in clear: an observer can read the name of the visited site, unless the *Encrypted Client Hello* extension is used ([RFC 9849](https://www.rfc-editor.org/rfc/rfc9849)).

## Renewal

A certificate has an end date. Past it, all clients refuse the connection.

| Step | Means |
|---|---|
| Get a recognized certificate | An authority such as [Let's Encrypt](https://letsencrypt.org/docs/), free |
| Prove you control the name, then renew without intervention | The **ACME** protocol ([RFC 8555](https://www.rfc-editor.org/rfc/rfc8555)) |
| Monitor | An alert well before the `notAfter` date |

The validity period of public certificates is short and changes: the [Let's Encrypt FAQ](https://letsencrypt.org/docs/faq/) gives its own.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Disabling verification to "make it work" | Anyone can pose as the server | Trust the specific certificate (`--cacert`) |
| Forgetting the intermediate certificate | Some clients can no longer find the chain | Serve the full chain |
| Committing the private key to a repository | It allows impersonating the site | Protected file, outside the repository; replace it if it leaks |
| Putting the name only in `CN` | Clients check the SAN | Always fill `subjectAltName` |
| Renewing by hand | Forgotten, then the site is down | Automate with ACME and monitor |

## Best practices

- Redirect HTTP to HTTPS.
- Let the web server or proxy handle TLS, with its default settings kept up to date.
- Keep self-signed certificates for testing only.

## Key Takeaways

| To remember | Detail |
|---|---|
| Guarantees | Confidentiality, integrity, server authentication |
| Chain | Site, intermediate, trusted root |
| Checks | Signature, dates, name (SAN) |
| SNI | Requested name, visible without ECH |
| End of validity | Renew automatically |
