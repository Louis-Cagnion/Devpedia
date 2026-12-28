---
order: 4
---

# Sincronizar o relógio com NTP

O relógio de um computador deriva: adianta ou atrasa aos poucos. O **NTP** (*Network Time Protocol*, protocolo de hora em rede, [RFC 5905](https://www.rfc-editor.org/rfc/rfc5905), um documento de referência da Internet) o acerta consultando um servidor de hora pela rede. As trocas passam por [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (um transporte sem conexão), [porta](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (número de programa) `123`.

## Por quê

| Sem a hora certa | Consequência |
|---|---|
| Certificados (fichas de identidade dos sites, válidas entre duas datas) | Um site seguro é recusado como "ainda não válido" ou "expirado" |
| Logs (arquivos onde os programas anotam os eventos) | Impossível reordenar os eventos de duas máquinas |
| Tokens de acesso que expiram ([tokens](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens)) | Recusados cedo demais ou aceitos tarde demais |
| Comparação de datas de arquivos | Um arquivo recente parece antigo |

O NTP transporta o tempo universal (**UTC**, *Coordinated Universal Time*). O fuso horário é um ajuste de exibição da máquina: ele não muda a hora trocada.

## Estratos

O **estrato** (*stratum*) diz a quantos saltos um relógio está da fonte de referência (relógio atômico, receptor GPS, ou seja, de posicionamento por satélite).

```text
fonte de referência (estrato 0, hardware)
        |
   servidor de estrato 1  (ligado diretamente à fonte)
        |
   servidor de estrato 2  (acerta-se pelo estrato 1)
        |
    computador            (estrato 3)
```

| Estrato em uma mensagem | Significado |
|---|---|
| 0 | Não especificado ou inválido |
| 1 | Servidor primário, ligado a uma fonte de referência |
| 2 a 15 | Servidor secundário, acertado por NTP |
| 16 | Não sincronizado |

Um número menor está mais perto da fonte, sem garantir uma precisão melhor: o trajeto na rede também conta.

## Cálculo da defasagem

Perguntar "que horas são?" não basta: a resposta demora a chegar. O NTP anota **quatro instantes**.

```text
cliente  t1 |\                            /| t4
            | \  pedido                  / |
            |  \                        /  |  resposta
servidor    |   t2 ----- processa --- t3   |
```

| Instante | Anotado por | Momento |
|---|---|---|
| `t1` | Cliente | Partida do pedido |
| `t2` | Servidor | Chegada do pedido |
| `t3` | Servidor | Partida da resposta |
| `t4` | Cliente | Chegada da resposta |

```text
defasagem = ((t2 - t1) + (t3 - t4)) / 2     adiantamento do servidor sobre o cliente
atraso    = (t4 - t1) - (t3 - t2)           tempo gasto na rede, ida e volta
```

O programa a seguir, em [Python](/?c=langages&s=python&p=python) (uma linguagem de programação), aplica essas duas fórmulas a um cliente que está 5 segundos atrasado.

```python
# horas anotadas, em segundos depois de 12:00:00
t1 = 0.000   # partida do pedido, relógio do cliente
t2 = 5.010   # chegada ao servidor, relógio do servidor
t3 = 5.011   # partida da resposta, relógio do servidor
t4 = 0.021   # chegada da resposta, relógio do cliente

defasagem = ((t2 - t1) + (t3 - t4)) / 2   # adiantamento do servidor sobre o cliente
atraso = (t4 - t1) - (t3 - t2)            # tempo gasto na rede, ida e volta
print(f"defasagem : {defasagem:+.3f} s")  # :+.3f : sinal e três casas decimais
print(f"atraso    : {atraso:.3f} s")
```

```text
defasagem : +5.000 s
atraso    : 0.020 s
```

A fórmula supõe que a ida e a volta demoram o mesmo tempo. Se diferirem, parte da diferença aparece na defasagem calculada.

O cliente corrige em seguida o relógio: com um salto para uma diferença grande, acelerando-o ou desacelerando-o suavemente para uma pequena.

## Verificar

Vários programas cumprem esse papel no Linux. O `systemd-timesyncd` é o fornecido pelo `systemd` (o gerenciador de serviços de muitas distribuições); ele aplica o **SNTP**, a forma simplificada do NTP ([seu manual](https://man7.org/linux/man-pages/man8/systemd-timesyncd.service.8.html)).

```bash
# o relógio é acertado pela rede? (-p : mostrar só essas propriedades)
timedatectl show -p NTP -p NTPSynchronized

# detalhe da última troca com o servidor de hora
timedatectl timesync-status
```

Saída do primeiro comando:

```text
NTP=yes
NTPSynchronized=yes
```

| Linha da saída | Significado |
|---|---|
| `NTP=yes` | A sincronização está ativada |
| `NTPSynchronized=yes` | O relógio foi acertado |

O segundo comando exibe em especial estes campos:

| Campo | Significado |
|---|---|
| `Server` | O servidor consultado |
| `Stratum` | O estrato dele |
| `Offset` | A defasagem medida |
| `Delay` | O tempo de ida e volta |
| `Jitter` | A variação de uma medida para outra (o **jitter**) |

Ativar a sincronização (`timedatectl set-ntp true`) exige em geral direitos de administrador: **não executado de novo**. Um roteador ou um servidor DHCP também pode indicar os servidores de hora a usar ([DHCP](/?c=reseau&s=services-reseau&p=dhcp), opção 42).

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Corrigir a hora à mão | A deriva recomeça | Ativar a sincronização |
| Confundir hora errada e fuso errado | O UTC pode estar certo com uma exibição deslocada | Verificar os dois separadamente |
| Bloquear o UDP 123 de saída | A máquina não consegue mais se acertar | Autorizar para os servidores escolhidos |
| Confiar em uma resposta NTP clássica | Ela não é autenticada por padrão | Usar **NTS** (*Network Time Security*, [RFC 8915](https://www.rfc-editor.org/rfc/rfc8915)) quando possível |

## Boas práticas

- Sincronizar todas as máquinas de um mesmo sistema com as mesmas fontes.
- Escrever os logs em UTC.
- Vigiar `NTPSynchronized` nos servidores.

## O que reter

| A reter | Detalhe |
|---|---|
| Função | Acertar um relógio através da rede |
| Estrato | Distância até a fonte de referência |
| Cálculo | Quatro instantes dão defasagem e atraso |
| Hipótese | Ida e volta com a mesma duração |
| Transporte | UDP, porta 123 |
