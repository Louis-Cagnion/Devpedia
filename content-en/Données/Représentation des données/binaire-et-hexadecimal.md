---
order: 11
---

# Binary and Hexadecimal

A computer stores everything as **bits**: boxes that hold `0` or `1`. Written as they are, these bits are long to read. Hexadecimal is a short way of writing the same bits: `0011 1100` becomes `3C`. This chapter teaches you to go from one to the other.

## Three ways to write a number

The **base** of a notation is the number of symbols it has. The number does not change, only the way it is written does.

| Notation | Base | Symbols | Sixty is written |
|---|---|---|---|
| **Decimal** (the everyday one) | 10 | `0` to `9` | `60` |
| **Binary** (the one for bits) | 2 | `0` and `1` | `0011 1100` |
| **Hexadecimal** | 16 | `0` to `9`, then `A` to `F` | `0x3C` |

The `0x` prefix does not count in the value: it announces that what follows is hexadecimal. Without it, `10` could be read as ten or sixteen. The space in the middle of `0011 1100` only helps reading.

## The 16 symbols

A group of 4 bits can take 16 different combinations. So 16 symbols are needed to name them: the ten digits are not enough, so the letters `A` to `F` are added. **One hexadecimal symbol replaces exactly 4 bits.**

| Symbol | Decimal value | 4 bits | Symbol | Decimal value | 4 bits |
|---|---|---|---|---|---|
| `0` | 0 | `0000` | `8` | 8 | `1000` |
| `1` | 1 | `0001` | `9` | 9 | `1001` |
| `2` | 2 | `0010` | `A` | 10 | `1010` |
| `3` | 3 | `0011` | `B` | 11 | `1011` |
| `4` | 4 | `0100` | `C` | 12 | `1100` |
| `5` | 5 | `0101` | `D` | 13 | `1101` |
| `6` | 6 | `0110` | `E` | 14 | `1110` |
| `7` | 7 | `0111` | `F` | 15 | `1111` |

## The weights 8, 4, 2 and 1

No need to learn the table by heart. In a group of 4 bits, each position has a **weight**, that is, the value it adds when its bit is `1`. From left to right: 8, 4, 2 and 1.

To find the value of a group, add up the weights of the bits set to `1`. Here is `1010`:

```text
weight    8   4   2   1      <- value of each position
bits      1   0   1   0      <- the group to read
added     8 + 0 + 2 + 0      <- total: 10, that is, the symbol A
```

In the other direction, you break the value down starting from the largest weight. Here is 11, the symbol `B`:

| Weight | Does it fit into what remains? | Bit written | Remaining afterwards |
|---|---|---|---|
| 8 | yes (11 contains 8) | `1` | 3 |
| 4 | no (3 is smaller than 4) | `0` | 3 |
| 2 | yes | `1` | 1 |
| 1 | yes | `1` | 0 |

Read the column of bits from top to bottom: 11 = 8 + 2 + 1 = `1011`.

## From hexadecimal to binary

Replace each symbol with its 4 bits, without ever calculating the whole number.

```text
0x     5      A        <- the symbols, one by one
     0101   1010       <- 4 bits for each: 0x5A gives 0101 1010
```

## From binary to hexadecimal

Cut the bits into groups of 4 **starting from the right**. If the leftmost group is short of bits, add `0`s in front: the value does not change. Here is `101101`:

```text
101101           <- 6 bits to start with
  10  1101       <- groups of 4 counted from the right
0010  1101       <- two zeros added on the left
   2     D       <- one symbol per group: 0x2D
```

## Bytes and the length of notations

A **byte** is a packet of 8 bits, so two groups of 4: it is written with two symbols, from `0x00` to `0xFF`, that is, 256 values.

| The largest value of a byte | Notation | Number of symbols |
|---|---|---|
| Binary | `1111 1111` | 8 |
| Decimal | `255` | 3 |
| Hexadecimal | `FF` | 2 |

Binary is four times longer than hexadecimal, which is the shortest of these three notations.

The notation alone says neither the **size** (how many bits the number is stored on) nor the **sign** (whether it can be negative). The type of the data says it: see [integers and overflows](/?c=donnees&s=representation-des-donnees&p=entiers-et-debordements).

To act on bits in a program, see [bitwise operators in C](/?c=langages&s=c&p=operateurs-binaires).

## Checking with the shell

The **shell** is the program that reads the commands typed in a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). The examples below use the Bash shell. In each one, `printf` displays a value in the requested format: `%d` in decimal, `%x` in hexadecimal, `\n` to go to the next line.

```bash
printf "%d\n" 0x3C        # from hexadecimal to decimal: displays 60
printf "%x\n" 60          # from decimal to hexadecimal: displays 3c (lowercase)
echo $((2#00111100))      # 2# announces binary, $(( )) calculates: displays 60
printf "%d\n" 0xG         # G does not exist: "invalid hex number"
```

The last command displays its error message, then `0`. Letters can be written in uppercase or lowercase: `0x3C` and `0x3c` are the same number.

## Pitfalls

| Pitfall | What is true | What to do |
|---|---|---|
| Believing that `F` is 16 | `F` is the largest symbol: 15, `1111` | Sixteen is written `0x10`, that is, `0001 0000` |
| Counting `A` to `F` up to 16 | They are worth 10 to 15 | Count starting from `A` = 10 |
| Confusing `1101` and `1011` | `1101` is `D` (13), `1011` is `B` (11) | Rewrite the weights 8, 4, 2, 1 above |
| Grouping the bits from the left | `101101` would give a wrong result | Start from the right, pad on the left |
| Reading `0x10` as ten | It is sixteen | Look at the `0x` prefix |

## Best practices

| Practice | Why |
|---|---|
| Write bits in groups of 4 | Each group translates into one symbol |
| Always put `0x` in front of hexadecimal | The reader knows which base to read |
| Write a byte with two symbols (`0x05`) | It shows that it is 8 bits |
| Check a doubtful conversion with `printf` | The error shows immediately |

## Key Takeaways

| Concept | To remember |
|---|---|
| Bit and byte | A bit is `0` or `1`, a byte holds 8 of them |
| Hexadecimal | 16 symbols, `0` to `9` then `A` to `F`, announced by `0x` |
| Correspondence | 1 symbol = 4 bits, 1 byte = 2 symbols |
| Value of a group | Add the weights 8, 4, 2, 1 of the bits set to `1` |
| To binary | Replace each symbol with its 4 bits |
| To hexadecimal | Group by 4 from the right, pad with `0`s |
