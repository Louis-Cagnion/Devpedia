---
order: 4
---

# O posicionamento (position, z-index)

A propriedade `position` muda fundamentalmente a forma como um elemento é colocado na página: além do fluxo normal (cada elemento um depois do outro) que [Flexbox](/?c=langages-de-balisage&s=css&p=flexbox) e [Grid](/?c=langages-de-balisage&s=css&p=grid) já gerenciam.

## `static`: o comportamento padrão

```css
div {
    position: static;   /* valor padrão: segue o fluxo normal do documento */
}
```

Um elemento `static` ignora totalmente `top`/`left`/`right`/`bottom`: essas propriedades só têm efeito nos outros valores de `position`.

## `relative`: deslocado em relação à sua posição de origem

```css
div {
    position: relative;
    top: 10px;   /* deslocado 10px para BAIXO em relação a sua posição normal */
    left: 20px;  /* deslocado 20px para a DIREITA */
}
```

> **Nota:** o elemento mantém seu espaço de origem **reservado** no fluxo (os outros elementos não se movem para compensar); apenas sua exibição visual é deslocada. `position: relative` também serve muito frequentemente para uma segunda coisa: definir um ponto de referência para um filho em `position: absolute` (veja abaixo).

## `absolute`: posicionado em relação a um ancestral posicionado

```css
.container {
    position: relative;   /* torna-se o ponto de referência */
}
.badge {
    position: absolute;
    top: 0;
    right: 0;                /* posicionado no canto superior direito DE .container */
}
```

Um elemento `absolute` é retirado do fluxo normal (os outros elementos se comportam como se ele não existisse mais), e posicionado em relação ao seu ancestral posicionado mais próximo (`relative`, `absolute`, `fixed` ou `sticky`); se não houver nenhum, em relação ao **bloco contêiner inicial**: um retângulo do tamanho da janela, colocado no topo da página, que rola junto com ela.

> **Nota (armadilha clássica):** um `.badge { position: absolute; }` sem **nenhum** ancestral posicionado se posiciona em relação ao bloco contêiner inicial, não ao seu contêiner visual aparente: é por isso que `.container { position: relative; }` quase sempre acompanha um filho em `absolute`, mesmo sem nenhum deslocamento (`top`/`left`) no próprio contêiner.

### O tamanho e o lugar de um elemento `absolute`

```css
.moldura {
    position: relative;   /* ponto de referência */
    width: 400px;         /* largura da moldura */
    height: 200px;        /* altura da moldura */
}
.area {
    position: absolute;   /* posicionada em relação a .moldura, seu pai */
    top: 10%;             /* 10 % da altura da moldura: 20 px */
    left: 25%;            /* 25 % da largura da moldura: 100 px */
    width: 50%;           /* 200 px */
    height: 50%;          /* 100 px */
}
```

As porcentagens medem uma fração do pai posicionado, não da página. A unidade `vh` (um centésimo da altura da janela, veja [as unidades CSS](/?c=langages&s=css&p=unites-et-fonctions-de-taille)) ignora o pai.

| Escrita em um elemento `absolute` | Referência ou resultado |
|---|---|
| `height: 50%` | A metade da altura do pai posicionado: 100 px aqui |
| `height: 50vh` | A metade da altura da janela: 300 px em uma janela de 600 px de altura, qualquer que seja o pai |
| `width: auto` (valor padrão), elemento vazio | Largura 0: o elemento fica invisível, mesmo com uma cor de fundo |
| `width: auto`, elemento com texto | A largura do seu texto |
| `width: auto` com `left: 0` e `right: 0` | O elemento se estica por toda a largura do pai |

Uma altura automática segue a mesma lógica: um elemento vazio sem `height`, nem `top` e `bottom` definidos juntos, mede 0 de altura.

### Cobrir um contêiner com uma camada semitransparente

```css
.container {
    position: relative;                  /* referência dos dois filhos */
    height: 200px;                       /* altura a cobrir */
}
.veu {
    position: absolute;                  /* sai do fluxo */
    top: 0;                              /* parte do topo */
    left: 0;                             /* e da esquerda */
    width: 100%;                         /* toda a largura */
    height: 100%;                        /* toda a altura */
    background: rgba(0, 0, 0, 0.5);      /* preto meio transparente */
}
.faixa {
    position: absolute;                  /* também posicionada */
    top: 50px;                           /* colocada no contêiner */
    left: 50px;
    background: white;                   /* fundo opaco */
}
```

`rgba()` define uma cor pelas quantidades de vermelho, verde e azul, depois a opacidade, de 0 (invisível) a 1 (opaca).

```javascript
const container = document.querySelector(".container");  // o elemento a cobrir
const veu = document.createElement("div");               // a camada escura
const faixa = document.createElement("div");             // a mensagem
veu.className = "veu";                                   // aplica a regra .veu
faixa.className = "faixa";                               // aplica a regra .faixa
faixa.textContent = "Fim";                               // texto da mensagem
container.appendChild(veu);                              // adicionado primeiro: embaixo
container.appendChild(faixa);                            // adicionado depois: na frente
```

Sem `z-index`, entre dois elementos posicionados irmãos, o que vem depois na página passa à frente. A faixa, adicionada depois do véu com [`appendChild`](/?c=langages&s=javascript&p=dom-et-evenements), continua portanto legível.

### Dois efeitos para destacar um texto

| Propriedade | Efeito |
|---|---|
| [`filter: brightness(0.5)`](https://developer.mozilla.org/en-US/docs/Web/CSS/filter-function/brightness) | Escurece o elemento **e todo o seu conteúdo** (0: preto; 1: inalterado) |
| [`-webkit-text-stroke: 2px black`](https://developer.mozilla.org/en-US/docs/Web/CSS/-webkit-text-stroke) | Traça um contorno em volta das letras: espessura, depois cor |

O prefixo `-webkit-` vem do motor de renderização que introduziu a propriedade: faz parte do nome dela. O contorno é centrado na borda das letras: metade da sua espessura cobre o interior, e um contorno grosso demais come a letra.

```css
.titulo {
    -webkit-text-stroke: 2px black;   /* contorno preto de 2 px */
    color: white;                     /* preenchimento das letras */
}
.fundo-atenuado {
    filter: brightness(0.5);          /* o bloco e seus filhos, duas vezes mais escuros */
}
```

## `fixed`: posicionado em relação à janela, imóvel na rolagem

```css
.banner-cookies {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
}
```

Permanece na mesma posição visual **mesmo rolando a página**, usado para um menu sempre visível, uma faixa de notificação, etc. Posicionado em relação à janela do navegador (*viewport*), não em relação a um ancestral.

## `sticky`: um híbrido entre `relative` e `fixed`

```css
.cabecalho-tabela {
    position: sticky;
    top: 0;
}
```

Se comporta como `relative` enquanto o elemento está visível em seu lugar normal, e depois se torna `fixed` (grudado na borda especificada, aqui `top: 0`) assim que a rolagem o levaria para fora, usado tipicamente para um cabeçalho de tabela que permanece visível durante a rolagem do conteúdo.

### Um acabamento comum para um elemento `sticky`: `backdrop-filter`

Um elemento `sticky` (ou `fixed`) semitransparente permanece por cima de um conteúdo que continua rolando embaixo dele; `backdrop-filter: blur(...)` aplica um desfoque a esse conteúdo **atrás** do elemento (nunca ao elemento em si, diferente de `filter: blur(...)`):

```css
.rodape-formulario {
    position: sticky;
    bottom: 0;
    background-color: rgba(255, 255, 255, 0.7);   /* semitransparente */
    /* desfoca o que rola POR TRAS, não o rodape em si */
    backdrop-filter: blur(8px);
}
```

O resultado (chamado *glassmorphism*) deixa entrever o conteúdo que rola embaixo, mantendo o texto do rodapé legível por cima.

## `z-index`: gerenciar a sobreposição

```css
.modal {
    position: absolute;
    z-index: 100;    /* exibido POR CIMA dos elementos com um z-index menor */
}
.overlay {
    position: fixed;
    z-index: 50;
}
```

> **Nota:** `z-index` só tem efeito em um elemento **já posicionado** (`relative`, `absolute`, `fixed` ou `sticky`): em um elemento `static`, `z-index` é simplesmente ignorado. Um valor de `z-index` mais alto é exibido por cima de um valor menor, mas apenas em comparação com elementos que compartilham o mesmo "contexto de empilhamento" (um grupo de elementos comparados entre si para a sobreposição; um elemento posicionado com um `z-index`, uma opacidade menor que 1, ou uma transformação cria um novo contexto para seus próprios filhos: seus `z-index` se comparam ali entre si, nunca diretamente com os de fora); um detalhe que explica alguns casos em que um `z-index` bem alto não basta para passar por cima de um elemento aparentemente menos prioritário.

## Um ancestral com `transform`/`filter` também redefine a referência de um `fixed`

A nota sobre `z-index` acima menciona que um ancestral com `transform` (ou `filter`/`will-change`) cria um novo contexto de empilhamento. Esse mesmo ancestral tem um segundo efeito, independente do primeiro: ele também se torna o ponto de referência geométrico (*containing block*) de seus descendentes em `position: fixed`, que então deixam de se posicionar em relação à janela.

```css
.ancestral-animado {
    transform: translateX(0);   /* mesmo um transform "neutro" dispara esse efeito */
}
.menu {
    position: fixed;
    top: 0;
    right: 0;   /* esperado: o canto superior direito da JANELA... */
    /* ...mas se torna o canto superior direito de .ancestral-animado */
}
```

> **Cuidado:** esquecer que `transform`/`filter`/`will-change` em um ancestral quebra o posicionamento `fixed` habitual de um descendente, atrelando-o a esse ancestral em vez de à janela: um efeito distinto da mudança de contexto de empilhamento já vista acima, que afeta a mesma propriedade CSS mas por um motivo diferente.
>
> **Boa prática:** se um menu/painel `fixed` precisa continuar posicionado em relação à janela apesar de um ancestral animado, reparentá-lo diretamente sob `<body>` (via JavaScript, ou declarando-o ali no HTML) em vez de deixá-lo sob esse ancestral.

## As armadilhas

| Armadilha | Por que é um problema | O que fazer |
|---|---|---|
| Um `absolute` sem ancestral `relative` | Ele se posiciona em relação ao bloco contêiner inicial (tamanho da janela), não ao contêiner visual esperado | Colocar `position: relative` no contêiner |
| `z-index` em um elemento `static` | É ignorado | Posicionar o elemento |
| Um ancestral com `transform`/`filter` | Quebra o posicionamento `fixed` habitual de um descendente | Colocar o descendente sob `<body>` |
| Um elemento `absolute` vazio em `width: auto` | Seu tamanho é nulo: nada aparece | Definir `width` e `height` |
| Achar que uma porcentagem mede a página | Ela mede uma fração do pai posicionado | `vh` para seguir a janela |
| `filter: brightness` em um contêiner para escurecer só o fundo | O conteúdo também escurece | Adicionar uma camada `rgba` sob o conteúdo |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Sempre colocar `position: relative` no contêiner de um filho em `absolute`, mesmo sem deslocamento próprio desse contêiner | A referência fica explícita |
| Mover para baixo de `<body>` um painel `fixed` apesar de um ancestral animado | Ele continua relativo à janela |
| Adicionar o véu antes da faixa que ele não deve cobrir | A ordem na página basta, sem `z-index` |

## O que reter

| | |
|---|---|
| **Para lembrar** | `position` muda como um elemento é colocado: `static` (padrão, fluxo normal), `relative` (deslocado, lugar reservado), `absolute` (retirado do fluxo, relativo a um ancestral posicionado), `fixed` (relativo à janela), `sticky` (híbrido relative/fixed). `z-index` gerencia a sobreposição, mas apenas entre elementos posicionados. As porcentagens de um `absolute` seguem seu pai posicionado, `vh` segue a janela. |
| **Ferramentas utilizáveis** | `position`, `top`/`right`/`bottom`/`left`, `z-index`, `backdrop-filter: blur()` para um elemento `sticky`/`fixed` semitransparente, `rgba()`, `filter: brightness()`, `-webkit-text-stroke`. |
