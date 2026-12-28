---
order: 14
---

# Construir uma CLI com `argparse`

Uma **CLI** (*Command-Line Interface*, interface de linha de comando) é um programa controlado por comandos digitados em um [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), em vez de cliques: `git`, `ls` ou o script `pdf_parser.py` deste capítulo são exemplos. As palavras digitadas depois do nome do programa são seus **argumentos**. **[`argparse`](https://docs.python.org/3/library/argparse.html)**, um [módulo](/?c=langages&s=python&p=modules-et-environnements) da biblioteca padrão (entregue com o Python), os lê a partir de uma simples descrição do que se espera.

## Sem `argparse`: ler `sys.argv` você mesmo

Um script Python recebe as palavras da linha de comando em `sys.argv`, uma [lista](/?c=langages&s=python&p=listes-et-tuples) de [strings](/?c=langages&s=python&p=variables) (texto). O elemento 0 é o nome do script, como [`argv[0]` em C](/?c=langages&s=c&p=argc-et-argv), e `len(sys.argv)` (o número de elementos) faz o papel de `argc`: o Python não tem um contador separado.

```python
# argv.py
import sys  # módulo que dá acesso à linha de comando

print(sys.argv)       # a lista das palavras recebidas
print(len(sys.argv))  # o número de palavras, incluindo o nome do script
```

Executa-se o script com `python3`, o **interpretador** (o programa que lê e executa o código Python):

```bash
python3 argv.py --port 8080  # ['argv.py', '--port', '8080'] e depois 3
python3 argv.py 8080         # ['argv.py', '8080'] e depois 2, sem nenhum erro
```

O que se constata, e o que a leitura manual deixa por escrever:

| Constatação sobre `sys.argv` | O que é preciso escrever |
|---|---|
| Tudo continua string (`'8080'` não é um número) | A conversão |
| Nada liga `--port` a `8080` | A divisão em opções e valores |
| O Python aceita qualquer palavra | As verificações e as mensagens de erro |
| Nenhuma descrição dos argumentos | O texto de ajuda |

A leitura manual deixa todas as escolhas livres; `argparse` faz esse trabalho por você.

## Argumentos posicionais e opcionais

Cria-se um **analisador** (`parser`), **declaram-se** nele os argumentos esperados com `add_argument`, depois pede-se que ele **leia** a linha de comando com `parse_args`. A ordem importa: `parse_args` só conhece o que já foi declarado.

```python
# conversor.py
import argparse  # o módulo que analisa a linha de comando

parser = argparse.ArgumentParser(prog="conversor")  # o analisador, chamado "conversor"
# posicional: obrigatório, identificado pela posição
parser.add_argument("arquivo", help="Caminho do arquivo a converter")
# opcional (uma "opção"): identificado pelo nome, "--" na frente
parser.add_argument("--formato", default="json", help="Formato de saída")

args = parser.parse_args()  # lê sys.argv e guarda os valores em args
print(args.arquivo, args.formato)  # cada valor é lido depois de um ponto
```

O valor `default=` é usado quando a opção não é digitada:

```bash
python3 conversor.py relatório.csv                # relatório.csv json
python3 conversor.py relatório.csv --formato=xml  # relatório.csv xml
python3 conversor.py relatório.csv --formato xml  # relatório.csv xml (mesma coisa)
```

| | Posicional | Opcional |
|---|---|---|
| Declaração | `add_argument("nome")` | `add_argument("--nome")` |
| Identificado por | Sua posição no comando | Seu nome, precedido de `--` |
| Obrigatório por padrão? | Sim | Não, salvo `required=True` |
| Leitura | `args.nome` | `args.nome` (sem o `--`) |

### Uma opção ausente vale `None`

Sem `default=`, uma opção não digitada vale [`None`](/?c=langages&s=python&p=variables), o valor que significa "nada": nem `0`, nem uma string vazia. E só os argumentos declarados são aceitos.

```python
# executar.py
import argparse  # o módulo que analisa a linha de comando

parser = argparse.ArgumentParser()  # sem prog=: usa-se o nome do script
parser.add_argument("--port")       # declara só a opção --port
args = parser.parse_args()          # lê a linha de comando
print(args.port)                    # exibe o valor recebido, ou None
```

| Comando | Resultado |
|---|---|
| `python3 executar.py --port 8080` | Exibe `8080` |
| `python3 executar.py` | Exibe `None` |
| `python3 executar.py 8080` | `executar.py: error: unrecognized arguments: 8080`, código de saída 2 |

O **[código de saída](/?c=langages&s=bash&p=scripts-et-shebang)** é o número que um programa retorna ao terminar (`0` = sucesso). Aqui, `8080` sozinho não é reconhecido: nenhum argumento posicional foi declarado. Um cálculo sobre uma opção ausente falha com uma [exceção](/?c=langages&s=python&p=gestion-des-erreurs) (um erro que interrompe o programa se nada o tratar):

```python
# calc.py
import argparse  # o módulo que analisa a linha de comando

parser = argparse.ArgumentParser()        # o analisador
parser.add_argument("--port", type=int)   # convertida em inteiro se for digitada
args = parser.parse_args()                # sem --port, args.port vale None
print(args.port + 1)                      # None + 1 é impossível
```

Executado sem `--port`, o programa exibe na última linha:

```
TypeError: unsupported operand type(s) for +: 'NoneType' and 'int'
```

É preciso então definir um `default=`, exigir a opção com `required=True`, ou testar `if args.port is None` antes do cálculo.

> **Armadilha:** `argparse` aceita por padrão o começo de um nome de opção se ele designar uma única opção: `python3 executar.py --po 8080` exibe `8080`. `ArgumentParser(allow_abbrev=False)` proíbe isso.

## Tipos, valores padrão, flags booleanas

`type=` indica a [função](/?c=langages&s=python&p=fonctions) que converte a string recebida (`int` para um inteiro). Uma **flag** é uma opção sem valor: só sua presença conta. Ela dá um **booleano** (`True`, verdadeiro, ou `False`, falso).

```python
import argparse  # o módulo que analisa a linha de comando

parser = argparse.ArgumentParser()  # um novo analisador
parser.add_argument("--repeticoes", type=int, default=1)  # convertida em inteiro
parser.add_argument("--verboso", action="store_true")     # presente: True, ausente: False

# a lista fornecida substitui a linha de comando
args = parser.parse_args(["--repeticoes", "3", "--verboso"])
print(args.repeticoes, args.verboso)  # 3 True
```

> **Armadilha:** sem `type=int`, `args.repeticoes` continua sendo uma **string** (`"3"`), mesmo que "pareça" um número: `args.repeticoes * 2` dá `"33"` (repetição de string), não `6`.
>
> **Boa prática:** especificar `type=` assim que um argumento espera algo diferente de uma string. Se a conversão falhar (`--repeticoes abc`), o próprio `argparse` exibe `argument --repeticoes: invalid int value: 'abc'`, em vez de um erro confuso mais adiante no programa.

## A ajuda gerada automaticamente

`argparse` constrói a opção `--help` a partir dos `help=` fornecidos em cada argumento. Para o script `conversor.py`:

```bash
python3 conversor.py --help  # exibe o texto abaixo e termina
# usage: conversor [-h] [--formato FORMATO] arquivo
#
# positional arguments:
#   arquivo            Caminho do arquivo a converter
#
# options:
#   -h, --help         show this help message and exit
#   --formato FORMATO  Formato de saída
```

Os colchetes indicam o que é facultativo; `-h` é a forma curta de `--help`.

> **Boa prática:** fornecer `help=` em cada argumento, mesmo óbvio: é esse texto que um usuário que descobre a ferramenta meses depois vai ler.

## As subcommands: várias ações em um único programa

Uma ferramenta que oferece várias ações (`git commit`, `git push`, [`docker run`](/?c=infrastructure-devops&s=docker&p=commandes-essentielles)...) as agrupa em **subcomandos**, cada um com seus próprios argumentos. `add_subparsers` constrói essa divisão:

```python
# pdf_parser.py
import argparse  # o módulo que analisa a linha de comando

parser = argparse.ArgumentParser(prog="pdf_parser")  # o analisador principal
# o grupo dos subcomandos: o nome deles será guardado em args.command
subcomandos = parser.add_subparsers(dest="command", required=True)

process_parser = subcomandos.add_parser("process", help="Processa um PDF")  # "process"
process_parser.add_argument("pdf_path", help="Caminho do PDF a processar")  # posicional
process_parser.add_argument("--marca", required=True, help="Identificador da marca")

args = parser.parse_args()  # lê a linha de comando

if args.command == "process":  # qual subcomando foi digitado?
    # f-string: as expressões entre chaves são substituídas pelo seu valor
    print(f"Processando {args.pdf_path} para a marca {args.marca}")
```

Com e sem a opção obrigatória:

```bash
python3 pdf_parser.py process relatório.pdf --marca peugeot
# Processando relatório.pdf para a marca peugeot

python3 pdf_parser.py process relatório.pdf
# pdf_parser process: error: the following arguments are required: --marca
```

- `dest="command"` nomeia o atributo (o valor guardado em `args`, aqui `args.command`) que contém o nome do subcomando usado, a ser testado depois com um [`if`](/?c=langages&s=python&p=conditions).
- Cada subcomando criado por `add_parser(...)` é um `ArgumentParser` completo, com seus próprios argumentos.

> **Armadilha:** omitir `required=True` em `add_subparsers()`. Executado sem subcomando, o programa então deixa `args.command` em `None`, sem erro, e continua até falhar mais adiante de forma confusa.
>
> **Boa prática:** declarar `required=True` assim que um subcomando for necessário; `argparse` então recusa o comando com uma mensagem explícita.

## Tornar uma CLI testável: não ler `sys.argv` diretamente

`parse_args()` sem argumento lê `sys.argv`: prático no uso, mas um [teste unitário](/?c=tests&p=tests-unitaires) (código que verifica automaticamente uma função) teria então de executar um programa separado. A solução: receber os argumentos como parâmetro, com `None` por padrão para recorrer a `sys.argv`.

```python
# pdf_ferramenta.py
import argparse  # o módulo que analisa a linha de comando
import sys       # fornece sys.exit

def main(argv: list[str] | None = None) -> int:  # argv: lista de strings ou None
    parser = argparse.ArgumentParser(prog="pdf_ferramenta")  # o analisador
    parser.add_argument("pdf_path")  # um argumento posicional
    # argv=None: argparse lê sys.argv; senão, a lista fornecida
    args = parser.parse_args(argv)
    print(f"Processando {args.pdf_path}")  # o trabalho do programa
    return 0  # 0 = sucesso

if __name__ == "__main__":  # verdadeiro se o arquivo é executado, falso se é importado
    sys.exit(main())  # o valor retornado vira o código de saída
```

Um teste chama então a função diretamente, sem terminal, e verifica o valor retornado:

```python
from pdf_ferramenta import main  # importa a função sem executar o programa

# assert lança uma exceção se a condição for falsa
assert main(["test.pdf"]) == 0
```

> **Nota:** `sys.exit(x)` lança a exceção `SystemExit(x)`: escrever `raise SystemExit(x)` tem o mesmo efeito. `raise SystemExit("mensagem")` interrompe o programa exibindo a mensagem (código de saída 1), sem precisar importar `sys`.

## As armadilhas

| Armadilha | Consequência | O que fazer |
|---|---|---|
| Opção sem `default=` não digitada | Ela vale `None`: um cálculo lança `TypeError` | `default=`, `required=True` ou teste `is None` |
| Palavra digitada sem argumento declarado para ela | `unrecognized arguments`, código de saída 2 | Declarar o argumento antes de `parse_args` |
| Argumento numérico sem `type=` | Continua string (`"3" * 2` dá `"33"`) | `type=int` |
| Nome de opção abreviado | `--po` é aceito como `--port` | `allow_abbrev=False` |
| `add_subparsers()` sem `required=True` | `args.command` pode valer `None` sem erro | `required=True` |

## Boas práticas

- Fornecer `help=` em cada argumento.
- Especificar `type=` para tudo o que não é texto.
- Aceitar `argv` como parâmetro de `main()` para poder testá-la.

## O que reter

| Noção | O que reter |
|---|---|
| `sys.argv` | Lista de strings; o elemento 0 é o nome do script |
| `argparse` | Declarar (`add_argument`) e depois ler (`parse_args`): argumentos posicionais, opcionais, tipados |
| Ajustes de um argumento | `type=`, `default=`, `required=`, `help=`, `action="store_true"` |
| Opção ausente sem `default=` | `None` |
| `--help` | Gerada automaticamente |
| Subcomandos | `add_subparsers(dest=..., required=True)` agrupa várias ações |
