---
order: 19
---

# Bitwise Operators

Bitwise operators work directly on the binary representation of integers, bit by bit. In C, they're used every day without a second thought: flags passed to system calls, file permissions, and even simple computation optimizations all rely on them.

## Hexadecimal: one digit for 4 bits

A **bit** is 0 or 1. **Hexadecimal** is base-16 notation: its digits are `0` to `9`, then `A` to `F` for the values 10 to 15. Four bits have exactly 16 combinations, so **one hexadecimal digit replaces 4 bits**. In C, the prefix `0x` announces this notation.

| Hex | Bits | Decimal | Hex | Bits | Decimal |
|---|---|---|---|---|---|
| `0` | `0000` | 0 | `8` | `1000` | 8 |
| `1` | `0001` | 1 | `9` | `1001` | 9 |
| `2` | `0010` | 2 | `A` | `1010` | 10 |
| `3` | `0011` | 3 | `B` | `1011` | 11 |
| `4` | `0100` | 4 | `C` | `1100` | 12 |
| `5` | `0101` | 5 | `D` | `1101` | 13 |
| `6` | `0110` | 6 | `E` | `1110` | 14 |
| `7` | `0111` | 7 | `F` | `1111` | 15 |

You only need to translate digit by digit.

```c
0xF     // 1111        = 15
0x3C    // 0011 1100   = 60
0x10    // 0001 0000   = 16
```

## The six operators

| Operator | Name | Effect on each bit |
|---|---|---|
| `&` | AND | 1 if **both** bits are 1 |
| `\|` | OR | 1 if **at least one** bit is 1 |
| `^` | XOR (exclusive OR) | 1 if the bits are **different** |
| `~` | NOT | inverts each bit |
| `<<` | left shift | shifts the bits to the left |
| `>>` | right shift | shifts the bits to the right |

```c
unsigned char a = 12;   // 0000 1100
unsigned char b = 10;   // 0000 1010

a & b    // 0000 1000 = 8   -> bits present in both
a | b    // 0000 1110 = 14  -> bits present in either
a ^ b    // 0000 0110 = 6   -> bits present in only one of the two
~a       // -13 as an int; stored in an unsigned char: 1111 0011 = 243
```

> Don't confuse `&` with `&&`, or `|` with `||`. The doubled versions are the **logical** operators: they work on true/false values and return 0 or 1. `1 & 2` equals `0` (no shared bit), whereas `1 && 2` equals `1` (both values are true). This mix-up is a source of silent bugs.

## `&`, `^` and `~` on an `unsigned char`

An [`unsigned char`](/?c=langages&s=c&p=variables#characters-char) is an unsigned integer (no negative values) of one byte, that is 8 bits: from `0x00` to `0xFF`. Before any computation, C converts it to `int` (32 bits on the test machine): this is **integer promotion**.

```c
#include <stdio.h>                              // for printf

int main(void)
{
    unsigned char a = 0x3C;                     // 0011 1100
    unsigned char b = 0x0F;                     // 0000 1111

    printf("%02X\n", a & b);                    // 0C: keeps only the 4 right-hand bits
    printf("%02X\n", a ^ b);                    // 33: inverts these 4 bits
    printf("%d\n", ~a);                         // -61: the 32 bits of the int are inverted
    printf("%d\n", (unsigned char)~a);          // 195 (0xC3): only 8 bits are kept
    printf("%zu %zu\n", sizeof a, sizeof ~a);   // 1 4: ~a is an int
    return 0;                                   // success
}
```

`%02X` displays in hexadecimal on 2 digits, and `(unsigned char)` is an **explicit conversion** (*cast*) that brings the value back to one byte. Consequence of promotion: `~a == 0xC3` is **false**, which `-Wextra` reports with a warning.

| Expression (`a = 0x3C`) | Effect of the `0x0F` mask or of the operator | Result |
|---|---|---|
| `a & 0x0F` | Keeps the 4 right-hand bits | `0x0C` |
| `a ^ 0x0F` | Inverts the 4 right-hand bits | `0x33` |
| `(unsigned char)~a` | Inverts the 8 bits | `0xC3` |

For an unsigned integer `n`, `n & 0xF` gives the same result as `n % 16` (the remainder of the division by 16): `0x3C & 0xF` and `0x3C % 16` are both 12. For a negative number, this is no longer true: `-3 & 0xF` is 13 and `-3 % 16` is -3.

## Shifts

Shifting left by `n` positions amounts to **multiplying by 2ⁿ**, shifting right to **dividing by 2ⁿ** (integer division):

```c
unsigned char x = 5;    // 0000 0101

x << 1   // 0000 1010 = 10   (5 * 2)
x << 3   // 0010 1000 = 40   (5 * 8)
x >> 1   // 0000 0010 = 2    (5 / 2, rounded down)
```

Bits that fall outside the width of the variable receiving the result are **lost**; with `-Wall -Wextra`, this is not reported:

```c
unsigned char y = 200;  // 1100 1000
y = y << 1;             // 1001 0000 = 144, not 400: a bit fell off
```

**Two pitfalls to know:**

- Shifting by a number greater than or equal to the type's width is **undefined behavior** (`x << 32` on a 32-bit `int`): the result isn't guaranteed, even if it "seems to work".
- `>>` on a **negative signed** integer is implementation-defined (the sign bit may or may not be propagated). To manipulate bits, systematically use **unsigned** types (`unsigned int`, `uint32_t`).

Shifting right is also used to **throw away** the low-order bits: this is the principle behind [replacing a division with a multiplication](/?c=qualite-performance-et-outils&s=performance&p=division-par-multiplication).

## Masks: the real everyday usefulness

A **mask** is a value used to target specific bits. The four basic operations:

```c
#define FLAG_READ   (1u << 0)   // 0000 0001
#define FLAG_WRITE  (1u << 1)   // 0000 0010
#define FLAG_APPEND (1u << 2)   // 0000 0100

unsigned int options = 0;

options |= FLAG_READ;                 // SET     a bit
options |= FLAG_WRITE;

if (options & FLAG_WRITE) { ... }     // TEST    a bit

options &= ~FLAG_WRITE;               // CLEAR   a bit
options ^= FLAG_APPEND;               // TOGGLE  a bit
```

This is exactly the mechanism behind system calls: `open("f.txt", O_WRONLY | O_CREAT)` combines flags with `|`, and the function then tests them with `&`. See the [System Calls and File Descriptors](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs) chapter.

Unix file permissions follow the same logic in base 8: `0644` encodes three groups of three bits (read/write/execute for the owner, the group, others). See also [Bash](/?c=shells&s=bash&p=bash)'s [Permissions and Files](/?c=shells&s=bash&p=permissions-et-fichiers) chapter.

**Why flags rather than separate booleans?** A single `unsigned int` stores 32 independent options, passes as a single argument, and is tested in one processor instruction.

## Common idioms

```c
// Parity: the low-order bit is 1 for an odd number
if (n & 1) { /* n is odd */ }

// Power of 2: only one bit is set, so n & (n-1) == 0
int is_power_of_two(unsigned int n) {
    return n != 0 && (n & (n - 1)) == 0;
}

// Counting set bits (Kernighan's algorithm)
int count_bits(unsigned int n) {
    int total = 0;
    while (n) {
        n &= n - 1;      // clears the rightmost set bit
        total++;
    }
    return total;
}

// Swapping two integers with no temporary variable (curiosity, not for real use)
a ^= b; b ^= a; a ^= b;
```

The first two are genuinely useful in practice (bit counting is [Kernighan's algorithm](https://en.wikipedia.org/wiki/Hamming_weight#Language_support)). The last one illustrates a property of XOR (`x ^ x == 0`, `x ^ 0 == x`) but should be avoided in real code: it's unreadable, slower than a temporary variable on a modern processor, and **wrong if both variables are the same one** (`a` and `a` would both end up 0).

## Walking Through the 1 Bits: Compiler Built-in Functions

GCC and Clang provide **built-in functions** (*builtins*) that often translate into a single processor instruction:

| Function | Returns | Example with `x = 0b101100` |
|---|---|---|
| `__builtin_popcount(x)` | The number of 1 bits | 3 |
| `__builtin_ctz(x)` | The number of trailing zeros, hence the position of the rightmost 1 bit | 2 |
| `__builtin_clz(x)` | The number of leading zeros on 32 bits | 26 |

Common idiom: a mask where each bit says whether a value is still possible, and a loop that visits **only** the 1 bits (its cost depends on the number of possible values, not on the word size):

```c
#include <stdio.h>

int main(void)
{
    unsigned int possible = 0x2C;            // 0b101100: values 2, 3 and 5 still possible
    printf("%d possible values\n", __builtin_popcount(possible));   // 3
    unsigned int m = possible;
    while (m) {
        int v = __builtin_ctz(m);            // position of the rightmost 1 bit
        printf("value %d\n", v);             // 2, then 3, then 5
        m &= m - 1;                          // clears that bit (Kernighan's trick)
    }
    return 0;
}
```

> **Pitfall:** `__builtin_ctz(0)` and `__builtin_clz(0)` have an **undefined** result: always check that the mask is not zero first. For an `unsigned long long`, use the variants suffixed with `ll` (`__builtin_ctzll`, `__builtin_popcountll`). These functions are specific to GCC and Clang; C23 standardizes the same operations in `<stdbit.h>` (`stdc_count_ones`, `stdc_trailing_zeros`).

## `n & 1` rather than `n % 2`?

Historically, `n & 1` was faster than `n % 2`, and `n << 1` faster than `n * 2`. **This is no longer a valid argument**: any modern compiler makes these substitutions itself when they're correct.

So write whatever expresses your intent: `n % 2 == 0` if you're talking about parity, `n & MASK` if you're talking about bits. Readability improves and performance stays identical.

> Watch out anyway: `n % 2` and `n & 1` are **not** equivalent for a negative `n` in C (`-3 % 2` equals `-1`). One more reason to reserve bitwise operations for unsigned types.

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| Confusing `&` with `&&`, or `\|` with `\|\|` | Wrong result with no message | Bitwise or logical: choose |
| Comparing `~a` to a byte (`~a == 0xC3`) | Always false: `~a` is an `int` | `(unsigned char)~a` |
| Shifting by a number of bits greater than or equal to the type's width | Undefined behavior | Check the shift amount |
| Using `>>` on a negative signed value | Implementation-defined | Unsigned types |
| `__builtin_ctz(0)` or `__builtin_clz(0)` | Undefined result | Test that the mask is not zero |

## Best practices

| Practice | Why |
|---|---|
| Reserve bitwise operations for unsigned types | No sign bit to watch |
| Write masks in hexadecimal | The bits read digit by digit |
| Write `n % 2` or `n * 2` when talking about arithmetic | More readable, and the compiler optimizes |

## Key Takeaways

Bitwise operators (`&`, `\|`, `^`, `~`, `<<`, `>>`) work bit by bit; they are used for flags, permissions and masks. One hexadecimal digit is worth 4 bits.

| Goal | Syntax |
|---|---|
| Set a bit | `x \|= MASK` |
| Clear a bit | `x &= ~MASK` |
| Toggle a bit | `x ^= MASK` |
| Test a bit | `if (x & MASK)` |
| Create a mask for bit *n* | `1u << n` |

| Walk through the 1 bits | `__builtin_ctz`, then `m &= m - 1` |
| Count the 1 bits | `__builtin_popcount` |
