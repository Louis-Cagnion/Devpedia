---
order: 1
---

# Programação funcional vs imperativa

## Executar um arquivo OCaml

Um programa OCaml pode ser testado de duas formas, a partir de um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). Um **arquivo** (nome terminado em `.ml`) se executa com o comando `ocaml`. [`utop`](https://github.com/ocaml-community/utop) é um **modo interativo**: digita-se uma frase e ele responde na hora.

| | `ocaml arquivo.ml` | `utop` |
|---|---|---|
| Exibição de um valor | Nenhuma sem pedir, por exemplo com `print_endline` (exibir um texto e passar à linha) | Automática: `- : int = 2` |
| `;;` | Inútil aqui | Termina a frase e a faz avaliar |

```ocaml
let total = 6 * 7                            (* calcula 42, não exibe nada *)
let () = print_endline (string_of_int total) (* converte em texto e exibe 42 *)
```

Uma resposta como `val total : int = 42` ("o nome `total` designa o inteiro 42") é escrita pelo `utop`, não faz parte da linguagem: copiada em um arquivo, provoca `Error: Syntax error`.

Um `;` sozinho não é um `;;`: ele anuncia que outra expressão vem a seguir. Colocado depois de `print_endline "a"` e seguido de um novo `let` no início de uma linha, dá `Error: Syntax error`.

## Instruções contra expressões

Em C, [Python](/?c=langages-de-programmation&s=python&p=python) ou [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), um `if` é uma **instrução**: ele não produz nenhum valor, apenas dispara a execução de um bloco ou de outro.

```python
# Python : if é uma instrução, cada branch precisa atribuir explicitamente
if idade >= 18:
    mensagem = "maior de idade"
else:
    mensagem = "menor de idade"
```

Em OCaml, como na grande maioria das linguagens funcionais, `if` é uma **expressão**: ele produz diretamente um valor, como faria um operador ternário.

```ocaml
let mensagem = if idade >= 18 then "maior de idade" else "menor de idade"
```

Essa ideia se generaliza a toda a linguagem: um bloco inteiro (delimitado por `let ... in`) é ele mesmo uma expressão, cujo valor é o de sua última linha.

```ocaml
let resultado =
  let a = 2 in
  let b = 3 in
  a + b            (* resultado = 5 : e o valor de todo o bloco *)
```

Não existe então, estruturalmente, distinção entre "o que produz um valor" e "o que executa uma ação": tudo produz um valor, inclusive `()` (*unit*, o equivalente de `void`) para uma expressão executada apenas por seu efeito.

## `unit`: o valor "nada de útil a devolver"

`()` é o único valor do tipo `unit`. Uma função chamada pelo seu **efeito** (o que ela muda fora do seu resultado: exibir, escrever um arquivo) o retorna. `print_endline` exibe o texto e retorna `()`, não o número de caracteres escritos.

```ocaml
let resultado = print_endline "bom dia"   (* exibe bom dia; resultado vale () *)
let () = print_endline "fim"              (* exige que o lado direito seja do tipo unit *)
let saudar () = print_endline "oi"        (* tipo: unit -> unit *)
let () = saudar ()                        (* () como argumento: é a chamada que exibe *)
```

`let () = e` serve para executar `e` verificando que não sobra nenhum resultado esquecido: `let () = 5` é recusado (`This expression has type int but an expression was expected of type unit`). O tipo `-> unit` diz que uma função não retorna nada de útil, mas nada sobre o próprio efeito.

| | `()` em OCaml | `void` em [C](/?c=langages&s=c&p=c) |
|---|---|---|
| Natureza | Um valor de verdade, do tipo `unit` | A ausência de valor |
| Ligá-lo a um nome | Possível: `let x = ()` | Impossível |

## O `;` e o alcance de um `if`

`a; b` avalia `a`, depois `b`, e vale `b`: o `;` encadeia efeitos. Em `if c then a else b; d`, o `;` termina o `if`: só `b` pertence ao `else`, e `d` é executado em todos os casos.

```ocaml
let f c =                        (* c: um booleano, verdadeiro (true) ou falso (false) *)
  if c then print_string "a"     (* print_string exibe sem passar à linha *)
  else print_string "b";         (* o ; fecha o if *)
  print_string "d"               (* sempre executado: f true exibe ad, f false bd *)

let g c =
  if c then print_string "a"
  else (print_string "b";        (* os parênteses mantêm os dois no else *)
        print_string "d")        (* g true exibe apenas a *)

let h c =
  if c then print_string "a"
  else
    let x = "b" in               (* let ... in pega tudo o que vem depois, ; incluído *)
    print_string x;
    print_string "d"             (* dentro do else: h true exibe apenas a *)
```

| Forma no ramo | Parênteses necessários? |
|---|---|
| Uma única expressão | Não |
| Várias expressões separadas por `;` | Sim, senão o resto sai do `if` (em um `then`, o `else` que segue dá `Syntax error`) |
| `else let x = ... in a; b` | Não |

Um `if` sem `else` se comporta como `else ()`: seu ramo `then` precisa portanto ser do tipo `unit` (`if c then 5` é recusado).

## Ligação contra mutação

`let x = 5` em OCaml não reserva um local de memória reatribuível: é uma **ligação** (*binding*), que associa o nome `x` ao valor `5` no escopo onde ele é visível. Reutilizar `let x = ...` não modifica nada, isso cria um novo nome que mascara o antigo.

```ocaml
let x = 5 in
let x = x + 1 in  (* nova ligacao, NAO modifica o x anterior *)
print_int x       (* 6 *)
```

```python
# Python : x é reatribuído, a mesma variável muda de valor
x = 5
x = x + 1
print(x)   # 6
```

O resultado exibido é idêntico, mas o mecanismo difere: em Python, uma única posição de memória mudou de conteúdo; em OCaml, uma nova ligação simplesmente tomou o lugar da antiga no escopo atual. O OCaml propõe uma saída explícita quando uma posição realmente mutável é necessária, a referência (`ref`), aprofundada no capítulo sobre imutabilidade e funções puras.

## Vários parâmetros e aplicação parcial

Uma função de dois parâmetros é na verdade uma função de **um** parâmetro que retorna outra função. Fornecer apenas os primeiros argumentos se chama **aplicação parcial**: obtém-se uma função que espera os seguintes.

```ocaml
let vezes x y = x * y            (* tipo: int -> int -> int *)
let triplicar = vezes 3          (* x é fixado em 3; tipo: int -> int *)
let doze = triplicar 4           (* y vale 4: doze = 12 *)

let dividir a b = a / b          (* divisão inteira de a por b *)
let dividir_dez = dividir 10     (* fixa a, o número dividido, e não o divisor *)
let cinco = dividir_dez 2        (* 10 / 2 = 5 *)
```

Só os **primeiros** argumentos podem ser fixados assim, em ordem. Um argumento esquecido não provoca erro no local: obtém-se uma função em vez de um número, recusada mais adiante.

```ocaml
let dividir a b = a / b
let total = dividir 10 + 1   (* recusado: dividir 10 é uma função, não um int *)
```

Em [Python](/?c=langages&s=python&p=fonctions), uma chamada incompleta é um erro, e o equivalente de `vezes 3` se pede com [`functools.partial`](https://docs.python.org/3/library/functools.html#functools.partial):

```python
from functools import partial    # ferramenta da biblioteca padrão

def vezes(x, y):                 # função de dois parâmetros
    return x * y

triplicar = partial(vezes, 3)    # fixa x em 3
print(triplicar(4))              # 12
"a" + 8080                       # TypeError, só quando a linha é executada
```

## Laços contra recursão

Sem variável mutável por padrão, um laço clássico (que se apoia em um contador reatribuído a cada volta) não tem seu lugar natural em estilo funcional. O substituto é a **recursão**: uma função que chama a si mesma, cada chamada carregando o equivalente de uma volta de laço.

```ocaml
(* Estilo imperativo: contador mutavel, laco for sobre um array *)
let soma_imperativa array =
  let total = ref 0 in
  for i = 0 to Array.length array - 1 do
    total := !total + array.(i)
  done;
  !total

(* Estilo funcional: recursao, nenhuma variavel mutavel *)
let rec soma_funcional = function
  | [] -> 0
  | cabeca :: resto -> cabeca + soma_funcional resto
```

Os dois estilos coexistem em OCaml: `ref`, `for` e `while` existem de verdade na linguagem, não é uma simulação. O capítulo sobre recursão e funções de ordem superior detalha por que a versão recursiva continua praticável mesmo em listas grandes.

## Síntese

| | Imperativo (C, Python, JS...) | Funcional (OCaml) |
|---|---|---|
| Unidade básica | Instrução (nenhum valor) | Expressão (sempre produz um valor) |
| Variáveis | Reatribuíveis por padrão | Ligações imutáveis por padrão, mutação explícita via `ref` |
| Repetição | Laços (`for`, `while`) com contador mutável | Recursão, funções de ordem superior (`map`, `fold`) |
| Modelo mental | "O que fazer, em que ordem" | "Qual valor, a partir de quais outros valores" |

Nenhum estilo é estritamente superior: o estilo imperativo geralmente se encaixa mais naturalmente em um recurso que realmente muda no tempo (o estado de uma interface, uma conexão de rede), enquanto o estilo funcional se destaca em transformações de dados puras. O restante deste tópico detalha as razões concretas dessa vantagem em vez de tomá-la como certa.

---

## As armadilhas

| Armadilha | O que acontece | Solução |
|---|---|---|
| Tomar `let x = x + 1` por uma reatribuição | O `x` antigo não é modificado, apenas ocultado no escopo que segue | Usar `ref` se uma caixa modificável for necessária |
| Esperar uma exibição de `ocaml arquivo.ml` | Nenhum valor é exibido sozinho | Chamar `print_endline` |
| Escrever `d` depois de `else b;` achando que está no `else` | `d` sempre é executado | Envolver `b; d` em parênteses |
| Esquecer um argumento | Obtém-se uma função, e o erro aparece mais adiante | Ler o tipo anunciado no erro: uma seta `->` indica um argumento faltando |
| Achar que se fixa o segundo argumento por aplicação parcial | Só os primeiros são fixados | Escrever uma função: `let metade a = dividir a 2` |

## Boas práticas

- Escolher o estilo conforme o problema: imperativo para um estado que realmente muda no tempo, funcional para uma transformação de dados pura.
- Começar um efeito executado no nível superior de um arquivo com `let () =`: o compilador verifica que nenhum resultado é esquecido.
- Usar parênteses assim que um ramo de `if` contiver um `;`.

## O que reter

| Noção | O que reter |
|---|---|
| Expressão | `if` e todo bloco `let ... in` produzem um valor |
| Ligação | `let` cria uma ligação imutável, não uma variável reatribuível |
| Repetição | A recursão (`let rec`) substitui o laço com contador modificável |
| `unit` | `()` é o valor de uma expressão executada pelo seu efeito |
| `;` | Encadeia duas expressões e fecha um `if ... else` |
| Aplicação parcial | `vezes 3` é uma função que espera o segundo argumento |
| Executar um arquivo | `ocaml arquivo.ml` só exibe o que o código pede |
