---
order: 1
---

# As variáveis e os tipos de dados

Para lembrar, [uma variável é uma caixa etiquetada que contém um valor](/?c=bases-de-l-informatique&p=la-variable). Em linguagem C, cada variável também tem um tipo que determina:

- A quantidade de memória alocada.
- Os valores que ela pode conter.
- As operações que podem ser feitas com ela.

Entender os diferentes tipos de dados é essencial para escrever programas eficientes e compreender melhor o gerenciamento de memória.

## Os inteiros (`int`)

O tipo `int` permite armazenar números inteiros positivos ou negativos.

```c
int idade = 25;
int temperatura = -5;
```

O tamanho de um `int` depende da arquitetura da máquina, mas geralmente é de 4 bytes (32 bits).

## Os caracteres (`char`)

O tipo `char` permite armazenar um único caractere.

```c
char letra = 'A';
char digito = '5';
```

Um `char` geralmente ocupa 1 byte em memória e contém o valor ASCII do caractere.

> **Armadilha:** confundir `'A'` (aspas simples) e `"A"` (aspas duplas). O primeiro é um único `char` (o valor ASCII 65); o segundo é uma **string** de dois bytes, `'A'` seguido do caractere nulo `'\0'` (veja a seção dedicada abaixo). Escrever `char letra = "A";` é um erro de tipo, não apenas uma diferença de estilo.
>
> **Boa prática:** reservar as aspas simples para um caractere isolado, as aspas duplas para uma string, mesmo de um único caractere.
>
> **Nota:** o padrão C não define se um `char` "puro" (sem `signed`/`unsigned` explícito) é assinado ou não: essa escolha depende do compilador e da arquitetura. Um código que armazena outra coisa além de texto em um `char` (um pequeno valor numérico, por exemplo) deveria especificar `signed char` ou `unsigned char` em vez de supor um dos dois comportamentos.

## Os booleanos (`bool`)

Desde o padrão [C99](https://en.wikipedia.org/wiki/C99), a linguagem fornece o tipo `bool` via a biblioteca `stdbool.h`.

```c
#include <stdbool.h>

bool estaConectado = true;
bool ehAdmin = false;
```

Um booleano representa um valor lógico:

- `true`
- `false`

Antes do C99, era comum usar inteiros (`0` para falso, valor não nulo para verdadeiro).

> **Armadilha:** supor que um `bool` armazena fielmente qualquer inteiro atribuído. `bool b = 5;` não armazena `5`: qualquer valor não nulo é reduzido a `1` (`true`) na atribuição. Comparar depois `b == 5` então é falso, um resultado que surpreende quem esperava recuperar o valor original.
>
> **Boa prática:** nunca reutilizar um `bool` como se ele ainda pudesse conter o valor numérico original; ater-se a `true`/`false` uma vez a variável declarada `bool`.

> **Nota:** código C mais antigo (pré-C99, ou que não inclui `stdbool.h`) ainda usa um simples `int` para representar um booleano. Ler esse código exige manter em mente a mesma convenção: `0` é falso, qualquer outro valor é verdadeiro, incluindo valores negativos.

## Os números de ponto flutuante

O C oferece vários tipos para representar números decimais:

```c
float preco = 9.99f;
double pi = 3.1415926535;
```

- `float`: precisão simples (32 bits)
- `double`: precisão dupla (64 bits)

Esses tipos armazenam uma **aproximação**, não um valor exato: `0.1 + 0.2` não vale exatamente `0.3`. Esse comportamento não é específico do C: ele decorre do padrão IEEE 754 imposto pelo processador, e se repete identicamente em [Python](/?c=langages-de-programmation&s=python&p=python), [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) ou [PHP](/?c=langages-de-programmation&s=php&p=php) (veja o capítulo [Os números de ponto flutuante](/?c=representation-des-donnees&p=nombres-flottants) para a explicação da codificação).

> **Armadilha:** comparar dois floats com `==`, esperando que `0.1 + 0.2 == 0.3` seja verdadeiro. Por causa da aproximação, esse teste falha silenciosamente na maior parte das vezes: nenhum erro, apenas um resultado inesperado.
>
> **Boa prática:** comparar dois floats pela diferença entre eles (`fabs(a - b) < epsilon`, uma tolerância escolhida), nunca por igualdade estrita; veja a [forma correta de comparar](/?c=representation-des-donnees&p=nombres-flottants) para o detalhe.

Da mesma forma, a faixa de valores dos inteiros e seu comportamento em caso de overflow decorrem do número de bits alocados: veja [Os inteiros, os bits e os overflows](/?c=representation-des-donnees&p=entiers-et-debordements).

## As strings

A linguagem C não tem um tipo "string" nativo. Uma string é representada por um array de caracteres terminado pelo caractere nulo (`\0`).

```c
char nome[] = "Devpedia";
```

Em memória:

```text
D e v p e d i a \0
```

Uma string é então simplesmente uma sequência de caracteres armazenados de forma contígua.

> **Armadilha:** confundir `sizeof(nome)` com o comprimento real do texto. Aqui, `sizeof(nome)` vale `9` (8 caracteres + o `\0`), calculado na **compilação** a partir do tamanho do array. Mas assim que esse mesmo array é passado a uma função, ele se comporta como um simples ponteiro (veja a [armadilha equivalente com arrays](/?c=langages-de-programmation&s=c&p=boucles)): `sizeof` então retorna o tamanho de um ponteiro (frequentemente `8`), não o da string.
>
> **Boa prática:** usar `sizeof` apenas em um array ainda declarado como tal no escopo atual; usar `strlen()` (que percorre a string até o `\0`) para obter seu comprimento real em qualquer outro contexto, principalmente dentro de uma função que a recebe como parâmetro.

Veja também [O gerenciamento de memória](/?c=langages-de-programmation&s=c&p=memoire) para as funções a priorizar (`strncpy`, `snprintf`...) para nunca escrever além do tamanho realmente alocado de uma string.

### Dois literais vizinhos são unidos

Um **literal** de string é um texto escrito diretamente no código, entre aspas duplas. Dois literais seguidos, separados apenas por espaços ou quebras de linha, são reunidos em um só na compilação, o que permite dividir um texto longo em várias linhas.

```c
#include <stdio.h>

int main(void)
{
    // uma única string: "Olá mundo"
    const char *mensagem = "Olá "
                           "mundo";

    printf("%s\n", mensagem);
    return 0;
}
```

O operador `+`, por sua vez, não **concatena** (não coloca uma após a outra) duas strings: o compilador recusa `"Ol" + "á"` (`invalid operands to binary +`), pois cada texto vale ali o endereço de seu primeiro caractere, e dois endereços não se somam. Para juntar strings durante a execução, `snprintf` as escreve uma depois da outra em um array: `snprintf(buffer, sizeof(buffer), "%s%s", inicio, fim);`.

### Buscar e comparar uma string: `strcmp`, `strchr`, `strrchr`, `strstr`

```c
#include <string.h>

int strcmp(const char *s1, const char *s2);
char *strchr(const char *s, int c);
char *strrchr(const char *s, int c);
char *strstr(const char *haystack, const char *needle);
```

| Função | Papel | Retorna |
|---|---|---|
| `strcmp(s1, s2)` | Compara duas strings caractere por caractere | `0` se iguais; um valor negativo ou positivo caso contrário, conforme qual precede a outra na ordem ASCII |
| `strchr(s, c)` | Busca a **primeira** ocorrência do caractere `c` em `s` | Um ponteiro para essa ocorrência, ou `NULL` se ausente |
| `strrchr(s, c)` | Busca a **última** ocorrência do caractere `c` em `s` | Um ponteiro para essa ocorrência, ou `NULL` se ausente |
| `strstr(haystack, needle)` | Busca a primeira ocorrência da **substring** `needle` em `haystack` | Um ponteiro para o início dessa ocorrência, ou `NULL` se ausente |

```c
if (strcmp(nome, "admin") == 0) {
    printf("Bem-vindo, administrador.\n");
}

char *arroba = strchr("user@example.com", '@');
if (arroba != NULL) {
    printf("Domínio: %s\n", arroba + 1);
}

char *barra = strrchr("/home/louis/photo.jpg", '/');
if (barra != NULL) {
    printf("Nome do arquivo: %s\n", barra + 1);
}

if (strstr("Olá mundo", "mundo") != NULL) {
    printf("Substring encontrada.\n");
}
```

> **Armadilha:** `strcmp()` não retorna um booleano. `if (strcmp(a, b))` é verdadeiro quando as strings são **diferentes** (resultado não nulo) -- o oposto do que sugere intuitivamente um nome que começa com "str**cmp**are". Esquecer o `== 0` é uma fonte clássica de lógica invertida.
>
> **Armadilha:** confundir `strchr()` (primeira ocorrência) com `strrchr()` (última). Para extrair o nome de um arquivo a partir de um caminho completo, apenas `strrchr(caminho, '/')` dá o resultado correto: `strchr()` pararia na primeira `/` encontrada, cedo demais em um caminho com vários níveis.

### Converter uma string em número: `atof`, `atoi`

```c
#include <stdlib.h>

double atof(const char *s);
int atoi(const char *s);
```

| Função | Converte para | Exemplo |
|---|---|---|
| `atof(s)` | `double` | `atof("3.14")` -> `3.14` |
| `atoi(s)` | `int` | `atoi("42")` -> `42` |

> **Armadilha:** nem `atof()` nem `atoi()` sinalizam uma string inválida. `atoi("abc")` retorna `0`, exatamente como `atoi("0")`: não há como distinguir uma conversão bem-sucedida para zero de uma conversão que falhou. Para uma entrada que precisa ser validada (dado de usuário, argumento de linha de comando), preferir `strtol()`/`strtod()`: mesmas conversões, mas que indicam onde a leitura parou, o que permite detectar uma falha.

## Os ponteiros

Os ponteiros são uma das características mais importantes da linguagem C.

Eles permitem armazenar o endereço de memória de uma variável.

```c
int idade = 25;
int *ptr = &idade;
```

Aqui:

- `idade` contém um valor.
- `ptr` contém o endereço de memória de `idade`.

Os ponteiros são usados para:

- Manipular diretamente a memória.
- Passar dados para funções.
- Construir estruturas de dados complexas.

Isso é apenas um panorama: veja o capítulo dedicado [Os ponteiros](/?c=langages-de-programmation&s=c&p=pointeurs) para a aritmética de ponteiros, a passagem por endereço, e as armadilhas associadas (ponteiro não inicializado, `NULL` não testado...).

## As estruturas (`struct`)

As estruturas permitem agrupar vários dados em um mesmo objeto.

```c
struct Usuario
{
    int id;
    char nome[50];
};
```

Elas são frequentemente usadas para representar entidades complexas.

> **Armadilha:** comparar duas estruturas com `==`. O C não permite isso para uma `struct` (erro de compilação), e até uma comparação byte a byte (`memcmp`) pode errar: o compilador frequentemente insere bytes de preenchimento invisíveis entre os campos para respeitar o alinhamento de memória de cada tipo, e seu conteúdo não é garantido idêntico entre duas instâncias por outro lado iguais.
>
> **Boa prática:** comparar uma estrutura campo por campo explicitamente (`a.id == b.id && strcmp(a.nome, b.nome) == 0`), nunca por igualdade global nem por `memcmp` na estrutura inteira.

## As uniões (`union`)

Uma `union` se escreve como uma `struct`, mas seus campos (seus **membros**) não são guardados um após o outro: eles compartilham **o mesmo local de memória**. É como um armário único onde se guarda ou um livro, ou um par de sapatos, nunca os dois.

```text
struct { int inteiro; float real; }        union { int inteiro; float real; }

| inteiro (4 bytes) | real (4 bytes) |     | inteiro OU real (4 bytes) |
```

O esquema mostra a diferença: dois locais para a estrutura, um só para a união.

```c
#include <stdio.h>                       // para printf

union Valor {
    int inteiro;                         // 4 bytes
    float real;                          // 4 bytes
    char texto[8];                       // 8 bytes: o maior membro
};

int main(void)
{
    union Valor u;                       // uma única área para os três membros

    printf("%zu\n", sizeof u);             // 8: o tamanho do maior (%zu exibe um sizeof)
    u.real = 1.0f;                         // escreve 4 bytes com a codificação de um float
    printf("%08X\n", (unsigned)u.inteiro); // 3F800000: os mesmos bytes lidos como int
    u.inteiro = 0x41424344;                // 0x: número escrito em hexadecimal (base 16)
    u.texto[0] = 'z';                      // cobre o primeiro byte de inteiro
    printf("%08X\n", (unsigned)u.inteiro); // 4142437A: 44 virou 7A ('z')
    return 0;                              // sucesso
}
```

`%08X` exibe um inteiro em [hexadecimal](/?c=langages&s=c&p=operateurs-binaires#o-hexadecimal-um-digito-para-4-bits) com 8 dígitos. O `'z'` substituiu o último dígito exibido porque a máquina de teste guarda o [byte menos significativo primeiro](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire#a-ordem-dos-bytes-endianness).

| Ação em uma união | Efeito |
|---|---|
| `sizeof` da união | Pelo menos o tamanho do maior membro |
| Escrever um membro | Cobre bytes dos outros membros |
| Ler um membro diferente do último escrito | **Reinterpreta** os mesmos bytes com outro tipo: nenhuma conversão |

Uma união não registra qual membro foi escrito. Portanto é preciso um campo ao lado dela, muitas vezes um **`enum`** (uma lista de nomes que representam inteiros), que diz qual é o válido.

```c
#include <stdio.h>                       // para printf

enum Genero { INTEIRO, REAL };           // dois nomes: INTEIRO vale 0, REAL vale 1

struct Numero {
    enum Genero genero;                  // diz qual membro de v é válido
    union {
        int inteiro;                     // válido se genero vale INTEIRO
        float real;                      // válido se genero vale REAL
    } v;
};

static void exibir(struct Numero n)      // static: função privada a este arquivo
{
    if (n.genero == INTEIRO)             // consulta-se o rótulo antes de ler
        printf("inteiro %d\n", n.v.inteiro);
    else
        printf("real %.1f\n", n.v.real); // %.1f: um dígito depois da vírgula
}

int main(void)
{
    struct Numero a = { .genero = INTEIRO, .v.inteiro = 42 };  // campos designados pelo nome
    struct Numero b = { .genero = REAL, .v.real = 2.5f };

    exibir(a);                           // inteiro 42
    exibir(b);                           // real 2.5
    return 0;                            // sucesso
}
```

## O escopo de um bloco e o sombreamento

Um **bloco** é o código colocado entre duas chaves `{ }`. O **escopo** de uma variável é a parte do código onde seu nome existe: da declaração até a chave de fechamento do seu bloco. Fora dali, o compilador responde que o nome não está declarado (`undeclared`).

Um bloco interno pode declarar uma variável com o mesmo nome de uma variável externa. A nova **sombreia** a antiga até o fim do bloco: é uma segunda variável, não uma modificação da primeira.

```c
#include <stdio.h>                       // para printf

int main(void)
{
    int total = 10;                      // variável externa

    if (total > 0) {                     // início de um bloco interno
        int total = 99;                  // nova variável: sombreia a primeira
        printf("%d\n", total);           // 99
    }                                    // a segunda variável desaparece aqui
    printf("%d\n", total);               // 10: a primeira nunca mudou
    return 0;                            // sucesso
}
```

`-Wall -Wextra` (as opções que pedem [avisos ao compilador](/?c=langages&s=c&p=compilation)) não sinalizam esse sombreamento. A opção `-Wshadow` sinaliza:

```bash
gcc -Wall -Wextra -Wshadow escopo.c
# warning: declaration of ‘total’ shadows a previous local
```

## As armadilhas

| Armadilha | Consequência | O que fazer |
|---|---|---|
| Confundir `'A'` e `"A"` | Um caractere de um lado, uma string de 2 bytes do outro | Aspas simples para um caractere |
| Esperar de um `bool` o valor atribuído | `bool b = 5;` contém `1` | Ficar em `true`/`false` |
| Comparar dois floats com `==` | Resultado errado sem mensagem | Comparar a diferença |
| `sizeof` em um array recebido por uma função | Tamanho de um ponteiro, não da string | `strlen()` |
| Comparar duas `struct` com `==` ou `memcmp` | Erro de compilação, ou bytes de preenchimento diferentes | Campo por campo |
| Testar `strcmp()` como um booleano | Lógica invertida | Escrever `== 0` |
| Confundir `strchr()` e `strrchr()` | Primeira ocorrência em vez da última | Escolher conforme o sentido buscado |
| `atof()`/`atoi()` em uma entrada inválida | `0` silencioso | `strtod()`/`strtol()` |
| Ler um membro de `union` que não é o escrito | Os bytes são reinterpretados | Manter um campo de rótulo |
| Redeclarar um nome em um bloco interno | A variável externa não muda | Compilar com `-Wshadow` |

## Boas práticas

| Prática | Por quê |
|---|---|
| Escolher o tipo mais estreito que cobre os valores esperados | Em vez de um `int`/`double` sistemático |
| Comparar floats pela diferença, strings com `strcmp`, estruturas campo por campo | A igualdade direta engana ou não compila |
| Preferir `strtol()`/`strtod()` para uma entrada a validar | Eles sinalizam a falha, `atoi()`/`atof()` não |
| Acompanhar uma `union` de um `enum` | Sabe-se qual membro ler |
| Acrescentar `-Wshadow` à compilação | O sombreamento fica visível |

## O que reter

Cada variável C tem um tipo fixo que determina seu tamanho em memória, os valores possíveis e as operações permitidas.

| Tipo | Descrição |
|--------|-------------|
| `bool` | Valor lógico (C99, `stdbool.h`) |
| `char` | Caractere |
| `int` | Inteiro |
| `float` | Número decimal |
| `double` | Número decimal de alta precisão |
| `char[]` | String |
| `struct` | Conjunto de dados personalizados |
| `union` | Vários membros no mesmo local |
| `pointer` | Endereço de memória |

As ferramentas a conhecer estão reunidas aqui.

| Necessidade | Ferramenta |
|---|---|
| Verdadeiro tipo booleano | `stdbool.h` |
| Tamanho de um tipo, na compilação | `sizeof` |
| Comprimento de uma string, na execução | `strlen()` |
| Comparar ou buscar em uma string | `strcmp()`, `strchr()`, `strrchr()`, `strstr()` |
| Converter uma string em número | `atof()`, `atoi()` |

O domínio desses tipos é indispensável antes de abordar conceitos mais avançados como listas encadeadas, árvores binárias, threads ou gerenciamento de processos (veja os capítulos dedicados a cada um desses assuntos).
