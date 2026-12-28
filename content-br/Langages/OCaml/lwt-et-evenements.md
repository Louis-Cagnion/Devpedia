---
order: 9
---

# As tarefas Lwt e os eventos do navegador

Dez personagens avançam na tela enquanto o jogador pega um com o mouse. Um programa OCaml, porém, só escreve uma linha de cada vez: o **Lwt** lhe permite conduzir várias atividades dividindo-as em pequenos passos. Este capítulo mostra como iniciá-las, pausá-las e esperar um gesto do jogador.

## O cenário: OCaml no navegador

O **navegador** é o programa que exibe as páginas web (Firefox, Chrome). Ele não executa OCaml, mas outra linguagem, o [JavaScript](/?c=langages&s=javascript&p=javascript). A ferramenta [`js_of_ocaml`](https://ocsigen.org/js_of_ocaml/) traduz, portanto, o programa OCaml para JavaScript.

| Nome | Papel |
|---|---|
| **Biblioteca** | Código já escrito por outros, que o programa usa |
| [`Lwt`](https://ocsigen.org/lwt/) | Biblioteca das tarefas |
| `js_of_ocaml` | Tradutor de OCaml para JavaScript |
| `js_of_ocaml-lwt` | As funções Lwt próprias do navegador: pausas e eventos |
| [`opam`](https://opam.ocaml.org) | A ferramenta que instala as bibliotecas OCaml |

Os comandos seguintes são digitados em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), no diretório que contém o arquivo `pagina.ml`.

```bash
opam install lwt js_of_ocaml js_of_ocaml-lwt   # instala as três bibliotecas
# traduz pagina.ml em um arquivo intermediário, pagina.byte
ocamlfind ocamlc -package js_of_ocaml-lwt -linkpkg -o pagina.byte pagina.ml
js_of_ocaml pagina.byte -o pagina.js           # traduz esse arquivo para JavaScript
```

`ocamlfind` encontra as bibliotecas nomeadas depois de `-package`, e `-linkpkg` as junta ao resultado. A página web, escrita em [HTML](/?c=langages&s=html&p=html), carrega depois `pagina.js`. Ela é feita de **elementos**: um texto, um botão, uma imagem.

```html
<div id="caixa">Pegue-me</div>       <!-- um elemento da página, chamado caixa -->
<script src="pagina.js"></script>    <!-- carrega o programa, depois do elemento -->
```

No navegador, `print_endline` escreve no **console**, um painel das ferramentas de desenvolvimento (tecla `F12`) reservado às mensagens do programa.

## Um único fio para todas as tarefas

Um **fio de execução** ([thread](/?c=langages&s=c&p=threads) em inglês) é uma sequência de instruções executadas uma depois da outra. Uma página web só tem um, como explicado em [JavaScript](/?c=langages&s=javascript&p=asynchrone).

Uma **tarefa** Lwt é uma atividade gerenciada pela biblioteca, e não pelo sistema (o software que faz a máquina funcionar). Lwt significa *light-weight threads*, "threads leves": uma tarefa custa pouco para criar, sejam dez ou dez mil. Todas compartilham o mesmo fio.

| | Thread do sistema | Tarefa Lwt |
|---|---|---|
| Quem escolhe quando trocar | O sistema, a qualquer momento | A tarefa, quando entra em pausa |
| Execução no mesmo instante | Possível | Nunca em uma página |

É como um cozinheiro sozinho diante de várias panelas: ele mexe uma e, enquanto ela cozinha, passa para a seguinte.

```text
fio único: [A: passo 1][B: passo 1]   livre   [A: passo 2][B: passo 2]   livre
                       ↑                     ↑
              A e depois B entram em pausa: o fio é devolvido
```

## Iniciar uma tarefa e pausá-la

```ocaml
open Js_of_ocaml_lwt                   (* dá acesso a Lwt_js *)
open Lwt.Syntax                        (* ativa a escrita let* *)

let rec andar nome passo =             (* rec: a função chama a si mesma *)
  if passo > 3 then Lwt.return ()      (* fim: uma tarefa já terminada *)
  else (
    print_endline (nome ^ ": passo " ^ string_of_int passo);   (* ^ junta dois textos *)
    let* () = Lwt_js.sleep 0.2 in      (* pausa de 0,2 segundo *)
    andar nome (passo + 1))            (* a continuação, depois da pausa *)

let () =
  Lwt.async (fun () -> andar "A" 1);   (* inicia A sem esperar o fim *)
  Lwt.async (fun () -> andar "B" 1);   (* inicia B em seguida *)
  print_endline "as duas foram iniciadas"
```

`fun () -> ...` é uma função sem nome, que [`Lwt.async`](https://ocsigen.org/lwt/latest/api/Lwt) se encarrega de chamar. `let rec` introduz a [recursão](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur), que aqui substitui o laço. Esse programa exibe:

```text
A: passo 1
B: passo 1
as duas foram iniciadas
A: passo 2
B: passo 2
A: passo 3
B: passo 3
```

`A` avança até sua primeira pausa, depois `Lwt.async` devolve o controle à linha seguinte, que inicia `B`. As duas caminhadas parecem simultâneas, embora alternem passos muito curtos separados por pausas.

### `unit` e `unit Lwt.t`

[`()`, do tipo `unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative), é o valor "nada de útil". `unit Lwt.t` é uma tarefa que **produzirá** `()` mais tarde. A diferença é a que há entre um prato e a senha que permitirá retirá-lo.

| Escrita | Tipo | Sentido |
|---|---|---|
| `()` | `unit` | O valor, imediatamente |
| `Lwt.return ()` | `unit Lwt.t` | Uma tarefa já terminada |
| `Lwt_js.sleep 0.2` | `unit Lwt.t` | Uma tarefa terminada em 0,2 segundo |

`let* x = tarefa in resto` espera o fim de `tarefa`, guarda seu resultado em `x` e depois executa `resto`. O `resto` também deve ser uma tarefa.

```ocaml
let pausa () =
  let* () = Lwt_js.sleep 0.2 in   (* espera o fim da pausa *)
  print_endline "pronto"          (* recusado: isto é um unit, não uma tarefa *)
```

O compilador (o programa que verifica e traduz o código) responde `This expression has type unit but an expression was expected of type 'a Lwt.t`. É preciso acrescentar `; Lwt.return ()` à última linha. Aqui, `'a` significa "qualquer [tipo](/?c=langages&s=ocaml&p=inference-de-types)".

| Construção | Regra |
|---|---|
| `a; b` | Executa `a` (um `unit`) e depois `b`; o conjunto tem o tipo de `b` |
| `if c then x else y` | `x` e `y` têm o mesmo tipo: duas tarefas, ou dois valores |
| `if c then x` sem `else` | Vale `else ()`: `x` deve ser um `unit` |
| `let* () = tarefa in resto` | `resto` é uma tarefa |

## Armadilha: a tarefa que nunca devolve o controle

O Lwt nunca interrompe uma tarefa: ela mantém o fio até uma espera de verdade. Aqui está a caminhada sem pausa.

```ocaml
let rec andar () =
  print_endline "um passo";   (* nenhuma espera entre duas voltas *)
  andar ()                    (* recomeça na hora, sem fim *)
```

O laço não para: as outras tarefas nunca são criadas ou retomadas, e o navegador não consegue mais desenhar a página. Ela parece travada.

| Escrita | O controle é devolvido? |
|---|---|
| `let* () = Lwt_js.sleep 0.2 in` | Sim, por 0,2 segundo |
| `let* () = Lwt.return () in` | Não: a tarefa já terminou, a continuação segue na hora |
| `Lwt_js.sleep 0.2;` sem `let*` | Não: a pausa é criada, mas ninguém a espera |

A última escrita compila, com o aviso `Warning 10 [non-unit-statement]: this expression should have type unit`: não o ignore.

## Parar uma tarefa

Um laço recursivo para quando um dos seus ramos não se chama de novo e retorna `Lwt.return ()`, como `andar` depois do terceiro passo. [`Lwt.cancel`](https://ocsigen.org/lwt/latest/api/Lwt) o para de fora.

```ocaml
let rec contar n =
  print_endline ("volta " ^ string_of_int n);
  let* () = Lwt_js.sleep 0.2 in      (* ponto em que a parada pode agir *)
  contar (n + 1)                     (* nenhum ramo de fim *)

let () =
  let tarefa = contar 1 in           (* inicia o contador e guarda a tarefa *)
  Lwt.async (fun () ->
    let* () = Lwt_js.sleep 0.5 in    (* deixa passar 0,5 segundo *)
    Lwt.cancel tarefa;               (* cancela a tarefa *)
    print_endline "contador parado";
    Lwt.return ())
```

O resultado é `volta 1`, `volta 2`, `volta 3` e depois `contador parado`. A documentação do Lwt aconselha evitar `Lwt.cancel` quando uma condição de parada dentro da tarefa basta.

## Esperar um evento: `Lwt_js_events`

Um **evento** é um fato que o navegador sinaliza: botão do mouse pressionado (`mousedown`), solto (`mouseup`), mouse movido (`mousemove`). Seu funcionamento é detalhado em [JavaScript](/?c=langages&s=javascript&p=dom-et-evenements). O [módulo](/?c=langages&s=ocaml&p=modules) [`Lwt_js_events`](https://ocsigen.org/js_of_ocaml/latest/api/js_of_ocaml-lwt/Js_of_ocaml_lwt/Lwt_js_events) os transforma em tarefas.

| Função | O que ela faz | Para sozinha? |
|---|---|---|
| `mousedown elemento` | Espera o próximo clique pressionado | Sim, depois de um evento |
| `mouseup elemento` | Espera o próximo soltar | Sim, depois de um evento |
| `mousemoves elemento f` | Chama `f` a cada movimento | Não, nunca |

O `s` final muda tudo: sem ele, uma única espera; com ele, um laço. Enquanto `f` é executada, `mousemoves` ignora os novos movimentos.

### Acompanhar um arrasto

Um **arrasto** consiste em pressionar, mover o mouse e soltar. Uma **flag** (uma casa verdadeira ou falsa) guarda se o botão está pressionado. Ela fica em uma [referência](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures): `:=` a modifica, `!` a lê.

```ocaml
open Js_of_ocaml                       (* dá acesso a Dom_html, os objetos da página *)
open Js_of_ocaml_lwt                   (* dá acesso a Lwt_js_events *)
open Lwt.Syntax

let pressionado = ref false            (* a flag: botão solto no início *)

let rec acompanhar_cliques elemento =
  let* _ = Lwt_js_events.mousedown elemento in           (* _: evento ignorado *)
  pressionado := true;                                   (* levanta a flag *)
  let* _ = Lwt_js_events.mouseup Dom_html.document in    (* na página inteira *)
  pressionado := false;                                  (* abaixa a flag *)
  acompanhar_cliques elemento                            (* espera o próximo clique *)

let instalar elemento =
  Lwt.async (fun () -> acompanhar_cliques elemento);
  Lwt.async (fun () ->                                   (* um único laço *)
    Lwt_js_events.mousemoves Dom_html.document (fun _evento _laco ->
      if !pressionado then print_endline "arrastando";   (* age se o botão está pressionado *)
      Lwt.return ()))                                    (* a função retorna uma tarefa *)

let () = instalar (Dom_html.getElementById "caixa")      (* o elemento da página *)
```

`_evento` e `_laco` são os dois valores que `mousemoves` fornece à função: a descrição do evento e o próprio laço. O sublinhado inicial indica que não são usados.

`Dom_html.document` designa a página inteira. O mouse pode sair do elemento durante o arrasto: um soltar fora dele nunca chegaria à sua escuta, a flag ficaria levantada e o elemento ficaria grudado no mouse.

### Evento ou temporizador?

| Necessidade | Espera | Exemplo |
|---|---|---|
| Um gesto do jogador, em um momento imprevisível | Um evento | Pressionar, soltar |
| Um trabalho em intervalo regular, sem o jogador | `Lwt_js.sleep` | Caminhada dos personagens |

Um elemento retirado da página não recebe mais gestos: a tarefa que espera seu evento fica suspensa para sempre. Ela não consome nada, e só `Lwt.cancel` a para de fora.

### A alternativa: a função de callback

Também se pode confiar ao navegador uma função que ele chamará a cada evento (um *callback*), registrada uma única vez.

```ocaml
let registrar elemento =
  ignore                                        (* descarta o identificador retornado *)
    (Dom_html.addEventListener
       elemento                                 (* o elemento escutado *)
       Dom_html.Event.mousedown                 (* o tipo de evento *)
       (Dom_html.handler (fun _ ->              (* a função de callback *)
          pressionado := true;
          Js._true))                            (* mantém o comportamento habitual *)
       Js._false)                               (* escuta comum, sem "captura" *)
```

A [captura](/?c=langages&s=javascript&p=dom-et-evenements) é outra fase de escuta, inútil aqui.

| | Sequência de `let*` | Função de callback |
|---|---|---|
| "Em que ponto estamos?" | A linha em espera | Uma variável a manter atualizada |
| Pressionar e depois soltar | Uma única função, na ordem | Várias funções |
| Depois de cada gesto | Reiniciar por recursão | Nada a reiniciar |

## Armadilha: empilhar as escutas

Cada espera registra seu próprio **listener** (uma função que o navegador avisa) no alvo. `mousedown` remove o seu quando o evento chega. Mas duas esperas em andamento reagem ambas ao mesmo clique.

```ocaml
let rec defeituoso elemento =
  let* _ = Lwt_js_events.mousedown elemento in
  Lwt.async (fun () ->                  (* um novo laço a CADA clique *)
    Lwt_js_events.mousemoves elemento (fun _ _ ->
      if !pressionado then print_endline "arrastando";   (* silencioso, mas vivo *)
      Lwt.return ()));
  defeituoso elemento
```

Depois de três cliques, três laços escutam os movimentos. O `if` apenas os torna mudos, sem pará-los.

| Cliques | Versão `defeituoso` | Versão `instalar` |
|---|---|---|
| 1 | 1 laço | 1 laço |
| 3 | 3 laços | 1 laço |
| 100 | 100 laços | 1 laço |

## Um ajuste compartilhado por várias tarefas

Uma referência definida no nível do arquivo é comum a todas as tarefas. Quem a modifica muda a velocidade da sua evolução.

```ocaml
let velocidade = ref 1.0            (* ajuste comum, um número de ponto flutuante *)

let rec acelerar n =
  if n > 3 then Lwt.return ()       (* três voltas e depois fim *)
  else (
    velocidade := !velocidade +. 0.1;   (* +.: soma de números de ponto flutuante *)
    let* () = Lwt_js.sleep 0.1 in
    acelerar (n + 1))
```

| Quem executa `acelerar 1` | Valor final de `velocidade` |
|---|---|
| Uma única tarefa dedicada | 1,3 |
| Dois personagens | 1,6 |
| Dez personagens | 4,0 |

Para um ritmo independente do número de personagens, confie o ajuste a uma única tarefa.

Do mesmo modo, verificar uma condição em um laço com uma pausa minúscula a testa um número enorme de vezes para um único resultado útil. Para contar uma duração, inicie a tarefa no próprio lugar em que o estado muda.

```ocaml
let congelar () =
  print_endline "congelado";        (* a mudança de estado ocorre aqui *)
  Lwt.async (fun () ->
    let* () = Lwt_js.sleep 10.0 in  (* a duração parte dessa mudança *)
    print_endline "descongelado";
    Lwt.return ())
```

| Método | Precisão | Custo |
|---|---|---|
| Tarefa iniciada na mudança | A duração pedida | Uma única espera |
| Verificação a cada N segundos | Até N segundos de atraso | Um teste por volta |

---

## As armadilhas

| Armadilha | O que acontece | Solução |
|---|---|---|
| Laço sem espera | A página trava | `let* () = Lwt_js.sleep ... in` a cada volta |
| `Lwt_js.sleep` sem `let*` | Nenhuma pausa | Tratar o aviso 10 |
| Terminar uma tarefa com um `unit` | Erro de tipo | Terminar com `Lwt.return ()` |
| `mouseup` escutado no elemento | Soltar perdido fora dele | Escutar `Dom_html.document` |
| `mousemoves` reiniciado a cada clique | Os laços se empilham | Iniciá-lo uma vez por elemento |
| Ajuste comum modificado por cada tarefa | Evolui tanto mais rápido | Confiá-lo a uma única tarefa |

## Boas práticas

- Prever para cada laço recursivo uma espera e, se deve terminar, um ramo de parada.
- Esperar um evento para um gesto, e o tempo para um trabalho regular.
- Instalar os laços de escuta em um único lugar, executado uma vez por elemento.
- Ler os avisos do compilador antes de testar na página.

## O que reter

| Noção | A reter |
|---|---|
| Tarefa Lwt | Atividade leve; todas compartilham o único fio da página |
| `unit Lwt.t` | Uma tarefa que produzirá `()` mais tarde |
| `let*` | Espera uma tarefa e executa a continuação |
| `Lwt.async` | Inicia uma tarefa sem esperar o fim |
| `Lwt_js.sleep` | Pausa só essa tarefa e devolve o controle |
| `mousedown`, `mouseup` | Esperam um evento, uma vez |
| `mousemoves` | Laço sem fim: iniciar uma única vez |
