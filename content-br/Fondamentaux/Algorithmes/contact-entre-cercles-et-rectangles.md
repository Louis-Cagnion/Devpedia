---
order: 14
---

# Contato entre dois círculos e, depois, entre um disco e um retângulo

Em um jogo ou uma simulação, muitas vezes é preciso responder à pergunta "esses dois objetos se tocam?": uma bola contra outra bola, um personagem redondo contra uma parede. Este capítulo responde para dois **círculos** e, depois, para um **disco** e um **retângulo**, com algumas somas e multiplicações.

## O vocabulário das formas e dos números

Os exemplos usam a linguagem Python e suas [funções](/?c=langages&s=python&p=fonctions) (blocos de código com nome, que recebem valores e devolvem um).

| Termo | Sentido |
|---|---|
| Coordenadas `(x, y)` | Os dois números que localizam um ponto: `x` na largura, `y` na altura. Na tela, `y` aumenta para **baixo** |
| Pixel (`px`) | O menor ponto de uma tela, tomado aqui como unidade de comprimento |
| Círculo | Todos os pontos situados à mesma distância de um ponto, o **centro** |
| Disco | O círculo e todo o seu interior |
| Raio | A distância entre o centro e a borda; o **diâmetro** vale dois raios |
| Retângulo | Uma figura de quatro lados e quatro ângulos retos; aqui seus lados são horizontais e verticais |
| Quadrado de um número | O número multiplicado por ele mesmo: o quadrado de 3 vale `3 * 3 = 9` |
| Raiz quadrada | A operação inversa, para um resultado positivo: a raiz quadrada de 9 vale 3 (`math.sqrt` em Python) |
| Distância entre dois pontos | O comprimento do segmento (o traço reto) que os liga |

## A distância entre dois centros

Chamemos de `dx` a diferença horizontal entre os dois centros (a diferença dos seus `x`) e de `dy` a diferença vertical (a diferença dos seus `y`). Essas duas diferenças formam os lados do ângulo reto de um **triângulo retângulo** (um triângulo que possui um ângulo reto). O terceiro lado, a **hipotenusa**, liga diretamente os dois centros.

```
  centro A o---------------+
              \     dx     |
                 \         |
                    \      | dy
                   d   \   |
                          \|
                           o centro B
```

O **teorema de Pitágoras** diz que o quadrado da hipotenusa é igual à soma dos quadrados dos outros dois lados: `d * d = dx * dx + dy * dy`. A distância é, portanto, a raiz quadrada dessa soma. É também a **norma** (o comprimento) do [vetor](/?c=fondamentaux&s=mathematiques&p=vecteurs-et-produit-scalaire) `(dx, dy)`, a seta que vai de um centro ao outro.

## Quando dois círculos se tocam

Dois discos se tocam quando a distância entre seus centros não ultrapassa a soma dos raios.

| Comparação entre `d` e `ar + br` | Situação |
|---|---|
| `d` maior | Os dois discos estão separados por um vazio |
| `d` igual | Eles se tocam em um único ponto (contado aqui como contato) |
| `d` menor | Eles se sobrepõem |

Um disco pequeno inteiramente contido em um grande também está, portanto, em contato com ele.

O programa a seguir calcula a distância e depois compara. `True` significa "verdadeiro" e `False` "falso"; o operador `<=` significa "menor ou igual".

```python
import math  # o módulo (arquivo de ferramentas) das funções matemáticas


def distancia(ax, ay, bx, by): # centro a (ax, ay), centro b (bx, by)
    dx = bx - ax               # diferença horizontal entre os centros
    dy = by - ay               # diferença vertical entre os centros
    return math.sqrt(dx * dx + dy * dy)  # raiz da soma dos quadrados


def circulos_se_tocam(ax, ay, ar, bx, by, br):     # ar e br: os raios
    return distancia(ax, ay, bx, by) <= ar + br    # True ou False


print(distancia(0, 0, 30, 40))                    # diferenças de 30 e 40
print(circulos_se_tocam(0, 0, 24, 30, 40, 24))    # 50 contra 48
print(circulos_se_tocam(0, 0, 24, 28, 35, 24))    # cerca de 44,8 contra 48
```

Saída:

```
50.0
False
True
```

### Dispensar a raiz quadrada

Quando os dois números comparados são positivos ou nulos, comparar seus quadrados dá a mesma resposta que compará-los diretamente. `d <= soma` vira então `dx * dx + dy * dy <= soma * soma`. A raiz quadrada desaparece: o cálculo é mais curto e, com coordenadas inteiras, continua exato, sem arredondamento.

### A armadilha das diferenças separadas

É tentador julgar cada diferença à parte: "há contato se a diferença horizontal for pequena **ou** se a diferença vertical for pequena". O **valor absoluto** de um número, `abs` em Python, é esse número sem o sinal (`abs(-5)` vale 5). O operador `or` significa "ou": basta uma condição verdadeira.

```python
def diferencas_separadas(dx, dy, soma):          # versão errada
    return abs(dx) <= soma or abs(dy) <= soma    # "or": basta uma diferença


def por_distancia(dx, dy, soma):                 # versão certa, sem raiz
    return dx * dx + dy * dy <= soma * soma      # compara os quadrados


for dx, dy in [(10, 10), (500, 0), (0, 500), (40, 40)]:  # quatro posições
    print(dx, dy, diferencas_separadas(dx, dy, 48), por_distancia(dx, dy, 48))
```

Saída (na ordem: `dx`, `dy`, resposta errada, resposta certa):

```
10 10 True True
500 0 True False
0 500 True False
40 40 True False
```

A versão errada não descreve um disco, mas duas faixas infinitas que se cruzam: um objeto na mesma altura e a 500 px de distância é declarado em contato. Trocar `or` por `and` ("e": as duas condições) também não basta, pois a zona vira um quadrado, que ainda aceita a posição `(40, 40)`, situada a cerca de 57 px.

| Teste | Zona que ele descreve em torno de um centro |
|---|---|
| Diferença horizontal **ou** vertical pequena | Uma cruz |
| Diferenças horizontal **e** vertical pequenas | Um quadrado |
| Soma dos quadrados das diferenças pequena | Um disco |

### O canto não é o centro

Muitas ferramentas localizam um objeto pelo canto **superior esquerdo** do quadrado que o envolve (em uma página web, as propriedades `left` e `top`), e não pelo centro. Para obter o centro, soma-se metade da largura a `x` e metade da altura a `y`. Entre dois objetos do mesmo tamanho, esse deslocamento é idêntico e se anula na diferença: o teste sobre os cantos dá então o resultado certo. Com tamanhos diferentes, ou contra um retângulo, ele fica errado.

## Disco contra retângulo

A ideia cabe em uma frase: achar o ponto do retângulo **mais próximo** do centro do disco e depois medir a distância até ele.

O retângulo ocupa um **intervalo** (todos os valores entre duas extremidades) em `x`, de `esquerda` a `direita`, e outro em `y`, de `topo` a `base`. Cada coordenada do centro é tratada separadamente: se está no intervalo, mantém-se; senão, é substituída pela extremidade mais próxima. Essa operação se chama **limitar** um valor. Escreve-se com `min` (o menor de dois números) e `max` (o maior).

| Posição do centro | Coordenadas alteradas | Ponto obtido |
|---|---|---|
| Dentro do retângulo | Nenhuma | O próprio centro, distância nula |
| À esquerda ou à direita | `x` | Um ponto de um lado vertical, em frente ao centro |
| Acima ou abaixo | `y` | Um ponto de um lado horizontal, em frente ao centro |
| Na diagonal | `x` e `y` | Um canto |

Os quatro casos saem do mesmo cálculo, sem nenhuma condição a escrever.

```
   centro à direita (y mantido)     centro na diagonal (x e y substituídos)

   +-----------+                    +-----------+
   |           |                    |           |
   |           *------o             |           |
   |           |                    +-----------*
   +-----------+                                  \
                                                    \
                                                      o

   o: centro do disco       * : ponto do retângulo mais próximo
```

```python
def limitar(valor, minimo, maximo):         # traz valor para [minimo, maximo]
    return max(minimo, min(maximo, valor))  # primeiro sob maximo, depois acima de minimo


def ponto_mais_proximo(cx, cy, esquerda, topo, direita, base):
    px = limitar(cx, esquerda, direita)  # eixo horizontal, sozinho
    py = limitar(cy, topo, base)         # eixo vertical, sozinho
    return px, py                        # um par de coordenadas


def disco_toca_retangulo(cx, cy, raio, esquerda, topo, direita, base):
    px, py = ponto_mais_proximo(cx, cy, esquerda, topo, direita, base)
    dx = cx - px                         # diferença horizontal até o ponto achado
    dy = cy - py                         # diferença vertical até o ponto achado
    return dx * dx + dy * dy <= raio * raio  # distância <= raio, ao quadrado


# retângulo: x de 100 a 200, y de 100 a 160
for centro in [(150, 130), (220, 130), (150, 80), (230, 200)]:
    ponto = ponto_mais_proximo(*centro, 100, 100, 200, 160)  # *: separa x e y
    toca = disco_toca_retangulo(*centro, 24, 100, 100, 200, 160)
    print(centro, ponto, toca)
```

Saída (centro, ponto mais próximo, contato):

```
(150, 130) (150, 130) True
(220, 130) (200, 130) True
(150, 80) (150, 100) True
(230, 200) (200, 160) False
```

## Medir o efeito de um erro de referência

Acrescente, depois do programa anterior, o código abaixo. Ele aproxima um disco de raio 24 pela direita e procura o maior vão, isto é, o espaço entre a borda do disco e o retângulo, para o qual um contato ainda é anunciado. Um texto entre `"""` sob a primeira linha de uma função a documenta.

```python
RAIO = 24                                # diâmetro: 48 px


def maior_vao(deslocamento, alcance):
    """Maior vão, em pixels, para o qual um contato ainda é anunciado."""
    vaos = []                            # lista dos vãos declarados "contato"
    for vao in range(0, 101):            # vão de 0 a 100 px, passo de 1
        cx = 200 + RAIO + vao            # disco à direita do retângulo
        cy = 130                         # à meia altura
        x, y = cx - deslocamento, cy - deslocamento  # ponto tomado como centro
        if disco_toca_retangulo(x, y, alcance, 100, 100, 200, 160):
            vaos.append(vao)             # contato anunciado nesse vão
    return max(vaos)                     # o maior deles


print(maior_vao(RAIO, 2 * RAIO))          # canto do quadrado, comparado ao diâmetro
print(maior_vao(0, 2 * RAIO))             # centro exato, comparado ao diâmetro
print(maior_vao(0, RAIO))                 # centro exato, comparado ao raio
```

Saída acrescentada à anterior:

```
48
24
0
```

| Ponto tomado como centro | Comparado a | Contato anunciado até um vão de |
|---|---|---|
| Canto superior esquerdo do quadrado | Diâmetro | 48 px |
| Centro exato | Diâmetro | 24 px |
| Centro exato | Raio | 0 px: correto |

Os dois erros se somam. Uma zona de contato grande demais não provoca nenhuma mensagem de erro: uma medida como essa a revela.

## Muitos objetos

Testar todos os pares fica lento quando os objetos são numerosos. Pode-se primeiro descartar os pares cujas **caixas envolventes** (os retângulos que envolvem cada forma) não se sobrepõem, e depois aplicar o teste exato aos demais: veja [Ordenar e varrer](/?c=fondamentaux&s=algorithmes&p=tri-puis-balayage).

## As armadilhas

| Armadilha | Consequência | Solução |
|---|---|---|
| Diferenças julgadas separadamente, ligadas por `or` | Contato declarado em toda uma cruz | Soma dos quadrados das diferenças |
| Canto superior esquerdo tomado como centro | Zona de contato deslocada | Somar metade do tamanho |
| Diâmetro usado no lugar do raio | Contato anunciado à distância | Conferir o que vale cada variável |
| Distância ao quadrado comparada a uma distância simples | Resultado sem significado | Elevar ao quadrado os dois membros |
| Deslocamento rápido entre dois quadros | Um objeto pode atravessar o outro sem ser detectado | Dividir o deslocamento em passos pequenos |

## Boas práticas

| Prática | Razão |
|---|---|
| Converter para centro e raio antes de qualquer teste | As fórmulas supõem esses dois dados |
| Comparar quadrados | Cálculo mais curto, sem raiz |
| Decidir se o contato em um ponto conta (`<=` ou `<`) | A mesma escolha vale então em todo lugar |
| Testar os casos-limite: lado, canto, centro no interior, objeto distante em um eixo | São eles que revelam os erros |

## O que reter

- A distância entre dois centros vale a raiz quadrada de `dx * dx + dy * dy`.
- Dois círculos se tocam quando essa distância não ultrapassa a soma dos raios.
- Para um retângulo, limita-se cada coordenada do centro ao intervalo do retângulo e depois se compara a distância até esse ponto com o raio.
- Julgar as diferenças uma a uma descreve uma cruz ou um quadrado, nunca um disco.
