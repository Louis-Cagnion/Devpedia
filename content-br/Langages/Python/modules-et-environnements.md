---
order: 13
---

# Módulos, pip e ambientes virtuais

Um projeto Python raramente permanece um único arquivo por muito tempo: este capítulo cobre como organizar código em vários arquivos (módulos), instalar bibliotecas externas (`pip`), e isolar as dependências de um projeto para outro (ambientes virtuais).

## Importar um módulo

```python
# arquivo calculos.py
def adicao(a, b):
    return a + b
```

```python
# arquivo main.py
import calculos

print(calculos.adicao(2, 3))   # 5, acesso via o nome do módulo

from calculos import adicao     # importa diretamente a função, sem prefixo
print(adicao(2, 3))

import calculos as c             # renomeia o módulo importado
print(c.adicao(2, 3))
```

### `from ... import` carrega mesmo assim o módulo inteiro

Um **módulo** é um arquivo de código Python (ou um componente fornecido com o Python, como `math`, as funções matemáticas) do qual se podem importar nomes. `from math import sqrt` executa o módulo por inteiro; só muda a lista de nomes acrescentados ao arquivo. O dicionário `sys.modules` (do módulo `sys`, que dá acesso aos ajustes do Python em execução) lista os módulos já carregados:

```python
import sys

print("math" in sys.modules)   # False: math ainda não foi carregado
from math import sqrt          # carrega math, mas só acrescenta o nome sqrt

print("math" in sys.modules)   # True: o módulo inteiro está na memória
print(math.floor(2.5))         # NameError: o nome math não existe neste arquivo
```

### Um nome importado e depois redefinido

`from math import sqrt` e `def sqrt(...)` fazem a mesma coisa: ligam um valor ao nome `sqrt` do arquivo. O arquivo é executado de cima para baixo e um nome designa um único valor por vez: a última instrução executada vence.

```python
from math import sqrt


def sqrt(x):                 # o nome sqrt agora designa esta função
    return "minha função"


print(sqrt(16))              # minha função
print(sqrt)                  # <function sqrt at 0x...>: a função do arquivo
```

Na ordem inversa, é a função de `math` que fica:

```python
def sqrt(x):
    return "minha função"


from math import sqrt        # o import vem depois: substitui a função

print(sqrt(16))              # 4.0: a raiz quadrada de math
print(sqrt)                  # <built-in function sqrt>: a função de math
```

`print(sqrt)` mostra o que o nome designa: `built-in` indica uma função embutida no interpretador (o programa que executa o Python); `0x...` é seu endereço na memória, que pode mudar de uma execução para outra.

O Python não emite erro nem aviso, ao contrário do [C compilado](/?c=langages&s=c&p=compilation), em que duas definições de `f` no mesmo arquivo dão `error: redefinition of 'f'`. Pode-se então substituir uma função importada sem perceber.

Uma **ferramenta de verificação de código** (um programa que relê o código sem executá-lo) detecta isso. Com `pyflakes` (a instalar com `pip`, apresentado mais abaixo), no primeiro exemplo salvo em `main.py`:

```bash
python -m pyflakes main.py   # main.py:4:1: redefinition of unused 'sqrt' from line 1
```

Ele não sinaliza nada se o primeiro `sqrt` foi usado antes de ser substituído.

### `from math import *`

O asterisco acrescenta ao arquivo todos os nomes públicos do módulo (por padrão, os que não começam com `_`), utilizáveis sem prefixo. Ele pode sobrescrever um nome existente sem que a linha do import mostre isso:

```python
print(pow(2, 3))     # 8: a função pow fornecida pelo Python
from math import *   # acrescenta sqrt, floor... e outro pow

print(sqrt(16))      # 4.0
print(pow(2, 3))     # 8.0: agora é math.pow, que retorna um número com vírgula
```

## Onde o `import` procura um módulo: `sys.path`

`import` recebe um **nome de módulo**, não um caminho: `import ferramentas/calculos` é um `SyntaxError`. O Python procura esse nome nas pastas da lista `sys.path`, em ordem (salvo módulo já carregado ou embutido no interpretador, como `sys`). Com `python main.py`, a primeira dessas pastas é a de `main.py`.

### Carregar um módulo pelo caminho do seu arquivo

O módulo `importlib.util` carrega um arquivo situado fora de `sys.path`, aqui `ferramentas/calculos.py`, que contém a função `adicao`:

```python
import importlib.util
import sys

# descreve o módulo a carregar: o nome a lhe dar, depois o arquivo
spec = importlib.util.spec_from_file_location("calculos", "ferramentas/calculos.py")
calculos = importlib.util.module_from_spec(spec)   # cria o módulo, ainda vazio
sys.modules["calculos"] = calculos                 # registra entre os módulos carregados
spec.loader.exec_module(calculos)                  # executa o arquivo nesse módulo

print(calculos.adicao(2, 3))                       # 5
```

O caminho `ferramentas/calculos.py` é relativo: parte da pasta de onde o comando é executado.

## `if __name__ == "__main__":`

Cada arquivo Python possui uma variável especial `__name__`: ela vale `"__main__"` apenas se o arquivo for **executado diretamente**, e o nome do módulo se for **importado** de outro arquivo.

```python
# calculos.py
def adicao(a, b):
    return a + b

if __name__ == "__main__":
    # só executa SE lancarmos "python calculos.py" diretamente
    print("Teste rápido:", adicao(2, 3))
```

> **Nota:** essa proteção permite que um arquivo sirva tanto como módulo reutilizável (importado sem executar nada inesperado) quanto como script autônomo (testável diretamente), sem que esses dois usos interfiram entre si.

## `pip`: instalar bibliotecas externas

```bash
pip install requests          # instala uma biblioteca
pip install requests==2.31.0  # instala uma versão precisa
pip uninstall requests        # desinstala
pip list                      # lista as bibliotecas instaladas
```

Um **pacote** é uma biblioteca tal como o `pip` a baixa e instala. O `pip` a coloca na pasta `site-packages` do Python ao qual pertence, que não é necessariamente o executado pelo comando `python`. Para saber:

```bash
python3 -m pip --version   # pip X from /caminho/.../site-packages/pip (python 3.x)
```

Escrever `python -m pip install requests` (ou `python3 -m pip`) garante que o pacote vai para o Python nomeado no início do comando.

> **Armadilha:** o `pip` instala o nome digitado, tal e qual: um erro de digitação pode instalar um pacote imitador, com um nome parecido com o de um pacote conhecido (veja [O typosquatting de pacotes](/?c=securite&s=cybersecurite&p=securite-des-dependances#o-typosquatting-de-pacotes)).

## `requirements.txt`: fixar as dependências de um projeto

```text
requests==2.31.0
numpy==1.26.0
```

```bash
pip freeze > requirements.txt    # gera esse arquivo a partir do ambiente atual
pip install -r requirements.txt  # reinstala exatamente as mesmas versões em outro lugar
```

## Os ambientes virtuais

Sem isolamento, `pip install` instala as bibliotecas **globalmente** na máquina: dois projetos que precisam de versões diferentes de uma mesma biblioteca entram então em conflito. Um **ambiente virtual** cria uma instalação Python isolada, própria de um projeto:

```bash
python -m venv .venv             # cria um ambiente virtual na pasta .venv

source .venv/bin/activate        # ativa o ambiente (Linux/macOS)
# Windows, no lugar da linha anterior: .venv\Scripts\activate

pip install requests             # instala APENAS nesse ambiente

deactivate                       # sai do ambiente virtual
```

No Windows, no [PowerShell](/?c=langages&s=powershell&p=variables-denvironnement) (um programa onde se digitam comandos), o script de ativação se escreve:

```powershell
.venv\Scripts\Activate.ps1   # ativa o ambiente
```

> **Nota:** uma vez ativado, `pip install` e `python` apontam para os executáveis **do ambiente virtual**, não os instalados globalmente no sistema: é isso que garante o isolamento. A pasta `.venv/` nunca deve ser versionada com [Git](/?c=git&p=git) (veja [O arquivo .gitignore](/?c=git&p=gitignore)): ela se regenera inteiramente a partir de `requirements.txt`.

### Por que um ambiente por projeto

Sem ambiente virtual, `pip install` coloca o pacote em um `site-packages` da máquina (o do Python ou o do usuário), comum a todos os projetos. Essa pasta guarda uma única versão de um pacote: se o projeto A exige a versão 1 e o projeto B a versão 2, instalar uma substitui a outra. `pip list` mostra a diferença:

```bash
python3 -m pip list          # fora do ambiente: os pacotes do Python da máquina
source .venv/bin/activate    # ativa um ambiente recém-criado
pip list                     # só o pip
deactivate                   # sai do ambiente
```

> **Nota:** algumas distribuições Linux (versões do Linux, como o Ubuntu) recusam `pip install` fora de um ambiente virtual, com o erro `externally-managed-environment`: o Python da máquina é ali reservado ao sistema.

### O que a pasta `.venv` contém

| Conteúdo | Windows | Linux |
|---|---|---|
| Os programas do ambiente (Python, `pip`, ativação) | `Scripts`: `python.exe`, `pip.exe`, `Activate.ps1` | `bin`: `python`, `pip`, `activate` |
| Os pacotes instalados (só o `pip` no início) | `Lib\site-packages` | `lib/pythonX.Y/site-packages` (`X.Y`: versão do Python) |
| A configuração, incluindo a linha `home` | `pyvenv.cfg` | `pyvenv.cfg` |

A linha `home` de `pyvenv.cfg` indica a pasta do Python da máquina que serviu para criar o ambiente. No Linux, `bin/python` é um link simbólico (um arquivo que aponta para outro) que leva a esse Python.

### O que a ativação faz

[`PATH`](/?c=langages&s=bash&p=variables-denvironnement#path-como-o-shell-encontra-um-comando) é a lista das pastas onde o shell (o programa que lê os comandos digitados) procura um comando. A ativação coloca `bin` (ou `Scripts`) **no início** de `PATH`: o shell pega o primeiro `python` encontrado, portanto o do ambiente. `deactivate` retira essa pasta. Para verificar no Linux (`command -v` exibe o caminho do programa que seria executado):

```bash
command -v python          # antes: o Python da máquina, ex. /usr/bin/python
source .venv/bin/activate  # ativa o ambiente
command -v python          # depois: .../.venv/bin/python
deactivate                 # sai do ambiente
command -v python          # de novo o da máquina
```

No Windows PowerShell, a mesma verificação se escreve:

```powershell
(Get-Command python).Source   # caminho do python.exe que seria executado
```

### Por que `.venv` não se copia

Um ambiente virtual contém caminhos próprios da máquina e do seu local:

- **Windows**: a linha `home` de `pyvenv.cfg` designa o Python da máquina. Um `.venv` copiado cujo caminho não existe não inicia: testado com o Python 3.14.10, `did not find executable at '…\python.exe'`, código de saída (o número que um programa retorna ao terminar) 103.
- **Linux**: os scripts `activate` e `pip` contêm o caminho completo da pasta de origem. Ativar uma cópia feita na mesma máquina ainda executa, portanto, o Python do original.

Versiona-se `requirements.txt` no lugar, depois recria-se o ambiente e executa-se `pip install -r requirements.txt`. O `pip freeze` não inscreve o próprio `pip`.

## `os.environ`: as variáveis de ambiente do processo

> **Nota:** não confundir com o ambiente virtual visto logo acima: este isola as **bibliotecas** instaladas, enquanto `os.environ` dá acesso às **variáveis de ambiente** do sistema (pares chave/valor definidos fora do Python, ex. `PATH`, uma chave de API secreta...) -- duas noções distintas que só compartilham a palavra "ambiente".

`os.environ` se comporta como um [dicionário](/?c=langages-de-programmation&s=python&p=dictionnaires-et-ensembles): leitura, escrita e remoção seguem exatamente as mesmas regras.

```python
import os

os.environ["CAMINHO_CONFIG"]                    # lança um KeyError se a variável não existir
os.environ.get("CAMINHO_CONFIG")                # None se ausente, sem erro
os.environ.get("CAMINHO_CONFIG", "/etc/config") # valor padrão se ausente

os.environ["NOVA_VAR"] = "valor"  # cria ou modifica uma variável
os.environ.pop("NOVA_VAR", None)  # remove sem erro se já estiver ausente (ao contrário de del)
```

> **Armadilha:** modificar `os.environ` só muda o processo Python atual, e os processos filhos lançados **depois** (via [subprocess](/?c=langages-de-programmation&s=python&p=sous-processus-et-flux-standard)), que herdam uma cópia do ambiente no momento de sua criação -- nunca a shell que lançou o script, nem o resto do sistema. Fechar o script e reabrir um terminal nunca mostrará, portanto, uma variável adicionada via `os.environ[...] = ...`.

> **Armadilha:** o padrão de `os.environ.get(chave, padrao)` só se aplica se a chave estiver ausente, nunca se seu valor for uma string vazia. Uma variável declarada por engano com um valor vazio (ex. na configuração de uma ferramenta externa, um segredo faltando) continua presente para `os.environ.get`, que então retorna `""`, não o valor padrão:
>
> ```python
> os.environ["LIMIAR"] = ""
> os.environ.get("LIMIAR", "50")  # -> "", NAO "50": a chave existe, mesmo vazia
> int(os.environ.get("LIMIAR", "50"))  # ValueError: invalid literal for int() with base 10: ''
> ```
>
> **Boa prática:** diante de uma variável que pode ser declarada vazia em vez de ausente, usar `os.environ.get(chave) or padrao` (o operador `or` recorre a `padrao` para qualquer valor "falso" em Python, incluindo uma string vazia), não `os.environ.get(chave, padrao)` sozinho.

## Organizar um projeto em pacote

```text
meu_projeto/
├── meu_pacote/
│   ├── __init__.py     # torna a pasta importavel como um pacote
│   ├── calculos.py
│   └── utils.py
└── main.py
```

```python
from meu_pacote import calculos
from meu_pacote.utils import uma_funcao
```

Um simples arquivo `__init__.py` (mesmo vazio) basta para tornar uma pasta um **pacote** importável, reunindo vários módulos sob um mesmo namespace.

> **Nota:** desde o Python 3.3, `__init__.py` não é mais obrigatório para que uma pasta seja importável: sem ele, o Python a trata como um **namespace package** ([PEP 420](https://peps.python.org/pep-0420/)). A diferença é visível na prática: em um pacote clássico (com `__init__.py`), `meu_pacote.__file__` aponta para esse arquivo; em um namespace package, `__file__` vale `None` e `__path__` se torna um objeto especial em vez de uma simples lista. Uma pasta sem `__init__.py` continua, portanto, importável, mas não se comporta exatamente como um pacote clássico para todo o código que inspeciona esses atributos.

## `pyproject.toml`: o packaging moderno

`requirements.txt` fixa versões, mas não descreve o projeto em si (seu nome, como instalá-lo, seus metadados): `pyproject.toml` centraliza essa descrição em um formato padrão, reconhecido pelas ferramentas de packaging modernas (`setuptools`, `poetry`...):

```toml
[project]
name = "meu-projeto"
version = "0.1.0"
dependencies = ["requests==2.31.0"]

[tool.setuptools.packages.find]
where = ["."]
```

`[tool.setuptools.packages.find]` detecta por padrão os pacotes clássicos (com `__init__.py`) e também os namespace packages (pastas sem `__init__.py`); a linha `namespaces = false` limita a busca aos pacotes clássicos. A função `find_namespace_packages` é usada no antigo arquivo de configuração `setup.py`, onde `find_packages` ignora as pastas sem `__init__.py`.

```bash
pip install -e .   # instalação "editable"
```

A instalação **editável** (`pip install -e .`) instala o projeto sem copiar seus arquivos para o ambiente virtual: em vez disso, ela cria um arquivo `.pth` que aponta para a pasta de origem. Modificar o código-fonte tem efeito imediato, sem reinstalação, o que torna esse comando indispensável no desenvolvimento ativo de uma biblioteca.

## O Python "portátil" (*embeddable*) e o arquivo `._pth`

Uma instalação Python clássica adiciona automaticamente a pasta do script lançado a `sys.path` (a lista de pastas onde `import` procura um módulo). O **Python embarcado** (distribuição ZIP mínima do [python.org](https://docs.python.org/3/using/windows.html#the-embeddable-package), sem exigir direitos de administrador, usada por exemplo para entregar uma ferramenta sem depender de uma instalação do sistema) funciona de forma diferente:

```text
python-3.12.0-embed-amd64/
├── python.exe
├── python312.zip     # a biblioteca padrão, comprimida
├── python312._pth    # a lista CONGELADA das pastas de sys.path
└── meu_script.py
```

```text
# python312._pth
python312.zip
.
#import site          # comentado: site-packages desativado, instalação mais leve
```

O arquivo `._pth` **congela** inteiramente o `sys.path` nessa lista: ao contrário de uma instalação clássica, a pasta do script lançado NÃO é adicionada automaticamente.

```python
# meu_script.py, situado na mesma pasta
import sys
sys.path.insert(0, ".")  # sem isso, um pacote vizinho não listado no ._pth fica inencontrável

import meu_pacote
```

> **Armadilha:** um projeto que roda sem problema com uma instalação Python clássica pode falhar com `ModuleNotFoundError` uma vez implantado em um Python embarcado, por falta desse `sys.path.insert(0, ...)` manual antes de importar qualquer pacote vizinho.

## As armadilhas

| Armadilha | Consequência | O que fazer |
|---|---|---|
| Instalar bibliotecas globalmente | Conflitos de versão entre projetos | Um ambiente virtual por projeto |
| Redefinir um nome importado, ou importar um nome já definido | A última instrução executada vence, sem erro | Escolher outro nome; verificar com `pyflakes` |
| `from module import *` | Nomes existentes podem ser sobrescritos | Importar os nomes desejados, ou o módulo |
| Erro de digitação em `pip install` | Um pacote imitador pode ser instalado | Copiar o nome da documentação |
| Copiar uma pasta `.venv` | Ela depende dos caminhos de origem | Recriá-la a partir de `requirements.txt` |
| Achar que uma modificação de `os.environ` alcança o shell pai ou o sistema | Só o processo atual e seus futuros filhos a veem | Definir a variável fora do Python se ela precisar durar |
| `os.environ.get(chave, padrao)` com um valor vazio | A string vazia é retornada: o padrão só vale se a chave estiver ausente | `os.environ.get(chave) or padrao` |
| Python embarcado: pacote vizinho fora do `._pth` | `ModuleNotFoundError` | `sys.path.insert(0, ...)` antes do import |

## Boas práticas

| Boa prática | Por quê |
|---|---|
| Um ambiente virtual por projeto | Cada projeto tem suas próprias versões |
| Versionar `requirements.txt`, nunca `.venv/` | O ambiente se recria a partir do arquivo |
| `python -m pip install` | O Python visado é nomeado no comando |
| `pip install -e .` no desenvolvimento ativo de uma biblioteca | As modificações do código valem sem reinstalação |

## O que reter

| | |
|---|---|
| **Para lembrar** | `import` carrega um módulo, procurado pelo nome em `sys.path`; `from ... import` também carrega o módulo inteiro. Um nome designa um único valor por vez: a última instrução executada vence. `if __name__ == "__main__":` distingue execução direta e importação. `pip` instala bibliotecas, um ambiente virtual isola as dependências de um projeto -- não confundir com `os.environ`, que dá acesso às variáveis de ambiente do sistema. Ativar um ambiente coloca seus programas no início de `PATH`. `pyproject.toml` descreve o projeto em si, além das versões fixadas apenas por `requirements.txt`. |
| **Ferramentas utilizáveis** | `pip install`/`freeze`/`list`, `requirements.txt`, `python -m venv`, `importlib.util`, `pyflakes`, `os.environ` (leitura/escrita/remoção como um dict), `__init__.py` para um pacote clássico, `pyproject.toml` e `pip install -e .` para o packaging moderno. |
