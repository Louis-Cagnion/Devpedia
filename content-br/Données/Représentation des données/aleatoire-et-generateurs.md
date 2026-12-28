---
order: 5
---

# A aleatoriedade e os geradores

Um processador é uma máquina determinística: entradas idênticas, saídas idênticas. Portanto, ele não pode produzir aleatoriedade de verdade. O que as funções `random()` fornecem não é aleatoriedade, mas uma sequência de números **calculados** que se parece estatisticamente com aleatoriedade. Daí seu nome exato: geradores de números **pseudo**aleatórios (PRNG).

Essa distinção não é um detalhe teórico: confundir as duas categorias de geradores é uma falha de segurança clássica.

## Um PRNG é uma sequência determinística

Um PRNG parte de um estado inicial, a **semente** (*seed*), e aplica uma fórmula para produzir cada valor seguinte. Mesma semente, mesma sequência, sempre, em todas as máquinas.

```python
import random

random.seed(42)
print(random.randint(1, 100))  # 82
print(random.randint(1, 100))  # 15

random.seed(42)                # voltamos para a mesma semente
print(random.randint(1, 100))  # 82 -> idêntico
```

Em [C](/?c=langages-de-programmation&s=c&p=c), `rand()` sem `srand()` usa implicitamente a semente `1`: um programa relançado produz **exatamente a mesma sequência**. Daí o hábito de semear com a hora atual:

```c
srand(time(NULL));   // semente diferente a cada segundo
int sorteio = rand() % 100;
```

**Esse determinismo costuma ser uma qualidade**, não um defeito:

- **reprodutibilidade científica**: fixar a semente permite repetir exatamente um treinamento de modelo (veja [O treinamento e a descida do gradiente](/?c=ia&s=fondamentaux-du-deep-learning&p=entrainement-descente-de-gradient));
- **testes**: um teste que usa aleatoriedade precisa ser reproduzível para ser diagnosticável;
- **geração procedural**: um mundo de jogo inteiro pode ser regenerado de forma idêntica a partir de uma única semente.

## A armadilha da semente previsível

Semear com `time(NULL)` tem um lado negativo: a hora é **conhecida por todos**. Se um token de sessão é sorteado de um PRNG semeado com o timestamp, um atacante que conhece aproximadamente a hora de criação tem apenas alguns milhares de sementes para tentar regenerar a sequência completa.

Mais grave: um PRNG clássico é projetado para ser **rápido e bem distribuído**, não imprevisível. Com valores observados suficientes, é possível descobrir o estado interno e **prever todos os valores seguintes**. Isso não é uma falha de implementação, está fora do seu propósito.

## Duas famílias que não devem ser confundidas

| | PRNG clássico | CSPRNG (criptográfico) |
|---|---|---|
| Objetivo | Velocidade, boa distribuição | Imprevisibilidade |
| Previsível? | Sim, a partir do estado | Não, mesmo conhecendo as saídas |
| Fonte da semente | Frequentemente o relógio | Entropia do sistema |
| C | `rand()` | `getrandom()`, `/dev/urandom` |
| [Python](/?c=langages-de-programmation&s=python&p=python) | `random` | `secrets` |
| [PHP](/?c=langages-de-programmation&s=php&p=php) | `rand()`, `mt_rand()` | `random_bytes()`, `random_int()` |
| [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) | `Math.random()` | `crypto.getRandomValues()` |

**A regra é simples e sem exceção: sempre que o valor precisar ser imprevisível, use um CSPRNG.** Isso vale para tokens de sessão, tokens CSRF, códigos de redefinição de senha, salts, identificadores secretos, chaves.

```python
import secrets
token = secrets.token_hex(32)     # imprevisível
```

```php
$token = bin2hex(random_bytes(32));   // e não uniqid() ou mt_rand()
```

Veja o capítulo [Protegendo seus dados](/?c=langages-de-programmation&s=php&p=securite) de PHP, onde os tokens CSRF se baseiam justamente em `random_bytes()`.

> Por outro lado, não use um CSPRNG para embaralhar uma lista de exibição ou simular um dado: é mais lento e consome entropia sem benefício.

## De onde vem a entropia real?

O sistema operacional coleta eventos físicos dificilmente previsíveis: intervalos precisos entre as teclas pressionadas e as interrupções de hardware, ruído térmico, e nos processadores recentes uma instrução dedicada ([`RDRAND`](https://en.wikipedia.org/wiki/RDRAND)). Ele alimenta com isso um reservatório de entropia, exposto no Linux via [`/dev/urandom`](https://man7.org/linux/man-pages/man4/urandom.4.html).

É daí que um CSPRNG extrai sua semente, e é isso que o torna imprevisível: a própria semente não depende de nenhuma fórmula.

## O viés do módulo

Um erro discreto mas real: trazer um sorteio para um intervalo com `%` **desequilibra** as probabilidades quando a faixa do gerador não é um múltiplo do intervalo.

```c
// rand() retorna 0..32767, ou seja, 32768 valores
int sorteio = rand() % 3;   // 0..2
```

32768 não é divisível por 3: os valores `0` e `1` saem 10.923 vezes, o valor `2` apenas 10.922 vezes. O viés aqui é insignificante, mas se torna relevante quando o intervalo solicitado se aproxima da faixa do gerador.

A solução é **rejeitar** os sorteios que caem na zona excedente, ou mais simplesmente usar uma função que faz isso por você:

```python
random.randint(0, 2)  # gerência a distribuição uniforme
secrets.randbelow(3)  # idem, em versão criptografica
```

O mesmo raciocínio se aplica a `Math.random()` em JavaScript ou `mt_rand()` em PHP: prefira a função dedicada a um `%` improvisado.

## `Random.int` em OCaml: o limite é excluído

Em [OCaml](/?c=langages&s=ocaml&p=ocaml), [`Random.int n`](https://ocaml.org/manual/api/Random.html) devolve um inteiro de `0` a `n - 1`: o **limite** `n` nunca é sorteado. `Random.int 100` tem, portanto, 100 valores possíveis, de 0 a 99. `n` precisa ser maior que 0 (`Random.int 0` lança a [exceção](/?c=langages&s=ocaml&p=exceptions) `Invalid_argument "Random.int"`) e menor que 2³⁰.

Para obter "verdadeiro" em uma porcentagem dos casos, é preciso contar os valores que passam no teste:

| Teste | Valores que passam | Chance real |
|---|---|---|
| `Random.int 100 <= 2` | 0, 1, 2 | 3 % |
| `Random.int 100 < 2` | 0, 1 | 2 % |
| `Random.int 100 + 1 <= 2` (`+ 1` desloca o sorteio para 1 a 100) | 1, 2 | 2 % |

Uma **simulação** comprova isso: repete-se o sorteio muitas vezes e contam-se os sucessos. Este arquivo é executado com o comando [`ocaml`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative#executar-um-arquivo-ocaml):

```ocaml
let () =                                          (* ponto de partida do programa *)
  Random.init 42;                                 (* 42 é a semente *)
  let tentativas = 100_000 in                     (* _ separa os milhares: 100000 *)
  let amplos = ref 0 and estritos = ref 0 in      (* dois contadores mutáveis (ref) em 0 *)
  for _ = 1 to tentativas do                      (* repete 100000 vezes *)
    if Random.int 100 <= 2 then incr amplos;      (* incr soma 1 ao contador *)
    if Random.int 100 < 2 then incr estritos      (* segundo teste, em outro sorteio *)
  done;                                           (* fim do laço *)
  (* %d recebe um inteiro, \n pula a linha, ! lê o valor de um contador *)
  Printf.printf "<= 2 : %d\n< 2  : %d\n" !amplos !estritos
```

```text
<= 2 : 2925
< 2  : 2023
```

Em 100 000 sorteios, `<= 2` tem sucesso cerca de 3 000 vezes e `< 2` cerca de 2 000. As contagens exatas mudam com a semente.

## Dois sorteios seguidos: a segunda chance não é a que se escreve

Uma **[probabilidade](/?c=fondamentaux&s=mathematiques&p=les-probabilites-de-base)** é a chance de um evento acontecer. Suponha dois resultados, A e B, que devem sair cada um 10 % das vezes. Sorteia-se para A e, **somente se A falhar**, sorteia-se para B, novamente com 10 %.

```text
100 tentativas
 |-- 10 : A tem sucesso (para aqui)
 `-- 90 : A falha, sorteia-se para B
         |-- 10 % de 90 =  9 : B tem sucesso  (9 % do total, e não 10 %)
         `-- o resto    = 81 : nada
```

O segundo sorteio só incide sobre os 90 % restantes. Para que B saia 10 % **do total**, ele precisa de 10 chances em 90: `Random.int 90 + 1 <= 10`.

```ocaml
(* Conta quantas vezes o SEGUNDO sorteio tem sucesso, em [tentativas] tentativas. *)
let segundos valores tentativas =
  let acertos = ref 0 in                                        (* contador em 0 *)
  for _ = 1 to tentativas do                                    (* uma volta por tentativa *)
    if Random.int 100 + 1 <= 10 then ()                         (* A tem sucesso: nada a fazer *)
    else if Random.int valores + 1 <= 10 then incr acertos      (* senão sorteia para B *)
  done;
  !acertos                                                      (* valor devolvido *)

let () =
  Random.init 42;                                               (* semente fixa *)
  Printf.printf "100 valores : %d\n" (segundos 100 100_000);    (* B sorteia entre 100 valores *)
  Printf.printf "90 valores  : %d\n" (segundos 90 100_000)      (* B sorteia entre 90 valores *)
```

```text
100 valores : 9146
90 valores  : 9900
```

| Segundo sorteio | Cálculo | Esperado | Medido em 100 000 tentativas |
|---|---|---|---|
| Entre 100 valores | 90 % × 10/100 | 9 % | 9,1 % |
| Entre 90 valores | 90 % × 10/90 | 10 % | 9,9 % |

> **Boa prática:** em caso de dúvida sobre uma probabilidade, meça-a com um pequeno arquivo executado à parte, fora do projeto, em vez de calculá-la de cabeça.

## Um crescimento com teto: `min` contra o passo a mais

Mesma família de erro, sem acaso: um tamanho cresce 10 % a cada passo até um limite. Testar o limite **antes** de multiplicar deixa o último passo ultrapassá-lo. A função `min a b`, que devolve o menor dos dois valores, impõe o teto.

```ocaml
let limite = 200.0                                        (* 200 pixels, número decimal *)

(* Aumenta [tamanho] até o limite; devolve o tamanho final e o número de passos. *)
let rec crescer tamanho passos com_teto =
  if tamanho >= limite then (tamanho, passos)             (* limite atingido: para *)
  else
    let seguinte = tamanho *. 1.1 in                      (* *. multiplica números de ponto flutuante *)
    crescer (if com_teto then min limite seguinte else seguinte) (passos + 1) com_teto

let () =
  let tamanho, passos = crescer 50.0 0 false in           (* começa em 50, sem teto *)
  Printf.printf "sem min: %.1f px em %d passos\n" tamanho passos;  (* %.1f: uma casa decimal *)
  let tamanho, passos = crescer 50.0 0 true in            (* mesmo começo, com teto *)
  Printf.printf "com min: %.1f px em %d passos\n" tamanho passos
```

```text
sem min: 208.9 px em 15 passos
com min: 200.0 px em 15 passos
```

`let rec` declara uma função que chama a si mesma ([recursão](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur)). No décimo quarto passo, o tamanho vale cerca de 189,9: está abaixo do limite, portanto é multiplicado mais uma vez e chega a 208,9. `min limite seguinte` o traz de volta a 200.

---

## 📋 Recapitulando

| | |
|---|---|
| **O que reter** | Um PRNG clássico é uma sequência determinística (mesma semente = mesma sequência): útil para testes e reprodutibilidade, mas nunca para um valor que precisa permanecer secreto. Um CSPRNG extrai sua semente da entropia do sistema, o que o torna imprevisível. |
| **Ferramentas úteis** | `secrets`/`random_bytes()`/`crypto.getRandomValues()` (CSPRNG) vs `random`/`rand()`/`Math.random()` (PRNG clássico). |
| **Armadilhas a evitar** | Usar um PRNG clássico (ou uma semente previsível como o relógio) para um token de sessão, um salt, ou qualquer valor que precise permanecer secreto. Escrever `Random.int 100 <= 2` para 2 % (são 3 %). Acreditar que um segundo sorteio feito só depois da falha do primeiro mantém a mesma chance sobre o total. Testar um limite antes de multiplicar, sem `min`. |
| **Boas práticas** | CSPRNG sistemático sempre que um valor precisar ser imprevisível; usar uma função dedicada (`randint`, `randbelow`) em vez de um `%` improvisado para trazer um sorteio para um intervalo. Medir por simulação uma probabilidade duvidosa. |
