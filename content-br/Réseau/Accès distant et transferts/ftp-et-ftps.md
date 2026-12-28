---
order: 4
---

# FTP e FTPS

O **FTP** (*File Transfer Protocol*) é o antigo protocolo de transferência de arquivos da Internet, definido pela [RFC 959](https://www.rfc-editor.org/rfc/rfc959) (uma RFC é um documento que fixa uma regra da Internet). Ele não é criptografado. O **FTPS** é o FTP protegido por **TLS** (*Transport Layer Security*), a criptografia usada pelo [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats).

Para uma necessidade nova, prefira o [SFTP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp).

## Duas conexões

O FTP abre **duas** [conexões TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp):

```text
 cliente                                              servidor
   |====== controle (porta 21): comandos, respostas ======|   toda a sessão
   |------ dados: um arquivo ou uma lista ----------------|   uma por transferência
```

| Conexão | Conteúdo | Duração |
|---|---|---|
| Controle | Comandos em texto e respostas de três dígitos | Toda a sessão |
| Dados | O arquivo ou a lista do diretório | O tempo de uma transferência |

Aqui está um exemplo de diálogo na conexão de controle (`C`: cliente, `S`: servidor), com os textos da RFC:

```text
S: 220 Service ready for new user.
C: USER alice
S: 331 User name okay, need password.
C: PASS senha-de-exemplo
S: 230 User logged in, proceed.
C: PASV
S: 227 Entering Passive Mode (203,0,113,10,195,80).
C: RETR relatorio.txt
S: 150 File status okay; about to open data connection.
      (o arquivo chega pela conexão de dados)
S: 226 Closing data connection.
C: QUIT
```

| Comando | Papel |
|---|---|
| `USER`, `PASS` | Nome da conta e senha |
| `LIST` | Listar um diretório |
| `RETR` | Baixar um arquivo |
| `STOR` | Enviar um arquivo |
| `TYPE A` / `TYPE I` | Transferência em texto (ASCII) ou byte por byte (binário) |
| `QUIT` | Encerrar |

O tipo padrão do protocolo é ASCII, que pode adaptar os finais de linha: um arquivo que não é de texto precisa passar em binário.

## Ativo e passivo

Resta saber **quem** abre a conexão de dados.

```text
 modo ativo                               modo passivo
 cliente           servidor               cliente           servidor
   |-- PORT ------->|                       |-- PASV ------->|
   |                |                       |<- 227 + porta -|
   |<== dados ======| da porta 20           |== dados ======>| para essa porta
   o SERVIDOR chama o cliente               o CLIENTE chama o servidor
```

| | Ativo | Passivo |
|---|---|---|
| Comando | `PORT`: o cliente anuncia seu endereço e sua porta | `PASV`: o servidor anuncia os dele |
| Quem abre os dados | O servidor | O cliente |
| Cliente atrás de um roteador doméstico | Muitas vezes falha | Funciona |
| Lado do servidor | Saída pela porta 20 | Faixa de portas a abrir no [firewall](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |

Um [roteador que traduz endereços](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) não aceita espontaneamente uma conexão vinda de fora, e o cliente anuncia seu endereço privado (`192.168.1.10`), inalcançável a partir da Internet. Daí o uso corrente do passivo.

Os seis números da resposta `227` dão o endereço (os quatro primeiros) e a porta (os dois últimos):

```text
227 Entering Passive Mode (203,0,113,10,195,80)
endereço: 203.0.113.10
porta   : 195 x 256 + 80 = 50000
```

Em [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), os comandos `EPRT` e `EPSV` substituem `PORT` e `PASV` ([RFC 2428](https://www.rfc-editor.org/rfc/rfc2428)).

## Em texto puro

No FTP, o nome, a senha e os arquivos trafegam **legíveis**: toda máquina colocada no caminho pode capturá-los. Uma conta FTP nunca deve, portanto, compartilhar a senha de outro serviço.

## TLS: FTPS

O FTPS criptografa essas trocas e permite ao cliente verificar a identidade do servidor pelo seu [certificado](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats). Há duas formas de começar.

| | Explícito | Implícito |
|---|---|---|
| Porta de controle | 21 | 990 |
| Começo | Em texto puro, depois `AUTH TLS` | TLS desde o primeiro byte |
| Referência | [RFC 4217](https://www.rfc-editor.org/rfc/rfc4217) | Uso fora da RFC 4217 |

```text
C: AUTH TLS          pedir a criptografia da conexão de controle
S: 234               aceito: a negociação TLS começa
C: PBSZ 0            requisito exigido antes de PROT (0 com TLS)
C: PROT P            P (private): criptografar TAMBÉM a conexão de dados
C: USER alice        o que segue trafega criptografado
```

`PROT C` (*clear*) deixa os dados em texto puro, e é o estado inicial da conexão de dados: sem `PROT P`, só o controle é protegido.

Como o controle é criptografado, um firewall não consegue mais ler nele a porta anunciada por `PASV` para abri-la na passagem: a faixa de portas passivas precisa ser aberta de antemão.

## Na prática

O [`curl`](https://curl.se/docs/manpage.html) é um programa de linha de comando que transfere dados por endereço. Ele usa o modo passivo por padrão.

```bash
# lista o diretório; -u: conta (a senha é pedida)
# --ssl-reqd: FTPS explícito, desiste se o servidor recusar a criptografia
curl --ssl-reqd -u alice ftp://www.exemple.test/
# baixa relatorio.txt; -O: mantém o mesmo nome localmente
curl --ssl-reqd -u alice -O ftp://www.exemple.test/relatorio.txt
# envia um arquivo; -T: arquivo a depositar (a / final designa um diretório)
curl --ssl-reqd -u alice -T relatorio.txt ftp://www.exemple.test/deposito/
# ftps://: modo implícito
curl -u alice ftps://www.exemple.test/
# -P -: modo ativo, com o endereço da conexão de controle
curl --ssl-reqd -u alice -P - ftp://www.exemple.test/
```

> **Armadilha:** sem `--ssl-reqd`, um endereço `ftp://` envia a senha em texto puro.

## Comparar FTP, FTPS, SFTP e SCP

| | FTP | FTPS | SFTP | SCP (comando `scp`) |
|---|---|---|---|---|
| Baseia-se em | TCP | FTP e TLS | SSH | SSH |
| Criptografia | Nenhuma | TLS | SSH | SSH |
| Conexões | Duas | Duas | Uma | Uma |
| Portas | 21 e dados | 21 ou 990, e dados | 22 | 22 |
| Identidade do servidor | Não verificada | Certificado | Chave de host | Chave de host |
| Navegar pelos diretórios | Sim | Sim | Sim | Não |
| Firewall e NAT | Delicado | Mais delicado | Simples | Simples |
| Uso | Arquivos públicos antigos | Parceiros que o impõem | Escolha padrão | Cópia rápida |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| FTP na Internet | Senha legível | SFTP, ou FTPS |
| Confundir FTPS e SFTP | Não é o mesmo protocolo nem a mesma porta | Perguntar qual o servidor oferece |
| TLS só no controle | Arquivos legíveis | `PROT P` |
| Desativar a verificação do certificado | Um impostor é aceito ([veja por quê](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls)) | Corrigir o certificado |
| Imagem ou arquivo compactado em ASCII | Arquivo corrompido | Transferência binária |
| Conexão estabelecida mas lista travada | A conexão de dados não passa | Tentar o passivo, verificar a faixa de portas |

## Boas práticas

- Escolher SFTP quando o servidor permitir.
- Senão, exigir FTPS com `PROT P` no servidor e `--ssl-reqd` no cliente.
- Restringir a faixa das portas passivas e abri-la no firewall.

## O que reter

| A reter | Detalhe |
|---|---|
| Duas conexões | Controle (21) e dados |
| Passivo | O cliente abre as duas: passa melhor pelos roteadores |
| FTP | Tudo em texto puro |
| FTPS | FTP e TLS; explícito (21) ou implícito (990) |
