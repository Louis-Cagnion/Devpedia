---
order: 3
---

# HTTPS, TLS e certificados

**HTTPS** é o HTTP transportado dentro do **TLS** (*Transport Layer Security*), a camada que criptografa as trocas. A versão 1.3 é definida pela [RFC 9846](https://www.rfc-editor.org/rfc/rfc9846). O capítulo [servidores web](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web#as-portas-80-e-443-e-https) mostra como ativar o HTTPS em um servidor; aqui, olhamos o que o protocolo garante e como ele o verifica.

## Três garantias

| Garantia | Pergunta | Meio |
|---|---|---|
| **Confidencialidade** | Um intermediário pode ler? | Criptografia |
| **Integridade** | Pode alterar sem que se perceba? | Verificação de autenticidade de cada bloco |
| **Autenticação do servidor** | É mesmo `www.exemple.test`? | Certificado |

O TLS não diz nada sobre a honestidade do site, nem sobre o que o servidor faz com os dados recebidos.

Um **certificado** é um arquivo público que liga um nome a uma **chave pública**, com a assinatura de uma **autoridade certificadora** (CA). A chave pública anda junto com uma **chave privada** que só o servidor detém ([criptografia aplicada](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)).

## O handshake

O **handshake** é a troca de abertura que precede os dados, depois da [abertura TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#tres-trocas).

```text
 cliente                                            servidor
   | ClientHello  (nome pedido, chave efêmera) ------>|
   |<---------- ServerHello  (chave efêmera)          |
   |<---------- EncryptedExtensions  (cifrado daqui)  |
   |<---------- Certificate                           |
   |<---------- CertificateVerify  (prova da chave)   |
   |<---------- Finished                              |
   | Finished ---------------------------------------->|
   |====== requisição HTTP criptografada ============>|
```

| Mensagem | O que traz |
|---|---|
| `ClientHello`, `ServerHello` | As **chaves efêmeras** (descartáveis, próprias desta conexão) das quais os dois lados tiram o mesmo segredo |
| `EncryptedExtensions` | Ajustes, já criptografados |
| `Certificate` | A cadeia de certificados |
| `CertificateVerify` | Uma assinatura que prova que o servidor possui a chave privada |
| `Finished` | Uma verificação de que ninguém alterou a troca |

Essas chaves descartáveis dão o **sigilo persistente** (*forward secrecy*): roubar mais tarde a chave privada do servidor não decifra as conversas antigas gravadas (RFC 9846). Os modos de 0 ou 1 ida e volta são retomados pelo [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic#handshake-com-tls).

## A cadeia de confiança

Seu sistema e seu navegador guardam uma lista de **autoridades raiz** em que confiam. O certificado de um site é na maioria das vezes assinado por uma **autoridade intermediária**, ela própria assinada por uma raiz.

```text
 autoridade raiz        (já no repositório de confiança da máquina)
      | assina
 autoridade intermediária (enviada pelo servidor)
      | assina
 certificado do site    (enviado pelo servidor)
```

O cliente verifica cada elo ([RFC 5280](https://www.rfc-editor.org/rfc/rfc5280)):

| Verificação | Falha típica |
|---|---|
| A assinatura de cada certificado chega a uma raiz conhecida | Autoridade desconhecida |
| A data de hoje está dentro do período de validade | Certificado expirado |
| O nome pedido figura no campo **SAN** (*Subject Alternative Name*) | Nome errado |
| O certificado não foi revogado (anulado antes do prazo), conforme o software | Certificado anulado |

### Fabricar uma cadeia de teste

O [`openssl`](https://docs.openssl.org) é uma caixa de ferramentas de linha de comando para esses arquivos. Cria-se uma autoridade e depois um certificado de site assinado por ela.

```bash
# autoridade de teste: chave ca.key e certificado ca.pem, válido por 30 dias, sem senha
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -keyout ca.key -out ca.pem \
    -subj "/CN=Autoridade de teste"
# chave do site e pedido de assinatura (servidor.csr)
openssl req -newkey rsa:2048 -nodes -keyout servidor.key -out servidor.csr \
    -subj "/CN=www.exemple.test"
# os nomes cobertos (SAN) e "isto não é uma autoridade"
printf 'subjectAltName=DNS:www.exemple.test\nbasicConstraints=CA:FALSE\n' > servidor.ext
# a autoridade assina o pedido
openssl x509 -req -in servidor.csr -CA ca.pem -CAkey ca.key -CAcreateserial -days 30 \
    -extfile servidor.ext -out servidor.pem
```

Aqui não há intermediária. Ler o certificado obtido:

```bash
# -noout : não exibe o próprio arquivo ; -ext : exibe a extensão pedida
openssl x509 -in servidor.pem -noout -subject -issuer -dates -ext subjectAltName
```

```text
subject=CN = www.exemple.test
issuer=CN = Autoridade de teste
notBefore=Dec 28 09:41:49 2026 GMT
notAfter=Jan 27 09:41:49 2027 GMT
X509v3 Subject Alternative Name:
    DNS:www.exemple.test
```

### Observar as verificações

`openssl s_server` faz o papel de um servidor de teste, `openssl s_client` o de um cliente.

```bash
# servidor de teste na porta 8483 ; -www : responde com uma página de diagnóstico
openssl s_server -accept 127.0.0.1:8483 -cert servidor.pem -key servidor.key -www -quiet &
# -servername : o nome pedido ; -verify_hostname : o nome a verificar
openssl s_client -connect 127.0.0.1:8483 -servername www.exemple.test \
    -CAfile ca.pem -verify_hostname www.exemple.test </dev/null
```

`</dev/null` fecha logo a entrada para que o comando termine. Linhas úteis:

```text
 0 s:CN = www.exemple.test
   i:CN = Autoridade de teste
Verification: OK
Verified peername: www.exemple.test
New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384
```

`s:` é o sujeito do certificado, `i:` o emissor. Com `-msg`, o mesmo comando lista as mensagens do esquema anterior, em ordem.

Três maneiras de falhar:

| Teste | Mensagem obtida |
|---|---|
| Sem `-CAfile` (autoridade desconhecida) | `unable to verify the first certificate` |
| `-verify_hostname banco.exemple.test` | `hostname mismatch` |
| Data posterior à expiração (`openssl verify -attime`) | `certificate has expired` |

O `curl` recusa da mesma forma:

```bash
# o nome banco.exemple.test leva ao servidor de teste: o certificado não o cobre
curl -sS --cacert ca.pem --resolve banco.exemple.test:8483:127.0.0.1 \
    https://banco.exemple.test:8483/
# sem --cacert : nossa autoridade de teste é desconhecida da máquina
curl -sS --resolve www.exemple.test:8483:127.0.0.1 https://www.exemple.test:8483/
```

```text
curl: (60) SSL: no alternative certificate subject name matches
    target host name 'banco.exemple.test'
curl: (60) SSL certificate problem: unable to get local issuer certificate
```

A tentação é desativar a verificação: [veja o que isso realmente desliga](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls).

## O nome pedido: SNI

Um mesmo endereço IP pode hospedar vários sites. O cliente anuncia o nome desejado no `ClientHello` com o **SNI** (*Server Name Indication*, [RFC 6066](https://www.rfc-editor.org/rfc/rfc6066)), para que o servidor escolha o certificado certo.

```bash
# -cert2 e -key2 : segundo certificado, servido quando o nome é outro.exemple.test
openssl s_server -accept 127.0.0.1:8483 -cert servidor.pem -key servidor.key \
    -servername outro.exemple.test -cert2 outro.pem -key2 outro.key -www -quiet &
```

`outro.pem` e `outro.key` são fabricados como os do site, com o outro nome (pare primeiro o primeiro servidor, que ocupa a porta: `kill %1` para a tarefa em segundo plano).

| `-servername` enviado | Sujeito do certificado recebido |
|---|---|
| `www.exemple.test` | `CN = www.exemple.test` |
| `outro.exemple.test` | `CN = outro.exemple.test` |

O SNI vai em texto puro: um observador pode ler o nome do site visitado, a não ser com a extensão *Encrypted Client Hello* ([RFC 9849](https://www.rfc-editor.org/rfc/rfc9849)).

## Renovação

Um certificado tem uma data final. Passada ela, todos os clientes recusam a conexão.

| Etapa | Meio |
|---|---|
| Obter um certificado reconhecido | Uma autoridade como a [Let's Encrypt](https://letsencrypt.org/docs/), gratuita |
| Provar que se controla o nome e depois renovar sem intervenção | O protocolo **ACME** ([RFC 8555](https://www.rfc-editor.org/rfc/rfc8555)) |
| Vigiar | Um alerta bem antes da data `notAfter` |

A duração de validade dos certificados públicos é curta e muda: a [FAQ da Let's Encrypt](https://letsencrypt.org/docs/faq/) informa a dela.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Desativar a verificação para "fazer funcionar" | Qualquer um pode se fazer passar pelo servidor | Confiar no certificado específico (`--cacert`) |
| Esquecer o certificado intermediário | Alguns clientes não encontram mais a cadeia | Servir a cadeia completa |
| Fazer commit da chave privada em um repositório | Ela permite se passar pelo site | Arquivo protegido, fora do repositório; substituí-la se vazar |
| Colocar o nome apenas no `CN` | Os clientes verificam o SAN | Sempre preencher `subjectAltName` |
| Renovar à mão | Esquecimento e depois o site fora do ar | Automatizar com ACME e vigiar |

## Boas práticas

- Redirecionar HTTP para HTTPS.
- Deixar o servidor web ou o proxy cuidar do TLS, com os ajustes padrão atualizados.
- Reservar os certificados autoassinados somente para testes.

## O que reter

| A reter | Detalhe |
|---|---|
| Garantias | Confidencialidade, integridade, autenticação do servidor |
| Cadeia | Site, intermediária, raiz de confiança |
| Verificações | Assinatura, datas, nome (SAN) |
| SNI | Nome pedido, visível sem ECH |
| Fim da validade | Renovar automaticamente |
