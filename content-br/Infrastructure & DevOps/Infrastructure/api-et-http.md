---
order: 1
---

# As trocas de dados: API e HTTP

Dois programas rodando em máquinas diferentes (um celular e um servidor remoto, por exemplo) não compartilham memória nem arquivos: para trocar uma informação, eles precisam enviar mensagens por uma rede, seguindo regras comuns que ambos entendem. O **HTTP** (*HyperText Transfer Protocol*) é o conjunto de regras mais usado para essas trocas.

> **Analogia:** fazer um pedido em um restaurante. O cliente (o salão) envia um pedido preciso para a cozinha; a cozinha responde com um prato, ou com uma mensagem se o pedido não puder ser atendido ("em falta"). Nenhuma das duas partes precisa saber como a outra funciona internamente, apenas como formular o pedido e ler a resposta.

## Cliente e servidor: quem pede, quem responde

```text
Cliente (navegador, aplicativo, script...)          Servidor (máquina remota)

        ------------- requisicao ------------->
        <------------ resposta -----------------
```

O **cliente** é quem inicia a troca (uma requisição); o **servidor** é quem a recebe e responde. Um mesmo programa pode ser cliente em uma troca e servidor em outra.

## Uma requisição: um método, um endereço, às vezes dados

Cada requisição HTTP especifica um **método** (o que se quer fazer) e um endereço (o recurso em questão):

| Método | Papel | Exemplo |
|---|---|---|
| `GET` | Obter uma informação, sem modificá-la | Carregar uma página web, ler a lista de produtos de uma loja |
| `POST` | Enviar um novo dado, geralmente para criá-lo | Enviar um formulário, criar uma conta de usuário |
| `PUT` | Substituir um dado existente | Atualizar as informações de um perfil |
| `DELETE` | Excluir um dado | Excluir uma mensagem |

> **Cuidado:** usar `GET` para uma ação que modifica um dado (por exemplo, excluir um item via um simples endereço clicável). Um `GET` deveria poder ser repetido sem consequência (recarregar uma página não deveria mudar nada); muitas ferramentas (crawlers de site, pré-visualizações de links) disparam `GET`s automaticamente, sem intenção do usuário.
>
> **Boa prática:** reservar `GET` apenas para leitura, e usar `POST`/`PUT`/`DELETE` para qualquer ação que realmente modifique um dado.

## A resposta: um código de status, às vezes dados

O servidor sempre responde com um **código de status** (um número que indica se a requisição foi bem-sucedida, e se não, por quê):

| Código | Categoria | Exemplo |
|---|---|---|
| `200` | Sucesso | A requisição foi processada corretamente |
| `301` / `302` | Redirecionamento | O recurso solicitado está em outro endereço |
| `404` | Erro do lado do cliente | O recurso solicitado não existe |
| `500` | Erro do lado do servidor | O servidor encontrou um problema interno ao processar a requisição |

> **Cuidado:** ignorar o código de status e supor que uma requisição foi bem-sucedida simplesmente porque uma resposta chegou. Um servidor com erro (`500`) ainda assim retorna uma resposta, muitas vezes com um conteúdo que se parece muito com uma resposta normal se o código não for verificado.
>
> **Boa prática:** sempre verificar o código de status de uma resposta antes de usar seu conteúdo, e prever explicitamente um tratamento para os casos de erro em vez de codificar apenas o caminho de sucesso.

## Uma API: um servidor pensado para um programa, não para um humano

Uma **API** (*Application Programming Interface*) designa, nesse contexto, um servidor que responde com dados estruturados destinados a serem lidos por um programa, em vez de uma página web destinada a ser exibida em um navegador (veja o formato mais comum para esses dados, [JSON](/?c=infrastructure&p=json)):

```text
Requisicao:  GET https://api.exemplo.com/tempo?cidade=Curitiba

Resposta (status 200):
{
  "cidade": "Curitiba",
  "temperatura": 18,
  "condicoes": "nublado"
}
```

Um programa pode então ler diretamente `temperatura` ou `condicoes`, sem precisar extrair essas informações de uma página web feita para exibição.

> **Cuidado:** confundir "o servidor não responde" (tempo esgotado, rede caiu) com "o servidor responde com um erro" (código `4xx`/`5xx`); os dois exigem tratamentos diferentes, mas parecem uma falha semelhante do ponto de vista de quem chama, se os dois casos não forem distinguidos explicitamente no código.
>
> **Boa prática:** distinguir explicitamente, no código que chama uma API, a ausência de resposta (timeout) da rejeição explícita da requisição (código de erro); os dois exigem reações diferentes (tentar novamente, ou corrigir a requisição).

## O mesmo contrato de uma API em C

Uma API não é exclusividade da web. Uma **biblioteca** (um conjunto de funções já escritas, reutilizáveis por outros programas) também tem uma API: o que se pode chamar, e como. Uma **função** é um trecho de programa que se chama pelo nome, com valores de entrada (os argumentos), e que devolve um resultado.

O contrato é o mesmo dos dois lados, só o canal muda. Aqui uma função `triplo`, que multiplica um número por 3:

| Contrato | [API em C](/?c=langages&s=c&p=api-abi-et-lecture-d-un-binaire) | API web |
|---|---|---|
| Canal | chamada de função, no mesmo programa em execução | requisição HTTP, através da rede |
| Nome | `triplo` | o caminho `/triplo` |
| Argumento | `triplo(14)` | `GET /triplo?n=14` |
| Resultado | o valor `42` | `{"resultado": 42}` em JSON, status `200` |
| Caso de erro | um valor ou sinal combinado | status `400` (requisição malformada), com uma mensagem |

O que vem depois do `?` no endereço é um **parâmetro**: um nome e um valor (`n=14`).

Eis esse servidor em Python, com o módulo [`http.server`](https://docs.python.org/3/library/http.server.html), em um arquivo `servidor.py`:

```python
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse


def triplo(n):
    """A função que a API disponibiliza."""
    return 3 * n


class Api(BaseHTTPRequestHandler):
    def do_GET(self):                                # chamada a cada requisição GET
        endereco = urlparse(self.path)               # separa o caminho dos parâmetros
        n = parse_qs(endereco.query).get("n", [""])[0]
        if endereco.path != "/triplo":
            self.responder(404, {"erro": "caminho desconhecido"})
        elif not n.isdecimal():
            self.responder(400, {"erro": "n deve ser um número inteiro positivo"})
        else:
            self.responder(200, {"resultado": triplo(int(n))})

    def responder(self, status, dados):
        self.send_response(status)                   # o código de status
        self.send_header("Content-Type", "application/json")   # o formato do corpo
        self.end_headers()                           # fim dos cabeçalhos
        texto = json.dumps(dados, ensure_ascii=False) + "\n"
        self.wfile.write(texto.encode())             # o corpo da resposta


# escuta somente esta máquina, na porta 8000
HTTPServer(("127.0.0.1", 8000), Api).serve_forever()
```

Um **cabeçalho** é uma linha de informação colocada antes do conteúdo da resposta (o **corpo**). Executa-se `python3 servidor.py` e, em um segundo terminal, consulta-se o servidor com o [`curl`](https://curl.se), uma ferramenta que envia requisições pela linha de comando:

```bash
curl -i 'http://127.0.0.1:8000/triplo?n=14'   # -i: exibe também o status e os cabeçalhos
curl -i 'http://127.0.0.1:8000/triplo'        # sem parâmetro: status 400
```

A primeira resposta é a seguinte (as linhas `Server` e `Date` variam):

```text
HTTP/1.0 200 OK
Server: BaseHTTP/0.6 Python/3.12.3
Date: Mon, 28 Dec 2026 08:49:20 GMT
Content-Type: application/json

{"resultado": 42}
```

### Onde ler o contrato

| API | Documentação |
|---|---|
| Função C, por exemplo `atoi` | a página de manual `man 3 atoi` e o [arquivo de cabeçalho](/?c=langages&s=c&p=headers) `.h` |
| API web | o site do fornecedor, um arquivo [OpenAPI](/?c=ia&s=nlp-llm&p=openapi) (descrição legível por um programa), às vezes o endereço raiz da API |

### Duas APIs uma sobre a outra

O [libcurl](https://curl.se/libcurl/) é a biblioteca C sobre a qual o `curl` se apoia. Um programa C chama a API dele (`curl_easy_init`, `curl_easy_setopt`, `curl_easy_perform`), e o libcurl chama por sua vez a API web do servidor. Eis `cliente.c`:

```c
#include <curl/curl.h>   /* a API C do libcurl */
#include <stdio.h>       /* para printf */

int main(void)
{
    CURL *requisicao = curl_easy_init();              /* prepara uma requisição */
    long status = 0;

    if (requisicao == NULL)                           /* preparação impossível */
        return 1;
    curl_easy_setopt(requisicao, CURLOPT_URL, "http://127.0.0.1:8000/triplo?n=14");
    CURLcode resultado = curl_easy_perform(requisicao);   /* envia; exibe o corpo */
    if (resultado == CURLE_OK)                            /* chegou uma resposta */
    {
        curl_easy_getinfo(requisicao, CURLINFO_RESPONSE_CODE, &status);
        printf("status HTTP: %ld\n", status);
    }
    else                                              /* nenhuma resposta */
        printf("sem resposta: %s\n", curl_easy_strerror(resultado));
    curl_easy_cleanup(requisicao);                    /* libera a requisição */
    return resultado == CURLE_OK ? 0 : 1;
}
```

A compilação exige os arquivos de desenvolvimento do libcurl (pacote `libcurl4-openssl-dev` no Ubuntu). A opção `-lcurl` liga o programa à [biblioteca compartilhada](/?c=langages&s=c&p=bibliotheques) `libcurl.so`.

```bash
gcc -Wall -Wextra cliente.c -o cliente -lcurl   # compila e liga ao libcurl
./cliente                                       # o servidor precisa estar rodando
```

```text
{"resultado": 42}
status HTTP: 200
```

Com o servidor parado, o mesmo programa exibe `sem resposta: Couldn't connect to server`.

### Quebrar o contrato

Se o servidor renomear o campo `resultado` para `valor`, ele continua respondendo `200`, mas um cliente que lê `resultado` falha: em Python, com `KeyError: 'resultado'`. É o equivalente web de uma quebra de [ABI](/?c=langages&s=c&p=bibliotheques#api-e-abi-o-que-pode-quebrar-na-atualizacao) (o contrato entre programas já compilados): quem dependia da forma antiga deixa de funcionar. A proteção de uma API web contra abusos é tratada em [a segurança das APIs](/?c=securite&s=cybersecurite&p=securite-api-web).

## Rotear uma requisição para a regra certa: a correspondência de prefixo mais longo

Um servidor web costuma configurar várias regras conforme o caminho da requisição (`/`, `/api`, `/uploads`...) para um mesmo endereço. Para escolher qual se aplica a uma requisição dada, o servidor compara seu caminho com o início de cada regra configurada, e mantém aquela cujo prefixo correspondente é o **mais longo**:

```text
Regras configuradas: "/", "/uploads", "/uploads/images"
Requisicao: "/uploads/images/foto.png"

Todas as regras correspondem no inicio do caminho ("/" corresponde a tudo),
mas "/uploads/images" e a mais longa -> e ela que se aplica.
```

Essa **correspondência de prefixo mais longo** (*longest prefix match*) é o mesmo princípio algorítmico de uma [tabela de roteamento IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) escolhendo a rota mais específica entre várias que correspondem a um mesmo endereço: aqui aplicado a caminhos de URL em vez de sub-redes.

> **Boa prática:** ordenar ou comparar as regras por comprimento de prefixo (ou uma estrutura dedicada como uma *trie*) em vez de parar na primeira regra que corresponde na ordem em que foi declarada: a ordem de declaração nunca deveria influenciar qual regra se aplica.

## O que reter

| | |
|---|---|
| **O que reter** | O HTTP é o protocolo mais comum para trocar dados entre um cliente e um servidor. Uma requisição especifica um método (`GET`/`POST`/`PUT`/`DELETE`); uma resposta sempre traz um código de status. Uma API é um servidor pensado para ser usado por um programa, não por um humano; como a de uma biblioteca C, é um contrato (nome, argumentos, resultado, erros). |
| **Ferramentas úteis** | Um navegador (para um `GET` simples), ou uma ferramenta dedicada ([`curl`](https://curl.se), [Postman](https://www.postman.com), uma biblioteca HTTP na linguagem de sua escolha) para montar uma requisição completa. A correspondência de prefixo mais longo para rotear uma requisição para a regra configurada certa. |
| **Armadilhas a evitar** | Usar `GET` para uma ação que modifica um dado. Ignorar o código de status de uma resposta. Confundir uma ausência de resposta com uma resposta de erro explícita. Renomear um campo de uma resposta sem avisar os clientes. |
| **Boas práticas** | Reservar `GET` apenas para leitura. Verificar sistematicamente o código de status antes de usar o conteúdo de uma resposta. Tratar explicitamente os casos de erro, não apenas o caminho de sucesso. |
