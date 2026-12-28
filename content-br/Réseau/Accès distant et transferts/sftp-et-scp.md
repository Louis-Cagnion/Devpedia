---
order: 3
---

# SFTP e SCP

Uma vez que o [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) está no lugar, a mesma conexão criptografada serve para copiar arquivos, com dois comandos: `sftp`, uma sessão em que se navega pelos diretórios remotos, e `scp`, uma cópia em uma linha.

```text
 seu computador (local)                       servidor (remoto)
+---------------------+                      +----------------------+
| sftp ou scp         |   uma conexão SSH    | sshd                 |
|  relatorio.txt -----|=====================>|  -> subsistema SFTP  |
|  copia.log   <------|======================|     lê e escreve     |
+---------------------+   porta 22           +----------------------+
```

O **SFTP** (*SSH File Transfer Protocol*) é o protocolo de arquivos que o SSH transporta. O servidor o oferece como **subsistema**: um serviço que o `sshd` inicia sob demanda, no lugar de um shell. Ele não tem RFC; é descrito por um [rascunho da IETF](https://datatracker.ietf.org/doc/html/draft-ietf-secsh-filexfer) (o organismo que publica as RFCs). Apesar do nome, não tem nada em comum com o [FTP](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps).

Tudo o que é dito sobre a [chave de host, as chaves e `~/.ssh/config`](/?c=reseau&s=acces-distant-et-transferts&p=ssh) vale aqui.

## Conectar-se

```bash
# abre uma sessão SFTP com a conta alice
sftp alice@www.exemple.test
# outra porta: -P (maiúsculo), enquanto o ssh usa -p
sftp -P 2222 alice@www.exemple.test
# com um nome definido em ~/.ssh/config
sftp servidor-web
```

O prompt `sftp>` então espera comandos. Há sempre dois diretórios atuais: um remoto e um local. Os comandos que começam com `l` agem sobre o local.

| Remoto | Local | Papel |
|---|---|---|
| `pwd` | `lpwd` | Exibir o diretório atual |
| `ls` | `lls` | Listar seu conteúdo |
| `cd diretorio` | `lcd diretorio` | Mudar de diretório |
| `mkdir nome` | `lmkdir nome` | Criar um diretório |
| `rm arquivo`, `rmdir nome` | (nenhum) | Excluir |
| `rename antigo novo` | (nenhum) | Renomear |

`help` exibe a lista, `bye` sai. `!comando` executa um comando no seu computador.

## Enviar e baixar

`put` **envia** (do computador para o servidor), `get` **baixa** (do servidor para o computador).

```text
sftp> lcd documentos         # diretório local de trabalho
sftp> cd /srv/deposito       # diretório remoto de trabalho
sftp> put relatorio.txt      # envia documentos/relatorio.txt para /srv/deposito
sftp> get diario.log         # baixa /srv/deposito/diario.log para documentos
sftp> put -R site            # envia o diretório site e seu conteúdo
sftp> reget arquivo.tar      # retoma um download interrompido
sftp> bye
```

As anotações depois de `#` explicam: não as copie.

| Opção de `get` e `put` | Efeito |
|---|---|
| `-R` | Copia um diretório e seu conteúdo (os links simbólicos, atalhos para outro arquivo, não são seguidos) |
| `-a` | Retoma um arquivo parcial; `reget` e `reput` fazem o mesmo |
| `-p` | Conserva as permissões e as datas |

A retomada supõe que a parte já copiada é idêntica ao começo do original; se o arquivo mudou nesse meio-tempo, o resultado fica corrompido.

### Sem digitar os comandos

A opção `-b` lê os comandos em um arquivo. Como nenhuma pergunta pode ser feita, é preciso uma [autenticação por chave](/?c=reseau&s=acces-distant-et-transferts&p=ssh).

```text
# arquivo envio.txt, um comando por linha
cd /srv/deposito
put relatorio.txt
# o hífen inicial: se esse arquivo não existir, continuar assim mesmo
-rm antigo.txt
```

```bash
# -b: executa os comandos do arquivo e sai
sftp -b envio.txt alice@www.exemple.test
```

Sem o hífen, a falha de um comando como `get`, `put` ou `rm` interrompe o arquivo inteiro.

## `scp`

O `scp` copia sem sessão: **origem**, depois **destino**. Um caminho remoto se escreve `conta@maquina:caminho`. Os exemplos básicos (envio, download, `-r` para um diretório, `-P` para a porta) estão em [copiar um arquivo com `scp`](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2#copiar-um-arquivo-com-scp).

```bash
# envia um arquivo para o diretório remoto /srv/deposito
scp relatorio.txt alice@www.exemple.test:/srv/deposito/
# -J: passa por um bastion para alcançar uma máquina interna
scp -J alice@www.exemple.test relatorio.txt alice@10.0.0.5:
# -C: comprime os dados durante a transferência
scp -C diario.log alice@www.exemple.test:
```

Hoje o `scp` usa o protocolo SFTP para mover os dados. A opção `-O` força o antigo protocolo SCP, para um servidor que não oferece SFTP ([manual do scp](https://man.openbsd.org/scp)).

> **Armadilha:** um nome de arquivo contendo `:` é tomado por uma máquina remota: `scp a:b destino` procura a máquina `a`. Escreva `./a:b`.

## Escolher

| Necessidade | Ferramenta |
|---|---|
| Copiar um arquivo ou um diretório conhecido | `scp` |
| Explorar, renomear, excluir à distância | `sftp` |
| Retomar uma transferência interrompida | `sftp` (`reget`, `reput`) |
| Encadear transferências em um script | `sftp -b` ou `scp` |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Confundir `get` e `put` | O arquivo certo é sobrescrito pelo antigo | `get` baixa, `put` envia; verificar `pwd` e `lpwd` |
| `-p` no lugar de `-P` | `-p` conserva datas e permissões, não é a porta | Maiúscula para `scp` e `sftp` |
| Achar que SFTP é igual a FTPS | Protocolos diferentes, portas diferentes | Veja [o comparativo](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps#comparar-ftp-ftps-sftp-e-scp) |
| Retomar um arquivo modificado | Conteúdo misturado | Transferir de novo por inteiro |

## Boas práticas

- Definir as máquinas em `~/.ssh/config`, usado pelos dois comandos.
- Depois de uma transferência importante, [comparar os hashes](/?c=securite&s=cybersecurite&p=verifier-l-integrite-d-un-fichier) dos dois lados.
- Dar a uma conta de depósito apenas as permissões necessárias.

## O que reter

| A reter | Detalhe |
|---|---|
| SFTP | Protocolo de arquivos dentro do SSH, porta 22 |
| `sftp` | Sessão: `get`, `put`, `ls`, `lls` |
| `scp` | Uma linha: origem depois destino |
| Porta | `-P` maiúsculo |
