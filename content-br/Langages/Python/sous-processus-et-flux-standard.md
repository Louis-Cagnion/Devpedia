---
order: 17
---

# Subprocessos e redirecionamento dos fluxos padrão

Um programa Python pode executar OUTRO programa (módulo `subprocess`) e mudar o destino da sua própria exibição (`sys.stdout`/`sys.stderr`). Um **[processo](/?c=langages&s=bash&p=gestion-des-processus)** é um programa em execução; o que um processo lança é seu **subprocesso**, ou **filho**, e ele próprio é o **pai**.

Cada processo dispõe de três **fluxos padrão**, canais por onde o texto entra e sai:

| Fluxo | Nome em Python | Papel | Por padrão |
|---|---|---|---|
| Entrada padrão | `sys.stdin` | O que o programa lê | O teclado |
| Saída padrão | `sys.stdout` | O que o programa exibe (`print`) | A tela |
| Saída de erro | `sys.stderr` | As mensagens de erro | A tela |

## Lançar um programa externo: `subprocess`

[`subprocess.run()`](https://docs.python.org/3/library/subprocess.html) executa um programa e espera seu fim: a chamada é **bloqueante**. O exemplo usa `ls -la`, o comando do Linux e do macOS que lista uma pasta.

```python
import subprocess  # o módulo que executa outros programas

# capture_output: recupera a exibição; text: a entrega em texto, não em bytes
resultado = subprocess.run(["ls", "-la"], capture_output=True, text=True)  # BLOQUEANTE
print(resultado.returncode)  # código de saída: 0 = sucesso, outro valor = falha
print(resultado.stdout)      # o que o programa exibiu
```

`subprocess.Popen()` executa o programa e devolve o controle imediatamente (**não bloqueante**):

```python
import subprocess  # o módulo que executa outros programas

processo = subprocess.Popen(["ls", "-la"])  # inicia sem esperar
# ... fazer outra coisa enquanto "processo" é executado ...
processo.poll()  # None se ainda em execução, senão o código de saída
processo.wait()  # espera o fim
```

| Função | Espera o fim? | Uso |
|---|---|---|
| `subprocess.run()` | Sim | O caso comum: um programa, depois o resto |
| `subprocess.Popen()` | Não | Executar VÁRIOS programas sem esperar cada um |

> **Armadilha:** um filho terminado cujo código de saída o pai não leu continua sendo um **zumbi**: não executa mais, mas sua entrada permanece na lista de [processos](/?c=langages&s=c&p=processus) do sistema enquanto o pai viver. Chamar `.wait()` (ou `.poll()` depois do fim) o libera.

### A lista: um elemento por palavra

Quando se passa uma lista, cada elemento vira uma palavra recebida pelo programa executado. Um script Python as encontra no seu [`sys.argv`](/?c=langages&s=python&p=cli-avec-argparse), sem o nome do interpretador (`python3`).

```python
# servidor.py
import sys  # dá acesso às palavras recebidas

print(sys.argv)  # exibe a lista das palavras recebidas
```

Uma flag (`--port`) e seu valor são duas palavras, portanto dois elementos:

```python
import subprocess  # o módulo que executa outros programas

# exibe: ['servidor.py', '--port', '8001']
subprocess.run(["python3", "servidor.py", "--port", "8001"])
# exibe: ['servidor.py', '--port 8001'] (uma única palavra, espaço incluído)
subprocess.run(["python3", "servidor.py", "--port 8001"])
# str() converte um número em texto
subprocess.run(["python3", "servidor.py", "--port", str(8002)])
```

| O que se coloca na lista | Efeito |
|---|---|
| `"--port", "8001"` | Duas palavras: correto |
| `"--port 8001"` | Uma única palavra: um script que usa `argparse` com `--port` responde `unrecognized arguments: --port 8001` |
| `8001` (um número) | `TypeError: expected str, bytes or os.PathLike object, not int` |

Para dar um valor diferente a cada filho, escreve-se uma lista por filho (8001 para um, 8002 para o outro).

### A string de comando e `shell=True`

Um **[shell](/?c=langages&s=bash&p=architecture-dun-shell)** é o programa que interpreta os comandos digitados em um terminal. Com `shell=True`, `subprocess` entrega uma string a um shell (no Linux, `/bin/sh`), e é o shell, não o Python, que a divide em palavras.

```python
import subprocess  # o módulo que executa outros programas

# o shell divide: ['servidor.py', '--port', '8001']
subprocess.run("python3 servidor.py --port 8001", shell=True)
# sem shell=True, a string INTEIRA é procurada como nome de programa:
# FileNotFoundError
subprocess.run("python3 servidor.py --port 8001")
```

Um nome de arquivo que contém um espaço mostra a diferença:

```python
import subprocess  # o módulo que executa outros programas

# o shell corta em dois: python3 não encontra o arquivo "meu"
subprocess.run("python3 meu servidor.py", shell=True)
# a lista mantém o nome inteiro: o arquivo "meu servidor.py" é executado
subprocess.run(["python3", "meu servidor.py"])
```

| Forma | Vantagem | Inconveniente |
|---|---|---|
| Lista | Cada valor continua uma única palavra | Mais longa de escrever |
| String com `shell=True` | Curta; [pipes e redirecionamentos](/?c=langages&s=bash&p=redirections-et-pipes) do shell | Divisão feita pelo shell, injeção possível |

Um **pipe** (`|`) envia a saída de um programa para a entrada de outro; um **redirecionamento** (`>`) a envia para um arquivo. A **[injeção de comando](/?c=securite&s=cybersecurite&p=injections-au-dela-du-sql)** ocorre quando um valor vindo de fora, colocado na string, é executado como comando: com `"echo " + valor` e o valor `a; echo INJETADO`, o shell executa dois comandos.

## `sys.executable`: o caminho do interpretador em execução

`sys.executable` contém o caminho completo do **interpretador**, o programa que executa o código Python atual.

```python
import subprocess  # o módulo que executa outros programas
import sys         # fornece sys.executable

print(sys.executable)  # ex. /usr/bin/python3 ou C:\...\python.exe
# reexecuta um script com o MESMO interpretador ("outro_script.py": seu arquivo)
subprocess.run([sys.executable, "outro_script.py"])
```

> **Boa prática:** usar `sys.executable` em vez de `"python"` escrito fixo: esse nome pode designar outra instalação (versão errada, [ambiente virtual](/?c=langages&s=python&p=modules-et-environnements) errado) conforme a máquina.

## Redirecionar `sys.stdout`/`sys.stderr`: o padrão «Tee»

**Tee** designa aqui a duplicação de um fluxo para dois destinos, como o comando Unix [`tee`](/?c=langages&s=bash&p=redirections-et-pipes) (ou [seu equivalente PowerShell](/?c=langages&s=powershell&p=redirections-et-pipes)). Em Python, substitui-se `sys.stderr` por um objeto de uma [classe](/?c=langages&s=python&p=poo) que escreve em dois lugares.

```python
import sys  # fornece sys.stderr

class FluxoDuplo:  # duplica cada escrita para dois destinos
    def __init__(self, original, arquivo_log):  # chamada na criação do objeto
        self.original = original        # o fluxo de partida (a tela)
        self.arquivo_log = arquivo_log  # o arquivo de log

    def write(self, texto):  # chamada por print para escrever
        self.original.write(texto)     # sempre escreve na tela
        self.arquivo_log.write(texto)  # E no arquivo

    def flush(self):  # esvazia os buffers (o texto aguardando escrita)
        self.original.flush()
        self.arquivo_log.flush()

# abre o log em modo de acréscimo ("a"); o with o fecha no fim do bloco
with open("execucao.log", "a", encoding="utf-8") as log:
    fluxo_duplo = FluxoDuplo(sys.stderr, log)  # constrói o duplo
    sys.stderr = fluxo_duplo  # substitui o fluxo de erro
    try:  # finally é executado mesmo se o bloco falhar
        print("Erro", file=sys.stderr)  # na tela E em execucao.log
    finally:
        sys.stderr = fluxo_duplo.original  # restaura o fluxo original
```

`sys.stdout`/`sys.stderr` são objetos simples, substituíveis: um objeto que oferece `.write()` e `.flush()` intercepta todos os `print(..., file=sys.stderr)` do programa (e o `print()` sozinho, no caso de `sys.stdout`).

> **Armadilha:** a substituição vale para TODO o programa, incluindo o código de bibliotecas. Restaurar o objeto original evita que ela persista, por exemplo quando o arquivo é importado por outro.
>
> **Armadilha:** um subprocesso não usa esse objeto Python: o que ele exibe não chega ao log. E `subprocess.run(..., stderr=sys.stderr)` falha com `AttributeError`, porque `FluxoDuplo` não tem o método `fileno()` que dá ao sistema o número do fluxo. Para registrar um filho, capture a saída dele (`capture_output=True`) e depois escreva-a.

## Executar vários programas em paralelo, com orçamento de tempo

Para cronometrar um programa externo em muitos casos (uma bateria de medidas), duas necessidades voltam sempre: **parar** um caso que estoura o orçamento, e **executar vários ao mesmo tempo**. Uma **thread** é um fio de execução dentro de um programa: várias threads avançam ao mesmo tempo.

| Necessidade | Ferramenta |
|---|---|
| Parar um programa longo demais | `subprocess.run(..., timeout=segundos)`: passado esse tempo, o programa é encerrado e a exceção `subprocess.TimeoutExpired` é lançada |
| Executar vários programas ao mesmo tempo | [`concurrent.futures.ThreadPoolExecutor`](https://docs.python.org/3/library/concurrent.futures.html): um grupo de threads que executam cada uma uma função |
| Cronometrar | `time.perf_counter()`, um relógio que nunca volta atrás |

**Threads** bastam aqui, embora o Python só execute uma thread de código Python por vez (o [GIL](https://docs.python.org/3/glossary.html#term-global-interpreter-lock), trava global do interpretador): enquanto o programa externo roda, a thread só espera, e a espera não ocupa o GIL. Para um cálculo feito no próprio Python, seriam precisos processos (ver [O paralelismo](/?c=qualite-performance-et-outils&s=performance&p=parallelisme)).

```python
import subprocess  # executa os programas
import time        # cronometra
from concurrent.futures import ThreadPoolExecutor  # o grupo de threads

def executar(duracao):
    """Executa `sleep duracao` com orçamento de 1 s; devolve (duração, tempo real, status)."""
    inicio = time.perf_counter()  # hora de início
    try:  # tenta executar
        # sleep espera `duracao` segundos; check=True: exceção se o código não for 0
        subprocess.run(["sleep", str(duracao)], timeout=1, check=True)
        status = "OK"
    except subprocess.TimeoutExpired:  # orçamento estourado
        status = "LONGO DEMAIS"  # sleep foi encerrado depois de um segundo
    return duracao, time.perf_counter() - inicio, status

inicio = time.perf_counter()  # início do conjunto
with ThreadPoolExecutor(max_workers=4) as pool:  # 4 threads no máximo
    # map chama executar uma vez por valor da lista
    for duracao, tempo, status in pool.map(executar, [0.5, 2, 0.2, 0.8]):
        print(f"sleep {duracao}: {tempo:.1f} s {status}")  # .1f: uma casa decimal
print(f"total: {time.perf_counter() - inicio:.1f} s")  # duração total
```

Saída medida: os quatro comandos rodam ao mesmo tempo, o total vale 1,0 s, e `pool.map` devolve os resultados **na ordem das entradas**, qualquer que seja a ordem em que os comandos terminam:

```
sleep 0.5: 0.5 s OK
sleep 2: 1.0 s LONGO DEMAIS
sleep 0.2: 0.2 s OK
sleep 0.8: 0.8 s OK
total: 1.0 s
```

> **Armadilha:** quando o tempo estoura, `subprocess.run` só encerra o programa executado, **não os processos que esse programa criou**. Para um programa que cria subprocessos, é preciso agrupá-los (`start_new_session=True` com `subprocess.Popen`) e encerrar o grupo inteiro (`os.killpg`). Do lado do C, veja [os processos órfãos](/?c=langages&s=c&p=processus#quando-o-pai-morre-antes-dos-filhos-os-processos-orfaos).

## As armadilhas

| Armadilha | Consequência | O que fazer |
|---|---|---|
| `Popen()` nunca esperado | Um filho terminado continua zumbi enquanto o pai viver | Chamar `.wait()` |
| Flag e valor em um mesmo elemento | O programa recebe uma única palavra | Um elemento por palavra |
| Número na lista | `TypeError` | `str()` |
| String de comando sem `shell=True` | `FileNotFoundError` | Passar uma lista |
| `shell=True` com um valor externo | Injeção de comando; espaços que cortam os nomes | Passar uma lista |
| `sys.stderr` substituído sem restauração | Todo o código executado depois é afetado | Restaurar com `try`/`finally` |
| Tee e subprocessos | A exibição do filho falta no log | Capturar e depois escrever |
| `timeout` em um programa que executa outros | Os netos sobrevivem | Agrupar e depois `os.killpg` |

## Boas práticas

- Passar os comandos na forma de lista.
- Usar `sys.executable` em vez de `"python"` para reexecutar um script.
- Restaurar `sys.stdout`/`sys.stderr` depois de um Tee.
- Dar um `timeout` a um programa que pode não terminar.

## O que reter

| Noção | O que reter |
|---|---|
| `subprocess.run()` | Executa e espera; `.returncode`, `.stdout` |
| `subprocess.Popen()` | Executa sem esperar; `.poll()`, `.wait()` |
| Lista ou string | Lista: um elemento por palavra; string: dividida pelo shell com `shell=True` |
| `sys.executable` | Caminho do interpretador atual |
| Padrão Tee | Um objeto `write()`/`flush()` atribuído a `sys.stdout`/`sys.stderr` |
| Orçamento e paralelismo | `timeout`, `subprocess.TimeoutExpired`, `ThreadPoolExecutor` |
