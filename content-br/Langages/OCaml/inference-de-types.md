---
order: 5
---

# A inferência de tipos

## Estático, mas sem anotações

O OCaml é **estaticamente tipado**: cada expressão tem um tipo fixado de uma vez por todas, verificado antes mesmo da execução, como em [C](/?c=langages-de-programmation&s=c&p=c) (cf. capítulo [As variáveis e tipos de dados](/?c=langages-de-programmation&s=c&p=variables)). Ao contrário do C, esse tipo quase nunca precisa ser escrito explicitamente:

```ocaml
let soma x y = x + y
(* o compilador deduz sozinho: soma : int -> int -> int *)
```

O uso de `+` (reservado aos inteiros em OCaml; `+.` é a adição de ponto flutuante) já basta para o compilador deduzir que `x` e `y` são `int`, e portanto que `soma` também retorna um. Nenhuma anotação foi escrita, e mesmo assim a tipagem é tão estrita quanto em C: chamar `soma 1 "dois"` é um erro detectado na compilação, nunca na execução.

## Como a inferência procede

O mecanismo (o [algoritmo de Hindley-Milner](https://en.wikipedia.org/wiki/Hindley%E2%80%93Milner_type_system)) parte de cada expressão e impõe restrições sobre os tipos de suas subexpressões, depois resolve o conjunto do sistema de restrições para todo o programa:

```ocaml
let dobro x = x + x
(* '+' impoe: x e int, e o resultado e int *)
(* -> dobro : int -> int *)

let aplicar_duas_vezes f x = f (f x)
(* f deve aceitar o tipo que ela retorna -- nenhuma restricao fixa QUAL *)
(* -> aplicar_duas_vezes : ('a -> 'a) -> 'a -> 'a *)
```

O segundo exemplo ilustra o **polimorfismo paramétrico**: `'a` significa "um tipo qualquer, a determinar conforme a chamada", a mesma ideia de um template [C++](/?c=langages-de-programmation&s=cpp&p=cpp) (cf. capítulo [Os templates](/?c=langages-de-programmation&s=cpp&p=templates)), mas resolvida automaticamente por inferência em vez de declarada explicitamente a cada uso (`template<typename T>`).

## Inteiros e flutuantes: nenhuma conversão automática

Um **inteiro** (`int`) não tem parte depois da vírgula; um [**flutuante**](/?c=donnees&s=representation-des-donnees&p=nombres-flottants) (`float`) é um número com vírgula, escrito com um ponto (`3.0` ou `3.`). O OCaml nunca passa de um para o outro sozinho, e cada tipo tem seus operadores: os dos flutuantes levam um ponto.

| Operação | Inteiros | Flutuantes |
|---|---|---|
| Adição, subtração | `+`, `-` | `+.`, `-.` |
| Multiplicação, divisão | `*`, `/` | `*.`, `/.` |
| Valor absoluto (o número sem o sinal) | `abs` | `abs_float` |

`0.2 /. 0.85` é aceito; `0.2 / 0.85` é recusado (`This expression has type float but an expression was expected of type int`), como `1 + 2.0`.

```ocaml
let a = float_of_int 3         (* inteiro para flutuante: 3. *)
let b = float 3                (* mesma função, nome mais curto: 3. *)
let c = int_of_float 3.7       (* flutuante para inteiro, parte depois da vírgula cortada: 3 *)
let d = sqrt 9.0               (* raiz quadrada: 3., pois 3. vezes 3. dá 9. *)
let e = 3.0 ** 2.0             (* potência, aqui 3 ao quadrado: 9. *)
let f = hypot 3.0 4.0          (* hipotenusa de um triângulo retângulo de catetos 3 e 4: 5. *)
let g = abs (-5)               (* 5; os parênteses são obrigatórios *)
let h = abs_float (-2.5)       (* 2.5 *)
```

Sem os parênteses, `abs -5` se lê "`abs` menos 5", uma subtração entre uma função e um inteiro, e o compilador recusa.

## Comparado à tipagem dinâmica e à tipagem gradual

| | C | [Python](/?c=langages-de-programmation&s=python&p=python) (anotações) | OCaml |
|---|---|---|---|
| Verificação | Na compilação | À escolha: nunca, ou via um [verificador externo](/?c=langages-de-programmation&s=python&p=typage-avec-annotations) (`mypy`) | Na compilação, sistematicamente |
| Anotação necessária | Sempre (`int x`) | Opcional | Nunca (deduzida) |

O Python (cf. capítulo [A tipagem com anotações](/?c=langages-de-programmation&s=python&p=typage-avec-annotations)) permite adicionar indicações de tipo depois, verificadas por uma ferramenta separada que continua opcional: o programa roda mesmo que essas anotações estejam erradas ou ausentes. Em OCaml, não existe modo "sem verificação": um programa cujos tipos não batem simplesmente não compila, e portanto nunca pode chegar à execução com uma inconsistência de tipo.

## Uma rede de segurança, não uma restrição de verbosidade

A ideia comum sobre linguagens estaticamente tipadas é que elas obrigam a escrever mais: isso é verdade em C, onde cada variável carrega seu tipo. A inferência dissocia as duas coisas: o rigor da tipagem estática (erros de tipo detectados antes da execução, inclusive em código nunca executado durante os testes) sem o custo de digitação normalmente associado a ela.

## Quando escrever um tipo você mesmo

Pode-se **anotar** um parâmetro, isto é, escrever seu tipo depois de `:`. Isso não acrescenta nenhuma verificação quando o corpo da função já impõe esse tipo. A anotação fica útil quando nada o impõe.

```ocaml
let area (l : int) (h : int) = l * h   (* anotações sem efeito: * já impõe int *)
let area_curta l h = l * h             (* mesmo tipo: int -> int -> int *)

let primeiro a b = a                   (* nada é imposto: 'a -> 'b -> 'a *)
let texto = primeiro "x" "y"           (* aceito: "x" *)

let primeiro_inteiro (a : int) b = a   (* tipo: int -> 'a -> int *)
let recusa = primeiro_inteiro "x" "y"  (* recusado: "x" não é um int *)
```

O momento da recusa depende da forma de executar o arquivo:

| Comando | Efeito de um erro de tipo na linha 2 |
|---|---|
| `ocaml arquivo.ml` | A linha 1 é executada, depois a linha 2 é recusada e não é executada |
| `ocamlc arquivo.ml` (o compilador, que produz um programa) | Nenhum programa utilizável é produzido: nada é executado |

---

## As armadilhas

| Armadilha | O que acontece | Solução |
|---|---|---|
| Achar que uma linguagem sem anotação é tipada na execução | O OCaml verifica todos os tipos antes de executar, sem exceção | Ler os tipos que o compilador anuncia |
| Misturar inteiro e flutuante (`1 + 2.0`) | O compilador recusa | Converter com `float_of_int` ou `int_of_float`, e usar os operadores com ponto |
| Escrever `abs -5` | Lido como uma subtração, recusado | Escrever `abs (-5)` |
| Adicionar anotações para "proteger" um corpo que já impõe o tipo | Nenhuma verificação a mais | Anotar só quando o tipo ficaria geral demais |
| Com `ocaml arquivo.ml`, achar que um erro de tipo impede tudo | As linhas anteriores já rodaram | Compilar antes de executar quando um início de execução atrapalharia |

## Boas práticas

- Deixar o compilador inferir os tipos em vez de anotá-los sistematicamente.
- Anotar pontualmente: para documentar uma assinatura complexa, ou restringir uma função geral demais.

## O que reter

| Noção | O que reter |
|---|---|
| Tipagem | Estática e deduzida sem anotação (algoritmo de Hindley-Milner): o rigor sem o custo de digitação |
| Polimorfismo paramétrico | `'a`: função válida para qualquer tipo, resolvida automaticamente |
| Inteiros e flutuantes | Nenhuma conversão automática; operadores distintos (`+` e `+.`) |
| Anotação | Opcional; útil quando o corpo não impõe nada |
