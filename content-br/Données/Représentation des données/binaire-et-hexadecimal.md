---
order: 11
---

# Binário e hexadecimal

Um computador guarda tudo na forma de **bits**: casas que valem `0` ou `1`. Escritos assim, esses bits são longos de ler. O hexadecimal é uma escrita curta dos mesmos bits: `0011 1100` vira `3C`. Este capítulo ensina a passar de uma para a outra.

## Três formas de escrever um número

A **base** de uma escrita é o número de símbolos de que ela dispõe. O número não muda, só muda a forma de escrevê-lo.

| Escrita | Base | Símbolos | Sessenta se escreve |
|---|---|---|---|
| **Decimal** (a do dia a dia) | 10 | `0` a `9` | `60` |
| **Binária** (a dos bits) | 2 | `0` e `1` | `0011 1100` |
| **Hexadecimal** | 16 | `0` a `9`, depois `A` a `F` | `0x3C` |

O prefixo `0x` não conta no valor: ele anuncia que o que vem depois está em hexadecimal. Sem ele, `10` poderia ser lido como dez ou dezesseis. O espaço no meio de `0011 1100` serve apenas à leitura.

## Os 16 símbolos

Um grupo de 4 bits pode assumir 16 combinações diferentes. São necessários, portanto, 16 símbolos para nomeá-las: os dez algarismos não bastam, acrescentam-se as letras `A` a `F`. **Um símbolo hexadecimal substitui exatamente 4 bits.**

| Símbolo | Valor decimal | 4 bits | Símbolo | Valor decimal | 4 bits |
|---|---|---|---|---|---|
| `0` | 0 | `0000` | `8` | 8 | `1000` |
| `1` | 1 | `0001` | `9` | 9 | `1001` |
| `2` | 2 | `0010` | `A` | 10 | `1010` |
| `3` | 3 | `0011` | `B` | 11 | `1011` |
| `4` | 4 | `0100` | `C` | 12 | `1100` |
| `5` | 5 | `0101` | `D` | 13 | `1101` |
| `6` | 6 | `0110` | `E` | 14 | `1110` |
| `7` | 7 | `0111` | `F` | 15 | `1111` |

## Os pesos 8, 4, 2 e 1

Não é preciso decorar a tabela. Em um grupo de 4 bits, cada posição tem um **peso**, isto é, o valor que ela soma quando seu bit vale `1`. Da esquerda para a direita: 8, 4, 2 e 1.

Para achar o valor de um grupo, somam-se os pesos dos bits em `1`. Veja `1010`:

```text
peso      8   4   2   1      <- valor de cada posição
bits      1   0   1   0      <- o grupo a ler
somado    8 + 0 + 2 + 0      <- total: 10, ou seja, o símbolo A
```

No sentido inverso, decompõe-se o valor partindo do maior peso. Veja 11, o símbolo `B`:

| Peso | Cabe no que sobra? | Bit escrito | Sobra depois |
|---|---|---|---|
| 8 | sim (11 contém 8) | `1` | 3 |
| 4 | não (3 é menor que 4) | `0` | 3 |
| 2 | sim | `1` | 1 |
| 1 | sim | `1` | 0 |

Lê-se a coluna dos bits de cima para baixo: 11 = 8 + 2 + 1 = `1011`.

## Do hexadecimal ao binário

Substitui-se cada símbolo pelos seus 4 bits, sem nunca calcular o número inteiro.

```text
0x     5      A        <- os símbolos, um por um
     0101   1010       <- 4 bits para cada um: 0x5A dá 0101 1010
```

## Do binário ao hexadecimal

Cortam-se os bits em grupos de 4 **partindo da direita**. Se faltarem bits no grupo mais à esquerda, acrescentam-se `0` na frente: o valor não muda. Veja `101101`:

```text
101101           <- 6 bits no início
  10  1101       <- grupos de 4 contados a partir da direita
0010  1101       <- dois zeros acrescentados à esquerda
   2     D       <- um símbolo por grupo: 0x2D
```

## Bytes e comprimento das escritas

Um **byte** é um pacote de 8 bits, portanto dois grupos de 4: escreve-se com dois símbolos, de `0x00` a `0xFF`, ou seja, 256 valores.

| O maior valor de um byte | Escrita | Número de símbolos |
|---|---|---|
| Binária | `1111 1111` | 8 |
| Decimal | `255` | 3 |
| Hexadecimal | `FF` | 2 |

O binário é quatro vezes mais longo que o hexadecimal, que é a mais curta dessas três escritas.

A escrita sozinha não diz nem o **tamanho** (em quantos bits o número é guardado) nem o **sinal** (se ele pode ser negativo). É o tipo do dado que diz isso: veja [os inteiros e os estouros](/?c=donnees&s=representation-des-donnees&p=entiers-et-debordements).

Para agir sobre bits em um programa, veja [os operadores binários em C](/?c=langages&s=c&p=operateurs-binaires).

## Conferir com o shell

O **shell** é o programa que lê os comandos digitados em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). Os exemplos abaixo usam o shell Bash. Em cada um, `printf` exibe um valor no formato pedido: `%d` em decimal, `%x` em hexadecimal, `\n` para pular de linha.

```bash
printf "%d\n" 0x3C        # do hexadecimal para o decimal: exibe 60
printf "%x\n" 60          # do decimal para o hexadecimal: exibe 3c (minúsculas)
echo $((2#00111100))      # 2# anuncia binário, $(( )) calcula: exibe 60
printf "%d\n" 0xG         # G não existe: "número hexadecimal inválido"
```

O último comando exibe sua mensagem de erro (em português se o sistema estiver configurado em português), depois `0`. As letras podem ser escritas em maiúsculas ou minúsculas: `0x3C` e `0x3c` são o mesmo número.

## As armadilhas

| Armadilha | O que é verdade | O que fazer |
|---|---|---|
| Achar que `F` vale 16 | `F` é o maior símbolo: 15, `1111` | Dezesseis se escreve `0x10`, ou seja, `0001 0000` |
| Contar `A` a `F` até 16 | Elas valem de 10 a 15 | Contar a partir de `A` = 10 |
| Confundir `1101` e `1011` | `1101` é `D` (13), `1011` é `B` (11) | Reescrever os pesos 8, 4, 2, 1 em cima |
| Agrupar os bits a partir da esquerda | `101101` daria um resultado errado | Partir da direita, completar à esquerda |
| Ler `0x10` como dez | É dezesseis | Olhar o prefixo `0x` |

## Boas práticas

| Prática | Por quê |
|---|---|
| Escrever os bits em grupos de 4 | Cada grupo se traduz em um símbolo |
| Sempre pôr `0x` antes do hexadecimal | O leitor sabe qual base ler |
| Escrever um byte com dois símbolos (`0x05`) | Vê-se que se trata de 8 bits |
| Conferir uma conversão duvidosa com `printf` | O erro aparece na hora |

## O que reter

| Noção | A reter |
|---|---|
| Bit e byte | Um bit vale `0` ou `1`, um byte contém 8 |
| Hexadecimal | 16 símbolos, `0` a `9` depois `A` a `F`, anunciados por `0x` |
| Correspondência | 1 símbolo = 4 bits, 1 byte = 2 símbolos |
| Valor de um grupo | Somar os pesos 8, 4, 2, 1 dos bits em `1` |
| Para o binário | Substituir cada símbolo pelos seus 4 bits |
| Para o hexadecimal | Agrupar de 4 em 4 a partir da direita, completar com `0` |
