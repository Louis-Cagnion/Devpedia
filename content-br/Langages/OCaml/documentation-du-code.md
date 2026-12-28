---
order: 10
---

# Documentar o código

Seis meses depois, o que `distancia` retorna: pixels, metros? Um **comentário de documentação** diz isso logo acima da função, e uma ferramenta o transforma em páginas web. Este capítulo mostra como escrevê-lo e onde colocá-lo para que não se perca.

## Dois tipos de comentários

Um **comentário** é um texto que o compilador (o programa que verifica e traduz o código) ignora. Em OCaml, um único caractere os distingue.

| Escrita | Nome | Incluído na documentação | Serve para |
|---|---|---|---|
| `(* ... *)` | Comentário comum | Não | Explicar um trecho do código |
| `(** ... *)` | Comentário de documentação | Sim | Dizer o que uma definição faz a quem a usa |

Uma **definição** dá um nome a um valor ou a uma função com [`let`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative).

## Escrever um comentário de documentação

Crie um arquivo `geo.ml`. A primeira frase serve de **resumo**: ela aparece sozinha na lista de todos os valores.

```ocaml
(** Ferramentas de geometria para o jogo. *)

(** Distância entre dois pontos. Os pontos são pares.
    @param a o primeiro ponto, [(x, y)] em pixels
    @param b o segundo ponto, mesma forma
    @return a distância em pixels *)
let distancia (xa, ya) (xb, yb) = hypot (xb -. xa) (yb -. ya)  (* hypot: o comprimento *)

(** Raio de um personagem, em pixels. *)
let raio = 25.                                                 (* um número de ponto flutuante *)

(** Raiz quadrada de um inteiro.
    @raise Invalid_argument se [n] for negativo *)
let raiz n =
  if n < 0 then invalid_arg "raiz"         (* sinaliza um argumento sem sentido *)
  else sqrt (float n)                      (* sqrt: raiz quadrada *)
```

O primeiro comentário, seguido de uma linha vazia, descreve o [módulo](/?c=langages&s=ocaml&p=modules) `Geo`, isto é, o arquivo inteiro. `invalid_arg` lança uma [exceção](/?c=langages&s=ocaml&p=exceptions); os operadores com ponto (`-.`) são os dos [floats](/?c=langages&s=ocaml&p=inference-de-types).

As palavras que começam com `@` são **tags**: elas guardam uma informação específica.

| Tag ou marca | Conteúdo |
|---|---|
| `@param nome` | O que contém um parâmetro (um dado recebido): forma, unidade |
| `@return` | O valor retornado |
| `@raise Nome` | Uma exceção que a função pode lançar, e quando |
| `@since 1.0` | A versão do programa que trouxe a definição |
| `@see <https://ocaml.org> o site` | Uma remissão a uma página |
| `[x + 1]` | Código, exibido como tal |
| `{b importante}` | Texto em negrito |

## Onde colocar o comentário

A regra: **logo acima** da definição, sem linha vazia.

| Posição do `(** ... *)` | O que o `ocamldoc` produz |
|---|---|
| Colado acima de um `let` | A descrição dessa definição |
| Separado do `let` por uma linha vazia | Um texto isolado na página: a definição fica sem descrição |
| Colado sobre a primeiríssima definição do arquivo | A descrição do módulo: a definição fica sem descrição |
| Acima de `let () = ...` | Nada: essa linha não define nenhum nome |

`let () = ...` executa uma ação sem nomear resultado: comente-a com `(* ... *)`.

O terceiro caso é o que mais surpreende. Aqui está a solução: um comentário de cabeçalho e depois uma linha vazia.

```ocaml
(** Ajustes do jogo. *)

(** Velocidade, em pixels por passo. *)
let velocidade = 3                   (* sem o comentário de cabeçalho, a ficha ficaria vazia *)
```

## Gerar as páginas: `ocamldoc`

O [`ocamldoc`](https://ocaml.org/manual/ocamldoc.html) é instalado com o OCaml. Os comandos são digitados em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), no diretório de `geo.ml`.

```bash
mkdir doc                       # cria o diretório que receberá as páginas
ocamldoc -html -d doc geo.ml    # -html: páginas web; -d: o diretório de saída
```

Abra em seguida `doc/index.html` em um navegador (o programa que exibe as páginas web). A página do módulo `Geo` mostra para `distancia`:

```text
val distancia : float * float -> float * float -> float
    Distância entre dois pontos. Os pontos são pares.
    Returns a distância em pixels
```

A primeira linha é o [tipo](/?c=langages&s=ocaml&p=inference-de-types), que a ferramenta deduz sozinha: não é preciso repeti-lo no comentário.

**Os `@param` de uma função não aparecem** nessa página: o `ocamldoc` os aceita sem exibi-los. Uma informação indispensável ao leitor vai, portanto, também no texto principal.

| Situação | Comportamento |
|---|---|
| O arquivo contém um erro de tipo | Nenhuma página: o `ocamldoc` verifica o código antes |
| O arquivo usa uma biblioteca (código escrito por outros) | `Error: Unbound module` |
| O mesmo arquivo com `ocamlfind ocamldoc -package lwt ...` | As páginas são geradas (`lwt`: a biblioteca a nomear) |
| Opção `-man` no lugar de `-html` | Páginas legíveis em um terminal |

`ocamlfind` encontra as bibliotecas instaladas. O outro gerador oficial, o [`odoc`](https://ocaml.github.io/odoc/), lê os mesmos comentários `(** ... *)`.

## Achar um comentário perdido

O compilador pode sinalizar um comentário de documentação que não sabe vincular a nada, com o **aviso** 50 (uma mensagem que não bloqueia a compilação), desativado por padrão.

```ocaml
let x = 1 (** um *) + 2    (* comentário no meio de um cálculo *)
```

```bash
ocamlc -w +50 -c geo.ml    # -w +50: ativa o aviso; -c: sem criar programa
```

A mensagem é `Warning 50 [unexpected-docstring]: unattached documentation comment (ignored)`. Ele não sinaliza a linha vazia entre um comentário e seu `let`: esse caso se vê na página gerada.

---

## As armadilhas

| Armadilha | O que acontece | Solução |
|---|---|---|
| `(*` em vez de `(**` | Ausente da documentação | Duas estrelas na abertura |
| Linha vazia antes do `let` | A definição fica sem descrição | Colar o comentário |
| Sem comentário de cabeçalho | A ficha da primeira definição vai para o módulo | Descrever o módulo e depois uma linha vazia |
| Dizer tudo em `@param` | O `ocamldoc` não o exibe | Colocar o essencial no texto |
| Comentário em `let () = ...` | Ele não aparece | `(* ... *)` |

## Boas práticas

- Uma primeira frase curta, legível sozinha.
- Dizer a unidade e a forma dos dados: pixels, segundos, par `(x, y)`.
- Sinalizar cada exceção com `@raise`.
- Abrir a página gerada para verificar que cada definição tem sua descrição.

## O que reter

| Noção | A reter |
|---|---|
| `(** ... *)` | Comentário de documentação, colado acima da definição |
| Resumo | A primeira frase |
| Tags | `@param`, `@return`, `@raise` |
| `ocamldoc -html -d doc arquivo.ml` | Gera as páginas web |
| `-w +50` | Sinaliza certos comentários perdidos |
