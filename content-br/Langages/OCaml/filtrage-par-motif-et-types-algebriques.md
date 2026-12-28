---
order: 3
---

# Filtro por padrão e tipos algébricos

## Os tipos variantes (sum types)

Um **tipo variante** enumera todas as formas possíveis de um valor, cada uma podendo carregar seus próprios dados:

```ocaml
type forma =
  | Circulo of float                    (* raio *)
  | Retangulo of float * float          (* largura, altura *)
  | Triangulo of float * float * float  (* tres lados *)
```

Um valor do tipo `forma` é **exatamente uma** dessas três possibilidades, nunca uma mistura nem outra coisa, ao contrário de uma classe base com herança (cf. capítulo [Herança e polimorfismo](/?c=langages-de-programmation&s=cpp&p=heritage-et-polymorphisme), tópico [C++](/?c=langages-de-programmation&s=cpp&p=cpp)), onde o conjunto de subclasses possíveis permanece aberto: qualquer um pode adicionar uma nova em outro lugar do código.

## O filtro por padrão (`match`)

`match` decompõe um valor conforme sua forma, e extrai diretamente os dados que ele carrega:

```ocaml
let area forma =
  match forma with
  | Circulo raio -> Float.pi *. raio *. raio
  | Retangulo (largura, altura) -> largura *. altura
  | Triangulo (a, b, c) ->
      let s = (a +. b +. c) /. 2.0 in
      sqrt (s *. (s -. a) *. (s -. b) *. (s -. c))
```

Comparado a um `switch` (cf. capítulo [As condições](/?c=langages-de-programmation&s=c&p=conditions), tópico [C](/?c=langages-de-programmation&s=c&p=c)), a diferença não é só estética: cada branch **extrai** diretamente `raio`, ou `largura` e `altura`, sem acesso manual a campos (`forma.raio`) nem distinção de tipo prévia.

## A exaustividade verificada na compilação

Se um branch é esquecido, o compilador OCaml sinaliza isso sozinho, sem precisar escrever o menor teste para perceber:

```ocaml
let area_incompleta forma =
  match forma with
  | Circulo raio -> Float.pi *. raio *. raio
  | Retangulo (largura, altura) -> largura *. altura
  (* Warning 8: este filtro nao e exaustivo -- o caso Triangulo nao esta coberto *)
```

Isso é apenas um **aviso** por padrão (o programa compila mesmo assim), mas um projeto sério geralmente ativa a opção que transforma esse tipo de aviso em erro bloqueante, tornando assim a exaustividade uma garantia, não uma simples sugestão. É uma diferença estrutural importante em relação a um `switch`/`if-elif` em C, [PHP](/?c=langages-de-programmation&s=php&p=php) ou [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript): um caso esquecido ali compila sem o menor aviso, e só falha na **execução**, se e somente se esse caso específico aparecer um dia em produção, uma das falhas silenciosas mais custosas de diagnosticar, já que só se manifesta meses depois de o código ter sido escrito, em uma entrada que ninguém havia previsto. Em OCaml, adicionar um novo caso a um tipo variante (`Losango of float`) faz surgir imediatamente, já na compilação, **cada** `match` do programa inteiro que precisaria ser atualizado para tratá-lo.

## As outras formas de padrões

Um **padrão** é a forma escrita à esquerda de `->`, com a qual o valor é comparado. O padrão `_` aceita qualquer coisa sem lhe dar um nome.

```ocaml
type forma =
  | Circulo of float                     (* um número: o raio *)
  | Retangulo of float * float           (* dois números: largura e altura *)

let largura f =
  match f with
  | Retangulo (l, _) -> l                (* _ ignora a altura *)
  | Circulo r -> 2.0 *. r                (* o diâmetro; *. multiplica flutuantes *)

type interruptor = Desligado | Ligado

let balanco a b =
  match a, b with                        (* dois valores filtrados ao mesmo tempo *)
  | Ligado, Ligado -> "os dois"          (* um caso por par de valores *)
  | Desligado, Desligado -> "nenhum"
  | _ -> "um só"                         (* todos os outros pares *)

type ponto = Ponto of float * float

let soma p =
  let Ponto (x, y) = p in                (* um padrão também se escreve em um let *)
  x +. y                                 (* +. soma flutuantes *)
```

Os operadores com ponto são explicados em [inteiros e flutuantes](/?c=langages&s=ocaml&p=inference-de-types). Um `_` final tem um custo: se um terceiro construtor for adicionado a `interruptor`, ele o absorve e o aviso 8 deixa de aparecer. Escrever cada par é mais seguro.

### Um caso esquecido derruba a execução

```ocaml
type cor = Vermelho | Verde | Laranja

let codigo =
  match Laranja with    (* aviso 8 na compilação: Laranja não é tratada *)
  | Vermelho -> 1
  | Verde -> 2          (* na execução: Match_failure, que para o programa *)
```

### Cada construtor tem seu número de valores

Um **construtor** é um dos nomes de um tipo variante (`Circulo`, `Retangulo`). Sua **aridade**, o número de valores que carrega, é fixa: `Retangulo 2.0` é recusado (`The constructor Retangulo expects 2 argument(s), but is applied here to 1 argument(s)`), e `Circulo` sozinho também.

Dar a cada construtor seus próprios valores evita passar a uma função argumentos que alguns casos não usam.

```ocaml
type comando =
  | Adicionar of string                (* um nome *)
  | Permutar of string * string        (* dois nomes *)
  | Remover of string                  (* um nome *)
```

### Nomear o tipo de um elemento de página

[Tyxml](https://ocsigen.org/tyxml/) constrói páginas web em OCaml com tipos verificados; [Eliom](https://ocsigen.org/eliom/) é um framework (uma base pronta de aplicação) web que o utiliza. Em uma declaração de tipo, um elemento `div` (um bloco de uma página) se escreve sem `[> ... ]`:

```ocaml
open Eliom.Content                      (* disponibiliza o nome curto Html *)

type area = {                           (* um registro: valores nomeados *)
  caixa : Html_types.div Html.elt;      (* aceito *)
}
```

| Escrita ou mistura | Resultado |
|---|---|
| `[> Html_types.div ] Html.elt` em um `type` | `Error: A type variable is unbound in this type declaration`: essa forma, exibida para uma expressão, contém um tipo deixado em aberto |
| Um `Tyxml.Html.elt` onde se espera um `Eliom.Content.Html.elt` | Recusado: são dois tipos diferentes para o compilador |

## O tipo `option`, uma alternativa estrutural ao `null`

`option` é ele mesmo um tipo variante, já definido na biblioteca padrão:

```ocaml
type 'a option = None | Some of 'a
```

```ocaml
let encontrar_usuario id =
  if id = 42 then Some "Alice" else None

match encontrar_usuario 42 with
| Some nome -> print_endline nome
| None -> print_endline "Usuário não encontrado"
```

A diferença em relação ao `None` em [Python](/?c=langages-de-programmation&s=python&p=python) (cf. capítulo [As variáveis](/?c=langages-de-programmation&s=python&p=variables) para `is None`) é que o compilador **força** a tratar o caso `None`: o tipo de uma função que pode não encontrar nada é explicitamente `string option`, nunca simplesmente `string`. É portanto impossível esquecer de verificar a ausência de valor sem que o compilador sinalize isso, enquanto um [`NullPointerException`](https://docs.oracle.com/en/java/) ou um `TypeError: 'NoneType' object is not subscriptable` em Python só aparece na execução, no caminho de código específico que o esqueceu.

### Guardar o melhor candidato de uma série

Para reter o melhor valor visto até agora, guarda-se um `option` em uma [referência](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures) (`ref`, uma caixa modificável). `None` significa "ainda sem valor".

```ocaml
let melhor = ref None                      (* nenhuma anotação necessária *)

let propor nome pontos =
  match !melhor with                       (* ! lê o conteúdo da caixa *)
  | None -> melhor := Some (nome, pontos)  (* primeiro candidato: aceito sem comparação *)
  | Some (_, anterior) ->
      if pontos > anterior then melhor := Some (nome, pontos)  (* melhor: substitui *)

let () = propor "Ana" 5                    (* Some ("Ana", 5) *)
let () = propor "Bob" 8                    (* Some ("Bob", 8) *)
let () = propor "Cid" 3                    (* inalterado *)
```

O primeiro `propor` fixa o tipo da caixa: `(string * int) option ref`. Com uma série vazia, ela permanece em `None`.

| Ponto | Explicação |
|---|---|
| Um `int option` nunca substitui um `int` | `Some 8 + 1` é recusado, mesmo que o valor esteja presente: é preciso um `match` que trate `None` |
| `option` só protege o que envolve | Um valor ligado à pontuação (aqui o nome) vai no mesmo `Some`, senão é preciso lembrar de atualizá-lo ao mesmo tempo |
| Variante: partir de um marco muito grande ou muito pequeno (`min_int`, o menor `int`) | Funciona, mas o caso "nada encontrado" não aparece no tipo |

## Os avisos do compilador

Um **aviso** sinaliza um código suspeito sem bloquear a compilação. Cada um tem um número. Alguns vêm desativados, e então o problema fica invisível.

| Número | Sinaliza | Com `ocamlc` sozinho |
|---|---|---|
| 8 | Um `match` não exaustivo | Ativado |
| 26 | Uma variável local não usada | Ativado |
| 27 | Um parâmetro ou um padrão não usado | Desativado |
| 32 | Um valor nunca usado e não exportado pelo arquivo | Desativado |
| 33 | Um `open` não usado (`open` permite escrever os nomes de um módulo, um grupo de nomes, sem prefixo) | Desativado |

A [variável de ambiente](/?c=langages&s=bash&p=variables-denvironnement) (um ajuste passado aos programas executados) [`OCAMLPARAM`](https://ocaml.org/manual/comp.html) acrescenta opções a cada chamada do compilador, inclusive as feitas pelo [`make`](/?c=langages&s=c&p=makefiles), uma ferramenta que encadeia os comandos de construção de um projeto:

```bash
# _ : valor vazio antes dos ajustes; w=+26+... : ativa esses avisos
OCAMLPARAM="_,w=+26+27+32+33" make
```

Um projeto pode ativar outros ajustes além dos da tabela. Para ignorar um valor de propósito, chame-o de `_` ou comece seu nome com um sublinhado (`_altura`).

---

## As armadilhas

| Armadilha | O que acontece | Solução |
|---|---|---|
| Deixar um `match` não exaustivo como simples aviso | `Match_failure` na execução quando o caso esquecido chega | Transformar o aviso 8 em erro (opção `-w @8`) |
| Terminar com `_` por comodidade | Um construtor novo é absorvido sem aviso | Listar os casos |
| Confiar na ausência de avisos | O 27 e o 33 vêm desativados com `ocamlc` sozinho | Ativá-los |
| Atualizar um `option` sem o valor que o acompanha | Os dois se contradizem | Guardá-los no mesmo `Some` |

## Boas práticas

- Ativar a opção que transforma um `match` não exaustivo em erro de compilação.
- Usar `option` em vez de um valor que poderia estar ausente sem que o tipo sinalize.
- Dar a cada construtor apenas os valores de que seu caso precisa.
- Prefixar com `_` um valor ignorado de propósito.

## O que reter

| Noção | O que reter |
|---|---|
| Tipo variante | Enumera todas as formas possíveis de um valor: `type ... = \| ...` |
| `match ... with` | Decompõe um valor e extrai seus dados |
| Exaustividade | Um caso esquecido é sinalizado antes da execução |
| `option` | `Some` ou `None`: substitui `null` e obriga a tratar a ausência |
| Padrões | `_`, pares (`match a, b with`) e `let` também aceitam padrões |
