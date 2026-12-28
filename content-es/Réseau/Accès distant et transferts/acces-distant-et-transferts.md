---
order: 6
---

# Acceso remoto y transferencias

Trabajar en una máquina situada en otra parte exige conectarse a ella sin que otros puedan leer o modificar el intercambio. Esta subsección trata la conexión remota y la copia de archivos de una máquina a otra.

```text
 su equipo                                            servidor remoto
+-------------+   comandos       (SSH)               +-------------+
|             |=====================================>| shell       |
|             |   servicios ocultos (túnel SSH)      | servicio    |
|             |=====================================>| archivos    |
|             |   archivos       (SFTP, SCP, FTPS)   |             |
|             |<====================================>|             |
+-------------+                                      +-------------+
```

## Qué protocolo para qué uso

| Necesidad | Protocolo | Cifrado | Capítulo |
|---|---|---|---|
| Escribir comandos a distancia | SSH | Sí | [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) |
| Alcanzar un servicio no expuesto | Túnel SSH | Sí | [Túnel SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) |
| Recorrer y copiar archivos | SFTP | Sí | [SFTP y SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) |
| Copiar un archivo en una línea | SCP | Sí | [SFTP y SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) |
| Intercambiar con un servidor que impone FTP | FTPS (FTP solo: sin cifrar) | Según el caso | [FTP y FTPS](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps) |

## En esta subsección

| Orden | Capítulo | La cuestión que trata |
|---|---|---|
| 1 | [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) | ¿Cómo conectarse y comprobar con quién se habla? |
| 2 | [Túnel SSH y redirección de puertos](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) | ¿Cómo alcanzar un servicio de una máquina remota por una conexión cifrada? |
| 3 | [SFTP y SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) | ¿Cómo copiar archivos por SSH? |
| 4 | [FTP y FTPS](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps) | ¿Cómo funciona el protocolo histórico y cómo protegerlo? |
