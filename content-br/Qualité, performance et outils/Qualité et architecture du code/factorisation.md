---
order: 18
---

# Fatorar: nomear uma regra escrita em vários lugares

**Fatorar** é escrever uma única vez o que estava copiado e depois usá-lo em cada lugar que precisa. Este capítulo trata do caso mais discreto: uma **condição** (a pergunta que faz o programa escolher entre dois caminhos, veja [as condições em Python](/?c=langages&s=python&p=conditions)) copiada de um lado a outro do código. A cópia de instruções inteiras é tratada em [as estruturas indexadas](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=eviter-la-repetition-structures-indexees), a dos dados em [a fonte única da verdade](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=source-unique-de-verite).

## O defeito: uma regra, duas cópias

Uma loja oferece frete grátis para a França a partir de 50 euros. A mesma condição está escrita na página do carrinho e no cálculo da fatura. O limite depois cai para 40 euros, e só uma cópia é modificada. Aqui está `loja.py`, um programa [Python](/?c=langages&s=python&p=python):

```python
def carrinho(total, pais):
    if total >= 40 and pais == "FR":                # limite alterado aqui
        return "frete grátis"
    return "frete pago"


def fatura(total, pais):
    frete = 5                                       # custo do frete, em euros
    if total >= 50 and pais == "FR":                # limite antigo esquecido
        frete = 0
    return total + frete


print(carrinho(45, "FR"))                           # o que a página anuncia
print(fatura(45, "FR"))                             # o que o cliente paga
```

```text
frete grátis
50
```

A página anuncia frete grátis, a fatura de 45 euros pede 50. O Python não exibe nenhum erro: cada cópia é um código válido.

## A correção: uma função com o nome da regra

Uma [função](/?c=langages&s=python&p=fonctions) é um bloco de instruções ao qual se dá um nome, para executá-lo a partir de vários lugares. A condição é escrita nela uma vez, e cada lugar a **chama** pelo nome.

```python
def frete_gratis(total, pais):
    """Diz se o pedido é entregue sem custo."""
    return total >= 40 and pais == "FR"             # a regra, escrita uma única vez


def carrinho(total, pais):
    if frete_gratis(total, pais):
        return "frete grátis"
    return "frete pago"


def fatura(total, pais):
    frete = 5                                       # custo do frete, em euros
    if frete_gratis(total, pais):
        frete = 0
    return total + frete


print(carrinho(45, "FR"))
print(fatura(45, "FR"))
```

```text
frete grátis
45
```

| | Condição copiada | Condição nomeada |
|---|---|---|
| Linhas a modificar quando o limite muda | Uma por cópia, todas a encontrar | Uma só |
| O que o código diz no lugar de uso | `total >= 40 and pais == "FR"`: um cálculo a interpretar | `frete_gratis(total, pais)`: a regra do programa |
| Esquecimento de uma cópia | Dois comportamentos contraditórios, sem erro | Impossível: só há uma cópia |

## Quando fazer

O critério não é o tamanho do código, mas **o número de lugares a modificar quando a regra muda**. Uma condição curta copiada três vezes merece uma função, mesmo que o programa não encurte.

| Situação | Nomear a condição? | Razão |
|---|---|---|
| A mesma regra é testada em vários lugares | Sim | Uma mudança de regra deve atingir todos |
| Uma condição longa, em um só lugar | Possível | O nome a torna legível, sem risco de cópia |
| Duas condições idênticas **por acaso** (duas regras diferentes valem 40 hoje) | Não | Elas vão mudar separadamente: juntá-las ligaria duas regras sem relação |

Para encontrar as cópias, uma busca de texto no projeto muitas vezes basta, com [`grep`](/?c=langages&s=bash&p=traitement-de-texte) ou a busca do editor de código:

```bash
grep -n "total >=" loja.py          # -n: exibe o número de cada linha encontrada
```

```text
2:    if total >= 40 and pais == "FR":                # limite alterado aqui
9:    if total >= 50 and pais == "FR":                # limite antigo esquecido
```

A busca é feita sobre o começo comum da condição: procurar `total >= 40` não teria mostrado a cópia que ficou em 50.

## Em OCaml, a função é escrita antes do uso

Em [OCaml](/?c=langages&s=ocaml&p=ocaml), um nome só é conhecido a partir da linha que segue sua definição. A função comum vai, portanto, **antes** do primeiro uso no arquivo.

```ocaml
let carrinho total =                                (* uso colocado cedo demais *)
  if frete_gratis total then "grátis" else "pago"

let frete_gratis total = total >= 40                (* definição: baixo demais *)

let () = print_endline (carrinho 45)                (* exibe o resultado *)
```

```text
Error: Unbound value frete_gratis
```

*Unbound value* significa "nome desconhecido neste lugar". Subindo a definição, o programa funciona:

```ocaml
let frete_gratis total = total >= 40                (* definida primeiro *)

let carrinho total =
  if frete_gratis total then "grátis" else "pago"

let () = print_endline (carrinho 45)                (* exibe: grátis *)
```

## As armadilhas

| Armadilha | Consequência | Solução |
|---|---|---|
| Modificar só uma das cópias | Duas partes do programa aplicam duas regras, sem mensagem de erro | Uma única função |
| Dar um nome que descreve o cálculo (`total_maior_que_40`) | O nome fica falso assim que o limite muda | Nomear a regra: `frete_gratis` |
| Criar a função e deixar uma cópia antiga | A cópia esquecida mantém a regra antiga | Procurar todas as cópias e repetir a busca depois da correção |
| Juntar duas condições parecidas que não dizem a mesma coisa | Mudar uma muda a outra | Duas funções, uma por regra |

## Boas práticas

- Nomear uma regra assim que ela é testada em um segundo lugar.
- Escolher um nome que se leia no `if`: `if frete_gratis(total, pais)`.
- Verificar o resultado com um [teste unitário](/?c=tests&p=tests-unitaires) (um teste que chama uma única função) logo abaixo e logo acima do limite.

## O que reter

| | |
|---|---|
| **A reter** | Uma condição escrita em vários lugares é nomeada em uma função, chamada em todo lugar: uma única linha a mudar quando a regra muda, e o nome diz a regra do programa. |
| **Ferramentas utilizáveis** | Uma função, `grep -n` ou a busca do editor para achar as cópias, um teste unitário para verificar a regra. |
| **Armadilhas a evitar** | Modificar uma só cópia; deixar uma cópia depois da correção; juntar duas regras diferentes; em OCaml, chamar a função antes de defini-la. |
| **Boas práticas** | Contar os lugares a modificar em vez das linhas economizadas. |
