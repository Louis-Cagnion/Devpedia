---
order: 2
---

# Particionamento e LVM

Uma vez [escolhido o sistema operacional](/?c=administration-systeme&p=virtualisation-et-choix-dos), a instalação exige decidir como organizar o espaço em disco disponível. Este capítulo cobre o particionamento clássico e seu alinhamento, a montagem das partições e o arquivo `/etc/fstab`, a criptografia, e o LVM, uma ferramenta que torna essa organização mais flexível.

## O particionamento: dividir um disco em zonas independentes

Um disco físico pode ser dividido em várias **partições**, cada uma tratada pelo sistema como um disco separado, com seu próprio sistema de arquivos e seu próprio ponto de montagem (o local onde seu conteúdo aparece na árvore de diretórios, veja [Árvore de diretórios e caminhos](/?c=bases-de-l-informatique&p=arborescence-et-chemins)).

```text
Disco fisico (500 GB)
┌──────────────┬──────────────┬──────────────────────────┐
│ /boot (1 GiB)│ swap (4 GiB) │ / (raiz, o resto)        │
│  /dev/sda1   │  /dev/sda2   │  /dev/sda3               │
└──────────────┴──────────────┴──────────────────────────┘
```

Separar, por exemplo, `/` (o sistema) de `/home` (os dados dos usuários) em duas partições distintas isola os dois: um `/` que fica totalmente cheio (logs, atualizações) não bloqueia a gravação de novos dados de usuário em `/home`, e uma reinstalação do sistema pode se limitar à partição `/` sem afetar os dados.

### O nome de uma partição não é o seu ponto de montagem

O Linux representa cada disco e cada partição por um arquivo especial da pasta `/dev` (*devices*, os dispositivos).

| Escrita | O que designa |
|---|---|
| `/dev/sda` | um disco inteiro (o primeiro desse tipo) |
| `/dev/sda3` | a partição número 3 desse disco |
| `/` | uma pasta: a **raiz**, o topo da árvore de diretórios |

"A raiz está em `sda3`" significa que o **kernel** (o programa central do sistema, ver [a inicialização de um computador](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage)) monta a partição `/dev/sda3` na pasta `/`. **Montar** é tornar o conteúdo de uma partição visível em uma pasta.

### As partições clássicas: /boot, swap, /usr/src

| Partição | Conteúdo | Por que separada |
|---|---|---|
| `/boot` | o kernel e os arquivos do **carregador de inicialização** (o pequeno programa que carrega o kernel, muitas vezes o [GRUB](https://www.gnu.org/software/grub/manual/grub/grub.html)) | o carregador age antes de o sistema existir, com meios de leitura reduzidos: uma partição simples continua legível mesmo que a raiz esteja criptografada ou sob LVM (seções mais abaixo) |
| **swap** | uma extensão da memória de acesso aleatório (a RAM): o sistema move para lá dados pouco usados quando a RAM está cheia ([`swapon(8)`](https://man7.org/linux/man-pages/man8/swapon.8.html) a ativa) | é uma área de troca, sem arquivos nem ponto de montagem |
| `/usr/src` | os fontes do kernel (o texto do programa a partir do qual ele é fabricado) | volumosos: separados, não enchem a raiz |

`/boot` tem um tamanho fixo, escolhido na instalação (1 GiB nos exemplos daqui). Nada obriga que seja a primeira partição: a configuração do carregador indica a partição a ler.

### Dois "root" no grub.cfg

`grub.cfg`, o arquivo de configuração do GRUB, usa a palavra `root` para duas coisas diferentes:

```bash
set root=(hd0,1)                   # o GRUB lê seus arquivos ali: disco 0, partição 1
linux /vmlinuz-X root=/dev/sda3    # carrega o kernel; root=: partição montada em /
```

| Escrita | Quem lê | Designa aqui |
|---|---|---|
| `set root=(hd0,1)` | o GRUB (que conta os discos a partir de 0, as partições a partir de 1) | `/boot` (`sda1`) |
| `root=/dev/sda3` | o kernel | a raiz `/` (`sda3`) |

Como o GRUB lê diretamente a partição `/boot`, o caminho do kernel se escreve `/vmlinuz-X`, sem `/boot` na frente.

## Alinhar as partições: começar em uma fronteira do disco

O disco não lê nem escreve byte a byte, mas por **blocos**. Três tamanhos convivem, e é preciso distingui-los:

| Palavra | Definição | Tamanho habitual |
|---|---|---|
| **Setor** | a menor unidade numerada do disco, a que o `fdisk` e a tabela de partições contam | 512 bytes |
| **Bloco físico** | o que o disco realmente lê ou escreve em uma única operação (veja [o armazenamento](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage)) | 4 KiB, ou seja 8 setores |
| **Bloco do sistema de arquivos** | a unidade de armazenamento do **sistema de arquivos** (a forma como uma partição organiza seus arquivos, por exemplo `ext4`) | 4 KiB |

Uma partição está **alinhada** quando seu primeiro setor (sua coluna `Start`) cai no início de um bloco físico. Por convenção, mira-se um múltiplo de **2048 setores**, ou seja 1 MiB: ele também é múltiplo de 8 setores, portanto do tamanho de um bloco físico, e é o valor que o `fdisk` propõe por padrão.

```text
Exemplo em um disco imaginário (8 setores por bloco físico):

Partição ALINHADA (início no setor 8, múltiplo de 8)
bloco físico:     |  bloco 1   |  bloco 2   |  bloco 3   |
bloco do SA:      |    SA 0    |    SA 1    |    SA 2    |
→ um bloco do sistema de arquivos = um bloco físico: 1 escrita

Partição DESALINHADA (início no setor 5)
bloco físico:     |  bloco 1   |  bloco 2   |  bloco 3   |
bloco do SA:           |    SA 0    |    SA 1    |    SA 2    |
→ cada bloco do SA se sobrepõe a 2 blocos físicos
```

No caso desalinhado, escrever um único bloco do sistema de arquivos obriga o disco a **ler** os dois blocos físicos envolvidos, modificar a parte correspondente e depois **reescrever** ambos: três a quatro operações em vez de uma. Nada trava e os dados continuam corretos: a perda é de desempenho, e ela não aparece no uso diário.

### Verificar um início

```bash
sudo fdisk -l /dev/sdb          # tabela de partições do disco sdb (Start em setores)
echo $(( 73402368 % 2048 ))     # %: resto da divisão; 0 = múltiplo de 2048, alinhado
echo $(( 73402369 % 2048 ))     # resto 1: início deslocado em um setor, portanto não alinhado
```

| Start | Resto da divisão por 2048 | Veredito |
|---|---|---|
| 2048 | 0 | alinhado |
| 10487808 | 0 | alinhado |
| 73402368 | 0 | alinhado |
| 73402369 | 1 | deslocado em um setor |
| 63 (início histórico herdado do DOS) | 63 | desalinhado |

### Quando o alinhamento é decidido

O alinhamento é fixado **na criação da tabela de partições**: é ela que registra os `Start`. Formatar (`mkfs`), montar ou copiar arquivos não move nenhum início: dá para constatar executando `fdisk -l` de novo antes e depois de um `mkfs`, os `Start` não mudam. Portanto é antes da formatação que se deve verificar.

O início proposto por padrão pelo `fdisk` é prático, mas não infalível (um disco preparado com uma ferramenta antiga pode fazê-lo propor `63`): aceita-se, depois verifica-se a coluna `Start`.

### Corrigir um deslocamento: apagar, recriar, reformatar

Mover o início de uma partição muda o lugar onde cada estrutura do sistema de arquivos se encontra, porque todas são localizadas **a partir do início da partição**. Por exemplo, o **superbloco** do `ext4` (a zona que descreve o sistema de arquivos: tamanho, tipo, número mágico `0xEF53`) fica a 1024 bytes, ou seja 2 setores, do início. Deslocar a partição em um setor faz ler no lugar errado: o antigo sistema de arquivos deixa de ser legível e é preciso recriá-lo com `mkfs`.

| Partição | Início antes | Início depois | O que o `fdisk` indica ao recriar |
|---|---|---|---|
| `sdb3` | 10487808 | 10487808 (inalterado) | assinatura `ext4` detectada: ele propõe apagá-la |
| `sdb4` | 73402369 | 73402368 | nada: ele procura o superbloco 2 setores depois do **novo** início, ou seja um setor antes do antigo sistema de arquivos |

Uma assinatura que não é mais detectada não significa que os dados antigos desapareceram: eles continuam no disco até o `mkfs`.

> **Limites:**
> - Realinhar uma partição que já contém arquivos obriga a apagá-la, recriá-la e reformatá-la: os arquivos são perdidos sem backup. Daí o interesse de verificar **antes** de colocar qualquer coisa nela.
> - Em um disco virtual (por exemplo uma máquina virtual `QEMU`), o `fdisk` costuma anunciar setores de 512 bytes, lógicos e físicos: o ganho não é medido ali. Manter o alinhamento em 1 MiB continua sendo um hábito barato que evita o problema em um disco real.
> - O alinhamento não resolve tudo: ele não melhora a velocidade básica do disco, apenas evita perder parte dela.

## Montar as partições: a ordem importa

Uma pasta que recebe uma montagem se chama ponto de montagem. Monta-se com o comando [`mount`](https://man7.org/linux/man-pages/man8/mount.8.html), e o `sudo` o executa com os direitos de administrador (ver [sudo](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe)). Os comandos são digitados em [um terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

A pasta pai é montada **antes** da filha, e a pasta de destino da filha é criada **na partição já montada**. Exemplo: preparar a árvore de um sistema em `/mnt`, uma pasta prevista para montagens temporárias.

```bash
sudo mount /dev/sda3 /mnt        # 1. o pai: a futura raiz aparece em /mnt
sudo mkdir /mnt/boot             # 2. cria a pasta de destino, gravada DENTRO de sda3
sudo mount /dev/sda1 /mnt/boot   # 3. o filho: /boot aparece nessa pasta
```

| Regra | Consequência se for ignorada |
|---|---|
| Pai antes do filho | montar `sda3` em `/mnt` depois de `sda1` em `/mnt/boot` esconde esta última montagem |
| Uma montagem **esconde** o que está por baixo | os arquivos já presentes na pasta continuam no disco, mas ficam invisíveis e ainda ocupam espaço |
| A lista das montagens vive na RAM | ela desaparece ao desligar: se uma partição não for remontada, escreve-se sem perceber na pasta vazia da partição pai |

### Saber em qual partição está uma pasta

```bash
df -h /srv/dados       # disco que contém esse caminho; -h dá tamanhos legíveis (GiB...)
ls -di /srv/dados      # -i exibe o número do inode; -d mira a pasta, não o conteúdo
```

| Comando | O que se lê |
|---|---|
| [`df`](https://man7.org/linux/man-pages/man1/df.1.html) | a partição (coluna `Filesystem`), o espaço livre e o ponto de montagem (`Mounted on`) |
| [`ls`](https://man7.org/linux/man-pages/man1/ls.1.html) | o **inode**: o número que identifica um arquivo ou pasta dentro de um sistema de arquivos |

Dois caminhos designam a mesma pasta se têm o mesmo número de inode **e** a mesma partição (duas partições podem reutilizar o mesmo número). Antes e depois de uma montagem, o número de um mesmo caminho muda: em `ext4`, a raiz de uma partição tem o número 2.

### Esvaziar uma pasta escondida: a montagem "bind"

Uma montagem **bind** faz uma pasta aparecer em um segundo lugar. Aplicada a `/`, ela mostra a partição raiz **sem** as montagens colocadas sobre ela: os arquivos escondidos voltam a ficar visíveis.

```bash
sudo mkdir /mnt/abaixo               # cria uma pasta de destino vazia
sudo mount --bind / /mnt/abaixo      # mostra só a partição raiz nesse lugar
ls -a /mnt/abaixo/srv/dados          # -a mostra tudo: o conteúdo escondido sob a montagem
sudo rm /mnt/abaixo/srv/dados/esquecido.txt   # apaga o arquivo esquecido (definitivo)
sudo umount /mnt/abaixo              # retira a montagem bind (umount: desmontar)
sudo rmdir /mnt/abaixo               # apaga a pasta de destino, novamente vazia
```

O que se apaga via `/mnt/abaixo` é realmente apagado da raiz: confira que o caminho começa mesmo por `/mnt/abaixo` antes do `rm`.

## O arquivo fstab: as montagens da inicialização

Uma montagem feita à mão desaparece ao desligar. O [`/etc/fstab`](https://man7.org/linux/man-pages/man5/fstab.5.html) (*filesystem table*) lista o que o sistema monta na inicialização: uma linha por montagem, seis campos separados por espaços.

```text
# origem    pasta              tipo     opções               dump  fsck
/dev/sda3   /                  ext4     defaults             0     1
/dev/sda1   /boot              ext4     defaults             0     2
/dev/sda2   none               swap     defaults             0     0
proc        /proc              proc     nosuid,noexec,nodev  0     0
debugfs     /sys/kernel/debug  debugfs  defaults             0     0
```

As linhas que começam com `#` são comentários, ignorados. Na ordem:

| N° | Campo | Conteúdo |
|---|---|---|
| 1 | origem | uma partição (`/dev/sda3`, ou seu identificador `UUID=...`, que não muda quando a ordem dos discos muda); para um sistema de arquivos **virtual** (fabricado pelo kernel, sem disco), um simples nome, muitas vezes o do tipo |
| 2 | pasta | o ponto de montagem; `none` para a swap |
| 3 | tipo | `ext4`, `swap`, `proc`... |
| 4 | opções | ajustes da montagem, separados por vírgulas (`defaults`: os ajustes habituais) |
| 5 | [`dump`](https://dump.sourceforge.io/) | backup pela ferramenta `dump`; `0`: ignorar |
| 6 | ordem do [`fsck`](https://man7.org/linux/man-pages/man8/fsck.8.html) (verificação do sistema de arquivos na inicialização) | `1` para a raiz, `2` para as outras partições, `0` para nunca verificar (portanto `0` para um sistema virtual) |

Três opções limitam o que uma partição tem direito de fazer:

| Opção | Efeito |
|---|---|
| `nosuid` | ignora os direitos especiais de execução, que fazem um programa rodar com os direitos do dono (ver [SUID](/?c=securite&s=securite-offensive&p=escalade-de-privileges)) |
| `noexec` | proíbe executar os programas dessa partição |
| `nodev` | ignora os arquivos de dispositivos (como os de `/dev`) que estiverem nela |

A palavra `nodev` tem um segundo sentido em `/proc/filesystems`, a lista dos tipos que o kernel conhece:

| Onde se lê `nodev` | Sentido |
|---|---|
| em `/proc/filesystems` | "sem disco por trás": um fato sobre o tipo |
| nas opções do `fstab` | um ajuste da montagem: uma escolha |

### Testar o fstab: mount -a e depois reiniciar

```bash
sudo mount -a          # monta o que o fstab lista e ainda não está montado (salvo noauto)
findmnt /srv/dados     # exibe a montagem dessa pasta; sem saída: nada está montado ali
```

| Teste | O que prova |
|---|---|
| `mount -a` | a linha permite montar **agora** |
| reinicialização e depois [`findmnt`](https://man7.org/linux/man-pages/man8/findmnt.8.html) `/srv/dados` | a montagem acontece **na inicialização** |

Uma linha do `fstab` não é um comando. Digitada em um terminal, ela executa, se existir, o programa com o nome da primeira palavra: a linha `debugfs` acima executaria o [`debugfs`](https://man7.org/linux/man-pages/man8/debugfs.8.html), uma ferramenta de inspeção de discos `ext4`, com os outros campos como argumentos.

## Criptografar uma partição

Uma partição criptografada protege seu conteúdo caso o disco físico seja roubado ou acessado fora do sistema normal (inicialização a partir de outro pendrive, disco desmontado e conectado em outro lugar): sem a chave de descriptografia, seu conteúdo permanece ilegível. O **LUKS** (*Linux Unified Key Setup*) é o padrão do Linux para essa criptografia, geralmente solicitado na inicialização na forma de uma frase-senha.

## LVM: uma camada de flexibilidade entre o disco e as partições

Um particionamento clássico fixa o tamanho de cada partição **no momento da instalação**: aumentá-lo depois é arriscado (geralmente exige mover dados). O **LVM** (*Logical Volume Manager*) adiciona uma camada de abstração que torna esse tamanho modificável posteriormente:

| Nível LVM | Papel |
|---|---|
| Volume físico (*Physical Volume*, PV) | Uma partição ou um disco inteiro, como visto pelo LVM |
| Grupo de volumes (*Volume Group*, VG) | Um "pool" de espaço, formado combinando um ou mais PVs |
| Volume lógico (*Logical Volume*, LV) | Uma porção do VG, usada como uma partição comum (formatada, montada) |

```text
Disco fisico --> Volume fisico (PV) --\
Disco físico --> Volume físico (PV) ----> Grupo de volumes (VG)
                                                   |
                                          Volumes lógicos (LV)
                                            /     (LV montado em /)
                                            /home (LV montado em /home)
```

Um volume lógico pode ser aumentado usando o espaço ainda livre do grupo de volumes, sem reinstalação nem deslocamento físico dos dados existentes: é essa flexibilidade que justifica o LVM mesmo em um servidor único, não apenas em um contexto com vários discos.

> **Nota:** LVM e criptografia se combinam empilhando as camadas: o disco físico é primeiro criptografado com LUKS, e depois o LVM é configurado **por cima** desse volume já criptografado. Cada volume lógico herda assim a criptografia sem precisar configurá-la individualmente.

## As armadilhas

| Armadilha | A realidade |
|---|---|
| Uma única partição `/` grande, sem pensar na divisão | um incidente (logs que lotam o disco, por exemplo) afeta todo o sistema em vez de uma zona isolada |
| Um `Start` deslocado (por exemplo `73402369`) | nada trava, mas cada escrita toca dois blocos físicos |
| Confundir `/dev/sda3` com `/` | o primeiro é uma partição, o segundo uma pasta onde ela é montada |
| Confundir os dois `root` do `grub.cfg` | um é a partição lida pelo GRUB, o outro a raiz montada pelo kernel |
| Montar o filho antes do pai | a montagem do pai esconde a do filho |
| Escrever em uma pasta cuja partição não está montada | os arquivos vão para a partição pai e depois ficam escondidos na próxima montagem |
| Achar que `mount -a` basta para validar o `fstab` | só uma reinicialização seguida de `findmnt` prova isso |
| Digitar uma linha do `fstab` em um terminal | ela pode executar um programa em vez de montar qualquer coisa |

## Boas práticas

| Prática | Razão |
|---|---|
| Prever pelo menos 2 partições já na instalação (`/` e `/home`, ou `/` e `/boot`) | um incidente fica isolado |
| Verificar cada `Start` (resto da divisão por 2048 igual a 0) antes de formatar | corrigir depois obriga a reformatar |
| Usar LVM | os tamanhos continuam ajustáveis sem reinstalação |
| Empilhar o LVM sobre um volume criptografado com LUKS, e não o contrário | cada volume lógico é criptografado sem ajuste individual |
| Verificar a partição de uma pasta com `df -h` antes de escrever muito nela | vê-se logo uma montagem faltando |
| Depois de modificar o `fstab`: `mount -a`, reinicialização, `findmnt` | os erros aparecem enquanto se está cuidando disso |

## O que reter

| | |
|---|---|
| **Partições** | Dividem um disco em zonas independentes. Clássicas: `/boot` (kernel e carregador), swap (extensão da RAM), `/usr/src` (fontes do kernel). |
| **Alinhamento** | Início múltiplo de 2048 setores, decidido na criação da tabela. |
| **Montagem** | Pai antes do filho; uma montagem esconde o que está por baixo; o estado vive na RAM. `df -h`, `ls -di` e uma montagem bind ajudam a se localizar. |
| **fstab** | Seis campos: origem, pasta, tipo, opções, `dump`, ordem do `fsck`. |
| **Criptografia e LVM** | O LUKS criptografa uma partição; o LVM adiciona uma camada (PV, VG, LV) que torna os tamanhos modificáveis após a instalação. |
| **Ferramentas utilizáveis** | `fdisk`, `mount`, `df`, `findmnt`, LUKS, LVM (`pvcreate`, `vgcreate`, `lvcreate`). |
