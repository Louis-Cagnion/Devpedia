---
order: 8
---

# Os módulos

Quando um programa cresce, os nomes se atropelam: duas `velocidade`, três `exibir`. Um **módulo** guarda definições sob um nome comum, como uma pasta guarda arquivos. Você já usou um: em `List.length`, `List` é o módulo das [listas](/?c=langages&s=ocaml&p=listes).

## Criar um módulo

`module Nome = struct ... end` define um módulo. Entre `struct` e `end`, escrevem-se [`let`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative) comuns. O nome do módulo começa **obrigatoriamente com maiúscula**.

```ocaml
module Regras = struct                          (* início do módulo Regras *)
  let velocidade = 3                            (* um inteiro guardado no módulo *)
  let avancar posicao = posicao + velocidade    (* dentro do módulo, escreve-se sozinho *)
end                                             (* fim do módulo *)
```

Digitado no modo interativo (o comando `ocaml` sozinho, que responde a cada frase terminada por `;;`), esse módulo recebe a resposta seguinte.

```text
module Regras : sig val velocidade : int val avancar : int -> int end
```

`sig ... end` é a **assinatura** do módulo: a lista dos nomes que ele contém com seu [tipo](/?c=langages&s=ocaml&p=inference-de-types). `val velocidade : int` se lê "um nome `velocidade`, um inteiro"; `int -> int` designa uma função que recebe um inteiro e retorna um.

```text
Regras
 +-- velocidade : int
 +-- avancar : int -> int
```

## Acessar o conteúdo: o ponto

Fora do módulo, um nome se escreve com o módulo na frente, seguido de um ponto.

```ocaml
let passo = Regras.velocidade      (* 3 *)
let chegada = Regras.avancar 10    (* 13 *)
let erro = velocidade              (* recusado: Error: Unbound value velocidade *)
```

`Unbound value velocidade` significa "nenhum valor tem o nome `velocidade` aqui": sem prefixo, o compilador (o programa que verifica e traduz o código) não olha em `Regras`.

| Lugar | Escrita | Resultado |
|---|---|---|
| Dentro do módulo | `velocidade` | Aceito |
| Fora do módulo | `Regras.velocidade` | Aceito |
| Fora do módulo | `velocidade` | `Unbound value velocidade` |

## `open`: escrever os nomes sem prefixo

`open Regras` torna todos os nomes do módulo utilizáveis sem prefixo, **a partir dessa linha**.

```ocaml
open Regras                               (* abre o módulo *)

let chegada = avancar velocidade          (* 6: avancar 3 *)
```

### `open` pode ocultar um nome sem avisar

Um nome já definido no arquivo é **ocultado** (escondido por uma nova definição de mesmo nome) quando o módulo aberto contém esse nome. Não há erro nem aviso com os ajustes padrão.

```ocaml
module Regras = struct
  let velocidade = 3
end

let velocidade = 1                                    (* o nome do arquivo *)
open Regras                                           (* traz outra velocidade *)

let () = print_endline (string_of_int velocidade)     (* exibe 3, e não 1 *)
```

`let () = ...` executa uma ação no primeiro nível do arquivo, como explicado em [`unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative). O princípio é o de um segundo `let velocidade`: a última definição lida vence.

| Ordem das linhas | `velocidade` vale |
|---|---|
| `let velocidade = 1` depois `open Regras` | `3`: o módulo oculta o nome do arquivo |
| `open Regras` depois `let velocidade = 1` | `1`: o `let` oculta o nome do módulo |

A ocultação também atinge os módulos fornecidos com o OCaml. `Float`, o módulo dos [números de ponto flutuante](/?c=donnees&s=representation-des-donnees&p=nombres-flottants), define seu próprio `abs` (valor absoluto: o número sem o sinal).

```ocaml
open Float            (* traz o abs dos números de ponto flutuante *)

let n = abs (-5)      (* recusado: abs agora espera um float, não um int *)
```

Um **aviso** é uma mensagem do compilador que sinaliza um código suspeito sem recusá-lo. O dessa ocultação tem o número 44 e é desativado por padrão. A opção `-w +44` o ativa com o `ocamlc`, o comando que compila um arquivo.

```bash
ocamlc -w +44 -o jogo jogo.ml   # -w +44: ativa o aviso; -o: nome do programa
```

No arquivo do exemplo `velocidade`, a mensagem começa com `Warning 44 [open-shadow-identifier]` e termina com `this open statement shadows the value identifier velocidade (which is later used)`: "este `open` oculta o valor `velocidade`, usado depois". Os outros números são apresentados com os [avisos](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques).

### Limitar o escopo

O **escopo** de um nome é a parte do código em que ele é utilizável. Várias escritas evitam abrir o arquivo inteiro.

```ocaml
let a = Regras.(avancar velocidade)            (* nomes abertos entre os parênteses: 6 *)
let b = let open Regras in avancar velocidade  (* abertos em toda a expressão: 6 *)

module R = Regras                              (* R: um nome curto para o mesmo módulo *)
let c = R.avancar 0                            (* 3 *)
```

| Escrita | Escopo dos nomes abertos | Quando usar |
|---|---|---|
| `Regras.velocidade` | Nenhuma abertura | Por padrão |
| `Regras.( ... )` | Entre os parênteses | Uma fórmula que repete o prefixo |
| `let open Regras in ...` | A expressão depois de `in` | O corpo de uma função |
| `module R = Regras` | Nenhuma abertura: prefixo curto | Um nome de módulo longo |
| `open Regras` | Todo o resto do arquivo | Um módulo projetado para ser aberto |

## Um arquivo é um módulo

Cada arquivo `.ml` forma por si só um módulo, com seu nome com maiúscula: o conteúdo de `regras.ml` é alcançado por `Regras`. Nenhum `struct ... end` é necessário.

O arquivo `regras.ml` contém as definições.

```ocaml
let velocidade = 3                             (* será lido como Regras.velocidade *)
let avancar posicao = posicao + velocidade     (* será lido como Regras.avancar *)
```

O arquivo `jogo.ml`, no mesmo diretório, as usa.

```ocaml
let () = print_endline (string_of_int (Regras.avancar 10))   (* exibe 13 *)
```

Compilam-se juntos a partir de um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). O arquivo do qual se depende vem **primeiro**.

```bash
ocamlc -o jogo regras.ml jogo.ml   # compila os dois arquivos no programa jogo
./jogo                             # executa o programa: exibe 13
```

| Comando | Resultado |
|---|---|
| `ocamlc -o jogo regras.ml jogo.ml` | O programa `jogo` é produzido |
| `ocamlc -o jogo jogo.ml regras.ml` | `Error: Unbound module Regras`: ainda não compilado quando `jogo.ml` é lido |
| `ocaml jogo.ml` | `Error: Unbound module Regras`: esse comando não vai buscar `regras.ml` |

A compilação também escreve arquivos intermediários ao lado do código-fonte (`.cmi` e `.cmo`), que podem ser apagados: serão recriados.

## Módulo, `struct` do C, `import` do Python

A palavra `struct` também existe em C, com outro sentido. Uma [`struct` C](/?c=langages&s=c&p=variables#as-estruturas-struct) descreve a forma de um dado; um módulo OCaml guarda definições.

| | Módulo OCaml | `struct` C |
|---|---|---|
| Contém | Valores, funções, tipos, outros módulos | Campos (as casas de um dado) |
| Acesso | `Regras.velocidade` | `regras.velocidade`, em uma variável desse tipo |
| Escrita sem prefixo | `open` | Nenhum equivalente |

O que se parece com a `struct` do C em OCaml é o [registro](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), um tipo de campos nomeados. Do lado do Python, `open` se aproxima de [`from module import *`](/?c=langages&s=python&p=modules-et-environnements), que também pode substituir nomes sem avisar.

---

## As armadilhas

| Armadilha | O que acontece | Solução |
|---|---|---|
| Escrever um nome do módulo sem prefixo | `Unbound value` | Escrever `Regras.velocidade` |
| Nomear um módulo com minúscula | `Error: Syntax error` | Começar com maiúscula |
| `open` depois de um `let` de mesmo nome | O nome do arquivo é ocultado em silêncio | Usar o prefixo, ou ativar o aviso 44 |
| `open Float` para uma única função | `abs` muda de tipo | `Float.nome`, ou uma abertura local |
| Compilar os arquivos fora de ordem | `Unbound module` | Colocar primeiro o arquivo usado pelos outros |

## Boas práticas

- Escrever o prefixo por padrão: o leitor vê de onde vem cada nome.
- Preferir `Regras.( ... )` ou `let open` a um `open` do arquivo inteiro.
- Guardar juntas as definições de um mesmo assunto, em um módulo nomeado conforme esse assunto.
- Ler a [documentação oficial sobre módulos](https://ocaml.org/manual/moduleexamples.html) para ir mais longe: assinaturas escritas à mão e módulos parametrizados.

## O que reter

| Noção | A reter |
|---|---|
| Módulo | Definições guardadas sob um nome com maiúscula: `module Regras = struct ... end` |
| Acesso | `Regras.velocidade`; `velocidade` sozinho é desconhecido fora do módulo |
| `open` | Nomes sem prefixo, mas possível ocultação silenciosa |
| Abertura local | `Regras.( ... )` e `let open Regras in` |
| Arquivo | `regras.ml` é o módulo `Regras` |
| Assinatura | `sig ... end` lista os nomes e seus tipos |
