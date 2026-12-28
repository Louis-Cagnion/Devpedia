---
order: 32
---

# API contra ABI e leitura de um binário

Um programa compilado nunca relê o código-fonte: ele segue escolhas escritas em seus **bytes** (um byte é um grupo de 8 bits, cada um valendo 0 ou 1). Este capítulo mostra o que essas escolhas impõem quando uma [biblioteca](/?c=langages&s=c&p=bibliotheques) muda e depois como lê-las em um arquivo compilado (um **binário**).

Os comandos são digitados em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) Linux. As saídas vêm de uma máquina x86-64 (o processador comum dos PCs) com [GCC](https://gcc.gnu.org): os endereços e algumas instruções podem ser diferentes no seu caso.

## Dois contratos: a API e a ABI

O capítulo das bibliotecas [apresenta API e ABI](/?c=langages&s=c&p=bibliotheques#api-e-abi-o-que-pode-quebrar-na-atualizacao). A **API** é o contrato do **texto** C, escrito no [arquivo de header](/?c=langages&s=c&p=headers) (`.h`). A **ABI** é o contrato dos **bytes**, entre dois pedaços já compilados.

Tomemos `int triplo(int n);`. Um **registrador** é uma casa de armazenamento com nome, dentro do processador.

| Pergunta | Resposta da API (o `.h`) | Resposta da ABI (os bytes) |
|---|---|---|
| Como designar a função? | O nome `triplo` | O **símbolo** `triplo`, o nome gravado no arquivo compilado |
| Onde passar o argumento? | Entre os parênteses | No registrador `edi` |
| Onde ler o resultado? | O valor da expressão `triplo(14)` | No registrador `eax` |
| O que é um `int`? | Um número inteiro | 4 bytes |
| Onde está um campo de uma [`struct`](/?c=langages&s=c&p=variables)? | No seu nome: `p.x` | A um número fixo de bytes desde o início da estrutura |

Os registradores e os tamanhos da coluna da direita são os do Linux em x86-64, fixados por um documento chamado [psABI](https://gitlab.com/x86-psABIs/x86-64-ABI). Outro sistema ou processador escolhe outros.

## Trocar dois campos: um resultado errado, sem mensagem

Uma pequena biblioteca lê o campo `x` de um ponto. Ela é **dinâmica** (`.so`): seu código fica em um arquivo à parte, carregado quando o programa é executado.

```c
/* ponto.h, versão 1 */
struct Ponto {
    int x;                              /* primeiro campo: bytes 0 a 3 */
    int y;                              /* segundo campo: bytes 4 a 7 */
};
int ler_x(const struct Ponto *p);       /* retorna o campo x */
```

```c
/* ponto.c: a biblioteca */
#include "ponto.h"                      /* reaproveita a estrutura */

int ler_x(const struct Ponto *p) { return p->x; }    /* p->x: campo x do ponto apontado */
```

O `*` indica que `p` é um [ponteiro](/?c=langages&s=c&p=pointeurs): ele contém o endereço (o número da casa de memória) do ponto.

```c
/* main.c: o programa */
#include <stdio.h>                               /* para printf */
#include "ponto.h"

int main(void)
{
    struct Ponto p = { .x = 10, .y = 20 };       /* campos preenchidos pelo nome */

    printf("x = %d\n", ler_x(&p));               /* &p: o endereço de p */
    return 0;                                    /* sucesso */
}
```

Constrói-se, executa-se e anota-se a [impressão digital (hash)](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage) do programa (um resumo do seu conteúdo, que muda se um único byte mudar).

```bash
gcc -Wall -Wextra -fPIC -shared ponto.c -o libponto.so   # a biblioteca, versão 1
gcc -Wall -Wextra main.c -L. -lponto -o prog             # o programa
LD_LIBRARY_PATH=. ./prog                                 # exibe: x = 10
sha256sum prog > impressao.txt                           # anota o hash
```

`-Wall -Wextra` pede os avisos; as outras opções são explicadas em [as bibliotecas](/?c=langages&s=c&p=bibliotheques#biblioteca-dinamica-so-no-linux-dll-no-windows). A versão 2 apenas troca a ordem dos dois campos.

```c
/* ponto.h, versão 2 */
struct Ponto {
    int y;                              /* agora nos bytes 0 a 3 */
    int x;                              /* agora nos bytes 4 a 7 */
};
int ler_x(const struct Ponto *p);       /* protótipo idêntico */
```

Refaz-se **somente a biblioteca** e depois, em um segundo momento, o programa.

```bash
gcc -Wall -Wextra -fPIC -shared ponto.c -o libponto.so   # a biblioteca, versão 2
LD_LIBRARY_PATH=. ./prog                                 # exibe: x = 20 (errado)
sha256sum -c impressao.txt                               # prog: OK (inalterado)

gcc -Wall -Wextra main.c -L. -lponto -o prog             # mesmo main.c, novo ponto.h
LD_LIBRARY_PATH=. ./prog                                 # exibe: x = 10
```

Nenhum desses comandos exibe erro nem aviso. Os bytes explicam por quê: o [`objdump`](https://sourceware.org/binutils/docs/binutils/objdump.html) (detalhado mais abaixo) mostra as instruções que o programa contém, e o [`grep`](/?c=langages&s=bash&p=traitement-de-texte) filtra as linhas.

```bash
# instruções de main que guardam os dois valores (DWORD = 4 bytes)
# o sinal | envia a saída ao grep, que mantém apenas as linhas contendo DWORD
objdump -M intel --disassemble=main prog | grep DWORD
```

```text
# programa compilado com ponto.h versão 1
    11a4:  c7 45 f0 0a 00 00 00   mov    DWORD PTR [rbp-0x10],0xa
    11ab:  c7 45 f4 14 00 00 00   mov    DWORD PTR [rbp-0xc],0x14

# programa recompilado com ponto.h versão 2
    11a4:  c7 45 f0 14 00 00 00   mov    DWORD PTR [rbp-0x10],0x14
    11ab:  c7 45 f4 0a 00 00 00   mov    DWORD PTR [rbp-0xc],0xa
```

`0x` anuncia um número **hexadecimal** (na base 16, com os algarismos `0` a `9` e depois `a` a `f`): `0xa` vale 10 e `0x14` vale 20. `[rbp-0x10]` designa a casa de memória situada 16 bytes abaixo de uma referência (`rbp`) da função, isto é, o começo de `p`.

| Versão dos bytes | No byte 0 de `p` | No byte 4 de `p` | A biblioteca lê `x` |
|---|---|---|---|
| Programa v1, biblioteca v1 | 10 | 20 | no byte 0: 10, certo |
| Programa v1, biblioteca v2 | 10 | 20 | no byte 4: **20**, errado |
| Programa recompilado, biblioteca v2 | 20 | 10 | no byte 4: 10, certo |

O `.h` não serve apenas para verificar o texto: ele **muda os bytes escritos**. Veja também [o alinhamento e o preenchimento das estruturas](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire), que também decidem a posição dos campos.

## Atualizar: `.so`, `.a` e número de versão

Substituir um `.so` por uma versão com o **mesmo contrato** muda o resultado do programa sem tocar no arquivo dele: [o teste completo](/?c=langages&s=c&p=bibliotheques#atualizar-uma-biblioteca-sem-recompilar-o-programa) prova isso com um hash. Já uma biblioteca **estática** (`.a`) é copiada para dentro do programa. Ela protege o programa já construído, não a construção seguinte.

Voltamos a `ponto.h` versão 1 e desta vez guardamos o arquivo objeto `main.o` (o código de `main.c` compilado mas ainda não ligado, produzido por `gcc -c`).

```bash
# com ponto.h na versão 1
gcc -c main.c -o main.o                    # main.o foi compilado com a versão 1
gcc -c ponto.c -o ponto.o                  # a biblioteca
ar rcs libponto.a ponto.o                  # guardada em um arquivo estático
gcc main.o libponto.a -o prog_estatico     # ligação: o código é copiado
./prog_estatico                            # exibe: x = 10

# passamos ponto.h para a versão 2 e refazemos só a biblioteca
gcc -c ponto.c -o ponto.o
ar rcs libponto.a ponto.o
./prog_estatico                            # exibe: x = 10 (a cópia dele está intacta)

gcc main.o libponto.a -o prog_estatico     # liga o ANTIGO main.o ao NOVO .a
./prog_estatico                            # exibe: x = 20 (errado)

gcc -c main.c -o main.o                    # recompila com o novo ponto.h
gcc main.o libponto.a -o prog_estatico
./prog_estatico                            # exibe: x = 10
```

A **ligação** (a última etapa da [compilação](/?c=langages&s=c&p=compilation)) junta símbolos, sem verificar a disposição das estruturas. Um [makefile](/?c=langages&s=c&p=makefiles) deve, portanto, recompilar os `.o` quando um `.h` muda.

### O número de versão: `libx.so.N`

Por convenção, o `N` de `libponto.so.N` é um **número de versão de ABI**: ele é aumentado quando a ABI quebra. A opção [`-soname`](https://sourceware.org/binutils/docs/ld/Options.html) escreve esse nome **dentro** da biblioteca, e o programa o copia.

```bash
# -Wl,a,b transmite "a b" ao linker; soname: nome oficial da biblioteca
gcc -fPIC -shared ponto.c -Wl,-soname,libponto.so.1 -o libponto.so.1
ln -sf libponto.so.1 libponto.so           # atalho (link) que -lponto vai encontrar
gcc main.c -L. -lponto -o prog
readelf -d prog | grep NEEDED              # as bibliotecas que prog exige
```

```text
 0x0000000000000001 (NEEDED)             Shared library: [libponto.so.1]
 0x0000000000000001 (NEEDED)             Shared library: [libc.so.6]
```

Uma versão incompatível é então instalada com o nome `libponto.so.2`. O programa antigo continua exigindo `libponto.so.1`: sem esse arquivo ele se recusa a iniciar, em vez de calcular errado.

| Atualização | Programa não recompilado |
|---|---|
| `.so`, mesma ABI | Aproveita o código novo |
| `.so`, ABI quebrada com o mesmo nome | Pode dar um resultado errado ou travar |
| `.so`, ABI quebrada e número aumentado (`.so` antigo mantido) | Continua com a versão antiga |
| `.a`, qualquer versão | Inalterado: ele carrega sua cópia |

## A quinta etapa: o carregamento

[A compilação](/?c=langages&s=c&p=compilation) tem quatro etapas. Um programa ligado a um `.so` passa por uma quinta **a cada execução**: o **carregador dinâmico** (um pequeno programa do sistema, [`ld.so`](https://man7.org/linux/man-pages/man8/ld.so.8.html)) procura as bibliotecas exigidas e as coloca na memória.

```text
compilação (uma vez)                          execução (toda vez)
gcc main.c -Llib -ltriplo -o prog             ./prog
        │                                        │
        ▼                                        ▼
   ld lê lib/libtriplo.so        ──>    o carregador lê NEEDED: libtriplo.so
   e anota o NOME em prog               e o procura (sem conhecer -Llib)
```

A biblioteca de exemplo:

```c
/* triplo.h */
int triplo(int n);                  /* retorna 3 vezes n */
```

```c
/* triplo.c: a biblioteca */
#include "triplo.h"

int triplo(int n)
{
    return n * 3;                   /* o triplo de n */
}
```

```c
/* main.c: o programa */
#include <stdio.h>                  /* para printf */
#include "triplo.h"

int main(void)
{
    printf("%d\n", triplo(14));     /* exibe: 42 */
    return 0;                       /* sucesso */
}
```

`-Llib` serve apenas ao linker (`ld`), durante a compilação. O programa guarda somente o **nome** da biblioteca, sem o diretório. O comando [`readelf -d`](https://sourceware.org/binutils/docs/binutils/readelf.html) exibe as informações destinadas ao carregador.

```bash
mkdir -p lib                                        # diretório da biblioteca
gcc -fPIC -shared triplo.c -o lib/libtriplo.so      # a biblioteca
gcc main.c -Llib -ltriplo -o prog                   # dá certo: ld encontrou o arquivo
readelf -d prog | grep NEEDED                       # o nome anotado, sem "lib/"
./prog                                              # falha: o arquivo existe, mesmo assim
echo $?                                             # código de saída da execução: 127
ldd prog                                            # libtriplo.so => not found
LD_LIBRARY_PATH=lib ./prog                          # exibe: 42
```

```text
# readelf
 0x0000000000000001 (NEEDED)             Shared library: [libtriplo.so]
 0x0000000000000001 (NEEDED)             Shared library: [libc.so.6]

# ./prog (uma única linha, cortada aqui)
./prog: error while loading shared libraries: libtriplo.so:
cannot open shared object file: No such file or directory

# ldd (trecho)
	libtriplo.so => not found
```

O **código de saída** é [o número que um programa devolve ao terminar](/?c=langages&s=c&p=exit-et-codes-de-retour). `LD_LIBRARY_PATH` é uma [variável de ambiente](/?c=langages&s=bash&p=variables-denvironnement) que acrescenta diretórios aos do sistema (`/lib`, `/usr/lib` e os declarados em sua configuração). Veja também o [`ldd`](/?c=langages&s=c&p=bibliotheques#ver-as-bibliotecas-de-um-programa-ldd).

Também se pode escrever um diretório de busca dentro do programa, com a opção `-rpath`. Ali, `$ORIGIN` designa o diretório do próprio programa; o [shell](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) é o programa que lê os comandos digitados.

```bash
# as aspas simples impedem o shell de substituir $ORIGIN
gcc main.c -Llib -ltriplo -Wl,-rpath,'$ORIGIN/lib' -o prog2
./prog2                                             # exibe: 42, sem LD_LIBRARY_PATH
```

### O começo da mensagem diz a etapa

Esta tabela complementa [a dos erros de compilação e de ligação](/?c=langages&s=c&p=compilation#erros-de-compilacao-vs-erros-de-ligacao). Parte das mensagens é traduzida conforme o idioma do sistema.

| A mensagem começa com ou contém | Etapa | Causa frequente |
|---|---|---|
| `a.c:1:10: fatal error: absent.h: No such file or directory` | 1, [pré-processador](/?c=langages&s=c&p=compilation#1-o-preprocessador) | `.h` não encontrado |
| `b.c:1:26: error: expected ‘;’ before ‘}’ token` | 2, compilação | Erro no texto C |
| `undefined reference to 'triplo'` e depois `ld returned 1 exit status` | 4, ligação | Função nunca fornecida |
| `/usr/bin/ld: cannot find -ltriplo` | 4, ligação | Falta o diretório `-L` |
| `./prog: error while loading shared libraries: ... cannot open shared object file` | 5, carregamento | `.so` não encontrado na execução, mesmo existindo |

Um começo `arquivo.c:linha:coluna` vem do compilador ou do pré-processador, `/usr/bin/ld` do linker, e `./nome_do_programa:` do carregador.

## Ler um binário: `nm`

O [`nm`](https://sourceware.org/binutils/docs/binutils/nm.html) lista os símbolos (nomes de funções e de variáveis) de um arquivo compilado. Ele diz o que o arquivo **contém** e o que **falta ligar**. Suas duas primeiras letras, `T` e `U`, são [apresentadas com as bibliotecas](/?c=langages&s=c&p=bibliotheques#ler-o-que-uma-biblioteca-fornece-nm).

```bash
gcc -c triplo.c -o triplo.o                    # o arquivo objeto da função
gcc -c main.c -o main.o                        # o arquivo objeto de quem chama
nm triplo.o                                    # o que triplo.o contém
nm main.o                                      # o que main.o contém
gcc main.o triplo.o -o prog_estatico           # código de triplo copiado no programa
gcc main.o -Llib -ltriplo -o prog_dinamico     # código de triplo deixado no .so
# mantém apenas os três símbolos que nos interessam
nm prog_estatico | grep -E ' (main|triplo|printf.*)$'
nm prog_dinamico | grep -E ' (main|triplo|printf.*)$'
```

```text
# nm triplo.o
0000000000000000 T triplo

# nm main.o
0000000000000000 T main
                 U printf
                 U triplo

# prog_estatico
0000000000001149 T main
                 U printf@GLIBC_2.2.5
0000000000001178 T triplo

# prog_dinamico
0000000000001169 T main
                 U printf@GLIBC_2.2.5
                 U triplo
```

`U triplo` em quem chama e `T triplo` na biblioteca: o linker junta os dois. O sufixo `@GLIBC_2.2.5` indica a versão pedida à biblioteca C do sistema (a **libc**), onde está `printf`.

| Letra | O símbolo é | Detalhe |
|---|---|---|
| `T` | uma função definida aqui | Seu código está no arquivo (seção `.text`) |
| `U` | usado mas definido em outro lugar | Falta ligar ou carregar |
| `D` | uma variável global com valor | Seção `.data` |
| `B` | uma variável global sem valor (ou valendo 0) | Seção `.bss` |
| `R` | uma constante global | Seção `.rodata`, somente leitura |
| `d` | como `D`, mas privado ao arquivo | Por exemplo, uma variável `static` |

Uma **seção** é uma parte nomeada de um arquivo compilado, que reúne bytes de mesma natureza. Uma maiúscula indica um símbolo visível pelos outros arquivos; uma minúscula (`t`, `d`, `b`, `r`), um símbolo privado ao seu arquivo.

## Reler o código de máquina: `objdump`

| Termo | O que é | Exemplo |
|---|---|---|
| **Código de máquina** | Os bytes que o processador executa | `01 c0` |
| **Assembly** | O texto legível que corresponde a esses bytes, uma linha por instrução | `add eax,eax` |
| **Instrução** | Uma ordem elementar do processador | Copiar, somar |

**Desmontar** (*disassemble*) é recuperar o assembly a partir dos bytes: `objdump -d` faz isso. A opção `-M intel` escolhe a escrita Intel, em que o destino vem primeiro.

```bash
objdump -d -M intel triplo.o      # desmonta as instruções de triplo.o
```

```text
0000000000000000 <triplo>:
   0:	f3 0f 1e fa          	endbr64
   4:	55                   	push   rbp
   5:	48 89 e5             	mov    rbp,rsp
   8:	89 7d fc             	mov    DWORD PTR [rbp-0x4],edi
   b:	8b 55 fc             	mov    edx,DWORD PTR [rbp-0x4]
   e:	89 d0                	mov    eax,edx
  10:	01 c0                	add    eax,eax
  12:	01 d0                	add    eax,edx
  14:	5d                   	pop    rbp
  15:	c3                   	ret
```

As três colunas são a posição no arquivo, o código de máquina e o assembly. O comando `gcc -S -masm=intel triplo.c` também escreve o assembly, diretamente a partir do C, antes que vire bytes.

### Registradores e casas de memória

| | Registrador | Casa de memória |
|---|---|---|
| Onde | No processador | Na memória RAM |
| Designado por | Um nome (`edi`, `eax`, `edx`) | Um número, seu **endereço** |
| Quantidade | Algumas dezenas | Bilhões |

`edi`, `eax` e `edx` contêm 4 bytes. `rbp` e `rsp` contêm 8: eles marcam a região da [pilha](/?c=securite&s=securite-offensive&p=bas-niveau-execution-dun-programme) (a memória de trabalho das chamadas de função) usada pela função.

### Seguir `triplo(14)` instrução por instrução

Em `main`, a chamada se escreve `mov edi,0xe` (guarda 14 em `edi`) e depois `call` (salta para `triplo` anotando para onde voltar). Em seguida:

| Instrução | O que ela faz | `edi` | `edx` | `eax` |
|---|---|---|---|---|
| `endbr64` | Marca de proteção [adicionada pelo GCC](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html), sem efeito no cálculo | 14 | ? | ? |
| `push rbp` | Salva a referência de `main` | 14 | ? | ? |
| `mov rbp,rsp` | Coloca a referência de `triplo` | 14 | ? | ? |
| `mov DWORD PTR [rbp-0x4],edi` | Copia `n` para a memória | 14 | ? | ? |
| `mov edx,DWORD PTR [rbp-0x4]` | Relê `n` em `edx` | 14 | 14 | ? |
| `mov eax,edx` | Copia `edx` para `eax` | 14 | 14 | 14 |
| `add eax,eax` | `eax` = `eax` + `eax` | 14 | 14 | 28 |
| `add eax,edx` | `eax` = `eax` + `edx` | 14 | 14 | **42** |
| `pop rbp` | Restaura a referência de `main` | 14 | 14 | 42 |
| `ret` | Volta para `main`, que lê o resultado em `eax` | 14 | 14 | 42 |

`?` designa um valor qualquer, deixado pelo código anterior. Sem opção de otimização (`-O0`, o [ajuste padrão](/?c=langages&s=c&p=compilation#os-niveis-de-otimizacao-o0-a-o3-os)), o compilador escreveu `n * 3` como `n + n + n`. Com `gcc -O2 -c triplo.c`, as mesmas três somas cabem em uma instrução.

```text
   4:	8d 04 7f             	lea    eax,[rdi+rdi*2]
   7:	c3                   	ret
```

`lea` calcula `rdi + rdi*2` e guarda o resultado em `eax` (`rdi` é o registrador de 8 bytes cuja metade inferior é `edi`). Para ir mais longe: [as bases da engenharia reversa](/?c=securite&s=securite-offensive&p=bases-retro-ingenierie).

## Quando um valor existe

O valor de uma variável pode estar escrito no arquivo compilado ou ser fabricado durante a execução. O critério é **o lugar onde a variável vive**, não a palavra `static` ou `const`.

```c
/* valores.c */
#define LIMITE 100                /* substituído na etapa 1, não é uma variável */

int contador = 5;                 /* global com valor */
const int maximo = 7;             /* global constante */
int total;                        /* global sem valor */

int proximo(void)
{
    static int chamadas = 9;      /* local static: vive tanto quanto o programa */
    const int passo = 3;          /* local comum, mesmo const */

    chamadas += passo;            /* soma passo a chamadas */
    return chamadas + LIMITE;     /* o pré-processador escreve aqui: chamadas + 100 */
}
```

Uma variável **global** é declarada fora de qualquer função; uma **local**, dentro. O [`static` de uma variável local](/?c=langages&s=c&p=headers#static-em-uma-variavel-local-duracao-de-armazenamento-estatica) a faz durar de uma chamada a outra.

```bash
gcc -c valores.c -o valores.o                      # compila sem ligar
nm valores.o                                       # os símbolos e sua seção
objdump -s -j .data -j .rodata valores.o           # -s: os bytes; -j: qual seção
```

```text
# nm
0000000000000004 d chamadas.0
0000000000000000 D contador
0000000000000000 R maximo
0000000000000000 T proximo
0000000000000000 B total

# objdump -s
Contents of section .data:
 0000 05000000 09000000                    ........        
Contents of section .rodata:
 0000 07000000                             ....            
```

`05000000` é o número 5 em 4 bytes, [byte menos significativo primeiro](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire#a-ordem-dos-bytes-endianness); `09000000` é 9. O sufixo de `chamadas.0` é acrescentado pelo compilador. `passo` e `LIMITE` não aparecem em nenhuma lista: são encontrados nas instruções.

```bash
# mantém as linhas que terminam ($) com os valores 3 (0x3) ou (|) 100 (0x64)
objdump -d -M intel valores.o | grep -E '0x3$|0x64$'
```

```text
   8:	c7 45 fc 03 00 00 00 	mov    DWORD PTR [rbp-0x4],0x3
  26:	83 c0 64             	add    eax,0x64
```

| Escrita | Onde vive o valor | Quando ele existe? | `nm` |
|---|---|---|---|
| Global ou `static` com valor constante | `.data`, bytes escritos no arquivo | Desde a compilação | `D` ou `d` |
| `const` global | `.rodata`, somente leitura | Desde a compilação | `R` |
| Global ou `static` sem valor | `.bss`, zerada na execução | Na execução | `B` ou `b` |
| Local, mesmo `const` | Pilha ou registrador | Quando o programa executa a linha | ausente |
| `#define` | Em nenhum lugar como variável: texto substituído | Na etapa 1 | ausente |

Para `.bss`, o arquivo anota apenas o **tamanho**. Um array de um milhão de `int` mostra isso.

```bash
printf 'int grande[1000000];\n' > a.c          # sem valor: .bss
printf 'int grande[1000000] = {1};\n' > b.c    # com valor: .data
gcc -c a.c && gcc -c b.c                       # compila os dois (&&: se o primeiro der certo)
wc -c a.o b.o                                  # tamanho de cada arquivo, em bytes
```

```text
    960 a.o
4000960 b.o
4001920 total
```

### Por que `static int s = atoi("5");` é recusado

O [`atoi`](/?c=langages&s=c&p=variables#converter-uma-string-em-numero-atof-atoi) converte um texto em número, mas somente quando o programa o executa. Ora, o valor de uma `static` deve estar escrito no arquivo, portanto ser conhecido na compilação.

```c
/* recusa.c */
#include <stdlib.h>              /* anuncia atoi */

static int s = atoi("5");        /* recusado: chamada de função */

int main(void)
{
    return s;
}
```

```text
$ gcc recusa.c
recusa.c:4:16: error: initializer element is not constant
    4 | static int s = atoi("5");        /* recusado: chamada de função */
      |                ^~~~
```

Dentro de uma função, `int s = atoi("5");` (sem `static`) é aceito: a local é calculada na execução.

### O código de uma função da libc não está no seu programa

A etapa 1 copia de `stdlib.h` apenas o **protótipo** de `atoi` (a linha que anuncia seu nome e seus tipos). Seu código está na biblioteca C, `libc.so.6`.

```c
/* numero.c */
#include <stdlib.h>                                  /* protótipo de atoi */

int main(int argc, char **argv)                      /* argumentos da linha de comando */
{
    return argc > 1 ? atoi(argv[1]) : 0;             /* converte o argumento, se existir */
}
```

```bash
gcc -E numero.c | grep 'int atoi'                    # o que a etapa 1 copiou
gcc numero.c -o numero                               # constrói o programa
nm numero | grep atoi                                # U: o código está em outro lugar
nm -D /lib/x86_64-linux-gnu/libc.so.6 | grep ' atoi@'   # T: está na libc
```

```text
extern int atoi (const char *__nptr)
                 U atoi@GLIBC_2.2.5
0000000000046690 T atoi@@GLIBC_2.2.5
```

`extern` indica um nome definido em outro lugar. Por isso o comando "ir para a definição" de um editor de código para no protótipo de `stdlib.h` quando só a biblioteca compilada e seus `.h` estão instalados.

## As armadilhas

| Armadilha | Consequência | O que fazer |
|---|---|---|
| Achar que um programa que inicia é compatível | Campos deslocados: resultado errado sem mensagem | Recompilar, ou mudar o número do `soname` |
| Ligar um `.o` velho a um `.a` mais novo | ABI quebrada apesar da ligação estática | Recompilar todos os `.o` após uma mudança de `.h` |
| Achar que `-L` vale na execução | `cannot open shared object file` | `LD_LIBRARY_PATH`, `-rpath` ou instalação no sistema |
| Deixar `LD_LIBRARY_PATH` definido permanentemente | Uma biblioteca de mesmo nome toma o lugar da certa em todos os programas | Limitá-lo a um comando |
| Confundir `U` e "faltando" | Alarme falso em um programa dinâmico | `U` se resolve no carregamento; controlar com `ldd` |
| Inicializar uma `static` com uma chamada de função | Erro `initializer element is not constant` | Atribuir dentro de uma função |

## Boas práticas

| Prática | Por quê |
|---|---|
| Acrescentar os campos novos no fim da estrutura pública | Os antigos mantêm sua posição (o tamanho muda mesmo assim) |
| Mostrar no `.h` só o tipo, sem os campos (tipo **opaco**: `struct Ponto;`) | O programa não depende mais da disposição |
| Aumentar o `N` de `libx.so.N` quando a ABI quebra | O programa antigo não carrega a versão nova |
| Ler o começo de uma mensagem de erro antes de corrigir | Ele indica a etapa culpada |
| Controlar com `nm` e `readelf -d` | Eles dizem o que o arquivo contém e exige |

## O que reter

| Noção | A saber |
|---|---|
| API | Contrato do texto C: nomes e tipos do `.h` |
| ABI | Contrato dos bytes: registradores, tamanhos, posições dos campos, símbolos |
| Carregamento | O programa guarda só o nome da biblioteca (`NEEDED`); o carregador a procura |
| `nm` | `T` definido, `U` em outro lugar, `D` `.data`, `B` `.bss`, `R` `.rodata` |
| `objdump -d -M intel` | Relê o código de máquina como assembly |
| `eax` e `edi` | No Linux x86-64: resultado e primeiro argumento inteiro |
| Valores | Globais e `static`: preparados no arquivo; locais: calculados na execução |
