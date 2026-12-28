---
order: 2
---

# Do disco ao sinal

Você envia um arquivo. Ele está gravado em um disco e chega a outra máquina por um cabo ou pelas ondas. Entre os dois, **nada material sai do disco**: apenas uma informação é lida, copiada e depois transformada em sinal. Este capítulo acompanha esse trajeto. Supõe conhecidos o [bit, o byte e a RAM](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage) (um bit vale 0 ou 1, um byte reúne 8 bits, a RAM é a memória de trabalho).

```text
disco  -->  controlador  -->  RAM  -->  placa de rede  -->  meio  -->  placa de rede
(estado)    (lê 0/1)          (bytes)   (modula)            (sinal)    (demodula)
```

## O que é lido no disco

Um disco guarda bits em um número enorme de pequenas células. Cada uma está em um **estado**, e é esse estado que é lido.

| Disco | Como um bit é guardado | Modelo simples |
|---|---|---|
| **SSD** (disco de chips, sem peças móveis) | Uma célula retém ou não uma **carga elétrica** (uma pequena quantidade de eletricidade presa) | Carregada ou não = 0 ou 1 |
| **Disco rígido** (pratos que giram) | Uma pequena região é **magnetizada** em um sentido ou no outro | Um sentido ou o outro = 0 ou 1 |

É um modelo simplificado: os discos reais usam codificações mais elaboradas. A ideia continua exata: **lê-se um estado, não se leva nada embora**. As cargas do SSD e a magnetização do disco rígido continuam no lugar; o arquivo continua lá depois do envio.

O **controlador** do disco é o circuito que lê essas células e as traduz em uma sequência de 0 e 1.

## Do bit ao byte

Oito bits formam um **byte**. Um caractere simples cabe em um byte, graças a uma tabela que associa um número a cada caractere: o [ASCII](/?c=donnees&s=representation-des-donnees&p=encodage-des-textes). A letra `a` vale 97 nela, escrito `01100001` em [binário](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (a escrita dos números apenas com 0 e 1).

| Posição (peso) | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |
|---|---|---|---|---|---|---|---|---|
| Bit | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 |
| Contado | | 64 | 32 | | | | | 1 |

Somam-se os pesos dos bits em 1: 64 + 32 + 1 = **97**. O arquivo que contém o texto `a` contém, portanto, o byte `01100001`.

## Da RAM à placa de rede

O programa que envia não transmite diretamente do disco. Os bytes passam primeiro pela **RAM**, a memória de trabalho do processador.

| Etapa | Quem age | O que acontece |
|---|---|---|
| 1. Leitura | O controlador do disco | Lê as células e produz bytes |
| 2. Colocação na memória | O [sistema operacional](/?c=infrastructure-devops&s=systemes-d-exploitation&p=systemes-d-exploitation) (o software que gerencia a máquina) | Guarda esses bytes na RAM |
| 3. Entrega | O sistema operacional | Confia os bytes à placa de rede |
| 4. Emissão | A **placa de rede** (o componente que liga a máquina à rede) | Transforma os bits em sinal |

Os bytes são divididos em pedaços antes de partir, cada um acompanhado de um endereço: veja [os quadros](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs).

## Modulação e demodulação

Um bit não é um objeto: para transportá-lo, é preciso **fazer variar alguma coisa** que o receptor saiba medir. Fazer um sinal variar para inscrever bits nele se chama **modulação**; recuperar os bits a partir do sinal recebido se chama **demodulação**.

Uma **onda** de rádio é uma vibração que se propaga, com uma **amplitude** (sua altura, portanto sua força) e uma **fase** (em que ponto do ciclo ela está, isto é, se começa subindo ou descendo).

Versão simplificada, só com a amplitude:

| Bit a enviar | O que o emissor produz | O que o receptor mede |
|---|---|---|
| `1` | Uma onda de grande amplitude | Amplitude forte: ele anota `1` |
| `0` | Uma onda de pequena amplitude | Amplitude fraca: ele anota `0` |

```text
bits:         1          0          1          1
sinal:     /\/\/\     ~~~~~~     /\/\/\     /\/\/\
          (forte)     (fraca)    (forte)    (forte)
```

O Wi-Fi faz melhor: ele varia **a amplitude e a fase** ao mesmo tempo. Cada estado distinto do sinal, chamado **símbolo**, carrega então vários bits. Essa técnica é a **QAM** (*Quadrature Amplitude Modulation*, modulação de amplitude em quadratura).

| Símbolo (exemplo fictício de quatro estados) | Amplitude | Fase | Bits carregados |
|---|---|---|---|
| A | fraca | sobe primeiro | `00` |
| B | fraca | desce primeiro | `01` |
| C | forte | sobe primeiro | `10` |
| D | forte | desce primeiro | `11` |

Quatro símbolos distintos, portanto 2 bits por símbolo em vez de um. Com mais estados, transportam-se ainda mais bits de uma vez, mas os estados ficam mais parecidos e se confundem com mais facilidade na presença de interferências. Os ajustes reais do Wi-Fi não são os desta tabela.

A mesma placa de rede modula no envio e demodula na recepção. É a origem da palavra **modem**: *modulador-demodulador*.

## Cabo, fibra, ar

O meio muda, a ideia não: um emissor faz variar alguma coisa, um receptor a mede.

| Meio | O que varia | Observação |
|---|---|---|
| Cabo de cobre (Ethernet) | **Tensões** (a diferença de potencial elétrico, medida em volts) | Níveis de tensão codificam os bits |
| **Fibra óptica** (um fio de vidro muito fino) | **Luz** | Imune a interferências elétricas |
| Ar (Wi-Fi) | Uma **onda de rádio** | Atravessa paredes, é captada à distância |

| Critério | Ethernet (cabo) | Wi-Fi (ondas) |
|---|---|---|
| Estabilidade | Mais estável: sem interferência de outros aparelhos, sem compartilhar o ar | Variável conforme a distância, as paredes, os vizinhos |
| Alcance fora das paredes | O do cabo | As ondas saem da moradia |
| Interceptação | É preciso acessar o cabo ou um aparelho da rede | Basta estar ao alcance; a criptografia protege o conteúdo |

O detalhe está em [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) e [o Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi).

## Limites e envio físico do disco

| Limite | O que acontece | Solução |
|---|---|---|
| **Volume contra taxa** | Um volume grande leva horas | Calcular a duração antes de começar |
| **RAM volátil** (ela se apaga sem energia) | Um corte durante a transferência perde os dados na memória | Retomar a transferência, verificar o arquivo recebido |
| **Ruído** (interferências que embaralham o sinal) | Bits são lidos errados | Os **protocolos** (regras de troca) detectam o erro e podem reenviar |
| **Interceptação** | As ondas podem ser captadas | **Criptografar** os dados (torná-los ilegíveis sem a chave) |

A **taxa de transferência** (vazão) é a quantidade de bits transmitida por segundo. Um Mbit/s vale um milhão de bits por segundo, um Gbit/s um bilhão. Um byte vale 8 bits, e 1 GB vale um bilhão de bytes. Aqui está a duração no melhor caso, sem perder nada, para 500 GB:

| Taxa | Cálculo | Duração aproximada |
|---|---|---|
| 100 Mbit/s | 500 × 8 = 4 000 bilhões de bits, divididos por 100 milhões | cerca de 11 horas |
| 1 Gbit/s | os mesmos bits divididos por 1 bilhão | cerca de 1 hora e 7 minutos |

Para um volume enorme, a alternativa é **enviar o próprio disco** pelo correio ou levá-lo: a duração do trajeto não depende mais da taxa da linha. Em troca, é preciso proteger o disco (criptografia, embalagem) contra perda e roubo.

## As armadilhas

| Armadilha | A realidade | Forma certa de dizer |
|---|---|---|
| "A onda de rádio é mais lenta que o sinal elétrico do cabo" | Os dois se propagam a uma velocidade próxima da luz | É a **taxa estável** que difere, não a velocidade de propagação |
| "O sentido da carga codifica o bit" | Fala-se do **estado** da célula (carregada ou não), não de um sentido | Dizer "estado da carga" |
| "O cabo codifica os bits com intensidades" | Em um cabo Ethernet são **tensões** | Dizer "níveis de tensão" |
| "Enviar um arquivo o retira do disco" | Apenas seu estado é lido e copiado | O original fica enquanto não for apagado |

## Boas práticas

- Antes de um envio grande, dividir o volume em bits pela taxa para estimar a duração.
- Preferir o cabo para transferências longas e pesadas.
- Comparar o arquivo recebido com o original (tamanho ou hash, um valor calculado a partir do conteúdo, por exemplo com o [`sha256sum`](https://man7.org/linux/man-pages/man1/sha256sum.1.html)) quando a integridade importa.

## O que reter

| A reter | Detalhe |
|---|---|
| Ler não é mover | O disco mantém suas células; copia-se o estado delas |
| Byte | 8 bits; `a` = 97 = `01100001` |
| Trajeto | Disco, controlador, RAM, placa de rede, meio |
| Modular | Fazer um sinal variar; demodular, medi-lo |
| Meio | Tensão, luz ou onda: mesmo princípio |
| Alternativa | Enviar o disco quando o volume é enorme |
