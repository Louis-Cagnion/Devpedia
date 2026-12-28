---
order: 12
---

# O DOM e o gerenciamento de eventos

O **DOM** (*Document Object Model*) é a representação em memória de uma página [HTML](/?c=langages-de-balisage&s=html&p=html), na forma de uma árvore de objetos manipuláveis por JavaScript: cada tag se torna um nó dessa árvore, com suas próprias propriedades e métodos.

## Selecionar elementos

```javascript
document.getElementById("titulo");    // um elemento preciso, pelo seu id
document.querySelector(".card");      // o PRIMEIRO elemento correspondente a esse seletor CSS
document.querySelectorAll(".card");   // TODOS os elementos correspondentes (NodeList)
```

> **Nota:** `querySelector`/`querySelectorAll` aceitam qualquer [seletor CSS](/?c=langages-de-balisage&s=css&p=selecteurs): `.classe`, `#id`, `div > p`, `[data-role="botao"]`... é o método mais flexível.

## Modificar um elemento

```javascript
const titulo = document.querySelector("h1");

titulo.textContent = "Novo titulo";   // substitui o texto (escapa automaticamente o HTML)
// insere HTML bruto -> PERIGO se a fonte não for confiável (XSS)
titulo.innerHTML = "<em>Titulo</em>";
titulo.style.color = "red";           // modifica um estilo CSS diretamente
titulo.classList.add("ativo");        // adiciona uma classe CSS
titulo.classList.remove("ativo");
titulo.classList.toggle("ativo");             // adiciona se ausente, remove se presente
titulo.setAttribute("data-id", "42");
```

> **Nota:** `innerHTML` com um dado vindo do usuário é uma falha XSS clássica (veja [A segurança](/?c=langages-de-programmation&s=php&p=securite), mesmo princípio): um atacante poderia injetar código executável nele. `textContent` permanece seguro por padrão, pois sempre trata seu conteúdo como texto puro.

## Criar e inserir um elemento

```javascript
const novoCard = document.createElement("div");
novoCard.textContent = "Novo card";
novoCard.classList.add("card");

// appendChild: adiciona o card no fim dos filhos do elemento "lista"
document.querySelector("#lista").appendChild(novoCard);
```

### `appendChild` move um elemento já colocado

Um nó tem **um único pai**. Passar a `appendChild` um elemento já presente na página portanto não o duplica: ele sai do lugar antigo e vai para o novo. `append` e `prepend` (veja [os HTMLElements](/?c=langages&s=javascript&p=html-elements)) fazem o mesmo.

```html
<ul id="a-fazer"><li id="tarefa">Arrumar</li></ul>  <!-- a tarefa sai daqui -->
<ul id="feito"></ul>                                <!-- lista vazia no início -->
```

```javascript
const tarefa = document.querySelector("#tarefa");  // o elemento já na página
const feito = document.querySelector("#feito");    // seu futuro pai

feito.appendChild(tarefa);   // move a tarefa: "a-fazer" agora está vazia
tarefa.parentElement.id;     // "feito": um único pai, o novo
```

| Necessidade | O que escrever | Resultado |
|---|---|---|
| Mover o elemento | `feito.appendChild(tarefa)` | O mesmo elemento muda de lugar e mantém seus listeners de eventos (veja mais abaixo) |
| Mantê-lo e adicionar uma cópia | `feito.appendChild(tarefa.cloneNode(true))` | Dois elementos; a cópia não tem os listeners colocados por `addEventListener`, e repete o mesmo `id`, a ser mudado |

`cloneNode(true)` fabrica uma cópia do elemento com todo o seu conteúdo.

## Escutar eventos

```javascript
const botao = document.querySelector("#meu-botao");

botao.addEventListener("click", (evento) => {
    console.log("Botao clicado!", evento.target);
});
```

| Evento comum | Disparado quando |
|---|---|
| `click` | O elemento é clicado |
| `submit` | Um formulário é enviado |
| `input` / `change` | O valor de um campo muda |
| `keydown` / `keyup` | Uma tecla do teclado é pressionada/solta |
| `DOMContentLoaded` | O HTML está inteiramente carregado (antes das imagens/estilos) |

## `preventDefault()`: cancelar o comportamento padrão

```javascript
document.querySelector("form").addEventListener("submit", (evento) => {
    evento.preventDefault();   // impede o recarregamento de página do formulário
    console.log("Formulário interceptado pelo JavaScript");
});
```

## Propagação de eventos e delegação

Um evento se propaga do elemento visado para seus pais (*bubbling*), o que permite escutar um evento em um pai comum em vez de em cada filho individualmente:

```javascript
document.querySelector("#lista").addEventListener("click", (evento) => {
    if (evento.target.classList.contains("card")) {
        console.log("Um card foi clicado:", evento.target.textContent);
    }
});
// funciona até mesmo para cards adicionados DINAMICAMENTE após esse addEventListener,
// ao contrário de um addEventListener colocado individualmente em cada card no carregamento
```

Essa técnica, a **delegação de eventos**, evita ter que reanexar um listener a cada novo elemento criado dinamicamente (veja o exemplo de `createElement` acima): um único listener, colocado uma vez em um ancestral estável, é suficiente.

Alternativa mais robusta a `classList.contains()`: `element.closest(seletor)` sobe do elemento clicado até o primeiro ancestral (ele mesmo incluído) que corresponde ao seletor CSS dado, ou retorna `null` se nenhum corresponder. Ela também cobre o clique em um descendente do alvo (ex. um ícone dentro de um botão), enquanto `classList.contains()` só corresponde se o elemento clicado FOR exatamente o alvo.

```javascript
document.querySelector("#lista").addEventListener("click", (evento) => {
    const card = evento.target.closest(".card");
    if (card) {
        console.log("Um card foi clicado:", card.textContent);
    }
});
// closest() corresponde até mesmo a um clique em um filho do card (ex. um ícone interno)
```

Nem todo evento se propaga por bolhas: `toggle` (disparado por um [`<details>`](/?c=langages-de-balisage&s=html&p=semantique-html5#lt-details-gt-lt-summary-gt-um-conteudo-recolhivel-sem-javascript)), além de `focus`, `blur` e `scroll` historicamente, ficam confinados ao elemento em que foram disparados. Para interceptá-los por delegação, é preciso escutar na fase de **captura** (o percurso inverso: do `document` até o elemento visado, antes das bolhas), com um terceiro argumento `true`:

```javascript
document.addEventListener("toggle", (evento) => {
    console.log("Um details mudou de estado:", evento.target.open);
}, true);  // fase de captura obrigatória: "toggle" não borbulha
```

| Fase | Sentido do percurso | Disparada por padrão? |
|---|---|---|
| Captura | Do `document` até o elemento visado | Não: apenas com `true` (ou `{ capture: true }`) como 3º argumento |
| Bolhas (*bubbling*) | Do elemento visado até o `document` | Sim |

## Alterar a URL sem recarregar a página

A API `history` do navegador altera a URL exibida na barra de endereço sem recarregar a página nem disparar nenhuma navegação de rede:

```javascript
const params = new URLSearchParams();
params.set("domaine", "atlas");

history.replaceState(null, "", `${window.location.pathname}?${params}`);
// URL exibida: .../page?domaine=atlas, sem recarregar e sem nova entrada no histórico
```

Os três argumentos são sempre os mesmos: um `state` (dado associado a essa entrada do histórico, recuperável depois via o evento `popstate`; `null` quando não usado aqui), um título (ignorado pela maioria dos navegadores) e a nova URL (que precisa ficar na mesma origem, senão o navegador lança um erro).

| Método | Efeito no histórico | Caso de uso típico |
|---|---|---|
| `history.pushState(...)` | Adiciona uma nova entrada: o botão "Voltar" do navegador retorna a ela | Trocar de "página" em uma [aplicação de página única](/?c=langages-de-programmation&s=javascript&p=ssr-vs-csr#csr-o-servidor-envia-uma-casca-vazia) sem recarregar |
| `history.replaceState(...)` | Substitui a entrada atual: nenhuma entrada nova é criada | Sincronizar a URL com um estado já exibido na tela (um filtro, uma aba ativa), sem poluir o histórico de navegação |

> **Nota:** diferente de `window.location.href = "..."`, nem `pushState` nem `replaceState` recarregam a página: o JavaScript já carregado continua executando, só a URL visível muda.

## Fullscreen e Clipboard: duas APIs disparadas por uma ação do usuário

Duas APIs do navegador, acessíveis em JavaScript, mas que **só podem ser usadas a partir de uma ação explícita do usuário** (um clique, uma tecla): por segurança, o navegador recusa dispará-las a partir de código que executa por conta própria.

```javascript
// Entrar em tela cheia
document.querySelector("#area-video").requestFullscreen();

// Escutar a saída da tela cheia, mesmo se o usuário a deixou
// por um atalho do navegador (Esc) em vez de um botão da página
document.addEventListener("fullscreenchange", () => {
    const emTelaCheia = document.fullscreenElement !== null;
    botaoTelaCheia.textContent = emTelaCheia ? "Sair" : "Tela cheia";
});
```

```javascript
// Copiar texto para a área de transferência (assíncrono, pode falhar: permissão negada)
async function copiar(texto) {
    try {
        await navigator.clipboard.writeText(texto);
        mostrarConfirmacao("Copiado!");
    } catch (erro) {
        mostrarConfirmacao("Não foi possível copiar");
    }
}
```

| API | Disparada por | Ponto notável |
|---|---|---|
| Fullscreen (`requestFullscreen()`/`exitFullscreen()`) | Um clique ou tecla | O evento `fullscreenchange` é necessário porque a tela cheia pode ser deixada por um caminho que o código não disparou ele mesmo (Esc, um atalho do sistema) |
| Clipboard (`navigator.clipboard.writeText()`) | Um clique ou tecla | Sempre assíncrono (uma `Promise`), e pode falhar se o usuário/navegador negar a permissão: sempre envolver em um `try`/`catch` |

> **Boa prática:** sempre escutar `fullscreenchange` para ressincronizar o estado da interface (texto do botão, ícone) com o estado real da tela cheia, em vez de supor que só o botão da própria página pode alterá-lo.

## O que o recarregamento de uma página apaga

O **estado** de uma página é o conjunto de valores que ela guarda em um dado instante: a pontuação de um jogo, a posição dos personagens, um formulário preenchido pela metade. Uma [variável](/?c=fondamentaux&s=bases-de-l-informatique&p=la-variable) vive na **memória da página**: recarregar a página (`F5`) a destrói, e o script recomeça da primeira linha.

```javascript
let pontos = 0;                           // variável: na memória da página
pontos = 42;                              // a partida avança
localStorage.setItem("pontos", pontos);   // cópia escrita no armazenamento do navegador
location.reload();                        // recarrega a página: todo o script recomeça

// Depois do recarregamento, a primeira linha devolveu pontos a 0.
// Para recuperar a partida, a primeira linha precisa reler a cópia:
// let pontos = Number(localStorage.getItem("pontos"));   // 42, ou 0 se nada foi escrito
```

`Number()` converte o texto lido em número. Não confunda esse estado com o **cache** do navegador, que é sua reserva de cópias dos arquivos baixados (um script, uma folha de estilo) para não precisar pedi-los de novo (veja [o servidor local](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement)).

| Onde está o dado | O que ele contém | Depois de um recarregamento |
|---|---|---|
| Memória da página | As variáveis, os elementos modificados pelo script | Perdido |
| Cache do navegador | Cópias de arquivos, não o estado do programa | As cópias permanecem |
| Armazenamento do navegador ou servidor | O que o código escreveu ali de propósito | Conservado |

Para manter um estado, é preciso portanto escrevê-lo em algum lugar que sobreviva: em um servidor, ou no armazenamento do navegador descrito abaixo.

## Armazenamento persistente no navegador: `sessionStorage` e `localStorage`

Dois mecanismos integrados no navegador para conservar um dado de texto (chave/valor) após recarregar a página, sem base de dados nem servidor:

```javascript
sessionStorage.setItem("auditoria-confirmada", "true");
localStorage.setItem("tema", "escuro");

sessionStorage.getItem("auditoria-confirmada");  // "true", ou null se ausente
localStorage.removeItem("tema");
```

| Mecanismo | Alcance | Sobrevive a... |
|---|---|---|
| `sessionStorage` | Uma única aba | Um recarregamento de página (F5) |
| `localStorage` | Todas as abas da mesma origem | O fechamento completo do navegador |

> **Armadilha:** `sessionStorage`/`localStorage` só armazenam cadeias de texto: guardar um objeto exige convertê-lo com `JSON.stringify()` ao escrever e `JSON.parse()` ao ler.

> **Atenção, segurança:** ambos os mecanismos são acessíveis a partir de qualquer script JavaScript da página, incluindo um script injetado por uma falha XSS (ver [O cross-site scripting (XSS) em detalhe](/?c=securite&s=cybersecurite&p=xss-en-detail)): nunca armazenar aí um token de sessão sensível sem avaliar esse risco.

## Gerar um arquivo para download no cliente: `Blob` e `URL.createObjectURL()`

```javascript
const conteudoCsv = "nome;valor\nlinha1;10\nlinha2;20";
const arquivo = new Blob([conteudoCsv], { type: "text/csv;charset=utf-8" });
// URL temporária apontando para esse arquivo em memória
const url = URL.createObjectURL(arquivo);

const link = document.createElement("a");
link.href = url;
link.download = "export.csv";
link.click();  // dispara o download, sem chegar a adicioná-lo ao DOM

URL.revokeObjectURL(url);  // libera a memória uma vez iniciado o download
```

Um `Blob` (*Binary Large OBject*) representa dados brutos (texto, binário) como um arquivo, inteiramente em memória no navegador, sem nenhuma ida e volta ao servidor. `URL.createObjectURL()` atribui a ele uma URL temporária (`blob:...`) utilizável em qualquer lugar onde uma URL de arquivo seja esperada (aqui, o `href` de um link); `URL.revokeObjectURL()` a libera uma vez iniciado o download, para evitar uma fuga de memória.

> **Boa prática:** sempre chamar `URL.revokeObjectURL()` uma vez terminado o seu uso: o navegador nunca libera essa URL temporária por conta própria.

## As armadilhas

| Armadilha | Por que é um problema | O que fazer |
|---|---|---|
| Atribuir um dado do usuário a `innerHTML` | Falha XSS | `textContent` |
| Prender um listener a cada elemento individualmente | Os elementos adicionados dinamicamente depois não têm nenhum | Delegar a um ancestral estável |
| Achar que `appendChild` copia um elemento já colocado | Ele o move: o lugar antigo fica vazio | `cloneNode(true)` para obter uma cópia |
| Supor que só o botão da página muda a tela cheia | Esc ou um atalho também saem dela | Escutar `fullscreenchange` |
| Escutar `toggle` sem a fase de captura | Ele nunca faz bubbling | `true` como 3º argumento |
| Chamar de "cache" o estado de um programa em execução | O cache guarda arquivos, não as variáveis: o estado desaparece no recarregamento | Escrever o estado no armazenamento do navegador ou em um servidor |
| Guardar um token sensível em `sessionStorage`/`localStorage` | Legível por qualquer script (XSS) | Não colocá-lo ali sem medir o risco |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Usar a delegação de eventos (listener em um ancestral estável) | Cobre os elementos adicionados dinamicamente |
| Preferir `replaceState` a `pushState` para sincronizar a URL com um estado já exibido | O histórico de navegação não fica poluído |
| Sempre envolver `clipboard.writeText()` em um `try`/`catch` | A permissão pode ser recusada |
| Sempre chamar `URL.revokeObjectURL()` depois de iniciar um download de `Blob` | A memória é liberada |

## O que reter

| | |
|---|---|
| **Para lembrar** | O DOM representa uma página [HTML](/?c=langages-de-balisage&s=html&p=html) na forma de árvore manipulável. `querySelector`/`addEventListener` selecionam e reagem às interações; um evento se propaga dos filhos para os pais (*bubbling*), salvo algumas exceções (`toggle`, `focus`, `blur`, `scroll`) que exigem a fase de captura. Um elemento tem um único pai: `appendChild` move aquele que já está colocado. As variáveis de uma página se perdem no recarregamento. |
| **Ferramentas utilizáveis** | `querySelector`/`querySelectorAll`, `addEventListener`, `classList`, `appendChild`, `cloneNode`, `preventDefault()`, `history.pushState`/`replaceState`, `requestFullscreen()`/`navigator.clipboard.writeText()`, `sessionStorage`/`localStorage`, `Blob`/`URL.createObjectURL()`. |
