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

---

## 📋 Recapitulando

| | |
|---|---|
| **Para lembrar** | `position` muda como um elemento é colocado: `static` (padrão, fluxo normal), `relative` (deslocado, lugar reservado), `absolute` (retirado do fluxo, relativo a um ancestral posicionado), `fixed` (relativo à janela), `sticky` (híbrido relative/fixed). `z-index` gerencia a sobreposição, mas apenas entre elementos posicionados. |
| **Ferramentas utilizáveis** | `position`, `top`/`right`/`bottom`/`left`, `z-index`, `backdrop-filter: blur()` para um elemento `sticky`/`fixed` semitransparente. |
| **Armadilhas a evitar** | Um `absolute` sem ancestral `relative` se posiciona em relação ao bloco contêiner inicial (do tamanho da janela), não ao contêiner visual esperado; `z-index` é ignorado em um elemento `static`; um ancestral com `transform`/`filter` quebra o posicionamento `fixed` habitual de um descendente. |
| **Boas práticas** | Sempre colocar `position: relative` no contêiner de um filho em `absolute`, mesmo sem deslocamento próprio nesse contêiner. Reparentar sob `<body>` um painel `fixed` que precise continuar relativo à janela apesar de um ancestral animado. |
