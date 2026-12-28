---
order: 13
---

# As bibliotecas

Uma **biblioteca** (*library*) reúne funções já compiladas, reutilizáveis por qualquer programa sem recompilar seu código-fonte: é assim que funciona, por exemplo, a biblioteca padrão C (`printf`, `malloc`...). Existem duas formas de ligar uma biblioteca a um programa: estaticamente, ou dinamicamente.

Os comandos deste capítulo são digitados em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) Linux.

## Uma biblioteca com vários arquivos-fonte

Nossa biblioteca de exemplo, `calculos`, cabe em dois arquivos-fonte. Um [header](/?c=langages&s=c&p=headers) anuncia suas funções, e um programa `main.c` as usa.

```c
/* calculos.h: anuncia as funções da biblioteca */
int dobrar(int n);                  /* devolve 2 vezes n */
int triplicar(int n);               /* devolve 3 vezes n */
```

```c
/* dobro.c: primeiro arquivo da biblioteca */
#include "calculos.h"               /* retoma os anúncios */

int dobrar(int n) { return 2 * n; }
```

```c
/* triplo.c: segundo arquivo da biblioteca */
#include "calculos.h"               /* retoma os anúncios */

int triplicar(int n) { return 3 * n; }
```

```c
/* main.c: o programa que usa a biblioteca */
#include <stdio.h>                  /* para printf */
#include "calculos.h"               /* anúncios da biblioteca */

int main(void)
{
    printf("%d %d\n", dobrar(7), triplicar(7));  /* exibe: 14 21 */
    return 0;                                    /* sucesso */
}
```

A regra é a mesma para os dois tipos de biblioteca: cada `.c` é [compilado](/?c=langages&s=c&p=compilation) em um **arquivo objeto** (`.o`, código de máquina ainda não ligado em programa), depois **todos** os `.o` são dados à ferramenta que fabrica a biblioteca.

```text
dobro.c  ──> dobro.o  ──┐
                        ├──> biblioteca (.a ou .so) ────┐
triplo.c ──> triplo.o ──┘                               ├──> programa
main.c ─────────────────────────────────────────────────┘
```

## Biblioteca estática (`.a`)

O código da biblioteca é **copiado diretamente** no **executável** final (o arquivo do programa que se pode executar), no momento da [ligação](/?c=langages&s=c&p=compilation).

```bash
mkdir -p obj lib                         # cria as pastas dos .o e das bibliotecas
# 1. compilar cada arquivo-fonte em .o
gcc -c dobro.c -o obj/dobro.o            # -c: para no arquivo objeto
gcc -c triplo.c -o obj/triplo.o

# 2. reunir todos os .o em um arquivo estático
ar rcs lib/libcalculos.a obj/dobro.o obj/triplo.o

# 3. ligar o programa a essa biblioteca
gcc main.c lib/libcalculos.a -o programa_estatico

./programa_estatico                      # exibe: 14 21
```

O [`ar`](https://sourceware.org/binutils/docs/binutils/ar.html) (*archiver*) monta um ou vários arquivos `.o` em um único **arquivo** `.a` (um arquivo que contém outros). As letras `rcs` são seus ajustes:

| Letra | Efeito |
|---|---|
| `r` | Acrescenta os `.o` ao arquivo, ou substitui os que já têm o mesmo nome |
| `c` | Cria o arquivo sem exibir a mensagem `ar: creating ...` |
| `s` | Grava o **índice dos símbolos**: a lista que diz qual `.o` contém qual função (um **símbolo** é o nome de uma função ou de uma variável global em um arquivo compilado). A versão GNU do `ar`, a do Linux, grava o índice também sem essa letra |

Um `.o` esquecido no comando `ar` falta à biblioteca: o programa que chama suas funções não pode ser construído. Com apenas `dobro.o` no arquivo, o `gcc` para com ``undefined reference to `triplicar'`` (referência a `triplicar` não definida).

| Vantagem | Desvantagem |
|---|---|
| Executável autônomo, nenhuma dependência externa a instalar | Tamanho do executável maior |
| Nenhum risco de uma versão diferente da biblioteca quebrar o programa depois | Uma atualização da biblioteca exige recompilar o programa |

## Biblioteca dinâmica (`.so` no Linux, `.dll` no Windows)

O código da biblioteca permanece em um arquivo **separado**, carregado em memória ao iniciar o programa (ou mesmo durante sua execução). Vários programas podem então compartilhar uma única cópia da biblioteca em memória. Também se chama **biblioteca compartilhada** (*shared object*, daí `.so`).

```bash
# 1. compilar cada fonte em código realocável, com um nome diferente
gcc -fPIC -c dobro.c -o obj/dobro.pic.o
gcc -fPIC -c triplo.c -o obj/triplo.pic.o

# 2. reunir todos os .o em uma biblioteca compartilhada
gcc -shared obj/dobro.pic.o obj/triplo.pic.o -o lib/libcalculos.so

# 3. ligar o programa: -L diz onde procurar, -l diz o que procurar
gcc main.c -Llib -lcalculos -o programa_dinamico

# 4. ao iniciar, dizer ao sistema onde achar libcalculos.so
LD_LIBRARY_PATH=lib ./programa_dinamico      # exibe: 14 21
```

| Elemento | Papel |
|---|---|
| `-fPIC` (*Position Independent Code*) | Gera código capaz de funcionar seja qual for o endereço de memória onde é carregado: necessário para uma biblioteca compartilhada, carregada em um lugar diferente conforme o programa |
| `-shared` | Pede ao [`gcc`](https://gcc.gnu.org) uma biblioteca compartilhada em vez de um programa |
| `-Llib` | Procura também as bibliotecas na pasta `lib` (`-L.` designa a pasta atual) |
| `-lcalculos` | Liga a biblioteca `calculos`: o prefixo `lib` e o sufixo (`.so` ou `.a`) são subentendidos |
| `LD_LIBRARY_PATH=lib` | [Variável de ambiente](/?c=langages&s=bash&p=variables-denvironnement) que acrescenta a pasta `lib` às vasculhadas na inicialização, aqui só para esse comando |

Os `.o` da versão estática são compilados sem `-fPIC`, os da versão compartilhada com ele: têm nomes diferentes (`dobro.o` e `dobro.pic.o`). Com o mesmo nome, um sobrescreveria o outro. Em um [makefile](/?c=langages&s=c&p=makefiles), duas regras gravariam então o mesmo arquivo, e `make -j` (vários comandos em paralelo) poderia executá-las ao mesmo tempo.

Sem `LD_LIBRARY_PATH` (ou uma instalação em um diretório do sistema padrão como `/usr/lib`), o sistema não sabe onde buscar `libcalculos.so` ao iniciar, e o programa recusa iniciar:

```text
./programa_dinamico: error while loading shared libraries: libcalculos.so:
cannot open shared object file: No such file or directory
```

| Vantagem | Desvantagem |
|---|---|
| Executável mais leve | Dependência externa: a biblioteca precisa estar presente na máquina que executa o programa |
| Uma biblioteca compartilhada por vários programas economiza memória | Uma atualização incompatível da biblioteca pode quebrar um programa sem recompilação |

## `-l` quando o `.a` e o `.so` existem os dois

`-lcalculos` não designa necessariamente o `.a`. O ligador percorre as pastas de `-L` na ordem e para na primeira que contém a biblioteca: pega nela `libcalculos.so` se existir, senão `libcalculos.a`.

| Comando (os dois arquivos estão em `lib`) | Versão ligada |
|---|---|
| `gcc main.c -Llib -lcalculos -o programa` | A compartilhada (`.so`): o programa depende dela a cada inicialização |
| `gcc main.c lib/libcalculos.a -o programa` | A estática (`.a`): para obtê-la, dá-se o **caminho do arquivo** no lugar de `-l` |

## Ver as bibliotecas de um programa: `ldd`

Na inicialização, um pequeno programa do sistema, o **carregador dinâmico** (*dynamic loader*), procura as bibliotecas compartilhadas de que o executável precisa e as coloca em memória. O comando [`ldd`](https://man7.org/linux/man-pages/man1/ldd.1.html) exibe essa lista e o arquivo encontrado para cada uma.

```bash
ldd programa_dinamico                        # sem indicação de pasta
LD_LIBRARY_PATH=lib ldd programa_dinamico    # com a pasta lib
ldd programa_estatico                        # a versão ligada ao .a
```

```text
# 1º comando: a biblioteca não é encontrada
libcalculos.so => not found
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)

# 2º comando: é encontrada em lib
libcalculos.so => lib/libcalculos.so (0x...)
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)

# 3º comando: libcalculos não aparece, o código dela está no programa
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)
```

São trechos: o `ldd` acrescenta duas linhas (`linux-vdso`, fornecido pelo kernel, e `ld-linux`, o próprio carregador). `libc.so.6` é a biblioteca padrão C, e `0x...` substitui um endereço de memória que muda de uma execução para outra.

## Ler o que uma biblioteca fornece: `nm`

O [`nm`](https://sourceware.org/binutils/docs/binutils/nm.html) lista os símbolos de um arquivo compilado. É um controle independente do programa que usa a biblioteca.

```bash
nm lib/libcalculos.a        # símbolos de cada .o do arquivo
nm -D lib/libcalculos.so    # -D: símbolos que a biblioteca compartilhada disponibiliza
```

```text
# nm lib/libcalculos.a
dobro.o:                   # um bloco por .o do arquivo
0000000000000000 T dobrar

triplo.o:
0000000000000000 T triplicar

# nm -D lib/libcalculos.so (trecho)
00000000000010f9 T dobrar
000000000000110b T triplicar
```

| Elemento | Significado |
|---|---|
| Primeira coluna | Posição da função no arquivo (varia conforme a máquina) |
| `T` | Função **definida** aqui: seu código está no arquivo |
| `U` (*undefined*) | Função usada mas definida em outro lugar: `nm programa_dinamico` mostra `U dobrar`, `nm programa_estatico` mostra `T dobrar` |
| `w` | Linhas acrescentadas pelo `gcc` na saída de `nm -D`: ignorar aqui |

## Atualizar uma biblioteca sem recompilar o programa

Teste: uma função `versao()` devolve 1. Constroem-se as duas bibliotecas e os dois programas, depois refazem-se **somente as bibliotecas** com a versão 2. Uma **impressão digital** (um resumo de tamanho fixo calculado a partir do conteúdo de um arquivo, ver [o hash](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage)) prova que os programas não mudaram.

```c
/* versao.c: a biblioteca, na versão 1 */
int versao(void) { return 1; }
```

```c
/* exibe.c: o programa que consulta a biblioteca */
#include <stdio.h>                              /* para printf */

int versao(void);                               /* anuncia a função */

int main(void)
{
    printf("versao %d\n", versao());            /* exibe a versão vista */
    return 0;                                   /* sucesso */
}
```

```bash
# constrói as duas bibliotecas na versão 1
gcc -c versao.c -o versao.o
ar rcs libversao.a versao.o
gcc -fPIC -c versao.c -o versao.pic.o
gcc -shared versao.pic.o -o libversao.so

# constrói os dois programas
gcc exibe.c libversao.a -o exibe_estatico
gcc exibe.c -L. -lversao -o exibe_dinamico

# anota a impressão digital dos dois programas
sha256sum exibe_estatico exibe_dinamico > impressoes.txt

# passa a fonte para a versão 2 (sed substitui texto no arquivo)
sed -i 's/return 1/return 2/' versao.c

# refaz somente as bibliotecas
gcc -c versao.c -o versao.o
ar rcs libversao.a versao.o
gcc -fPIC -c versao.c -o versao.pic.o
gcc -shared versao.pic.o -o libversao.so

sha256sum -c impressoes.txt                # OK para os dois programas
./exibe_estatico                           # exibe: versao 1
LD_LIBRARY_PATH=. ./exibe_dinamico         # exibe: versao 2
```

O [`sha256sum`](https://www.gnu.org/software/coreutils/manual/html_node/sha2-utilities.html) calcula a impressão, e `-c` a compara de novo; o [`sed`](/?c=langages&s=bash&p=traitement-de-texte) modifica a fonte. Os dois programas permaneceram idênticos, byte por byte. O estático leva sua cópia da função antiga; o dinâmico lê a nova no `.so`.

## API e ABI: o que pode quebrar na atualização

| Sigla | O que designa | Exemplos |
|---|---|---|
| **API** (*Application Programming Interface*, interface de programação) | O que o **código-fonte** promete | Nomes das funções, tipos dos parâmetros, nomes dos campos |
| **ABI** (*Application Binary Interface*, interface binária) | O que o **binário compilado** supõe | Posição de cada campo de uma [estrutura](/?c=langages&s=c&p=variables) (em bytes desde o início), tamanhos dos tipos, **convenção de chamada** (a regra que diz onde colocar os argumentos e o resultado, em especial em quais [registradores](/?c=securite&s=securite-offensive&p=bas-niveau-execution-dun-programme) do processador) |

Exemplo: uma biblioteca `retangulo` devolve a largura de um retângulo.

```c
/* retangulo.h, versão 1 */
struct Retangulo {
    int largura;                                /* no início da estrutura */
    int altura;                                 /* logo depois */
};
int largura_de(const struct Retangulo *r);      /* devolve a largura */
```

```c
/* retangulo.c: a biblioteca */
#include "retangulo.h"

int largura_de(const struct Retangulo *r) { return r->largura; }
```

```c
/* planta.c: o programa */
#include <stdio.h>                              /* para printf */
#include "retangulo.h"

int main(void)
{
    /* cada campo é preenchido pelo nome: 7 na largura, 3 na altura */
    struct Retangulo r = { .largura = 7, .altura = 3 };

    printf("largura: %d\n", largura_de(&r));    /* pede à biblioteca */
    return 0;                                   /* sucesso */
}
```

A versão 2 acrescenta um campo `margem` antes de `largura` em `retangulo.h`. Reconstrói-se apenas a biblioteca:

```bash
gcc -shared -fPIC retangulo.c -o libretangulo.so     # biblioteca, versão 1
# -Wall -Wextra: ativa os avisos
gcc -Wall -Wextra planta.c -L. -lretangulo -o planta # programa
LD_LIBRARY_PATH=. ./planta                           # exibe: largura: 7
# acrescenta "int margem;" em uma linha antes de "int largura;" no header
sed -i 's/^    int largura;/    int margem;\n    int largura;/' retangulo.h
gcc -Wall -Wextra -shared -fPIC retangulo.c -o libretangulo.so   # versão 2
LD_LIBRARY_PATH=. ./planta                           # exibe: largura: 3
```

O programa guardou a largura no início da estrutura; a nova biblioteca a procura 4 bytes mais adiante (o tamanho de `margem`), onde ele guardou a altura. A API não quebrou: `planta.c` recompilado volta a exibir 7. A ABI quebrou: o programa não recompilado dá um resultado errado, **sem nenhum erro** nem aviso.

## As armadilhas

| Armadilha | Consequência | O que fazer |
|---|---|---|
| Esquecer `LD_LIBRARY_PATH` (ou uma instalação no sistema) | O programa recusa iniciar, não encontrando a biblioteca dinâmica | Verificar com `ldd` |
| Achar que `-lcalculos` pega o `.a` | O programa depende do `.so` se ele estiver na mesma pasta | Dar o caminho do `.a` |
| Esquecer um `.o` no `ar` ou em `gcc -shared` | Falta uma função (`undefined reference`) | Dar todos os `.o`, conferir com `nm` |
| Mesmo nome de `.o` com e sem `-fPIC` | Um sobrescreve o outro | `dobro.o` e `dobro.pic.o` |
| Acrescentar um campo a uma estrutura pública de um `.so` | Resultados errados nos programas não recompilados, sem mensagem | Recompilar os programas que a usam |
| Executar `ldd` em um executável de origem duvidosa | Segundo o [manual do `ldd`](https://man7.org/linux/man-pages/man1/ldd.1.html), código desse arquivo pode ser executado | `objdump -p arquivo \| grep NEEDED` (o [`objdump`](https://sourceware.org/binutils/docs/binutils/objdump.html) exibe o conteúdo de um binário, o [`grep`](/?c=langages&s=bash&p=traitement-de-texte) mantém as linhas das bibliotecas pedidas) |

## Boas práticas

| Prática | Por quê |
|---|---|
| Escolher estática para um executável autônomo sem dependência a gerenciar | Nada a instalar ao lado do programa |
| Escolher dinâmica quando vários programas compartilham a mesma biblioteca | Economiza memória e o tamanho dos executáveis |
| Conferir a biblioteca com `nm`, o programa com `ldd` | Vê-se o que é fornecido e o que é pedido |
| Depois de uma mudança de estrutura ou de assinatura (tipos dos parâmetros e do resultado), recompilar tudo o que usa a biblioteca | A ABI pode ter mudado sem que nada avise |

## O que reter

| | Estática (`.a`) | Dinâmica (`.so`) |
|---|---|---|
| Copiada no executável? | Sim | Não (carregada separadamente, e compartilhável entre programas) |
| Quando é ligada? | Na compilação (ligação) | Ao iniciar o programa (ou durante sua execução) |
| Atualização da biblioteca | Exige recompilar o programa | O programa se beneficia da atualização sem recompilação, se a ABI não mudar |
| Fabricação | `gcc -c`, depois `ar rcs` | `gcc -fPIC -c`, depois `gcc -shared` |

Para ligar: `-L` indica a pasta, `-l` o nome da biblioteca. `ldd` lista as bibliotecas compartilhadas de um programa, `nm` os símbolos de um arquivo compilado. A API é a promessa do código-fonte, a ABI a do binário.
