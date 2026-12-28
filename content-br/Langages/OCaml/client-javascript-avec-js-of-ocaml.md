---
order: 12
---

# O cliente compilado para JavaScript (27/12/2026)

O navegador não executa OCaml. A ferramenta [`js_of_ocaml`](https://ocsigen.org/js_of_ocaml/) o traduz para [JavaScript](/?c=langages&s=javascript&p=javascript). Este capítulo compara essa escolha com o JavaScript escrito à mão e depois mostra como usar uma classe CSS como memória.

## Cliente, compilação

O **cliente** é a parte de um programa que é executada no navegador, na máquina do usuário. **Compilar** é traduzir um código-fonte antes de executá-lo.

```text
pagina.ml  --ocamlfind ocamlc-->  pagina.byte  --js_of_ocaml-->  pagina.js  --> navegador
(OCaml)                           (intermediário)               (JavaScript)
```

A instalação está descrita em [tarefas Lwt](/?c=langages&s=ocaml&p=lwt-et-evenements).

## OCaml compilado ou JavaScript à mão?

Aqui está o mesmo erro nas duas linguagens: dar um texto a uma função que espera um número.

```ocaml
let dobrar (n : int) = n * 2       (* n deve ser um inteiro *)
let resultado = dobrar "3"         (* recusado antes de qualquer execução *)
```

O compilador responde `This expression has type string but an expression was expected of type int`, e nenhum arquivo é produzido.

```javascript
function dobrar(n) { return n * 2; }   // nenhum tipo declarado
console.log(dobrar("3"));              // exibe 6: o texto é convertido em silêncio
console.log(dobrar("a"));              // exibe NaN: "não é um número", sem erro
console.log((5).x);                    // exibe undefined: propriedade ausente, sem erro
```

`console.log` escreve no console, o painel de mensagens do navegador. Em JavaScript, esses erros só aparecem quando a linha é executada, na máquina do usuário, ou nem aparecem.

| | JavaScript à mão | OCaml com `js_of_ocaml` |
|---|---|---|
| Etapa de compilação | Nenhuma | Obrigatória a cada modificação |
| Verificação de tipos antes da execução | Nenhuma | Completa |
| Arquivo entregue | O que você escreveu | Produzido, maior |
| Nomes das suas variáveis | Conservados | Em geral perdidos |
| Chamar uma função do navegador | Diretamente | Com uma escrita especial |

### O tamanho

Medição de 27/12/2026 em um programa de uma linha, `let () = print_endline "ola"`:

| Arquivo | Tamanho em bytes (um byte: cerca de uma letra) |
|---|---|
| `console.log(1)` escrito à mão | 15 |
| JavaScript produzido | 28 670 |
| Produzido com `--pretty` (formatação legível) | 63 077 |

O arquivo produzido embute o **motor de execução** (runtime): o código de que todo programa OCaml precisa para funcionar. O custo é, portanto, principalmente fixo, e o arquivo cresce depois com as bibliotecas usadas.

## Falar com o navegador

A página é feita de **elementos** (um texto, um botão, uma imagem), escritos em [HTML](/?c=langages&s=html&p=html). O `js_of_ocaml` os torna acessíveis com uma escrita própria, fornecida pelo `js_of_ocaml-ppx` (uma extensão do compilador).

| Escrita OCaml | Equivalente JavaScript | Sentido |
|---|---|---|
| `caixa##.offsetWidth` | `caixa.offsetWidth` | Ler uma propriedade (um valor do elemento) |
| `caixa##.classList##add c` | `caixa.classList.add(c)` | Chamar um método (uma ação do elemento) |
| `Js.string "infectado"` | `"infectado"` | Converter um texto OCaml em texto JavaScript |
| `Js.to_bool v` | `v` | Converter um booleano (verdadeiro ou falso) JavaScript em `bool` |

As duas linguagens não têm os mesmos textos nem os mesmos booleanos, daí essas conversões.

## Uma classe CSS como memória de estado

Uma **classe** é uma etiqueta colocada em um elemento, que o [CSS](/?c=langages&s=css&p=css) (a linguagem de formatação das páginas) usa para escolher sua aparência. Ela fica no elemento de uma volta do laço para a outra: pode, portanto, guardar um **estado**, por exemplo "este personagem já está infectado".

A página `index.html`:

```html
<style>.infectado { color: green }</style>      <!-- aparência da classe -->
<div id="caixa"><span>a</span></div>            <!-- um elemento caixa, com um filho -->
<script src="pagina.js"></script>               <!-- o programa, depois do elemento -->
```

O programa `pagina.ml`:

```ocaml
open Js_of_ocaml                                   (* dá acesso a Js e Dom_html *)

let caixa = Dom_html.getElementById "caixa"        (* o elemento da página *)
let classe = Js.string "infectado"                 (* o nome da classe *)

let infectar () =
  if Js.to_bool (caixa##.classList##contains classe) then   (* já marcado? *)
    print_endline "já infectado"
  else (
    caixa##.classList##add classe;                 (* coloca a memória e a cor *)
    print_endline "infectado")

let () =
  infectar ();                                     (* primeiro contato *)
  infectar ();                                     (* segundo contato *)
  caixa##.classList##remove classe;                (* cura *)
  infectar ()                                      (* de novo possível *)
```

Compila-se em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

```bash
# ocamlfind encontra as bibliotecas e a extensão ppx
ocamlfind ocamlc -package js_of_ocaml,js_of_ocaml-ppx -linkpkg -o pagina.byte pagina.ml
js_of_ocaml pagina.byte -o pagina.js               # traduz para JavaScript
```

O console exibe `infectado`, `já infectado` e depois `infectado`. Uma classe se lê, se coloca e se retira: nenhuma variável a manter ao lado do elemento.

| | Variável OCaml | Classe CSS |
|---|---|---|
| Ligação com o elemento | Você mesmo mantém | Carregada pelo elemento |
| Efeito visível | Nenhum | A aparência muda na hora |
| Desaparece ao recarregar a página | Sim | Sim |

A [lista dos filhos](/?c=langages&s=javascript&p=html-elements) de um elemento e suas [medidas](/?c=langages&s=javascript&p=html-elements) (`offsetLeft`, `offsetTop`: sua posição na página) são lidas da mesma forma.

## A versão Eliom: `Html.Manip`

O [Eliom](https://ocsigen.org/eliom/) é um framework (uma base pronta de aplicação web) que escreve o servidor (o programa que envia as páginas) e o cliente em OCaml. Suas funções recebem diretamente texto OCaml, sem conversão.

```ocaml
open%client Eliom.Content                      (* %client: para o navegador *)

let%client infectar (personagem : Html_types.div Html.elt) =   (* um elemento div *)
  if not (Html.Manip.Class.contain personagem "infectado") then  (* contain retorna bool *)
    Html.Manip.Class.add personagem "infectado"

let%client curar (personagem : Html_types.div Html.elt) =
  Html.Manip.Class.remove personagem "infectado"  (* retira a marca *)

let%client contar (zona : Html_types.div Html.elt) =
  let filhos : Html_types.div Html.elt list =
    Html.Manip.children zona in                 (* os elementos contidos na zona *)
  List.length                                   (* quantos estão infectados *)
    (List.filter (fun e -> Html.Manip.Class.contain e "infectado") filhos)
```

Esse código vai em um arquivo `.eliom`. Um `div` é um bloco da página. A escrita dos tipos é detalhada com os [tipos de elementos](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques); `List.filter`, com as [funções de ordem superior](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

| Função | Efeito |
|---|---|
| `Html.Manip.Class.contain e c` | `true` se o elemento tem a classe |
| `Html.Manip.Class.add e c` | Coloca a classe, sem duplicar |
| `Html.Manip.Class.remove e c` | Retira-a, sem erro se estiver ausente |
| `Html.Manip.children e` | A lista dos elementos filhos |

O `Html.Manip` age sobre um elemento específico da página, criado com `Html.D`. Com `Html.F` (um elemento descrito sem identidade própria), ele falha na execução com a mensagem `Cannot call ... on an element with functional semantics`.

---

## As armadilhas

| Armadilha | O que acontece | Solução |
|---|---|---|
| Achar que o JavaScript é verificado | Um erro espera a execução | Testar cada caminho, ou tipar com OCaml |
| Esquecer de recompilar | A página executa o código antigo | Recompilar após cada modificação |
| Texto OCaml passado a um método JavaScript | Erro de tipo | `Js.string` |
| Esquecer `js_of_ocaml-ppx` | A compilação recusa `##.` | Acrescentá-lo ao `-package` |
| `Html.Manip` em um elemento `Html.F` | Erro na execução | Criar o elemento com `Html.D` |

## Boas práticas

- Escrever em OCaml um programa cujos erros de tipo custariam caro; um pequeno script de algumas linhas continua mais simples em JavaScript.
- Não modificar o arquivo `.js` produzido: ele é reescrito na compilação seguinte.
- Guardar em uma classe um estado próprio de um elemento quando ele também muda sua aparência.
- Definir o nome de uma classe uma única vez, em um valor.

## O que reter

| Noção | A reter |
|---|---|
| `js_of_ocaml` | Traduz OCaml para JavaScript |
| Vantagem | Os tipos são verificados antes da execução |
| Preço | Uma compilação, um arquivo maior, nomes ilegíveis |
| `##.` e `##` | Propriedade e método de um objeto JavaScript |
| Classe CSS | Memória de estado carregada pelo elemento |
