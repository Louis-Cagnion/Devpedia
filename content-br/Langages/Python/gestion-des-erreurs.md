---
order: 7
---

# O tratamento de erros

Python sinaliza um erro lançando uma **exceção**, que interrompe a execução normal do programa a menos que seja interceptada por um bloco `try`/`except`, um mecanismo semelhante às exceções [PHP](/?c=langages-de-programmation&s=php&p=php) modernas (`throw`/`catch`).

## Ler um rastreamento de chamadas

Quando uma exceção não é interceptada, o Python para e exibe um **rastreamento de chamadas** (*traceback*): a lista das chamadas de funções que levaram ao erro.

```python
def media(notas):
    # divide a soma das notas pela quantidade delas
    return sum(notas) / len(notas)

def exibir(notas):
    print(media(notas))    # chama media()

exibir([])                 # lista vazia: len() vale 0
```

Saída obtida (o caminho depende da sua máquina):

```text
Traceback (most recent call last):          <- "chamada mais recente por último"
  File "/home/alice/medias.py", line 8, in <module>     <- 1ª chamada, fora de qualquer função
    exibir([])                 # lista vazia: len() vale 0
    ^^^^^^^^^^
  File "/home/alice/medias.py", line 6, in exibir       <- depois em exibir()
    print(media(notas))    # chama media()
          ^^^^^^^^^^^^                                  <- a parte em causa
  File "/home/alice/medias.py", line 3, in media        <- chamada mais recente
    return sum(notas) / len(notas)                      <- a linha que falhou
           ~~~~~~~~~~~^~~~~~~~~~~~
ZeroDivisionError: division by zero                     <- tipo e mensagem da exceção
```

As setas `<-` são anotações acrescentadas aqui, o Python não as exibe.

| O que ler, nesta ordem | O que se encontra |
|---|---|
| A última linha | O tipo da exceção e sua mensagem |
| O bloco `File` logo acima | O arquivo, o número e o texto da linha que falhou |
| Os blocos anteriores, subindo | Quem chamou essa função, depois quem chamou o chamador |

## `try` / `except`

```python
try:
    resultado = 10 / 0
except ZeroDivisionError:
    print("Impossível dividir por zero")
```

## Interceptar vários tipos de exceções

```python
try:
    numero = int(input("Digite um número: "))
    resultado = 10 / numero
except ValueError:
    print("Isso não é um número válido")
except ZeroDivisionError:
    print("Impossível dividir por zero")
except Exception as erro:   # pega todo o resto -> deve ficar por Último
    print(f"Erro inesperado: {erro}")
```

> **Nota:** interceptar `Exception` de forma muito ampla (ou pior, um `except:` puro, sem tipo) esconde erros de programação que deveriam, em vez disso, travar o programa para serem corrigidos: reservar para os casos em que a falha é realmente esperada e já tratada logo depois.

## `else` e `finally`

```python
try:
    arquivo = open("dados.txt")
except FileNotFoundError:
    print("Arquivo não encontrado")
else:
    print("Arquivo aberto com sucesso")    # executado APENAS se nenhuma exceção
    arquivo.close()
finally:
    print("Tentativa concluida")           # executado EM TODOS OS CASOS, exceção ou não
```

`finally` é usado tipicamente para liberar um recurso (fechar um arquivo, uma conexão...) tenha havido erro ou não.

## Os modos de `open()`

`open(caminho)` (visto acima) abre por padrão em **leitura**. Um segundo argumento precisa o modo de abertura:

| Modo | Significa | Se o arquivo já existe |
|---|---|---|
| `"r"` | Leitura (padrão) | Lê seu conteúdo |
| `"w"` | Escrita | **SOBRESCREVE** todo o conteúdo existente |
| `"a"` | Anexar (*append*) | Escreve na SEQUÊNCIA, sem apagar nada |
| `"x"` | Criação exclusiva | Falha com `FileExistsError` |

```python
with open("log.txt", "a", encoding="utf-8") as f:
    f.write("Nova linha\n")   # adicionada ao final, o conteúdo anterior permanece intacto
```

> **Armadilha:** confundir `"w"` e `"a"` faz perder silenciosamente o conteúdo existente de um arquivo (`"w"` o sobrescreve já na abertura, antes mesmo de escrever qualquer coisa). Reservar `"w"` para um arquivo que se queira substituir deliberadamente.

> **Nota:** um arquivo aberto com `"a"` para ficar aberto durante toda a duração de um programa (ex. um arquivo de log) geralmente dispensa `with`, já que o recurso NÃO deve ser liberado após um único bloco: `with` continua preferível em todos os outros casos.

## Lançar suas próprias exceções

```python
def calcular_idade(ano_nascimento):
    if ano_nascimento > 2026:
        raise ValueError("O ano de nascimento não pode estar no futuro")
    return 2026 - ano_nascimento
```

## Criar uma exceção personalizada

```python
class SaldoInsuficienteError(Exception):
    pass

def sacar(saldo, valor):
    if valor > saldo:
        mensagem = f"Saldo de {saldo}R$ insuficiente para sacar {valor}R$"
        raise SaldoInsuficienteError(mensagem)
    return saldo - valor

try:
    sacar(100, 150)
except SaldoInsuficienteError as erro:
    print(erro)
```

Uma exceção personalizada herda de `Exception` (ou de uma subclasse mais precisa), o que permite distingui-la das outras em um `except` direcionado, em vez de depender de uma mensagem de erro genérica.

## Encadeando uma exceção com `raise ... from`

Quando uma função intercepta uma exceção técnica e lança outra mais significativa para quem chama (um erro "de negócio"), `raise ... from` mantém um rastro da causa original:

```python
class ConfigurationError(Exception):
    pass

def carregar_configuracao(caminho):
    try:
        with open(caminho) as arquivo:
            return arquivo.read()
    except FileNotFoundError as erro:
        raise ConfigurationError(f"Configuração não encontrada: {caminho}") from erro

try:
    carregar_configuracao("config.ini")
except ConfigurationError as erro:
    print(erro)              # mensagem de negócio, legível por quem chama
    print(erro.__cause__)    # FileNotFoundError original, ainda acessível
```

Quem chama pode interceptar apenas `ConfigurationError` (sem conhecer `FileNotFoundError`), mantendo, via `__cause__`, a exceção técnica completa para depuração.

| Forma | O que é mantido | Mensagem exibida no traceback |
|---|---|---|
| `raise Nova(...)` (sem `from`, dentro de um `except`) | Encadeamento implícito (`__context__`) | "During handling of the above exception, another exception occurred" |
| `raise Nova(...) from erro` | Encadeamento explícito (`__cause__`) | "The above exception was the direct cause of the following exception" |
| `raise Nova(...) from None` | Nada: a causa original é apagada | Nenhum rastro da exceção original |

> **Armadilha:** `raise ... from None` faz a exceção original desaparecer do traceback, inclusive nos logs. Reservar para os casos em que o detalhe técnico realmente não acrescenta nada para quem chama; na dúvida, manter `from erro` em vez de cortar o rastro.

## Verificar uma hipótese com `assert`

`assert condicao, mensagem` não faz nada se a condição for verdadeira, e lança `AssertionError` com a mensagem se for falsa. Serve para verificar o que o programa supõe sempre verdadeiro (uma **hipótese interna**) e para escrever [testes](/?c=tests&p=tests-unitaires).

```python
def media(notas):
    # hipótese: o código chamador nunca fornece uma lista vazia
    assert len(notas) > 0, "lista de notas vazia"
    return sum(notas) / len(notas)

media([])   # AssertionError: lista de notas vazia
```

**Nunca para controlar uma entrada externa** (digitação, arquivo, rede): o Python executado com a opção `-O` ("otimizar"), ou com a [variável de ambiente](/?c=langages&s=python&p=modules-et-environnements) `PYTHONOPTIMIZE=1` (um ajuste passado ao programa pelo sistema), **remove** todos os `assert`. A constante `__debug__` vale então `False`, em vez do `True` habitual.

```bash
python3 programa.py                   # os assert são executados
python3 -O programa.py                # os assert são removidos
# mesmo efeito que -O, só para este comando
PYTHONOPTIMIZE=1 python3 programa.py
```

Para uma entrada, escreve-se um teste que permanece sempre ativo:

```python
def ler_idade(texto):
    idade = int(texto)        # ValueError se o texto não for um número
    if idade < 0:             # controle mantido mesmo com -O
        raise ValueError("a idade não pode ser negativa")
    return idade              # a idade é válida
```

## O gerenciador de contexto `with`

`with` garante que um recurso seja liberado corretamente, **mesmo em caso de exceção**: um arquivo aberto com `with` sempre se fecha automaticamente ao sair do bloco:

```python
with open("dados.txt") as arquivo:
    conteudo = arquivo.read()
# arquivo.close() é chamado automaticamente aqui, tenha tudo corrido bem ou não
```

> **Nota:** isso se apoia nos métodos especiais `__enter__`/`__exit__` (veja [A programação orientada a objetos](/?c=langages-de-programmation&s=python&p=poo)); qualquer classe personalizada pode definir esses dois métodos para se tornar utilizável com `with` (ex. gerenciar a abertura/fechamento de uma conexão de rede ou banco de dados).

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Interceptar `Exception` (ou um `except:` puro) de forma muito ampla | Erros de programação ficam escondidos em vez de travar o programa para serem corrigidos |
| Abrir em `"w"` em vez de `"a"` | O conteúdo existente é perdido |
| `raise ... from None` | A exceção original desaparece do rastreamento |
| Controlar uma entrada externa com `assert` | O controle desaparece com `-O` ou `PYTHONOPTIMIZE=1` |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Interceptar o tipo de exceção mais preciso possível | Os outros erros continuam visíveis |
| Usar `with` para todo recurso a fechar ou liberar | Ele é fechado mesmo após um erro |
| Encadear com `raise ... from erro` para converter um erro técnico em erro de negócio (compreensível para o domínio do programa) | A causa original é preservada |
| Ler o rastreamento começando pela última linha | Ela nomeia o erro |
| `assert` para as hipóteses internas e os testes, `if ... raise ValueError(...)` para as entradas | O controle das entradas fica sempre ativo |

## O que reter

| | |
|---|---|
| **Para lembrar** | `try`/`except`/`else`/`finally` estrutura o tratamento de erros. `with` garante que um recurso seja liberado mesmo em caso de exceção, via `__enter__`/`__exit__`. Um rastreamento de chamadas vai da chamada mais antiga à mais recente e termina com o tipo e a mensagem da exceção. `assert` pode ser removido por `-O`. |
| **Ferramentas utilizáveis** | Exceções personalizadas (herdam de `Exception`), `with`, `raise`, `assert`. |
