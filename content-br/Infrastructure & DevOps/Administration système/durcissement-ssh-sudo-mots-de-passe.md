---
order: 4
---

# Endurecimento de SSH, sudo e senhas

Um sistema instalado com suas configurações padrão continua vulnerável a ataques automatizados, que varrem a Internet testando portas e credenciais padrão. **Endurecer** um sistema consiste em reduzir essa superfície de ataque: este capítulo cobre três pontos de entrada frequentemente visados.

## Endurecer o acesso remoto: SSH

[SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) (*Secure Shell*) é o protocolo padrão para administrar um servidor remotamente; seu arquivo de configuração, `/etc/ssh/sshd_config`, controla seu comportamento:

| Configuração | Efeito | Por quê |
|---|---|---|
| `Port 2222` (em vez de `22`) | Muda a [porta](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#porta-localhost-duas-nocoes-a-conhecer) de escuta padrão | Reduz o ruído das varreduras automatizadas que visam a porta 22 por padrão (não substitui uma segurança real, mas filtra as tentativas mais básicas) |
| `PermitRootLogin no` | Proíbe a conexão SSH direta com a conta `root` | Obriga a se conectar com uma conta de usuário nominal, e depois elevar os privilégios via `sudo` (veja mais abaixo): cada ação permanece rastreável a uma pessoa específica |

> **Nota:** mudar a porta do SSH não substitui as outras medidas (senha forte, `PermitRootLogin no`): um atacante visando especificamente o servidor ainda pode varrer todas as portas. É uma redução de ruído, não uma proteção sozinha.

### Os valores de `PermitRootLogin`

| Valor | Conexão SSH como `root` |
|---|---|
| `no` | Recusada |
| `prohibit-password` (valor padrão do OpenSSH) | Nunca por senha; por chave, sim (ver abaixo) |
| `yes` | Permitida, inclusive com senha |

`without-password` é o nome antigo de `prohibit-password`: algumas versões ainda o exibem. Um quarto valor, `forced-commands-only`, é descrito no manual [`sshd_config`](https://man.openbsd.org/sshd_config).

### Modificar a configuração do `sshd`

`sshd` é o programa servidor que recebe as conexões SSH. Para cada palavra-chave do seu arquivo, **o primeiro valor lido vence**: acrescentar uma linha no final não corrige uma linha já presente mais acima. Exceção: as linhas colocadas sob um `Match` (um bloco que só se aplica a certas conexões, por exemplo a um usuário específico) substituem o valor geral.

```bash
# procura a linha em todos os arquivos da pasta (-r), com nome e número (-n),
# sem diferenciar maiúsculas (-i); -E: ^\s* aceita espaços no início da linha
grep -rniE '^\s*PermitRootLogin' /etc/ssh/
# -t: verifica o arquivo sem aplicar nada
sudo sshd -t
# -T: exibe a configuração efetivamente adotada, da qual se filtra a linha desejada
sudo sshd -T | grep -i permitrootlogin
# pede ao sshd que releia a configuração, sem derrubar as sessões abertas
sudo kill -HUP "$(cat /run/sshd.pid)"
```

O [`grep`](/?c=langages&s=bash&p=traitement-de-texte) procura texto. O [`kill`](/?c=langages&s=bash&p=gestion-des-processus#encerrar-um-processo-kill) envia um sinal a um processo: aqui `HUP` (`SIGHUP`), que o `sshd` entende como "releia sua configuração". `/run/sshd.pid` contém o número (PID) do processo `sshd`. Sem `-C` (que descreve uma conexão a simular), `sshd -T` não aplica os blocos `Match` ([manual do `sshd`](https://man.openbsd.org/sshd)).

### A chave do `root`

Uma conexão por **chave** se baseia em um [par de chaves](/?c=securite&s=cybersecurite&p=cryptographie-appliquee): a chave privada fica na máquina que se conecta, a chave pública é copiada para o servidor, no arquivo `authorized_keys` da conta visada.

```bash
# a executar como root no servidor
# só o root pode ler, escrever e entrar na pasta
chmod 700 /root/.ssh
# só o root pode ler e escrever a lista das chaves públicas
chmod 600 /root/.ssh/authorized_keys
```

Se esse arquivo, a pasta `.ssh` ou a pasta pessoal puder ser modificada por outro usuário, o `sshd` recusa o arquivo de chaves (a menos que sua configuração `StrictModes` valha `no`). `700` e `600` evitam esse caso ([notação das permissões](/?c=langages&s=bash&p=permissions-et-fichiers)).

## Impor uma política de senhas (PAM / `login.defs`)

O **PAM** (*Pluggable Authentication Modules*) é o sistema Linux que gerencia a autenticação (incluindo senhas) de forma modular; `/etc/login.defs` e os módulos PAM associados permitem impor regras:

| Regra | Onde | Exemplo de valor |
|---|---|---|
| Expiração da senha | `login.defs` (`PASS_MAX_DAYS`) | 30 dias |
| Intervalo mínimo entre duas trocas | `login.defs` (`PASS_MIN_DAYS`) | 2 dias (impede trocar 2 vezes seguidas para voltar à senha anterior) |
| Alerta antes da expiração | `login.defs` (`PASS_WARN_AGE`) | 7 dias antes |
| Complexidade mínima | Módulo PAM (`pam_pwquality`) | Maiúscula + minúscula + número, no máximo 3 caracteres idênticos consecutivos, diferente do nome de usuário, ao menos 7 caracteres diferentes da senha anterior |

## Endurecer o `sudo`

`sudo` permite que um usuário autorizado execute um comando com os privilégios de `root`, sem compartilhar a senha do `root` propriamente dita. Seu arquivo de configuração (`/etc/sudoers`, a ser editado via `visudo`) aceita várias configurações de endurecimento.

`visudo` é a ferramenta que verifica a sintaxe de um arquivo do `sudo` antes de salvá-lo.

### Dar `sudo` a um grupo

Em vez de autorizar as contas uma a uma, autoriza-se um [grupo](/?c=infrastructure-devops&s=administration-systeme&p=utilisateurs-droits-et-liens), muitas vezes chamado `wheel`. A regra fica em um arquivo separado da pasta `/etc/sudoers.d/`, que o `/etc/sudoers` inclui pela linha `@includedir /etc/sudoers.d`.

```bash
# a executar como root
# cria o grupo wheel
groupadd wheel
# -G: grupo suplementar; -a: acrescenta sem tirar alice dos outros grupos
usermod -aG wheel alice
# cria ou modifica o arquivo, sintaxe verificada ao salvar; escreva nele a linha
# %wheel ALL=(ALL) ALL
visudo -f /etc/sudoers.d/00-sudo
# somente leitura para o root e seu grupo, nada para os demais
chmod 0440 /etc/sudoers.d/00-sudo
# -c: verifica toda a configuração, inclusive as permissões dos arquivos
visudo -c
```

| Parte de `%wheel ALL=(ALL) ALL` | Sentido |
|---|---|
| `%wheel` | O grupo `wheel` (`%` distingue um grupo de um usuário) |
| Primeiro `ALL` | Em qualquer máquina |
| `(ALL)` | Assumindo a identidade de qualquer usuário, inclusive `root` |
| Último `ALL` | Para qualquer comando |

Os arquivos de `sudoers.d` devem ter as permissões `0440`. Um arquivo criado de outra forma, por exemplo com [`cat >`](/?c=langages&s=bash&p=redirections-et-pipes), recebe `0644` com a máscara habitual (`umask`, as permissões retiradas de todo arquivo novo): o `visudo -c` responde então `bad permissions, should be mode 0440`, e `chmod 0440` corrige.

Um programa herda os grupos de quem o inicia: um terminal aberto antes do `usermod` mantém a lista antiga. Após reconectar, `sudo -l` (executado por `alice`) exibe o que ela tem o direito de fazer.

### Ajustar o comportamento do `sudo`

As linhas `Defaults` mudam a forma como o `sudo` se comporta:

```text
# 3 tentativas de senha no maximo
Defaults passwd_tries=3
# mensagem exibida após uma senha errada
Defaults badpass_message="Senha incorreta, tentativa recusada."
# registra cada comando sudo
Defaults logfile="/var/log/sudo/sudo.log"
# registra tambem o que e digitado/exibido
Defaults log_input, log_output
# executa o comando em um pseudo-terminal dedicado
Defaults use_pty
# pastas onde o sudo procura os comandos
Defaults secure_path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
```

| Configuração | Papel |
|---|---|
| `passwd_tries` | Limita o número de tentativas antes de bloquear o comando |
| `badpass_message` | Personaliza a mensagem exibida em caso de falha |
| `logfile` / `log_input` / `log_output` | Registra integralmente cada comando executado via `sudo`, com o que foi digitado e exibido |
| `use_pty` | Impede certas técnicas de burlar o registro, forçando um pseudo-terminal real (um terminal simulado pelo sistema) |
| `secure_path` | Restringe as pastas onde o `sudo` procura os comandos executáveis, para impedir que uma pasta adicionada ao `PATH` pessoal do usuário (veja [Variáveis de ambiente](/?c=langages&s=bash&p=variables-denvironnement)) faça executar um programa malicioso no lugar do verdadeiro |

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Acrescentar `PermitRootLogin no` no final quando já existe uma linha mais acima | A primeira vence: o `root` continua permitido como antes |
| `usermod -G` sem `-a` | O usuário é retirado dos grupos não citados |
| Nomear um arquivo de `sudoers.d` com um ponto (`regra.conf`) ou terminá-lo com `~` | Ele é ignorado |
| Contar com a ordem das regras | Quando várias regras se aplicam, a última lida vence; os arquivos de `sudoers.d` são lidos na ordem alfabética dos nomes |
| Registrar o `sudo` (`logfile`) sem `use_pty` | Alguns comandos interativos podem escapar parcialmente da captura de entradas e saídas |
| Endurecer só um dos três eixos | Um SSH endurecido com uma senha fraca, ou o contrário, deixa uma porta aberta |

## Boas práticas

| Prática | Por quê |
|---|---|
| Conectar-se com uma conta nominal e depois usar `sudo` | Cada ação continua atribuída a uma pessoa |
| Executar `sudo sshd -t` antes de mandar reler a configuração | Um erro é visto antes de ser aplicado |
| Manter uma sessão aberta e testar a conexão em uma segunda | Ainda dá para corrigir se o acesso quebrar |
| Modificar os arquivos do `sudo` com `visudo` e depois executar `visudo -c` | Sintaxe e permissões são conferidas |
| Restringir `secure_path` | Um programa malicioso do `PATH` pessoal não é executado |

## O que reter

| Assunto | O que reter |
|---|---|
| Três eixos | SSH, política de senhas, `sudo`: a combinar |
| `PermitRootLogin` | `no`, `prohibit-password` ou `yes`; o primeiro valor lido vence |
| Aplicar | `sshd -t` (verificar), `kill -HUP` (reler), `sshd -T` (conferir) |
| Senhas | `/etc/login.defs` e `pam_pwquality` |
| Direito `sudo` por grupo | `%wheel ALL=(ALL) ALL` em `/etc/sudoers.d/`, arquivo em `0440` |
