---
order: 6
---

# Acesso remoto e transferências

Trabalhar em uma máquina que está em outro lugar exige conectar-se a ela sem que outros possam ler ou alterar a troca. Esta subseção aborda a conexão remota e a cópia de arquivos de uma máquina para outra.

```text
 seu computador                                       servidor remoto
+-------------+   comandos       (SSH)               +-------------+
|             |=====================================>| shell       |
|             |   serviços ocultos (túnel SSH)       | serviço     |
|             |=====================================>| arquivos    |
|             |   arquivos       (SFTP, SCP, FTPS)   |             |
|             |<====================================>|             |
+-------------+                                      +-------------+
```

## Qual protocolo para qual uso

| Necessidade | Protocolo | Criptografado | Capítulo |
|---|---|---|---|
| Digitar comandos à distância | SSH | Sim | [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) |
| Alcançar um serviço não exposto | Túnel SSH | Sim | [Túnel SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) |
| Navegar e copiar arquivos | SFTP | Sim | [SFTP e SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) |
| Copiar um arquivo em uma linha | SCP | Sim | [SFTP e SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) |
| Trocar com um servidor que impõe FTP | FTPS (FTP sozinho: sem criptografia) | Conforme o caso | [FTP e FTPS](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps) |

## Nesta subseção

| Ordem | Capítulo | A pergunta tratada |
|---|---|---|
| 1 | [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) | Como se conectar e verificar com quem se está falando? |
| 2 | [Túnel SSH e redirecionamento de portas](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) | Como alcançar um serviço de uma máquina remota por uma conexão criptografada? |
| 3 | [SFTP e SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) | Como copiar arquivos por SSH? |
| 4 | [FTP e FTPS](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps) | Como funciona o protocolo histórico e como protegê-lo? |
