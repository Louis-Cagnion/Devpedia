---
order: 1
---

# SSH

**SSH** (*Secure Shell*) é um protocolo, ou seja, um conjunto de regras de troca, que serve para digitar comandos em uma máquina remota através de uma conexão **criptografada** (ilegível para quem a captura). O programa que pede a conexão, `ssh`, é o **cliente**; o que a espera na máquina remota, `sshd`, é o **servidor**.

```text
 seu computador 192.168.1.10                    servidor www.exemple.test (203.0.113.10)
+------------------------+                     +-------------------------+
| terminal               |                     | sshd, escutando         |
|  > ssh  (o cliente)    |====================>| na porta 22             |
|                        |  canal cifrado      |  -> inicia um shell     |
+------------------------+                     +-------------------------+
```

O [terminal](/?c=langages&s=bash&p=bash) é a janela em que se digitam comandos, o **shell** o programa que os executa, e a [porta](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) o número que designa um programa em uma máquina. O SSH é descrito pelas RFCs (os documentos que fixam as regras da Internet) [4251](https://www.rfc-editor.org/rfc/rfc4251) a [4254](https://www.rfc-editor.org/rfc/rfc4254). O software comum é o OpenSSH ([manual do ssh](https://man.openbsd.org/ssh)).

## Abrir uma sessão

É preciso um servidor `sshd` rodando na máquina visada e uma **conta** (um nome de usuário que ela conheça).

```bash
# abre um shell em www.exemple.test com a conta alice
ssh alice@www.exemple.test
# o mesmo em uma porta diferente de 22: -p (minúsculo)
ssh -p 2222 alice@www.exemple.test
# executa um único comando lá, exibe a resposta aqui e desconecta
ssh alice@www.exemple.test uname -a
# sai de uma sessão aberta (digitar no shell remoto)
exit
```

| Parte | Significado |
|---|---|
| `alice` | A conta na máquina remota |
| `www.exemple.test` | A máquina, pelo nome (traduzido pelo [DNS](/?c=reseau&s=services-reseau&p=dns-resolution)) ou pelo endereço |
| `uname -a` | Comando do exemplo: exibe o sistema da máquina |

Uma sessão travada (rede cortada) é fechada digitando Enter, depois `~` e `.`: é a **sequência de escape** `~.` do cliente.

O código de retorno do `ssh` (o número que um programa devolve ao terminar, `0` para sucesso) é o do comando remoto, ou `255` se a própria conexão falhou.

## O que acontece na conexão

```text
 cliente                                             servidor
   |---- conexão TCP, porta 22 ------------------------->|
   |<--- acordo sobre os algoritmos, chave de host ------|
   |       o cliente verifica a identidade do servidor   |
   |==== canal cifrado estabelecido =====================|
   |---- autenticação do usuário ----------------------->|
   |<--- aceita -----------------------------------------|
   |==== sessão: shell, comando, arquivos, túnel ========|
```

| Etapa | Questão resolvida |
|---|---|
| [Conexão TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) | Como transportar os bytes sem perda |
| Chave de host | É mesmo o servidor desejado? |
| Criptografia | Ninguém pode ler ou alterar a troca? |
| Autenticação | O usuário está autorizado? |

A ordem importa: a senha só parte depois da verificação do servidor e dentro do canal cifrado.

## Chave de host e `known_hosts`

Cada servidor possui um [par de chaves](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) (uma chave privada mantida em segredo, uma chave pública que se pode mostrar), a **chave de host**. Ele prova que detém a chave privada; o cliente compara a chave pública com a que memorizou no arquivo `~/.ssh/known_hosts` (`~` designa seu diretório pessoal).

Na **primeira** conexão, nada está memorizado. O `ssh` exibe a [impressão digital](/?c=securite&s=cybersecurite&p=verifier-l-integrite-d-un-fichier#a-impressao-digital-de-um-arquivo) (um resumo curto) da chave e pergunta:

```text
The authenticity of host 'www.exemple.test (203.0.113.10)' can't be established.
ED25519 key fingerprint is SHA256:...
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

Responder `yes` sem comparar nada equivale a acreditar na primeira máquina que responde. O método certo: obter a impressão digital por outro caminho (console da máquina, administrador, painel do provedor de hospedagem) e colá-la no lugar de `yes`.

```bash
# no servidor, por um acesso seguro: -l exibe a impressão, -f indica o arquivo
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
# no seu computador: procura a chave memorizada para esse nome e exibe a impressão
ssh-keygen -l -F www.exemple.test
# esquece a chave memorizada, depois de VERIFICAR que a mudança é desejada
ssh-keygen -R www.exemple.test
```

Se a chave apresentada difere da memorizada, o `ssh` exibe `REMOTE HOST IDENTIFICATION HAS CHANGED` e, com os ajustes padrão, recusa: ou o servidor foi reinstalado, ou outra máquina está se passando por ele. O procedimento completo está em [este caso com uma máquina virtual](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2#remote-host-identification-has-changed).

O ajuste `StrictHostKeyChecking` fixa a conduta do cliente:

| Valor | Servidor desconhecido | Chave alterada |
|---|---|---|
| `ask` (padrão) | Pede confirmação | Recusado |
| `accept-new` | Memorizado sem perguntar | Recusado |
| `yes` | Recusado | Recusado |
| `no` | Memorizado sem perguntar | Aceito, com restrições: proteção perdida |

## As chaves do usuário

O servidor também precisa saber quem você é. Dois métodos comuns:

| Método | O que é enviado | Limite |
|---|---|---|
| Senha | A senha, dentro do canal cifrado | Pode ser adivinhada ou reutilizada; um servidor falso aceito a recebe |
| Chave pública | Uma [assinatura](/?c=securite&s=cybersecurite&p=cryptographie-appliquee#a-assinatura-digital-o-inverso-da-criptografia-assimetrica) feita com a chave privada, que não sai do computador | O arquivo da chave privada precisa ser protegido |

### Criar um par de chaves

```bash
# -t: tipo de chave; -f: arquivo a criar; -C: comentário para reconhecê-la
# uma frase secreta (senha do arquivo da chave) é pedida duas vezes
ssh-keygen -t ed25519 -f ~/.ssh/id_exemplo -C "computador-exemplo"
# exibe a impressão digital da chave pública
ssh-keygen -lf ~/.ssh/id_exemplo.pub
# muda a frase secreta sem mudar a chave
ssh-keygen -p -f ~/.ssh/id_exemplo
```

O segundo comando responde neste modelo:

```text
256 SHA256:9cWs6jgaY9/pfM9BF00FcJqgJJFy2gk41fD/3JkjVWE computador-exemplo (ED25519)
```

| Arquivo | Conteúdo | Compartilhar? |
|---|---|---|
| `id_exemplo` | Chave privada, legível só por você (permissões `600`) | Nunca |
| `id_exemplo.pub` | Chave pública, uma linha `ssh-ed25519 AAAA... computador-exemplo` | Sim, nos servidores visados |

`ed25519` é um algoritmo de assinatura recente, de chaves curtas. Uma frase secreta esquecida não se recupera: é preciso criar outro par. `600` significa que só o proprietário lê e escreve o arquivo ([as permissões](/?c=langages&s=bash&p=permissions-et-fichiers)). Uma chave privada legível por outros é ignorada, com o aviso `UNPROTECTED PRIVATE KEY FILE!`; `chmod 600 ~/.ssh/id_exemplo` corrige.

### Depositar a chave pública

O servidor lê as chaves autorizadas no arquivo `~/.ssh/authorized_keys` da conta visada, uma por linha.

```bash
# acrescenta a chave pública a esse arquivo; a senha da conta é pedida desta vez
# -i: chave a depositar
ssh-copy-id -i ~/.ssh/id_exemplo.pub alice@www.exemple.test
# conexão com essa chave: -i indica a chave privada
ssh -i ~/.ssh/id_exemplo alice@www.exemple.test
```

Uma vez testada a chave, o administrador pode recusar as senhas com `PasswordAuthentication no` na [configuração do `sshd`](https://man.openbsd.org/sshd_config); veja [o endurecimento do SSH](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe).

### O agente: digitar a frase secreta uma vez

O `ssh-agent` é um programa que guarda na memória as chaves destravadas e assina a pedido do `ssh` ([manual](https://man.openbsd.org/ssh-agent)).

```bash
# inicia um agente; ele exibe ajustes de shell, que o eval aplica
eval "$(ssh-agent -s)"
# destrava a chave e a confia ao agente
ssh-add ~/.ssh/id_exemplo
# lista as impressões das chaves guardadas
ssh-add -l
# retira todas as chaves do agente
ssh-add -D
```

**Encaminhar o agente** (`ssh -A`) permite que a máquina remota peça assinaturas ao seu agente, para saltar até uma terceira. Quem contorna as permissões nessa máquina remota (o administrador dela, por exemplo) pode então se conectar em seu nome enquanto a sessão dura, sem, porém, copiar a chave. Prefira o salto abaixo.

## O arquivo `~/.ssh/config`

Esse arquivo de ajustes do cliente evita redigitar as mesmas opções. Um bloco `Host` começa com um nome curto escolhido livremente.

```text
# nome curto: vamos digitar « ssh servidor-web »
Host servidor-web
    # endereço realmente contatado
    HostName www.exemple.test
    # conta remota
    User alice
    # porta do servidor
    Port 2222
    # chave a apresentar
    IdentityFile ~/.ssh/id_exemplo
    # apresentar só a chave acima, não todas as do agente
    IdentitiesOnly yes

# máquina alcançável somente a partir de servidor-web
Host interno
    HostName 10.0.0.5
    # salto: ssh passa por servidor-web para alcançar interno
    ProxyJump servidor-web

# ajustes para todas as máquinas; colocar por último
Host *
    # mensagem de controle a cada 30 segundos, para detectar um corte
    ServerAliveInterval 30
    # conta padrão
    User bob
```

Para cada ajuste, **o primeiro valor lido vence**: os blocos específicos vêm antes de `Host *`. A opção `-G` exibe, sem se conectar, os ajustes escolhidos:

```bash
# -G: exibe a configuração calculada; grep -E mantém as linhas com o começo citado
ssh -G servidor-web | grep -E '^(user|hostname|port) '
# o mesmo para interno
ssh -G interno | grep -E '^(user|hostname|port|proxyjump) '
```

O primeiro comando dá `alice` (o bloco específico, lido antes de `Host *`), o segundo `bob`:

```text
user alice
hostname www.exemple.test
port 2222

user bob
hostname 10.0.0.5
port 22
proxyjump servidor-web
```

O **salto** (opção `-J` na linha de comando) atravessa uma máquina intermediária, muitas vezes chamada de **bastion**: `ssh -J alice@www.exemple.test alice@10.0.0.5`. A conexão final é criptografada de ponta a ponta entre seu computador e a máquina visada. Os outros ajustes estão no [manual do ssh_config](https://man.openbsd.org/ssh_config).

O SSH também sabe passar outras conexões pelo seu canal: [os túneis](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port). Para copiar arquivos: [SFTP e SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp).

## Ler um erro

| Mensagem | Sentido | Pista |
|---|---|---|
| `Could not resolve hostname` | O nome não é traduzido em endereço | Ortografia, [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) |
| `Connection refused` | A máquina responde, nada escuta nessa porta | `sshd` parado ou outra porta |
| Espera e depois `Connection timed out` | Nenhuma resposta | Máquina desligada, [firewall](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld) |
| `Permission denied (publickey,...)` | Autenticação recusada; a lista entre parênteses dá os métodos admitidos | Conta, chave depositada, permissões dos arquivos |

A opção `-v` (até `-vvv`) detalha cada etapa, inclusive as chaves oferecidas.

## As armadilhas

| Armadilha | Consequência | Boa prática |
|---|---|---|
| Aceitar a chave de host sem comparar | Um impostor é memorizado | Comparar a impressão por outro caminho |
| Apagar o `known_hosts` ao primeiro alerta | A proteção desaparece | Verificar e usar `ssh-keygen -R` só para esse nome |
| `StrictHostKeyChecking no` em um script | Aceita qualquer servidor | Preencher o `known_hosts` com a chave verificada |
| Chave sem frase secreta | O arquivo roubado basta | Frase secreta e agente |
| `ssh -A` para uma máquina pouco confiável | Ela age com suas chaves | `ProxyJump` |
| Enviar a chave privada para "colocá-la no servidor" | Segredo divulgado | Enviar apenas o `.pub` |

## Boas práticas

- Um par de chaves por computador: retira-se uma linha do `authorized_keys` se esse computador for perdido.
- Testar a conexão por chave em uma segunda janela antes de desativar as senhas.
- Nomear as máquinas em `~/.ssh/config`.

## O que reter

| A reter | Detalhe |
|---|---|
| SSH | Comandos à distância em um canal cifrado, porta 22 |
| Identidade do servidor | Chave de host, memorizada no `known_hosts` |
| Identidade do usuário | Chave privada guardada com você, chave pública no `authorized_keys` |
| Conforto | `ssh-agent` e `~/.ssh/config` |
