---
order: 5
---

# Os formulários

Um formulário HTML coleta dados digitados pelo usuário, para enviá-los a um servidor (via `GET` ou `POST`, veja [As trocas de dados: API e HTTP](/?c=infrastructure&p=api-et-http)): é o principal ponto de entrada de qualquer dado do usuário em uma aplicação web.

## A estrutura básica

```html
<form action="/cadastro" method="POST">
    <label for="email">Endereco de email</label>
    <input type="email" id="email" name="email" required>

    <button type="submit">Cadastrar</button>
</form>
```

- `action`: a URL para onde os dados são enviados na submissão.
- `method`: `GET` (dados visíveis na URL, para uma busca por exemplo) ou `POST` (dados no corpo da requisição, para dados sensíveis ou volumosos; veja [As trocas de dados: API e HTTP](/?c=infrastructure&p=api-et-http) para a diferença completa).
- `name` em cada campo: é esse valor, **não** `id`, que identifica o campo do lado do servidor (`$_POST['email']` em [PHP](/?c=langages-de-programmation&s=php&p=php), por exemplo).

## `<label>`: indispensável, não decorativo

```html
<label for="email">Endereco de email</label>
<input type="email" id="email" name="email">
```

O atributo `for` do `<label>` precisa corresponder ao `id` do campo: clicar no label então ativa/foca automaticamente o campo associado, e um leitor de tela anuncia esse label quando o usuário chega ao campo. Um campo **sem** `<label>` associado é um problema de acessibilidade grave, mesmo que continue visualmente compreensível para um usuário que enxerga.

## Tipos de campo (`<input>`)

```html
<input type="text" name="nome">
<!-- validação basica do formato de email pelo navegador -->
<input type="email" name="email">
<input type="password" name="senha">       <!-- mascara a digitação -->
<input type="number" name="idade" min="0" max="120">
<input type="date" name="nascimento">
<input type="checkbox" name="aceita" value="sim">
<input type="radio" name="genero" value="m"> <input type="radio" name="genero" value="f">
<input type="file" name="documento">
<input type="hidden" name="token" value="abc123">
```

> **Nota (segurança):** um campo oculto carregando um token (como `token` acima) é o mecanismo comum de proteção contra **CSRF** (*Cross-Site Request Forgery*); veja [A segurança](/?c=langages-de-programmation&s=php&p=securite) para o detalhe desse ataque e de sua proteção. O campo é invisível para o usuário, mas é enviado normalmente com o resto do formulário na submissão.

> **Nota:** dois botões de rádio compartilhando o mesmo `name` formam um **grupo**: apenas um pode ser selecionado por vez entre eles, ao contrário das caixas de seleção (`checkbox`), independentes umas das outras mesmo com o mesmo `name`.

## `inputmode`: o teclado virtual no celular

```html
<input type="text" inputmode="numeric" name="cep">
<input type="text" inputmode="decimal" name="preco">
```

`inputmode` controla qual teclado virtual aparece no celular (numérico, decimal, email...), sem mudar nada na validação: é diferente de `type="number"`, que além disso força uma validação/incremento numérico do lado do navegador. `inputmode="numeric"` em um `type="text"` dá um teclado numérico mantendo um campo de texto comum, útil para um CEP (que nunca deve ser tratado como número: um zero à esquerda não pode desaparecer).

| Valor | Teclado exibido |
|---|---|
| `numeric` | Apenas dígitos |
| `decimal` | Dígitos + separador decimal |
| `email` | Teclado com `@` |
| `tel` | Teclado de telefone |
| `url` | Teclado com `/` e `.` |

## `readonly` versus `disabled`

```html
<input type="text" name="total" value="42" readonly>
<input type="text" name="total" value="42" disabled>
```

| | `readonly` | `disabled` |
|---|---|---|
| Editável pelo usuário | Não | Não |
| Focalizável / selecionável | Sim | Não |
| Valor enviado na submissão | Sim | **Não** (ignorado) |
| Caso de uso típico | Um campo calculado automaticamente (ex. um total) que ainda precisa ser enviado | Um campo temporariamente inativo, cujo valor não deve contar |

## `<textarea>` e `<select>`

```html
<textarea name="mensagem" rows="5" cols="30"></textarea>

<select name="pais">
    <option value="br">Brasil</option>
    <option value="pt" selected>Portugal</option>
</select>
```

## Validação do lado do navegador

```html
<input type="email" name="email" required>
<input type="text" name="usuario" minlength="3" maxlength="20" pattern="[A-Za-z0-9]+">
```

| Atributo | Papel |
|---|---|
| `required` | O campo não pode estar vazio na submissão |
| `minlength` / `maxlength` | Comprimento mínimo/máximo da digitação |
| `min` / `max` | Valor mínimo/máximo (para `number`, `date`...) |
| `pattern` | Uma [expressão regular](/?c=domain-specific-languages-dsl&p=regex) que o valor precisa respeitar |

> **Nota (segurança):** essa validação acontece **do lado do navegador**, antes mesmo do envio; ela melhora a experiência do usuário (retorno imediato), mas **nunca** substitui uma validação do lado do servidor (veja [A segurança](/?c=langages-de-programmation&s=php&p=securite)). Um usuário mal-intencionado pode contornar inteiramente o navegador (requisição HTTP direta): todo dado recebido do lado do servidor precisa ser revalidado, sem exceção.

> **Nota:** o atributo `novalidate` em `<form>` desativa inteiramente a validação HTML5 nativa (mensagens nativas em `required`, `min`/`max`...). Útil quando o formulário não tem uma submissão real ao servidor e gerencia sua própria validação em JavaScript (ex. um recálculo ao vivo a cada `input`), para substituir as mensagens nativas por uma interface personalizada.

## Submissão e método

```html
<button type="submit">Enviar</button>               <!-- submete o formulário -->
<button type="reset">Limpar</button>                <!-- esvazia todos os campos -->
<!-- útil para um comportamento gerenciado em JavaScript -->
<button type="button">Nao faz nada sozinho</button>
```

---

## 📋 Recapitulando

| | |
|---|---|
| **Para lembrar** | Um formulário coleta dados do usuário e os envia via `GET` (URL) ou `POST` (corpo da requisição). `name` (não `id`) identifica cada campo do lado do servidor; `<label>` é indispensável para a acessibilidade. |
| **Ferramentas utilizáveis** | Atributos de validação do navegador (`required`, `minlength`/`maxlength`, `min`/`max`, `pattern`); tipos de campo (`email`, `password`, `number`, `date`...). |
| **Armadilhas a evitar** | Confiar apenas na validação do lado do navegador: um usuário mal-intencionado pode contorná-la inteiramente; um campo sem `<label>` associado; usar `disabled` em um campo calculado que precisa ser enviado (seu valor é ignorado) em vez de `readonly`. |
| **Boas práticas** | Sempre revalidar do lado do servidor todo dado recebido, sem exceção; usar um token CSRF em todo formulário que modifica dados; `inputmode` para adaptar o teclado virtual do celular sem mudar a validação. |
