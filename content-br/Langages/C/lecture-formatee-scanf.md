---
order: 24
---

# A leitura formatada: `scanf` e `sscanf`

O capítulo sobre as [funções variádicas](/?c=langages-de-programmation&s=c&p=fonctions-variadiques) cobre `printf`: converter valores tipados em uma string formatada. `scanf` (e sua variante `sscanf`) faz a operação **inversa**: extrair valores tipados a partir de uma string, seguindo um formato dado.

## `sscanf`: extrair valores de uma string

```c
#include <stdio.h>

int dia, mes, ano;
int lidos = sscanf("25/12/2026", "%d/%d/%d", &dia, &mes, &ano);

// lidos vale 3: dia=25, mes=12, ano=2026
```

`sscanf` lê a string de origem comparando-a com o formato dado: cada `%d`/`%s`/`%f`... consome a parte correspondente da string e escreve o valor convertido no endereço fornecido (daí o `&` antes de cada variável, como para qualquer ponteiro de saída em C). Os caracteres do formato que **não** são um especificador (o `/` aqui) devem aparecer **exatamente como estão** na string de origem para que o parsing continue.

| Especificador | Tipo esperado | Exemplo de string de origem |
|---|---|---|
| `%d` | `int` | `"42"` |
| `%f` | `float` | `"3.14"` |
| `%c` | `char` (um único caractere) | `"a"` |
| `%s` | String (`char*`), para no primeiro espaço | `"bonjour"` |

## O valor de retorno: o número de campos realmente lidos

`sscanf` retorna o **número de conversões bem-sucedidas**, não um simples sucesso/falha binário: uma informação indispensável, porque o parsing pode parar bem no meio do formato sem provocar erro visível:

```c
int dia, mes, ano;
int lidos = sscanf("25-12", "%d/%d/%d", &dia, &mes, &ano);

// lidos vale 1: dia=25 é lido, depois o "/" esperado não corresponde ao "-":
// a leitura para, mes e ano permanecem NÃO INICIALIZADOS
```

> **Armadilha:** ignorar o valor de retorno de `sscanf` e usar diretamente as variáveis que deveriam ter sido preenchidas. Se o formato não corresponder inteiramente à string de origem, algumas variáveis **nunca são escritas**: lê-las depois lê um valor não inicializado, um comportamento indefinido que pode funcionar "por sorte" em teste e falhar silenciosamente em outro lugar.
>
> **Boa prática:** sempre comparar o valor de retorno de `sscanf` com o número de campos esperados antes de usar as variáveis preenchidas, exatamente como se verificaria o código de retorno de qualquer chamada de sistema (veja [Chamadas de sistema e descritores](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs)).

## `fscanf`: ler um arquivo segundo um formato

`fscanf` faz o mesmo trabalho que `sscanf`, mas lê os caracteres de um **arquivo** aberto. Seu primeiro argumento é um `FILE *`, obtido com `fopen` (ver [a leitura de arquivos](/?c=langages&s=c&p=lecture-de-fichiers)). Tomemos este arquivo `estoque.txt`, cuja terceira linha está errada.

```text
maca 3
pera 12
kiwi muitos
figo 5
```

O programa lê um nome e depois uma quantidade, enquanto as **duas** conversões derem certo.

```c
#include <stdio.h>                        // fopen, fscanf, printf, fclose

int main(void)
{
    FILE *f = fopen("estoque.txt", "r");  // "r": abertura para leitura
    char nome[16];                        // no máximo 15 caracteres, e o '\0'
    int quantidade;
    int lidos;                            // número de conversões bem-sucedidas

    if (!f)                               // abertura impossível
        return 1;
    while ((lidos = fscanf(f, "%15s %d", nome, &quantidade)) == 2)
        printf("%s : %d\n", nome, quantidade);
    printf("parada: lidos=%d nome=%s quantidade=%d\n", lidos, nome, quantidade);
    lidos = fscanf(f, "%15s", nome);      // a palavra recusada ainda está por ler
    printf("resto: %d %s\n", lidos, nome);
    fclose(f);                            // fecha o arquivo
    return 0;
}
```

A saída mostra o que acontece na parada.

```text
maca : 3
pera : 12
parada: lidos=1 nome=kiwi quantidade=12
resto: 1 muitos
```

Na linha errada, `nome` é preenchido, mas `quantidade` **não é tocada**: ela mantém o `12` da pera. A palavra `muitos`, não convertida, fica no arquivo para a leitura seguinte.

| Valor devolvido | Significado |
|---|---|
| `2` (aqui) | As duas conversões deram certo |
| `1` | Só a primeira deu certo |
| `0` | Nenhuma: o texto não corresponde ao formato |
| `EOF` (constante negativa) | Fim do arquivo (ou erro de leitura) antes de qualquer conversão |

`%s` e `%d` pulam os espaços **e as quebras de linha**: o `fscanf` não enxerga as linhas. Para um arquivo organizado por linhas, ler uma linha com `fgets` e depois analisá-la com `sscanf` isola os erros.

## `%s` sem limite: um risco de estouro de buffer

Ao contrário de `%d`/`%f`, que sempre escrevem um tamanho fixo, `%s` copia uma string de **comprimento variável** para o buffer fornecido, sem nunca verificar seu tamanho:

```c
char nom[16];
// se entree_utilisateur tiver mais de 15 caracteres: estouro de buffer
sscanf(entree_utilisateur, "%s", nom);
```

> **Armadilha:** a mesma classe de vulnerabilidade já encontrada com as strings de formato de `printf` (veja o capítulo sobre as [funções variádicas](/?c=langages-de-programmation&s=c&p=fonctions-variadiques)): uma entrada não controlada que ultrapassa o tamanho do buffer escreve fora da memória alocada para ele.
>
> **Boa prática:** sempre limitar `%s` com uma largura máxima explícita, `%15s` para um buffer de 16 bytes (15 caracteres + o `\0` final), nunca um `%s` nu em uma entrada cujo tamanho não é garantido.

## Reimplementar `sscanf`: um exercício clássico

Escrever sua própria versão simplificada de `sscanf` (frequentemente chamada de `ft_sscanf` nos exercícios que a pedem) é um exercício comum para entender esse mecanismo por dentro: a função deve ela mesma ser [variádica](/?c=langages-de-programmation&s=c&p=fonctions-variadiques) (ela recebe um número variável de ponteiros de saída, guiada como `printf` pelos `%` da string de formato), e percorrer simultaneamente a string de origem e a string de formato caractere por caractere, avançando em uma delas apenas quando um especificador do formato corresponde a ela.

## As armadilhas

| Armadilha | Consequência | O que fazer |
|---|---|---|
| Usar uma variável sem verificar que foi preenchida | Valor não inicializado ou desatualizado | Testar o valor de retorno |
| `%s` sem largura em uma entrada não controlada | Estouro de buffer | Escrever `%15s` para 16 bytes |
| Repetir enquanto `fscanf` for diferente de `EOF` | Um texto não convertido fica por ler: laço sem fim com `%d` | Repetir enquanto a contagem esperada for atingida |
| Achar que `fscanf` respeita as linhas | Uma linha incompleta toma palavras da seguinte | `fgets` e depois `sscanf` |

## Boas práticas

| Prática | Por quê |
|---|---|
| Comparar o valor de retorno com o número de campos esperados | Única prova de que as variáveis foram preenchidas |
| Limitar todo `%s` com uma largura máxima | O buffer não transborda |

## O que reter

| Assunto | O que saber |
|---|---|
| Princípio | Extrair valores tipados segundo um formato, o inverso de `printf` |
| `sscanf(origem, formato, ...)` | Lê de uma string |
| `fscanf(f, formato, ...)` | Lê de um arquivo aberto |
| Valor de retorno | Número de campos realmente lidos, não um simples sucesso ou falha; `EOF` no fim da entrada |
| String limitada | Uma largura explícita, `%15s` |
