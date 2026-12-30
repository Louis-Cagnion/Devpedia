---
order: 6
---

# As funções

Uma função Python é declarada com `def`. As funções são **objetos de primeira classe**: podem ser armazenadas em uma variável, passadas como argumento a outra função, ou retornadas por uma função, exatamente como qualquer outro valor.

## Declarar e chamar uma função

```python
def adicao(a, b):
    return a + b

resultado = adicao(2, 3)   # 5
```

## Parâmetros padrão

```python
def saudar(nome, mensagem="Ola"):
    return f"{mensagem} {nome}"

saudar("Joao")            # "Ola Joao"
saudar("Joao", "Oi")      # "Oi Joao"
```

> **Armadilha clássica: nunca usar um objeto mutável (lista, dict) como valor padrão.** O valor padrão é avaliado **apenas uma vez**, na definição da função, não a cada chamada:

```python
# PERIGO: essa lista é COMPARTILHADA entre todas as chamadas
def adicionar_a_lista(elemento, lista=[]):
    lista.append(elemento)
    return lista

adicionar_a_lista(1)  # [1]
adicionar_a_lista(2)  # [1, 2] -> não [2]! a mesma lista padrão foi reutilizada
```

A boa prática:

```python
def adicionar_a_lista(elemento, lista=None):
    if lista is None:
        lista = []   # uma NOVA lista, criada a cada chamada
    lista.append(elemento)
    return lista
```

## `*args` e `**kwargs`: um número variável de argumentos

```python
def soma(*numeros):           # *args: agrupa os argumentos posicionais excedentes em uma tupla
    return sum(numeros)

soma(1, 2, 3, 4)   # 10

# **kwargs: agrupa os argumentos nomeados excedentes em um dict
def exibir_informacoes(**opcoes):
    for chave, valor in opcoes.items():
        print(f"{chave}: {valor}")

exibir_informacoes(nome="Joao", idade=25)
```

Um argumento **posicional** é reconhecido pelo lugar (`soma(1, 2)`), um argumento **nomeado** pelo nome (`idade=25`). O nome `args` ou `kwargs` é só um costume: apenas os asteriscos contam.

| Escrita na definição | O que a função recebe | Se não houver nada excedente |
|---|---|---|
| `*args` | uma [tupla](/?c=langages&s=python&p=listes-et-tuples#as-tuplas-listas-imutaveis) (sequência não modificável) dos argumentos posicionais excedentes | `()`, uma tupla vazia |
| `**kwargs` | um [dicionário](/?c=langages&s=python&p=dictionnaires-et-ensembles) (pares nome e valor) dos argumentos nomeados excedentes | `{}`, um dicionário vazio |

Na chamada, `*` faz o caminho inverso sobre uma lista: cada elemento vira um argumento posicional.

```python
def volume(comprimento, largura, altura):
    # multiplica as três dimensões recebidas
    return comprimento * largura * altura

dimensoes = [2, 3, 4]    # uma lista de três números
volume(*dimensoes)       # 24 -> equivale a volume(2, 3, 4)
```

### Quando evitá-los

Se a função espera argumentos conhecidos de antemão, escreva os nomes: o Python então sinaliza um esquecimento.

```python
# a idade é esquecida nas duas chamadas
def ficha(**infos):
    return infos                    # retorna o dicionário recebido, seja qual for

ficha(nome="Jean")                  # {'nome': 'Jean'} -> o esquecimento passa despercebido

def ficha_estrita(nome, idade):
    return {"nome": nome, "idade": idade}  # as duas informações são obrigatórias

# TypeError: missing 1 required positional argument: 'idade' (falta um argumento obrigatório)
ficha_estrita(nome="Jean")
```

### Desempacotar um dict existente em uma chamada

`**` também funciona ao contrário: espalhar as chaves/valores de um dict COMUM (não necessariamente chamado `kwargs`, nem coletado via `**kwargs`) como argumentos nomeados de uma chamada:

```python
def apresentar(nome, idade):
    return f"{nome} tem {idade} anos"

info = {"nome": "Alice", "idade": 30}
apresentar(**info)              # equivale a apresentar(nome="Alice", idade=30)
```

É preciso distinguir bem: `**kwargs` em uma **definição** de função COLETA os argumentos nomeados em excesso em um dict (visto acima); `**meu_dict` em uma **chamada** faz o oposto, DESEMPACOTA um dict já existente para espalhá-lo em argumentos.

## Argumentos apenas por palavra-chave

Um `*` sozinho na assinatura obriga tudo que segue a ser passado por nome, nunca por posição:

```python
def criar_usuario(nome, *, email, ativo=True):
    return {"nome": nome, "email": email, "ativo": ativo}

criar_usuario("Joao", email="joao@exemplo.com")  # OK
criar_usuario("Joao", "joao@exemplo.com")        # TypeError: email deve ser nomeado
```

## As funções lambda

Uma função anônima, limitada a uma única expressão (sem `return` explícito, sem bloco multi-linha):

```python
dobro = lambda x: x * 2
dobro(5)   # 10

# uso tipico: como argumento de uma função que espera um callback
numeros = [5, 2, 8, 1]
numeros_ordenados = sorted(numeros, key=lambda x: -x)  # ordem decrescente
```

## O escopo: onde um nome existe

O **escopo** de um nome (de uma variável) é a parte do programa em que esse nome designa essa variável. Um nome atribuído (com `=`, `+=`...) dentro de uma função é **local**: só existe durante a chamada, nessa função. Um nome atribuído fora de qualquer função é **global**.

```python
x = 1             # x global, criado fora de qualquer função

def tentar():
    x = 99        # cria OUTRO x, local a tentar()

tentar()          # executa a função
print(x)          # 1 -> o x de fora não mudou

def modificar():
    global x      # nesta função, x designa o x global
    x = 99        # portanto modifica o x de fora

modificar()       # executa a função
print(x)          # 99
```

O Python decide que um nome é local lendo a função **inteira** antes de executá-la. Lê-lo antes de atribuí-lo na mesma função lança então uma [exceção](/?c=langages&s=python&p=gestion-des-erreurs) (um erro que interrompe o programa), `UnboundLocalError` ("variável local sem valor"), mesmo que exista um nome igual fora.

```python
total = 10             # total global

def adicionar():
    # UnboundLocalError: "+=" atribui total, então total é local e ainda não tem valor
    total += 1

adicionar()            # o erro ocorre durante esta chamada
```

| Na função | O nome designa |
|---|---|
| apenas lido, nunca atribuído | o nome encontrado fora (função envolvente, depois global) |
| atribuído em algum lugar | um nome local, na função inteira |
| declarado `global x` | o nome global |
| declarado `nonlocal x` | o nome de uma função envolvente (veja abaixo) |

## Closures e `nonlocal`

Uma função aninhada pode ler as variáveis da função envolvente; para **modificá-las**, `nonlocal` é necessário:

```python
def contador():
    total = 0

    def incrementar():
        # sem isso, "total += 1" criaria uma nova variável LOCAL a incrementar()
        nonlocal total
        total += 1
        return total

    return incrementar

contar = contador()
contar()  # 1
contar()  # 2 -> "total" foi realmente preservado entre as chamadas
```

Uma **closure** é essa função aninhada que mantém o acesso às variáveis da função envolvente, mesmo depois que esta termina. Veja também [Os decoradores](/?c=langages-de-programmation&s=python&p=decorateurs), que se apoia diretamente nesse mecanismo.

## As armadilhas

| Armadilha | Consequência | O que fazer |
|---|---|---|
| Um objeto mutável (modificável no local: lista, dicionário) como valor padrão | É compartilhado entre todas as chamadas, não recriado a cada vez | `None` por padrão, objeto criado na função |
| Atribuir um nome global em uma função sem `global` | Cria-se um nome local, o global não muda | Retornar o valor com `return` |
| Ler um nome antes de atribuí-lo na mesma função | `UnboundLocalError` | Passá-lo como parâmetro, ou declará-lo `global` ou `nonlocal` |
| `**kwargs` no lugar de argumentos conhecidos | Um esquecimento passa despercebido | Nomear os parâmetros |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| `None` como valor padrão de um parâmetro mutável, depois criar o objeto na função | Cada chamada tem seu próprio objeto |
| Receber valores como parâmetros e devolvê-los com `return`, em vez de `global` | Vê-se na chamada o que entra e o que sai |
| Reservar `*args` e `**kwargs` aos casos em que o número de argumentos é realmente variável | O Python sinaliza um argumento esquecido |

## O que reter

| | |
|---|---|
| **Para lembrar** | Uma função Python é um objeto de primeira classe (armazenável, passável como argumento). `*args`/`**kwargs` gerenciam um número variável de argumentos (tupla e dicionário); `*lista` e `**dicionario` os desempacotam na chamada. Um nome atribuído em uma função é local a ela, salvo `global` ou `nonlocal`. uma closure mantém acesso às variáveis de sua função envolvente. |
| **Ferramentas utilizáveis** | Parâmetros padrão, argumentos apenas por palavra-chave (`*`), lambdas, `global`, `nonlocal`. |
