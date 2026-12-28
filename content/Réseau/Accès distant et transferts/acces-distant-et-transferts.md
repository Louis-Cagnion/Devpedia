---
order: 6
---

# Accès distant et transferts

Travailler sur une machine placée ailleurs demande de s'y connecter sans que d'autres puissent lire ou modifier l'échange. Cette sous-section couvre la connexion à distance et la copie de fichiers d'une machine à l'autre.

```text
 votre poste                                          serveur distant
+-------------+   commandes      (SSH)               +-------------+
|             |=====================================>| shell       |
|             |   services cachés (tunnel SSH)       | service     |
|             |=====================================>| fichiers    |
|             |   fichiers       (SFTP, SCP, FTPS)   |             |
|             |<====================================>|             |
+-------------+                                      +-------------+
```

## Quel protocole pour quel usage

| Besoin | Protocole | Chiffré | Chapitre |
|---|---|---|---|
| Taper des commandes à distance | SSH | Oui | [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) |
| Atteindre un service non exposé | Tunnel SSH | Oui | [Tunnel SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) |
| Parcourir et copier des fichiers | SFTP | Oui | [SFTP et SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) |
| Copier un fichier en une ligne | SCP | Oui | [SFTP et SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) |
| Échanger avec un serveur qui impose FTP | FTPS (FTP seul : non chiffré) | Selon le cas | [FTP et FTPS](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps) |

## Dans cette sous-section

| Ordre | Chapitre | La question traitée |
|---|---|---|
| 1 | [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) | Comment se connecter et vérifier à qui l'on parle ? |
| 2 | [Tunnel SSH et redirection de port](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) | Comment atteindre un service d'une machine distante par une connexion chiffrée ? |
| 3 | [SFTP et SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) | Comment copier des fichiers par SSH ? |
| 4 | [FTP et FTPS](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps) | Comment fonctionne le protocole historique, et comment le protéger ? |
