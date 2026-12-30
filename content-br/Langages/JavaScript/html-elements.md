---
order: 11
---

# Os HTMLElements

Um `HTMLElement` é a representação em JavaScript de uma tag [HTML](/?c=langages-de-balisage&s=html&p=html) no DOM. Cada tag (`<div>`, `<p>`, `<a>`...) se torna um objeto `HTMLElement` acessível e manipulável em JavaScript.

```javascript
const div = document.querySelector('div');
// div agora é um objeto HTMLElement
```

## Criar e inserir elementos

| Método | Efeito |
|---|---|
| `document.createElement(tag)` | Cria um novo elemento, sem inseri-lo na página |
| `parent.append(...)` | Insere um ou mais elementos (ou textos) no **final** do conteúdo do pai |
| `parent.prepend(...)` | Insere um ou mais elementos (ou textos) no **início** do conteúdo do pai |
| `element.insertAdjacentHTML(posicao, html)` | Insere HTML bruto em uma posição precisa, sem sobrescrever o conteúdo existente |
| `element.remove()` | Remove o elemento do DOM |
| `element.replaceWith(...)` | Substitui o elemento por um ou mais outros |

```javascript
const p = document.createElement('p');
document.body.append(p);
document.body.append('texto puro', p, outroElemento);

parent.prepend(p);

element.insertAdjacentHTML('beforebegin', "<p>antes do elemento</p>");
element.insertAdjacentHTML('afterbegin',  "<p>no início do conteúdo</p>");
element.insertAdjacentHTML('beforeend',   "<p>no final do conteúdo</p>");
element.insertAdjacentHTML('afterend',    "<p>depois do elemento</p>");

p.remove();
p.replaceWith(outroElemento);
```

> **Cuidado (segurança):** assim como `innerHTML` (veja mais abaixo), `insertAdjacentHTML` interpreta seu argumento como HTML: inserir um dado vindo do usuário sem tê-lo escapado abre uma falha XSS (veja [A segurança](/?c=langages-de-programmation&s=php&p=securite), mesmo princípio).
>
> **Boa prática:** nunca passar um dado do usuário não escapado para `insertAdjacentHTML`/`innerHTML`; usar `createElement` + `textContent` quando o conteúdo vem do usuário.

## Acessar os elementos existentes

| Método | Retorna |
|---|---|
| `document.querySelector(seletor)` | O primeiro elemento correspondente ao seletor [CSS](/?c=langages-de-balisage&s=css&p=css), ou `null` |
| `document.querySelectorAll(seletor)` | Todos os elementos correspondentes, na forma de uma `NodeList` (congelada) |
| `document.getElementById(id)` | O elemento com esse id (alternativa mais antiga, menos flexível) |
| `document.getElementsByClassName(classe)` | Os elementos com essa classe, na forma de uma `HTMLCollection` (**viva**) |
| `document.getElementsByTagName(tag)` | Os elementos desse tipo de tag, na forma de uma `HTMLCollection` (**viva**) |

```javascript
const titulo = document.querySelector('h1');
const link = document.querySelector('#meu-id a');

const paragrafos = document.querySelectorAll('p');
paragrafos.forEach(p => console.log(p.textContent));
```

> **Cuidado:** uma `HTMLCollection` (retornada por `getElementsByClassName`/`getElementsByTagName`) é **viva**: ela se atualiza automaticamente se o DOM mudar, ao contrário da `NodeList` retornada por `querySelectorAll` (congelada no momento da chamada). Modificar o DOM (adicionar/remover elementos correspondentes) **enquanto** se percorre uma coleção viva pode, portanto, saltar ou repassar por elementos de forma inesperada.
>
> **Boa prática:** preferir `querySelectorAll` sempre que houver previsão de modificar a página durante o percurso da coleção.

## Os atributos

| Método | Efeito |
|---|---|
| `element.setAttribute(nome, valor)` | Adiciona ou modifica um atributo |
| `element.getAttribute(nome)` | Retorna o valor de um atributo, ou `null` se ele não existir |
| `element.removeAttribute(nome)` | Remove um atributo |
| `element.hasAttribute(nome)` | Testa a existência de um atributo (`true`/`false`) |

```javascript
element.setAttribute('class', 'minha-classe');
element.setAttribute('href', 'https://example.com');

element.getAttribute('class');    // 'minha-classe'
element.hasAttribute('class');    // true

element.removeAttribute('class');
```

## As classes CSS

**`classList`** é um objeto dedicado à gestão das classes CSS de um elemento, mais confiável que `className` para manipular as classes individualmente.

```javascript
element.classList.add('nova-classe');           // adiciona
element.classList.remove('classe-antiga');      // remove
element.classList.toggle('active');             // adiciona se ausente, remove se presente
element.classList.contains('minha-classe');     // true ou false
element.classList.replace('antiga', 'nova');    // substitui
```

**`className`** dá acesso a todas as classes na forma de string. Usar com cautela: atribuir a ele substitui **todas** as classes existentes.
```javascript
element.className;               // 'classe1 classe2'
element.className = 'nova';      // ⚠️ substitui tudo
```

## O conteúdo

| Propriedade | Conteúdo | Atribuição |
|---|---|---|
| `textContent` | O texto do elemento, tags filhas ignoradas | Substitui tudo por texto puro; qualquer tag HTML fornecida é escapada, nunca interpretada |
| `innerHTML` | O HTML interno do elemento, na forma de string | Substitui tudo **e interpreta** as tags HTML fornecidas |

```javascript
element.textContent;               // 'Meu texto'
element.textContent = 'Novo';      // substitui todo o conteúdo por texto

element.innerHTML;                          // '<strong>Meu texto</strong>'
element.innerHTML = '<em>Novo</em>';        // substitui tudo, interpreta o HTML
```

> **Cuidado (segurança):** atribuir a `innerHTML` um dado vindo do usuário (não confiável) é uma falha XSS clássica: o conteúdo é interpretado como HTML/JavaScript executável de verdade, não como texto.
>
> **Boa prática:** preferir `textContent` a `innerHTML` sempre que o conteúdo esperado for texto puro; ele continua seguro por padrão, já que nunca interpreta seu conteúdo.

## O estilo

`style` dá acesso aos estilos inline do elemento. As propriedades CSS se escrevem em **camelCase** (sem hífen):

```javascript
element.style.color = 'red';
element.style.backgroundColor = 'blue';         // background-color em CSS
element.style.fontSize = '1.2rem';              // font-size em CSS
element.style.borderLeft = '2px solid grey';    // border-left em CSS
```

## Navegar no DOM

A partir de um elemento, é possível acessar seus vizinhos e sua hierarquia:

| Propriedade | Retorna |
|---|---|
| `parentElement` | O elemento pai direto |
| `children` | Os elementos filhos diretos (não os nós de texto), na forma de `HTMLCollection` |
| `firstElementChild` / `lastElementChild` | O primeiro / último elemento filho |
| `nextElementSibling` / `previousElementSibling` | O irmão seguinte / anterior |

```javascript
element.parentElement;

element.children;         // [div, p, span...]
element.children[0];      // primeiro filho

element.firstElementChild;
element.nextElementSibling;
```

## Verificar o tipo de um elemento

```javascript
element.tagName;   // 'DIV', 'P', 'SPAN'... -> o nome da tag, em maiúsculas

element instanceof HTMLAnchorElement;   // true se for um <a>
element instanceof HTMLImageElement;    // true se for um <img>
```

`tagName` retorna uma simples string; `instanceof` testa diretamente a pertinência a uma interface DOM precisa.

## Dimensões e posição

Um elemento é uma **caixa** feita do conteúdo, do `padding` (margem interna), da borda e depois da `margin` (margem externa): veja [o modelo de caixa](/?c=langages&s=css&p=box-model). Todas as medidas abaixo são em pixels.

| Propriedade | Retorna |
|---|---|
| `clientWidth` / `clientHeight` | Tamanho interno: conteúdo + padding, sem a borda nem a barra de rolagem do elemento |
| `offsetWidth` / `offsetHeight` | Tamanho externo: conteúdo + padding + borda + barra de rolagem do elemento |
| `clientLeft` / `clientTop` | Espessura da borda esquerda / superior |
| `offsetLeft` / `offsetTop` | Distância da borda externa do elemento até o ancestral [posicionado](/?c=langages&s=css&p=positionnement) mais próximo; sem tal ancestral, até o canto da página |
| `getBoundingClientRect()` | Um objeto `{ width, height, top, left, right, ... }`: tamanho e posição em relação à janela |

O exemplo a seguir mede um bloco de 50 pixels cercado por uma borda de 1 pixel, sozinho no início de uma página.

```html
<div id="caixa"></div>  <!-- um bloco vazio -->
```

```css
#caixa {
    width: 50px;          /* largura do conteúdo */
    height: 20px;         /* altura do conteúdo */
    border: 1px solid;    /* borda de 1 pixel nos quatro lados */
}
```

```javascript
const caixa = document.querySelector("#caixa");  // o elemento a medir

caixa.clientWidth;                   // 50: sem a borda
caixa.offsetWidth;                   // 52: 50 + 1 à esquerda + 1 à direita
caixa.clientLeft;                    // 1: espessura da borda esquerda
caixa.offsetLeft;                    // 8: a margem padrão do <body>
caixa.getBoundingClientRect().left;  // 8: distância até a borda esquerda da janela
```

Essas medidas reservam algumas surpresas.

| Situação | Efeito na medida |
|---|---|
| `padding: 5px` adicionado ao bloco | `clientWidth` vale 60 e `offsetWidth` 62 |
| `box-sizing: border-box` (a borda está incluída em `width`) | `clientWidth` vale 48 e `offsetWidth` 50 |
| Elemento em `display: none` (não exibido) | `clientWidth` e `offsetWidth` valem 0 |
| Elemento em linha, como um `<span>` | `clientWidth` vale 0 |
| `transform: scale(2)` (ampliação visual) | `offsetWidth` continua 52, `getBoundingClientRect().width` vale 104 |

### A largura da janela e a barra de rolagem

| Expressão | Largura retornada |
|---|---|
| `window.innerWidth` | A janela, **barra de rolagem vertical incluída** quando ela existe |
| `document.documentElement.clientWidth` | O espaço realmente visível, sem essa barra (`documentElement` designa o elemento `<html>`) |

### Manter um elemento `absolute` dentro da janela

Para um elemento em [`position: absolute`](/?c=langages&s=css&p=positionnement), `left` é contado a partir do ancestral posicionado, não da janela. Limitar `left` apenas à largura da janela o deixa portanto ultrapassar pelo valor desse deslocamento, e aparece uma barra de rolagem horizontal.

```javascript
// "area": ancestral em position: relative, sem borda; "peao": filho em absolute
const area = document.querySelector("#area");
const peao = document.querySelector("#peao");

const largura = document.documentElement.clientWidth;   // espaço visível
const deslocamento = area.getBoundingClientRect().left; // borda esquerda da área
const maximo = largura - deslocamento - peao.offsetWidth;  // maior left permitido

// Math.min mantém o menor valor: a posição desejada (aqui 5000) é limitada
peao.style.left = `${Math.min(5000, maximo)}px`;
```

Com uma janela de 800 pixels, uma área começando em 38 pixels e um peão de 50 pixels, limitar a `800 - 50` coloca a borda direita do peão em 838 pixels. Subtrair também o deslocamento a coloca em 800.

## As armadilhas

| Armadilha | Por que é um problema | O que fazer |
|---|---|---|
| Atribuir um dado do usuário não escapado a `innerHTML`/`insertAdjacentHTML` | Falha XSS | `textContent`, ou `createElement` + `textContent` |
| Modificar uma `HTMLCollection` live enquanto se percorre | Elementos são pulados ou repetidos | `querySelectorAll` |
| Tomar `offsetWidth` como a largura interna | A borda é contada a mais | `clientWidth` |
| Medir um elemento em `display: none` | A medida vale 0 | Medir depois que o elemento é exibido |
| Limitar um elemento `absolute` à largura da janela | O deslocamento do ancestral posicionado o faz ultrapassar | Subtrair esse deslocamento |
| Tomar `window.innerWidth` como o espaço visível | A barra de rolagem está incluída | `document.documentElement.clientWidth` |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Preferir `textContent` a `innerHTML` assim que o conteúdo for texto puro | O conteúdo nunca é interpretado |
| Preferir `querySelectorAll` (fixo) a `getElementsByClassName`/`getElementsByTagName` (live) se o DOM for modificado durante o percurso | A lista não muda sob o laço |
| Escolher a medida conforme a necessidade: `clientWidth` por dentro, `offsetWidth` com a borda, `getBoundingClientRect` na tela | Cada uma conta partes diferentes da caixa |

## O que reter

| | |
|---|---|
| **Para lembrar** | Um `HTMLElement` representa uma tag [HTML](/?c=langages-de-balisage&s=html&p=html) manipulável em JavaScript: criá-lo (`createElement`), selecioná-lo (`querySelector`), modificar seu conteúdo (`textContent`/`innerHTML`), seus atributos, suas classes ou seu estilo, e medir sua caixa (`clientWidth` sem a borda, `offsetWidth` com). |
| **Ferramentas úteis** | `querySelector`/`querySelectorAll`, `classList`, `setAttribute`/`getAttribute`, `clientWidth`/`offsetWidth`, `getBoundingClientRect`. |

## Recursos

- [MDN (*Mozilla Developer Network*, a documentação de referência da web): HTMLElement](https://developer.mozilla.org/pt-BR/docs/Web/API/HTMLElement)
- [MDN: Document.querySelector](https://developer.mozilla.org/pt-BR/docs/Web/API/Document/querySelector)
- [MDN: Element.classList](https://developer.mozilla.org/pt-BR/docs/Web/API/Element/classList)
- [MDN: Element.setAttribute](https://developer.mozilla.org/pt-BR/docs/Web/API/Element/setAttribute)
- [MDN: insertAdjacentHTML](https://developer.mozilla.org/pt-BR/docs/Web/API/Element/insertAdjacentHTML)
