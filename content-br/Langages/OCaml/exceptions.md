---
order: 11
---

# As exceções

O que uma divisão por zero deve retornar? Nenhum número serve. Uma **exceção** é um sinal que interrompe o cálculo em andamento e sobe até o código chamador, até que alguém o **capture** (trate). Se ninguém o fizer, o programa para.

## Lançar e capturar

**Lançar** uma exceção é enviar esse sinal com `raise`. `try ... with` o captura: cada linha depois de `with` nomeia uma exceção e diz o que fazer, como em um [`match`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques).

```ocaml
let dividir a b =
  if b = 0 then raise Division_by_zero            (* interrompe a função aqui *)
  else a / b                                      (* caso normal *)

let () =
  try print_endline (string_of_int (dividir 10 0))   (* o cálculo vigiado *)
  with Division_by_zero ->                        (* somente esta exceção *)
    print_endline "divisão impossível"            (* o que é executado no lugar *)
```

O programa exibe `divisão impossível`. `try` é uma [expressão](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative): o valor do cálculo e o de cada captura têm o mesmo tipo. `try 1 with Not_found -> "x"` é recusado.

## A subida

A exceção sai das funções uma a uma, sem executar o resto das suas linhas.

```text
let () = try ... with          <- 3. capturada aqui: o programa continua
   └─ parte                    <- 2. sem try: atravessada
        └─ dividir  (raise)    <- 1. a exceção parte
```

| | Valor retornado | Exceção |
|---|---|---|
| Trajeto | Para a função que chamou | Para o primeiro `try` que a reconhece |
| Obrigação de quem chama | Usá-lo ou descartá-lo | Nenhuma, mas sem captura o programa para |

## As exceções fornecidas

| Exceção | Lançada por | Sentido |
|---|---|---|
| `Not_found` | `List.assoc`, `List.find` | O elemento procurado está ausente |
| `Failure "texto"` | `failwith "texto"`, `int_of_string` | Uma operação falhou |
| `Invalid_argument "texto"` | `invalid_arg "texto"`, `List.nth` com índice negativo | Chamada com um valor sem sentido |
| `Division_by_zero` | `/` e `mod` com inteiros | Divisor nulo |
| `Match_failure` | Um [`match` incompleto](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) | Caso esquecido |

`failwith` e `invalid_arg` nunca retornam valor: o tipo deles é qualquer. Servem, portanto, como último caso de um `match` que deve retornar outra coisa.

```ocaml
let f x =
  match x with
  | n when n > 0 -> sqrt (float n)                  (* when: condição extra *)
  | _ -> invalid_arg "f: x deve ser positivo"       (* aceito onde se espera um float *)

let () = ignore (f (-1))                            (* ignore: descarta o resultado *)
```

Em um arquivo executado com o comando `ocaml`, a última linha exibe `Exception: Invalid_argument "f: x deve ser positivo".` e para o programa.

## Declarar suas próprias exceções

`exception` cria um sinal novo, com nome começando por maiúscula, que pode carregar um valor com `of`.

```ocaml
exception Vida_insuficiente of int                 (* carrega um inteiro *)

let retirar vida dano =
  if dano > vida then raise (Vida_insuficiente vida)  (* transmite a vida restante *)
  else vida - dano

let () =
  match retirar 10 30 with
  | resto -> Printf.printf "resta %d\n" resto      (* caso normal; %d: um inteiro *)
  | exception Vida_insuficiente v ->               (* um match também captura *)
      Printf.printf "dano demais, vida: %d\n" v
```

`Printf.printf` exibe um texto com lacunas; `\n` pula de linha. O programa exibe `dano demais, vida: 10`.

| Forma | Quando usar |
|---|---|
| `try e with ...` | O caso normal segue como está |
| `match e with ... \| exception ...` | O resultado bem-sucedido também exige um tratamento |

## Exceção ou `option`?

O tipo [`option`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) coloca a ausência dentro do resultado. Várias funções existem nas duas formas.

```ocaml
let () =
  match List.assoc_opt "kiwi" ["maçã", 2] with    (* procura o preço do kiwi *)
  | Some p -> print_endline (string_of_int p)     (* encontrado *)
  | None -> print_endline "desconhecido"          (* ausente: exibido aqui *)
```

| | `option` | Exceção |
|---|---|---|
| O tipo anuncia a falha | Sim (`int option`) | Não |
| O compilador obriga a tratar | Sim | Não |
| Serve para | Uma ausência normal | Um erro raro, tratado mais acima |

Uma exceção esquecida não produz **nenhum aviso**: uma função pode lançar `Vazio` e o programa compila sem uma palavra, depois para na execução.

## Liberar o que foi aberto

`Fun.protect` executa uma ação de limpeza no fim, quer o cálculo dê certo, quer lance uma exceção.

```ocaml
let () =
  try
    Fun.protect
      ~finally:(fun () -> print_endline "arrumado")   (* sempre executado *)
      (fun () -> raise Exit)                          (* o trabalho, que falha *)
  with Exit -> print_endline "capturado depois"       (* Exit: uma exceção fornecida *)
```

O programa exibe `arrumado` e depois `capturado depois`. `~finally:` é um argumento nomeado, e `fun () -> ...` uma [função sem nome](/?c=langages&s=ocaml&p=listes).

## As exceções e as tarefas Lwt

Uma [tarefa Lwt](/?c=langages&s=ocaml&p=lwt-et-evenements) pode falhar **mais tarde**, depois de sair do `try`. Este então não vê nada.

```ocaml
open Lwt.Syntax

let falhar () =
  let* () = Lwt.pause () in              (* devolve o controle uma vez *)
  failwith "errou"                       (* falha depois da pausa *)

let defeituoso () =
  try falhar ()                          (* o try já foi abandonado na falha *)
  with Failure m -> print_endline m; Lwt.return ()

let correto () =
  Lwt.catch
    (fun () -> falhar ())                (* a tarefa vigiada *)
    (function                            (* function: um match sobre o argumento *)
      | Failure m -> print_endline m; Lwt.return ()
      | e -> Lwt.reraise e)              (* as outras continuam subindo *)
```

| Escrita | Falha depois de uma pausa |
|---|---|
| `try ... with` em volta da chamada | Não capturada |
| [`Lwt.catch`](https://ocsigen.org/lwt/latest/api/Lwt) | Capturada |

No [JavaScript](/?c=langages&s=ocaml&p=client-javascript-avec-js-of-ocaml) produzido pelo `js_of_ocaml`, uma exceção não capturada em uma tarefa lançada por `Lwt.async` exibe `Exception during Lwt.async`, e as outras tarefas continuam.

## Comparar com C e C++

| | OCaml | [C++](/?c=langages&s=cpp&p=exceptions) | [C](/?c=langages&s=c&p=appels-systeme-et-descripteurs) |
|---|---|---|---|
| Lançar | `raise` | `throw` | Nenhum mecanismo: valor especial e `errno` |
| Capturar | `try ... with` | `try` / `catch` | Testar o valor retornado |
| Erro ignorado | O programa para | O programa para | O programa continua com um valor errado |

`errno` é uma variável em que o C anota a causa do último erro: nada obriga a lê-la.

---

## As armadilhas

| Armadilha | O que acontece | Solução |
|---|---|---|
| `with _ -> ...` | Engole todos os erros, até os bugs (falhas do programa) | Nomear as exceções esperadas |
| `_` colocado antes de outros casos | Os seguintes são inúteis (`Warning 11`) | `_` por último |
| `try` em volta de uma tarefa Lwt | Falha tardia não capturada | `Lwt.catch` |
| `match` depois de um `->` contendo um `try` | Os casos seguintes são vinculados ao `try` | Envolver o `try` em parênteses |
| Contar com o compilador | Nenhum alerta para uma exceção não capturada | Documentá-la com [`@raise`](/?c=langages&s=ocaml&p=documentation-du-code) |

A armadilha dos parênteses, em código:

```ocaml
let g x tabela =
  match x with
  | 0 -> (try List.assoc 1 tabela with Not_found -> 0)  (* parênteses: o try termina aqui *)
  | _ -> 2                                              (* caso do match *)
```

## Boas práticas

- Preferir `option` quando a ausência é um caso normal.
- Capturar da forma mais precisa possível, no lugar que sabe o que fazer.
- Limpar com `Fun.protect`.
- Para ver de onde partiu uma exceção: compilar com `ocamlc -g` e executar com a variável de ambiente (um ajuste transmitido ao programa) `OCAMLRUNPARAM=b`.

## O que reter

| Noção | A reter |
|---|---|
| Exceção | Sinal que sobe até uma captura, senão o programa para |
| `raise`, `try ... with` | Lançar, capturar |
| `exception Nome of tipo` | Declarar uma |
| `failwith`, `invalid_arg` | Lançam `Failure`, `Invalid_argument` |
| `Fun.protect` | Limpeza garantida |
| `Lwt.catch` | Captura em uma tarefa |
