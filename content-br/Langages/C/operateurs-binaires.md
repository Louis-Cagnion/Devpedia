---
order: 19
---

# Os operadores binários

Os operadores binários (ou "bit a bit") trabalham diretamente sobre a representação binária dos inteiros, bit a bit. Em C, eles são usados todo dia sem que se pense nisso: as flags passadas às chamadas de sistema, as permissões de arquivo, ou até a otimização de cálculos simples se apoiam neles.

## O hexadecimal: um dígito para 4 bits

Um **bit** vale 0 ou 1. O **hexadecimal** é a escrita em base 16: seus dígitos são `0` a `9`, depois `A` a `F` para os valores de 10 a 15. Quatro bits têm exatamente 16 combinações, portanto **um dígito hexadecimal substitui 4 bits**. Em C, o prefixo `0x` anuncia essa escrita.

| Hexa | Bits | Decimal | Hexa | Bits | Decimal |
|---|---|---|---|---|---|
| `0` | `0000` | 0 | `8` | `1000` | 8 |
| `1` | `0001` | 1 | `9` | `1001` | 9 |
| `2` | `0010` | 2 | `A` | `1010` | 10 |
| `3` | `0011` | 3 | `B` | `1011` | 11 |
| `4` | `0100` | 4 | `C` | `1100` | 12 |
| `5` | `0101` | 5 | `D` | `1101` | 13 |
| `6` | `0110` | 6 | `E` | `1110` | 14 |
| `7` | `0111` | 7 | `F` | `1111` | 15 |

Basta traduzir dígito por dígito.

```c
0xF     // 1111        = 15
0x3C    // 0011 1100   = 60
0x10    // 0001 0000   = 16
```

## Os seis operadores

| Operador | Nome | Efeito em cada bit |
|---|---|---|
| `&` | E (AND) | 1 se os **dois** bits forem 1 |
| `\|` | OU (OR) | 1 se **pelo menos um** bit for 1 |
| `^` | OU exclusivo (XOR) | 1 se os bits forem **diferentes** |
| `~` | NÃO (NOT) | inverte cada bit |
| `<<` | deslocamento à esquerda | desloca os bits para a esquerda |
| `>>` | deslocamento à direita | desloca os bits para a direita |

```c
unsigned char a = 12;  // 0000 1100
unsigned char b = 10;  // 0000 1010

a & b  // 0000 1000 = 8   -> bits presentes nos dois
a | b  // 0000 1110 = 14  -> bits presentes em um ou outro
a ^ b  // 0000 0110 = 6   -> bits presentes em apenas um dos dois
~a     // -13 em int; guardado em um unsigned char: 1111 0011 = 243
```

> Não confundir `&` com `&&`, nem `|` com `||`. As versões duplas são os operadores **lógicos**: trabalham com valores verdadeiro/falso e retornam 0 ou 1. `1 & 2` vale `0` (nenhum bit em comum), enquanto `1 && 2` vale `1` (os dois valores são verdadeiros). Essa confusão é uma fonte de bugs silenciosos.

## `&`, `^` e `~` em um `unsigned char`

Um [`unsigned char`](/?c=langages&s=c&p=variables#os-caracteres-char) é um inteiro sem sinal (sem valores negativos) de um byte, ou seja, 8 bits: de `0x00` a `0xFF`. Antes de qualquer cálculo, o C o converte em `int` (32 bits na máquina de teste): é a **promoção inteira**.

```c
#include <stdio.h>                              // para printf

int main(void)
{
    unsigned char a = 0x3C;                     // 0011 1100
    unsigned char b = 0x0F;                     // 0000 1111

    printf("%02X\n", a & b);                    // 0C: mantém só os 4 bits da direita
    printf("%02X\n", a ^ b);                    // 33: inverte esses 4 bits
    printf("%d\n", ~a);                         // -61: os 32 bits do int são invertidos
    printf("%d\n", (unsigned char)~a);          // 195 (0xC3): só se mantêm 8 bits
    printf("%zu %zu\n", sizeof a, sizeof ~a);   // 1 4: ~a é um int
    return 0;                                   // sucesso
}
```

`%02X` exibe em hexadecimal com 2 dígitos, e `(unsigned char)` é uma **conversão explícita** (*cast*) que traz o valor de volta a um byte. Consequência da promoção: `~a == 0xC3` é **falso**, o que `-Wextra` sinaliza com um aviso.

| Expressão (`a = 0x3C`) | Efeito da máscara `0x0F` ou do operador | Resultado |
|---|---|---|
| `a & 0x0F` | Mantém os 4 bits da direita | `0x0C` |
| `a ^ 0x0F` | Inverte os 4 bits da direita | `0x33` |
| `(unsigned char)~a` | Inverte os 8 bits | `0xC3` |

Para um inteiro sem sinal `n`, `n & 0xF` dá o mesmo resultado que `n % 16` (o resto da divisão por 16): `0x3C & 0xF` e `0x3C % 16` valem 12. Para um negativo, isso deixa de ser verdade: `-3 & 0xF` vale 13 e `-3 % 16` vale -3.

## Os deslocamentos

Deslocar para a esquerda em `n` posições equivale a **multiplicar por 2ⁿ**, deslocar para a direita a **dividir por 2ⁿ** (divisão inteira):

```c
unsigned char x = 5;    // 0000 0101

x << 1  // 0000 1010 = 10   (5 * 2)
x << 3  // 0010 1000 = 40   (5 * 8)
x >> 1  // 0000 0010 = 2    (5 / 2, arredondado para baixo)
```

Os bits que saem da largura da variável que recebe o resultado são **perdidos**; com `-Wall -Wextra`, isso não é sinalizado:

```c
unsigned char y = 200;  // 1100 1000
y = y << 1;             // 1001 0000 = 144, e não 400: um bit caiu
```

**Duas armadilhas a conhecer:**

- Deslocar por um número maior ou igual à largura do tipo é um **comportamento indefinido** (`x << 32` em um `int` de 32 bits): o resultado não é garantido, mesmo que "pareça funcionar".
- `>>` em um inteiro **assinado negativo** depende da implementação (o bit de sinal pode ser propagado ou não). Para manipular bits, use sistematicamente tipos **sem sinal** (`unsigned int`, `uint32_t`).

Deslocar para a direita serve também para **descartar** os bits de menor peso: é o princípio de [substituir uma divisão por uma multiplicação](/?c=qualite-performance-et-outils&s=performance&p=division-par-multiplication).

## As máscaras: a real utilidade no dia a dia

Uma **máscara** é um valor usado para atingir bits precisos. As quatro operações básicas:

```c
#define FLAG_LEITURA   (1u << 0)  // 0000 0001
#define FLAG_ESCRITA   (1u << 1)  // 0000 0010
#define FLAG_ANEXAR    (1u << 2)  // 0000 0100

unsigned int opcoes = 0;

opcoes |= FLAG_LEITURA;                 // ATIVAR   um bit
opcoes |= FLAG_ESCRITA;

if (opcoes & FLAG_ESCRITA) { ... }      // TESTAR   um bit

opcoes &= ~FLAG_ESCRITA;  // DESATIVAR um bit
opcoes ^= FLAG_ANEXAR;    // ALTERNAR um bit
```

É exatamente o mecanismo das chamadas de sistema: `open("f.txt", O_WRONLY | O_CREAT)` combina flags com `|`, e a função depois as testa com `&`. Veja o capítulo [Chamadas de sistema e descritores](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs).

As permissões de arquivo Unix seguem a mesma lógica em base 8: `0644` codifica três grupos de três bits (leitura/escrita/execução para o dono, o grupo, os outros). Veja também o capítulo [Permissões e arquivos](/?c=shells&s=bash&p=permissions-et-fichiers) de [Bash](/?c=shells&s=bash&p=bash).

**Por que flags em vez de booleanos separados?** Um único `unsigned int` armazena 32 opções independentes, se passa em um único argumento, e se testa em uma única instrução de processador.

## Idiomas comuns

```c
// Paridade: o bit menos significativo vale 1 para um número impar
if (n & 1) { /* n e impar */ }

// Potência de 2: apenas um bit em 1, então n & (n-1) == 0
int e_potencia_de_2(unsigned int n) {
    return n != 0 && (n & (n - 1)) == 0;
}

// Contar os bits em 1 (algoritmo de Kernighan)
int contar_bits(unsigned int n) {
    int total = 0;
    while (n) {
        n &= n - 1;      // apaga o bit em 1 mais à direita
        total++;
    }
    return total;
}

// Trocar dois inteiros sem variável temporária (curiosidade, não usar)
a ^= b; b ^= a; a ^= b;
```

Os dois primeiros são úteis na prática (a contagem de bits é o [algoritmo de Kernighan](https://en.wikipedia.org/wiki/Hamming_weight#Language_support)). O último ilustra uma propriedade do XOR (`x ^ x == 0`, `x ^ 0 == x`) mas deve ser evitado em código real: é ilegível, mais lento que uma variável temporária em um processador moderno, e **errado se as duas variáveis forem a mesma** (`a` e `a` virariam 0).

## Percorrer os bits 1: as funções embutidas do compilador

O GCC e o Clang oferecem **funções embutidas** (*builtins*) que muitas vezes viram uma única instrução do processador:

| Função | Devolve | Exemplo com `x = 0b101100` |
|---|---|---|
| `__builtin_popcount(x)` | O número de bits 1 | 3 |
| `__builtin_ctz(x)` | O número de zeros à direita (*count trailing zeros*), ou seja, a posição do bit 1 mais à direita | 2 |
| `__builtin_clz(x)` | O número de zeros à esquerda (*count leading zeros*) em 32 bits | 26 |

Idioma comum: uma máscara em que cada bit diz se um valor ainda é possível, e um laço que visita **apenas** os bits 1 (o custo depende do número de valores possíveis, não do tamanho da palavra):

```c
#include <stdio.h>

int main(void)
{
    unsigned int possiveis = 0x2C;           // 0b101100: valores 2, 3 e 5 ainda possíveis
    printf("%d valores possíveis\n", __builtin_popcount(possiveis));  // 3
    unsigned int m = possiveis;
    while (m) {
        int v = __builtin_ctz(m);            // posição do bit 1 mais à direita
        printf("valor %d\n", v);             // 2, depois 3, depois 5
        m &= m - 1;                          // apaga esse bit (truque de Kernighan)
    }
    return 0;
}
```

> **Armadilha:** `__builtin_ctz(0)` e `__builtin_clz(0)` têm resultado **indefinido**: sempre verificar antes que a máscara não é nula. Para um `unsigned long long`, usar as variantes com o sufixo `ll` (`__builtin_ctzll`, `__builtin_popcountll`). Essas funções são específicas do GCC e do Clang; o C23 padroniza as mesmas operações em `<stdbit.h>` (`stdc_count_ones`, `stdc_trailing_zeros`).

## `n & 1` em vez de `n % 2`?

Historicamente, `n & 1` era mais rápido que `n % 2`, e `n << 1` mais rápido que `n * 2`. **Isso não é mais um argumento válido**: qualquer compilador moderno faz essas substituições sozinho quando são corretas.

Escreva então o que expressa sua intenção: `n % 2 == 0` se você fala de paridade, `n & MASCARA` se você fala de bits. A legibilidade ganha e o desempenho é idêntico.

> Atenção mesmo assim: `n % 2` e `n & 1` **não** são equivalentes para um `n` negativo em C (`-3 % 2` vale `-1`). É mais uma razão para reservar as operações binárias aos tipos sem sinal.

## As armadilhas

| Armadilha | Consequência | O que fazer |
|---|---|---|
| Confundir `&` com `&&`, ou `\|` com `\|\|` | Resultado errado sem mensagem | Bit a bit ou lógico: escolher |
| Comparar `~a` a um byte (`~a == 0xC3`) | Sempre falso: `~a` é um `int` | `(unsigned char)~a` |
| Deslocar por um número de bits maior ou igual à largura do tipo | Comportamento indefinido | Verificar a quantidade deslocada |
| Usar `>>` em um número com sinal negativo | Depende da implementação | Tipos sem sinal |
| `__builtin_ctz(0)` ou `__builtin_clz(0)` | Resultado indefinido | Testar se a máscara não é nula |

## Boas práticas

| Prática | Por quê |
|---|---|
| Reservar as operações binárias aos tipos sem sinal | Nenhum bit de sinal para vigiar |
| Escrever as máscaras em hexadecimal | Os bits se leem dígito por dígito |
| Escrever `n % 2` ou `n * 2` quando se trata de aritmética | Mais legível, e o compilador otimiza |

## O que reter

Os operadores binários (`&`, `\|`, `^`, `~`, `<<`, `>>`) trabalham bit a bit; servem para flags, permissões e máscaras. Um dígito hexadecimal vale 4 bits.

| Objetivo | Escrita |
|---|---|
| Ativar um bit | `x \|= MASCARA` |
| Desativar um bit | `x &= ~MASCARA` |
| Alternar um bit | `x ^= MASCARA` |
| Testar um bit | `if (x & MASCARA)` |
| Criar uma máscara para o bit *n* | `1u << n` |
| Percorrer os bits 1 | `__builtin_ctz`, depois `m &= m - 1` |
| Contar os bits 1 | `__builtin_popcount` |
