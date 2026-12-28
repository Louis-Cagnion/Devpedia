---
order: 7
---

# As listas

Uma **lista** é uma sequência ordenada de valores do mesmo tipo: as notas de um aluno, os nomes de uma equipe, as linhas de um arquivo. É a forma de armazenamento mais comum em OCaml. Os exemplos são digitados no [`utop` ou em um arquivo `.ml`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative), duas formas de testar código apresentadas no primeiro capítulo.

## Escrever uma lista

Uma lista se escreve entre colchetes, com os elementos separados por ponto e vírgula. Seu [tipo](/?c=langages&s=ocaml&p=inference-de-types) (a família de valores à qual pertence) se lê ao contrário do português: `int list` quer dizer "lista de `int`", sendo `int` um número inteiro.

```ocaml
let notas = [10; 20; 30]        (* int list: inteiros *)
let palavras = ["a"; "b"]       (* string list: string é o tipo dos textos *)
let vazia = []                  (* 'a list: lista vazia, o tipo dos elementos fica livre *)
let grade = [[1; 2]; [3]]       (* int list list: uma lista de listas *)
```

O `'a` se lê "um tipo qualquer": uma lista vazia pode virar uma lista de qualquer coisa.

| Escrita | Resultado | Por quê |
|---|---|---|
| `[10; 20; 30]` | `int list` com três elementos | `;` separa os elementos |
| `[1, 2, 3]` | `(int * int * int) list` com **um só** elemento | `,` fabrica uma **tupla** (um pacote de valores juntos, aqui três) |
| `[1; "dois"]` | Recusado na verificação de tipos | Todos os elementos têm o mesmo tipo |

A segunda linha é a armadilha mais frequente para quem vem de outra linguagem: nenhum erro aparece, mas a lista não contém o que se pensa.

## Como uma lista é feita

Uma lista é ou vazia (`[]`), ou uma **célula** que guarda duas coisas: um elemento, chamado **cabeça**, e o caminho para o resto da lista, chamado **cauda**.

```text
[10; 20; 30]

+----+---+      +----+---+      +----+---+
| 10 | o-+----> | 20 | o-+----> | 30 | o-+----> []
+----+---+      +----+---+      +----+---+
cabeça cauda
```

O operador `::` (pronunciado "cons") fabrica uma célula: ele coloca um elemento na frente de uma lista. O operador `@` junta duas listas, uma depois da outra. Nenhum dos dois modifica as listas de partida, pois os [valores não mudam](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures).

```ocaml
let notas = 10 :: 20 :: 30 :: []   (* a mesma lista que [10; 20; 30] *)
let mais = 5 :: notas              (* [5; 10; 20; 30]; notas continua [10; 20; 30] *)
let tudo = notas @ [40; 50]        (* [10; 20; 30; 40; 50] *)
```

| Operação | Sentido | Trabalho exigido |
|---|---|---|
| `elemento :: lista` | Acrescenta na frente | Uma única célula criada, qualquer que seja o comprimento |
| `esquerda @ direita` | Junta duas listas | Copia toda a lista da esquerda |
| `lista :: elemento` | Não existe | Recusado: à direita de `::` deve haver uma lista |

Para construir uma lista longa elemento por elemento, acrescentar na frente com `::` custa, portanto, muito menos que repetir `lista @ [elemento]`, que copia tudo a cada vez. Essa cadeia de células também existe em C, onde é fabricada à mão: as [listas encadeadas](/?c=langages&s=c&p=listes-chainees).

## Ler uma lista

Não se acessa um elemento pelo número, como em um **array** (uma sequência de casas numeradas): `notas.(1)` e `notas[1]` são recusados. Parte-se do começo e avança-se de célula em célula. As funções do módulo `List` fazem isso por nós. `List` faz parte da **biblioteca padrão** (o código entregue com o OCaml), e a notação `List.length` se lê "a função `length` do [módulo](/?c=langages&s=ocaml&p=modules) `List`".

Os resultados da tabela se referem a `let notas = [10; 20; 30]`.

| Função | Retorna | Exemplo | Resultado |
|---|---|---|---|
| `List.length` | O número de elementos | `List.length notas` | `3` |
| `List.hd` | A cabeça | `List.hd notas` | `10` |
| `List.tl` | A cauda | `List.tl notas` | `[20; 30]` |
| `List.nth` | O elemento de uma posição, contada a partir de 0 | `List.nth notas 1` | `20` |
| `List.mem` | Verdadeiro se o valor está presente | `List.mem 20 notas` | `true` |
| `List.rev` | A lista ao contrário | `List.rev notas` | `[30; 20; 10]` |

`List.nth` não salta diretamente para a posição pedida: ela percorre as células uma a uma. `List.length` percorre a lista inteira.

Alguns pedidos não têm resposta. A função então lança uma **exceção**: um sinal de erro que para o programa se nada o interceptar.

```ocaml
let a = List.hd []               (* Exception: Failure "hd". : nenhuma cabeça a retornar *)
let b = List.nth [10; 20; 30] 5  (* Exception: Failure "nth". : a posição 5 não existe *)
```

A forma segura é olhar a forma da lista com [`match`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), que compara um valor a formas possíveis. `cabeca :: resto` designa uma lista não vazia e nomeia suas duas partes. O tipo [`option`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) (`Some valor` ou `None`) permite responder "nada".

```ocaml
let primeiro lista =
  match lista with
  | [] -> None                          (* lista vazia: nada a retornar *)
  | cabeca :: _ -> Some cabeca          (* _: a cauda não serve aqui *)

let rec soma lista =                    (* rec: a função chama a si mesma *)
  match lista with
  | [] -> 0                             (* nada mais a somar *)
  | cabeca :: resto -> cabeca + soma resto  (* a cabeça, mais a soma da cauda *)

let () = print_endline (string_of_int (soma [10; 20; 30]))   (* exibe 60 *)
```

`string_of_int` transforma um inteiro em texto, que `print_endline` exibe. Uma função que chama a si mesma é [recursiva](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

## As funções sem nome

Muitas funções de `List` recebem outra função como argumento. Para uma pequena ação que só serve uma vez, escreve-se ali mesmo, sem nome, com `fun`.

```ocaml
let dobrar = fun n -> n * 2      (* n é o parâmetro; depois de ->: o que a função faz *)
let constante = fun _ -> "ola"   (* _: o parâmetro recebido é ignorado *)
```

| Escrita | Lê-se |
|---|---|
| `fun n -> n * 2` | A função que recebe `n` e retorna `n * 2` |
| `fun _ -> "ola"` | A função que recebe um valor, ignora-o e retorna `"ola"` |
| `let dobrar n = n * 2` | A mesma que a primeira, com um nome |

## `List.iter` ou `List.map`

As duas aplicam uma função a cada elemento, na ordem. A diferença está no que guardam. `List.iter` serve para **efeitos** (o que uma função faz além de retornar um resultado, como exibir) e só retorna [`()`, do tipo `unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative). `List.map` reúne os resultados em uma lista nova.

Aqui estão essas duas chamadas no modo interativo (o comando `ocaml` sozinho), em que `;;` termina a frase e a resposta vem em seguida.

```ocaml
List.iter (fun n -> print_endline (string_of_int n)) [10; 20; 30];;  (* uma linha por nota *)
(* 10
   20
   30
   - : unit = () *)

List.map (fun n -> n * 2) [10; 20; 30];;   (* cada nota dobrada, guardada em uma lista *)
(* - : int list = [20; 40; 60] *)
```

A resposta `- : unit = ()` significa "um valor sem nome, do tipo `unit`, que vale `()`".

| | `List.iter` | `List.map` |
|---|---|---|
| Tipo | `('a -> unit) -> 'a list -> unit` | `('a -> 'b) -> 'a list -> 'b list` |
| A função dada deve retornar | `()` | Qualquer valor |
| Resultado | `()` | Uma lista do mesmo comprimento |
| Uso | Exibir, escrever | Transformar |

Em um tipo, `->` separa o que uma função recebe do que ela retorna, e `'b` é um segundo tipo qualquer. Dar a `List.iter` uma função que calcula, como `fun n -> n * 2`, é recusado (`This expression has type int but an expression was expected of type unit`). Para guardar uma parte dos elementos (`List.filter`) ou reduzi-los a um único valor (`List.fold_left`), veja as [funções de ordem superior](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

## Comparar: `=` e `==`

O OCaml tem duas igualdades. `=` compara o **conteúdo** dos valores. `==` pergunta se os dois nomes designam **o mesmo objeto na memória**, a área onde o programa guarda seus valores.

```ocaml
let a = [1]                  (* uma primeira lista *)
let b = [1]                  (* uma segunda lista, de mesmo conteúdo *)
let c = a                    (* outro nome para a primeira, sem cópia *)

let mesmo_conteudo = a = b   (* true *)
let mesmo_objeto = a == b    (* false: duas listas fabricadas separadamente *)
let mesmo_nome = a == c      (* true: c designa o objeto de a *)
```

| Igualdade | Contrário | Pergunta feita |
|---|---|---|
| `=` | `<>` | Os conteúdos são iguais? |
| `==` | `!=` | É o mesmo objeto? |

`==` serve para descartar um elemento específico entre elementos parecidos. O exemplo usa um [registro](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), um valor feito de campos nomeados: aqui, duas bolinhas colocadas no mesmo lugar.

```ocaml
type bolinha = { x : int; y : int }    (* uma bolinha: duas coordenadas *)

let primeira = { x = 0; y = 0 }
let gemea = { x = 0; y = 0 }           (* mesmo conteúdo, outro objeto *)
let bolinhas = [primeira; gemea]

(* List.filter guarda os elementos para os quais a função responde verdadeiro *)
let sem_conteudo = List.filter (fun b -> b <> primeira) bolinhas
let sem_objeto = List.filter (fun b -> b != primeira) bolinhas

let () = print_endline (string_of_int (List.length sem_conteudo))  (* exibe 0 *)
let () = print_endline (string_of_int (List.length sem_objeto))    (* exibe 1 *)
```

Com `<>`, as duas bolinhas desaparecem, pois têm o mesmo conteúdo. Com `!=`, só `primeira` sai.

`==` não serve para números: `1 == 1` responde `true` porque um inteiro pequeno não é um objeto separado na memória, o que não diz nada sobre os outros valores. `=` também tem seu limite: comparar duas funções lança `Invalid_argument "compare: functional value"`.

---

## As armadilhas

| Armadilha | O que acontece | Solução |
|---|---|---|
| Escrever `[1, 2, 3]` | Uma lista com uma única tripla, sem erro | Separar com `;` |
| Chamar `List.hd` ou `List.nth` sem verificar | Exceção `Failure` em uma lista curta demais | Usar `match` |
| Repetir `lista @ [elemento]` | A lista é copiada a cada acréscimo | Acrescentar na frente com `::` e depois `List.rev` uma vez |
| Esperar que `::` modifique a lista | A lista antiga fica como está | Nomear a lista nova |
| Usar `==` para comparar conteúdos | `false` entre duas listas idênticas | Usar `=` |
| Misturar `!=` e `<>` | `!=` responde `true` para dois conteúdos iguais mas distintos | Reservar `!=` para o caso "outro objeto" |

## Boas práticas

- Tratar a lista vazia primeiro em um `match`: é o caso que se esquece.
- Escolher `List.map` para obter valores, `List.iter` para agir.
- Usar `=` por padrão, `==` só quando a identidade do objeto importa, e anotar isso em comentário.
- Escolher um [array](https://ocaml.org/manual/api/Array.html) quando o programa lê muito por número.
- Consultar a [documentação do módulo `List`](https://ocaml.org/manual/api/List.html) antes de escrever sua própria recursão.

## O que reter

| Noção | A reter |
|---|---|
| Lista | Sequência ordenada de valores do mesmo tipo: `[10; 20; 30]` é uma `int list` |
| Estrutura | Vazia, ou uma cabeça seguida de uma cauda; `::` acrescenta na frente, `@` junta |
| Leitura | Desde o começo, com `match` ou as funções de `List` |
| `fun n -> ...` | Uma função sem nome; `fun _ -> ...` ignora o parâmetro |
| `iter` e `map` | `iter` age e retorna `()`; `map` retorna uma lista nova |
| `=` e `==` | Conteúdo contra objeto |
