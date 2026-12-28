---
order: 15
---

# Testar em Python sem rede: unittest e os mocks

Como testar uma função que não serve para devolver um valor, mas para exibir texto ou consultar um servidor? O Python fornece o necessário para capturar o que é exibido e substituir a rede por uma resposta falsa, sem instalar nada.

Este capítulo supõe conhecidos [o terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) (a janela onde se digitam comandos), [as funções](/?c=langages&s=python&p=fonctions), [os módulos](/?c=langages&s=python&p=modules-et-environnements) (um arquivo `.py` do qual se importam nomes), [as classes](/?c=langages&s=python&p=poo) e [as exceções e o `with`](/?c=langages&s=python&p=gestion-des-erreurs). Os [testes unitários](/?c=tests&p=tests-unitaires) (verificar uma função sozinha, sem dependência externa) explicam o que é um bom teste.

## `unittest`: o banco de testes do Python

O [`unittest`](https://docs.python.org/pt-br/3/library/unittest.html) vem com o Python. Ele encontra os testes, os executa e exibe um relatório. Eis uma primeira função a testar: ela **exibe** e não devolve nada.

```python
# arquivo livros.py
def exibir_atrasos(nomes):
    """Exibe uma linha por pessoa em atraso."""
    for nome in nomes:                    # uma pessoa por vez
        print(f"Atraso: {nome}")          # exibe, e não devolve nada
```

| Regra | Detalhe |
|---|---|
| Nome do arquivo de testes | começa com `test`, por exemplo `test_livros.py` |
| Grupo de testes | uma classe que herda de `unittest.TestCase` |
| Teste | um método (função de uma classe) cujo nome começa com `test_` |
| `self` | o primeiro parâmetro de cada método: o próprio objeto de teste |
| Verificação | `self.assertEqual(obtido, esperado)`: o teste falha se os dois diferirem |

## Capturar o que uma função exibe

`print` escreve na **saída padrão**, o canal de texto que normalmente chega à tela (veja [os fluxos padrão](/?c=langages&s=python&p=sous-processus-et-flux-standard)). Como a função não devolve nada, o teste desvia esse canal para a memória.

```python
# arquivo test_livros.py
import contextlib                          # ferramentas em torno do "with"
import io                                  # fluxos de texto ou de octetos na memória
import unittest                            # banco de testes que vem com o Python

from livros import exibir_atrasos          # a função a testar


class TestExibirAtrasos(unittest.TestCase):      # um grupo de testes
    def test_uma_linha_por_pessoa(self):         # "test_" no início: um teste
        saida = io.StringIO()                    # tela falsa, na memória
        with contextlib.redirect_stdout(saida):  # o print escreve em "saida"
            exibir_atrasos(["Ana", "Léo"])       # chamada da função testada
        # compara todo o texto recebido com o esperado, quebras de linha incluídas
        self.assertEqual(saida.getvalue(), "Atraso: Ana\nAtraso: Léo\n")
```

| Elemento | Função |
|---|---|
| [`io.StringIO()`](https://docs.python.org/pt-br/3/library/io.html#io.StringIO) | um "arquivo" de texto que vive na memória |
| [`contextlib.redirect_stdout(saida)`](https://docs.python.org/pt-br/3/library/contextlib.html#contextlib.redirect_stdout) | durante o `with`, a saída padrão é substituída por `saida` |
| `saida.getvalue()` | todo o texto escrito, em uma única string |
| `\n` | a **quebra de linha**; o `print` acrescenta uma depois de cada chamada, por isso é preciso escrevê-la no texto esperado |

O redirecionamento não captura nem a saída de erro (o segundo canal, reservado às mensagens de erro), nem o que é exibido por outro programa lançado pela função.

## Executar os testes

No terminal, a partir da pasta dos arquivos:

```bash
python3 -m unittest        # procura os arquivos test*.py e executa seus testes
python3 -m unittest -v     # o mesmo, com uma linha por teste (v de "verbose", detalhado)
```

`-m` pede ao Python para executar um módulo pelo nome. O êxito se anuncia com `OK`; uma falha exibe `FAIL`, os dois valores comparados, e dá um [código de retorno](/?c=langages&s=python&p=sous-processus-et-flux-standard) (o número que o programa deixa ao terminar) diferente de `0`.

## O problema da rede

A função a seguir consulta uma **API**, um servidor que responde a programas (veja [API e HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http)). O endereço é fictício. O servidor responde em **JSON** (dados escritos em forma de texto, veja [ler e escrever JSON](/?c=langages&s=python&p=manipuler-des-fichiers-et-dossiers#ler-e-escrever-json)), e por **páginas**: pedem-se os livros 0 e 1, depois 2 e 3, até receber uma página vazia. É a **paginação**.

```python
# arquivo catalogo.py
import json                                  # conversão texto JSON <-> objetos Python
import urllib.request                        # requisições HTTP, vem com o Python

ENDERECO = "https://exemple.invalid/livros"  # endereço fictício, que não existe
TAMANHO = 2                                  # número de livros por página


def ler_titulos():
    """Devolve os títulos de todas as páginas do catálogo."""
    titulos = []                             # resultado, preenchido página a página
    inicio = 0                               # posição do primeiro livro pedido
    while True:                              # para no "return" mais abaixo
        endereco = f"{ENDERECO}?inicio={inicio}&tamanho={TAMANHO}"
        requisicao = urllib.request.Request(endereco)       # descreve o pedido
        with urllib.request.urlopen(requisicao) as resposta:  # o envia
            livros = json.load(resposta)["livros"]           # lê o JSON recebido
        if not livros:                       # página vazia: não há mais nada
            return titulos
        for livro in livros:
            titulos.append(livro["titulo"])  # guarda só o título
        inicio += TAMANHO                    # passa à página seguinte


def adicionar_livro(titulo):
    """Envia um livro ao catálogo e devolve seu número."""
    corpo = json.dumps({"titulo": titulo}).encode("utf-8")  # texto virado em octetos
    requisicao = urllib.request.Request(ENDERECO, data=corpo)  # com data: um POST
    with urllib.request.urlopen(requisicao) as resposta:
        return json.load(resposta)["id"]
```

| Elemento | Significado |
|---|---|
| `?inicio=0&tamanho=2` | os **parâmetros** do endereço: ajustes `nome=valor` separados por `&` |
| [`urlopen`](https://docs.python.org/pt-br/3/library/urllib.request.html) | a função que envia a requisição e devolve a resposta do servidor |
| `.encode("utf-8")` | transforma um texto em **octetos** (os números que circulam na rede) |
| `POST` | o método HTTP que envia um dado; sem `data`, a requisição é um `GET` (leitura) |

Chamar o servidor de verdade em um teste o tornaria lento, dependente da rede, e adicionaria livros de verdade.

## `patch`: substituir `urlopen` durante um teste

Um **mock** é um objeto falso que substitui um verdadeiro e anota como é chamado (veja [mocks, stubs e fakes](/?c=tests&p=mocks-stubs-et-fakes-en-detail)). O [`patch`](https://docs.python.org/pt-br/3/library/unittest.mock.html#patch), do módulo `unittest.mock`, coloca esse falso no lugar do nome indicado e devolve o verdadeiro na saída do `with`.

```text
  teste                 função testada              urlopen falsa
    |                          |                            |
    |--- adicionar_livro() --->|                            |
    |                          |--- urlopen(requisicao) --->|  anota a chamada
    |                          |<------ resposta falsa -----|
    |<----- número 7 ----------|                            |
    |--- relê as notas do falso (call_count, call_args) --->|
```

O teste **nunca** chama a função falsa ele mesmo: quem faz isso é a função testada.

```python
# arquivo test_adicao.py
import io
import json
import unittest
from unittest.mock import patch              # substitui um objeto durante um teste

from catalogo import adicionar_livro


class TestAdicionarLivro(unittest.TestCase):
    def test_envia_o_titulo_e_devolve_o_numero(self):
        resposta_falsa = io.BytesIO(b'{"id": 7}')      # o que o servidor enviaria
        with patch("urllib.request.urlopen") as falso:  # urlopen é substituída
            falso.return_value = resposta_falsa        # o que a falsa devolve
            numero = adicionar_livro("Dune")           # a função chama a falsa
        # depois do "with", a urlopen verdadeira voltou; "falso" guarda as anotações
        self.assertEqual(numero, 7)
        self.assertEqual(falso.call_count, 1)          # uma única chamada
        requisicao = falso.call_args.args[0]           # 1º argumento recebido
        self.assertEqual(requisicao.full_url, "https://exemple.invalid/livros")
        self.assertEqual(json.loads(requisicao.data), {"titulo": "Dune"})
        self.assertEqual(requisicao.get_method(), "POST")
```

| Elemento | Função |
|---|---|
| `io.BytesIO(b'...')` | octetos na memória; como uma resposta de verdade, tem `read()` (ler o conteúdo) e se usa com `with` |
| `b'...'` | uma string de octetos; só aceita caracteres sem acento (senão `"é".encode("utf-8")`) |
| `return_value` | o valor que a função falsa devolve a cada chamada |
| `call_count` | o número de chamadas recebidas |
| `call_args.args[0]` | o primeiro argumento da **última** chamada: aqui o objeto `Request` |
| `.full_url`, `.data` | o endereço completo e os dados enviados, lidos nesse objeto |

O texto dado ao `patch` é o caminho do nome **que o código testado usa**. Aqui o código escreve `urllib.request.urlopen`. Se tivesse escrito `from urllib.request import urlopen` em `catalogo.py`, seria preciso substituir `"catalogo.urlopen"`: substituir `"urllib.request.urlopen"` deixaria a cópia importada no lugar, e o teste iria para a rede (veja [onde substituir](https://docs.python.org/pt-br/3/library/unittest.mock.html#where-to-patch)).

## Várias chamadas: `side_effect`

`ler_titulos` chama `urlopen` uma vez por página. Um único `return_value` não basta: o `with` fecha a resposta depois da primeira leitura, e a segunda leitura falha com `ValueError: I/O operation on closed file`. O [`side_effect`](https://docs.python.org/pt-br/3/library/unittest.mock.html#unittest.mock.Mock.side_effect) recebe uma **lista**: cada chamada devolve o elemento seguinte.

```python
# arquivo test_paginas.py
import io
import json
import unittest
from unittest.mock import patch

from catalogo import ler_titulos


def resposta_falsa(conteudo):
    """Fabrica uma resposta: o JSON de "conteudo", em forma de octetos."""
    return io.BytesIO(json.dumps(conteudo).encode("utf-8"))


class TestLerTitulos(unittest.TestCase):
    def test_reune_todas_as_paginas(self):
        paginas = [                             # uma resposta por chamada esperada
            resposta_falsa({"livros": [{"titulo": "Dune"}, {"titulo": "Emma"}]}),
            resposta_falsa({"livros": [{"titulo": "Ubik"}]}),
            resposta_falsa({"livros": []}),     # página vazia: fim do catálogo
        ]
        with patch("urllib.request.urlopen", side_effect=paginas) as falso:
            titulos = ler_titulos()
        self.assertEqual(titulos, ["Dune", "Emma", "Ubik"])
        self.assertEqual(falso.call_count, 3)
        # endereço pedido em cada uma das três chamadas, em ordem
        enderecos = [chamada.args[0].full_url for chamada in falso.call_args_list]
        self.assertEqual(enderecos, [
            "https://exemple.invalid/livros?inicio=0&tamanho=2",
            "https://exemple.invalid/livros?inicio=2&tamanho=2",
            "https://exemple.invalid/livros?inicio=4&tamanho=2",
        ])
```

| Situação | O que acontece |
|---|---|
| Uma chamada, elemento disponível | a falsa devolve o elemento seguinte da lista |
| Lista esgotada, nova chamada | exceção [`StopIteration`](/?c=langages&s=python&p=iterateurs-et-generateurs) ("nada mais a fornecer") |
| `call_args_list` | a lista de todas as chamadas, enquanto `call_args` guarda só a última |

Um erro `StopIteration` em um teste assim significa que a função chamou mais vezes que o previsto: página vazia esquecida na lista, ou laço que não para.

## Provar que um teste serve: recolocar o bug

Um teste que nunca falhou não provou nada. Substitua `inicio += TAMANHO` por `inicio += 0` (a posição não avança mais) e execute de novo.

| Teste | Resultado com o bug |
|---|---|
| Verifica só os títulos e `call_count` | **passa**: a `urlopen` falsa aceita qualquer endereço e serve as páginas em ordem |
| Verifica também os endereços (`test_paginas.py` acima) | **falha**: `AssertionError: Lists differ`, com três vezes `inicio=0` |

Depois recoloque `inicio += TAMANHO`.

## As armadilhas

| Armadilha | O que acontece | O que fazer |
|---|---|---|
| Dar à resposta falsa a forma do **resultado** (`["Dune"]`) em vez da do servidor (`{"livros": [...]}`) | `TypeError: list indices must be integers or slices, not str` | copiar a forma descrita pela documentação da API |
| Escrever o JSON falso à mão com apóstrofos (`{'titulo': 'Dune'}`) | `JSONDecodeError`: o JSON só aceita aspas duplas | fabricar o texto com `json.dumps` |
| Calcular o valor esperado com o mesmo código da função testada | o teste sempre concorda com ela, bug incluído | escrever o valor esperado por extenso |
| Não verificar o endereço pedido | um deslocamento de página que não avança passa despercebido | verificar o `full_url` de cada chamada |
| Substituir o nome errado | a função de verdade vai para a rede | mirar o nome que o código testado usa |

```python
# Valor esperado copiado do código testado: um defeito comum passa despercebido
esperado = "".join(f"Atraso: {nome}\n" for nome in nomes)

# Valor esperado escrito à mão: o teste tem sua própria referência
esperado = "Atraso: Ana\nAtraso: Léo\n"
```

Uma resposta falsa também não prova que o servidor de verdade aceita a requisição: veja [o que uma resposta falsa nunca verifica](/?c=tests&p=mocks-stubs-et-fakes-en-detail#o-que-uma-resposta-falsa-nunca-verifica).

## Boas práticas

| Prática | Por quê |
|---|---|
| `patch` em um `with` | a `urlopen` verdadeira volta, mesmo se o teste falhar |
| Uma lista `side_effect` com o comprimento exato das chamadas esperadas | uma chamada a mais é sinalizada |
| Verificar o endereço e os dados enviados, não só o resultado | a função falsa aceita tudo |
| Recolocar o bug e ver o teste falhar | prova de que o teste o detecta |

## O que reter

| | |
|---|---|
| **A reter** | `unittest` executa os métodos `test_*` de uma classe `TestCase`. `redirect_stdout` captura a exibição. `patch` substitui uma função durante um `with`; a função testada chama a falsa. |
| **Ferramentas utilizáveis** | `io.StringIO`, `io.BytesIO`, `contextlib.redirect_stdout`, `unittest.mock.patch` com `return_value`, `side_effect`, `call_args`, `call_args_list`, `call_count`. |
| **Armadilhas a evitar** | Uma resposta falsa com a forma errada. Um valor esperado calculado como o código testado. Um endereço nunca verificado. |
| **Boas práticas** | Escrever os valores esperados à mão, verificar o que é enviado, conferir que o teste falha quando o bug está lá. |
