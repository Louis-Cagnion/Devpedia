---
order: 8
---

# O servidor local: testar uma página web sem publicá-la

Abrir um arquivo `index.html` diretamente no navegador (duplo clique, ou um endereço que começa com `file://`) funciona para uma página bem simples. Assim que ela carrega outros arquivos (`fetch`, módulos JavaScript, algumas fontes), o navegador bloqueia silenciosamente esses carregamentos: falta um **servidor local**, um programa que serve os arquivos do projeto como faria um site real, mas a partir da própria máquina.

## Por que o `file://` não é suficiente

Um navegador aplica regras de segurança diferentes conforme a página venha de um endereço `http://`/`https://` (um servidor real) ou de `file://` (um arquivo local). Vários recursos comuns ficam limitados ou desativados em `file://`:

| Necessidade da página | Em `file://` | Com um servidor local |
|---|---|---|
| Carregar outro arquivo com `fetch` | Bloqueado (erro de CORS) | Funciona |
| Carregar um módulo JavaScript (`<script type="module">`) | Bloqueado na maioria dos navegadores | Funciona |
| Recarregar a página a cada modificação (live reload) | Impossível | Possível (depende da ferramenta) |

> **Cuidado:** ver um erro `CORS` ou `Failed to fetch` no console e procurar o problema no próprio código. A causa mais frequente é simplesmente a ausência de um servidor local: a página está aberta em `file://`.
>
> **Boa prática:** assim que uma página carrega outro arquivo (JSON, módulo JS...), testá-la a partir de um servidor local em vez de abri-la diretamente com um duplo clique.

## Servidor local, servidor de produção: mesmo papel, alcance diferente

Um servidor local responde aos mesmos tipos de requisição que um servidor de produção (veja [API e HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) para o detalhe do diálogo requisição/resposta): receber um endereço, devolver o arquivo pedido. A diferença está em quem pode acessá-lo.

```text
Servidor local (localhost)         Servidor de producao
      │                                    │
Responde apenas a esta             Responde a qualquer um na
maquina (127.0.0.1)                Internet, com um dominio real
      │                                    │
Serve de rascunho durante   →      Recebe o resultado final,
o desenvolvimento                  uma vez pronto
```

> **Cuidado:** achar que um site já "está no ar" assim que é executado localmente, e negligenciar a etapa de deploy. O `localhost` só pode ser acessado pela máquina que o executa: mais ninguém tem acesso a ele até o site ser publicado em um servidor real.

## Executar um servidor local

Várias ferramentas prestam o mesmo serviço; a escolha depende principalmente do que já está instalado.

| Ferramenta | Comando | Pré-requisito |
|---|---|---|
| Python (já vem instalado no macOS/Linux) | `python3 -m http.server 8000` | Python instalado |
| Node.js | `npx serve` | Node.js instalado |
| PHP | `php -S localhost:8000` | PHP instalado |
| Live Server (extensão do VS Code) | Clique com o botão direito em `index.html` → "Open with Live Server" | VS Code |

Uma vez iniciado, o terminal exibe um endereço (geralmente `http://localhost:8000` ou `http://127.0.0.1:5500`) para abrir no navegador.

> **Aprofundar:** `localhost` e `127.0.0.1` designam ambos "esta própria máquina"; o número depois de `:` (a **porta**) distingue vários servidores que estivessem rodando ao mesmo tempo na mesma máquina.

## Qual endereço o servidor escuta

Um servidor **escuta** um endereço da máquina: só são recebidas as requisições que chegam por ele. `127.0.0.1` só é alcançável a partir da própria máquina; `0.0.0.0` designa todos os endereços dela, portanto também os que as outras máquinas da rede veem.

`python3 -m http.server`, sem mais nenhuma indicação, escuta **todos** os endereços. Em uma rede compartilhada, limita-se o servidor à própria máquina:

```bash
python3 -m http.server 8000 --bind 127.0.0.1   # --bind: o endereço escutado
```

Em um [contêiner Docker](/?c=infrastructure-devops&s=docker&p=concepts-de-base) (um programa isolado, com sua própria rede), é o inverso: um servidor que só escuta `127.0.0.1` não responde na porta publicada para a máquina. Ele precisa escutar `0.0.0.0`.

## Qual pasta o servidor mostra

Um endereço se divide em quatro partes: em `http://127.0.0.1:8000/pages/a.html`, lê-se o **protocolo** (`http`, a língua do diálogo), a **máquina** (`127.0.0.1`), a **porta** (`8000`) e o **caminho** (`/pages/a.html`). O servidor segue o caminho a partir da sua **pasta raiz**, a que recebeu ao ser iniciado (na falta dela, a pasta atual do terminal).

```bash
python3 -m http.server 8000 --directory pages   # serve a pasta pages
php -S localhost:8000 -t pages                  # mesma ideia com PHP, opção -t
```

| Situação | `python3 -m http.server` | `php -S` com `-t` |
|---|---|---|
| `/` com um `index.html` na pasta | exibe esse arquivo | exibe esse arquivo (ou `index.php`) |
| `/` sem arquivo de índice | página `Directory listing for /`: a lista dos arquivos | `404`, `The requested resource / was not found on this server.` |
| A pasta indicada não existe | inicia e depois responde `404 File not found` | recusa-se a iniciar: `Directory absent does not exist.` (para uma pasta `absent`) |

`-t` espera uma **pasta**: dar um arquivo a ele interrompe o PHP na inicialização com `outil.php is not a directory.`.

O número `404` é o [código de status](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) que significa "não encontrado". Uma linha desse tipo é normal no terminal do servidor: o navegador pede por conta própria `/favicon.ico`, o pequeno ícone da aba, mesmo que a página não o mencione.

```text
127.0.0.1 - - [28/Dec/2026 09:48:33] "GET /favicon.ico HTTP/1.1" 404 -
```

Esses servidores são ferramentas de desenvolvimento. A [documentação do Python](https://docs.python.org/3/library/http.server.html) desaconselha o `http.server` em produção, ou seja, para um site aberto ao público.

## Memória da página ou cache do navegador

Um jogo escrito em [JavaScript](/?c=langages&s=javascript&p=dom-et-evenements) guarda a pontuação e a posição dos personagens em variáveis. Essas variáveis vivem na **memória da página** e desaparecem a cada recarregamento. Dá para constatar no console do navegador (a aba das ferramentas de desenvolvedor onde se digita JavaScript):

```js
window.teste = 42;   // cria uma variável na página
window.teste;        // 42
// recarregue a página (F5) e depois:
window.teste;        // undefined: a variável desapareceu com a página antiga
```

| | Memória da página | Cache do navegador |
|---|---|---|
| Contém | o estado do programa em execução (variáveis) | cópias de arquivos baixados (script, folha de estilo) |
| Após um recarregamento | vazia | pode ser conservado |

> **Armadilha:** chamar de "cache" o estado de um programa em execução. Para manter um estado após um recarregamento, é preciso gravá-lo em um lugar que sobreviva: em um servidor ou no [armazenamento do navegador](/?c=langages&s=javascript&p=dom-et-evenements#armazenamento-persistente-no-navegador-sessionstorage-e-localstorage).

## Recarregamento automático ou manual

Algumas ferramentas (Live Server) recarregam a página automaticamente a cada arquivo modificado e salvo; outras (`http.server`, `php -S`) nunca fazem isso, é preciso recarregar manualmente (`F5`).

> **Cuidado:** um recarregamento automático bem no meio de um teste que depende do tempo (uma animação, uma reprodução de áudio, uma conexão em andamento) o interrompe sem aviso, invalidando o teste.
>
> **Boa prática:** para um teste sensível ao tempo, preferir uma ferramenta sem recarregamento automático (`http.server`, `php -S`): a página só muda quando você mesmo a recarrega, no momento escolhido.

> **Cuidado:** achar que um simples F5, ou até um recarregamento completo (`Ctrl+Shift+R`, ou `Cmd+Shift+R` no macOS), sempre esvazia o **cache** do navegador (sua cópia de alguns arquivos, guardada para evitar pedi-los de novo a cada vez). Com `python3 -m http.server` ou `php -S`, que não indicam por quanto tempo guardar essas cópias, ele pode continuar servindo uma versão antiga de um arquivo carregado por `fetch` ou por um módulo JS mesmo depois de um recarregamento completo, ou mesmo depois de "limpar os dados do site" pelo cadeado da barra de endereços (que nem sempre esvazia esse cache, dependendo do navegador).
>
> **Boa prática:** o jeito mais simples e confiável é trocar a porta do servidor local (`python3 -m http.server 8001` em vez de `8000`): uma porta diferente é um endereço diferente para o navegador, então o cache já nasce vazio, sem nada para limpar. Senão, limpar o cache pelas configurações do navegador em vez do cadeado (no Chrome: `chrome://settings/clearBrowserData`, período "Todo o período", marcar "Imagens e arquivos armazenados em cache").

---

## 📋 Recapitulando

| | |
|---|---|
| **O que reter** | Um arquivo aberto em `file://` não tem acesso a `fetch`, a módulos JS, nem a recarregamento automático: um **servidor local** remove essas restrições servindo os arquivos como faria um servidor real. Limitado a `127.0.0.1` (`localhost`), só é acessível a partir da própria máquina; `python3 -m http.server` escuta todos os endereços enquanto não se especifica `--bind 127.0.0.1`. |
| **Ferramentas úteis** | `python3 -m http.server`, `npx serve`, `php -S`, a extensão Live Server do VS Code. |
| **Armadilhas a evitar** | Procurar um bug no código diante de um erro de CORS/`Failed to fetch` quando a página está rodando em `file://`. Usar uma ferramenta com recarregamento automático para um teste sensível ao tempo (áudio, animação): o recarregamento pode interrompê-lo bem no meio. Achar que um F5, ou até um recarregamento completo, sempre esvazia o cache do navegador. |
| **Boas práticas** | Sempre testar a partir de um servidor local assim que a página carregar outro arquivo. Escolher uma ferramenta sem recarregamento automático para um teste sensível ao tempo. Se a modificação continuar sem aparecer, trocar a porta do servidor local (cache já vazio) em vez de insistir em limpar o existente. |
