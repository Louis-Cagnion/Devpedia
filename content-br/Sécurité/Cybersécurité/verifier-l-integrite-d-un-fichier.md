---
order: 26
---
# Verificar a integridade de um arquivo baixado

Um download pode chegar danificado, ou ter sido substituído por alguém mal-intencionado. Verificar sua **integridade** é conferir se o arquivo recebido é, octeto por octeto, o que o autor publicou.

## A impressão digital de um arquivo

Uma **impressão digital** (ou **soma de verificação**, *checksum*) é uma curta sequência de caracteres calculada a partir do conteúdo de um arquivo, por uma [função de hash](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage). O mesmo conteúdo sempre dá a mesma impressão digital; um único octeto alterado dá uma completamente diferente.

```bash
printf 'bom dia\n' > arquivo.tar  # cria um arquivo de teste com o texto "bom dia"
sha256sum arquivo.tar             # calcula e exibe sua impressão digital SHA-256
printf 'x' >> arquivo.tar         # acrescenta um único caractere no fim
sha256sum arquivo.tar             # a impressão digital não tem mais nada em comum com a primeira
```

O primeiro comando `sha256sum` exibe:

```text
8c8867e955bb096bffdd6271ca98e6f22644040cd79cc87167080d3c6163e6ae  arquivo.tar
```

Cada **algoritmo** (método de cálculo) tem seu comando:

| Comando | Algoritmo | Comprimento exibido | Para se proteger de uma falsificação |
|---|---|---|---|
| `md5sum` | MD5 | 32 caracteres | Não |
| `sha1sum` | SHA-1 | 40 caracteres | Não |
| `sha256sum` | SHA-256 | 64 caracteres | Sim, se a referência for confiável |

Uma **colisão** são dois conteúdos diferentes com a mesma impressão digital. Sabe-se fabricá-las de propósito para MD5 ([RFC 6151](https://www.rfc-editor.org/rfc/rfc6151), sendo uma **RFC** um documento técnico de referência da Internet) e para SHA-1: o autor de um arquivo pode assim preparar um segundo, com a mesma impressão digital. Fabricar um arquivo que imite a impressão digital de um arquivo **já publicado por outra pessoa** é um ataque diferente, muito mais difícil. Na dúvida, escolha SHA-256.

## Comparar com a referência

A **referência** é a impressão digital publicada pelo autor do arquivo. Muitas vezes ela é fornecida em um **arquivo de somas** (muitas vezes chamado `SHA256SUMS`), uma linha por arquivo:

| Parte de uma linha | Conteúdo |
|---|---|
| Começo | A impressão digital esperada |
| Separador | Dois espaços |
| Fim | O nome do arquivo |

A opção `-c` (*check*, verificar) lê essas linhas, recalcula cada impressão digital e compara. Coloque o arquivo baixado e o arquivo de somas na mesma pasta e depois:

```bash
sha256sum -c SHA256SUMS                   # verifica todos os arquivos listados
sha256sum -c --ignore-missing SHA256SUMS  # ignora os arquivos que não foram baixados
```

Quando a página de download exibe só a impressão digital, monta-se a linha à mão, em vez de comparar 64 caracteres a olho:

```bash
# a impressão digital copiada da página, DOIS espaços e depois o nome do arquivo;
# o hífen final faz o comando ler essa linha na sua entrada (aqui o pipe "|")
echo "8c8867e955bb096bffdd6271ca98e6f22644040cd79cc87167080d3c6163e6ae  arquivo.tar" \
  | sha256sum -c -
```

| Exibição (sistema em português) | Em inglês | Significado |
|---|---|---|
| `arquivo.tar: SUCESSO` | `OK` | Impressões digitais idênticas |
| `arquivo.tar: FALHOU` | `FAILED` | Conteúdo diferente: não use o arquivo |
| `FALHOU ao abrir ou ler` | `FAILED open or read` | Arquivo listado mas ausente ou ilegível |

O comando também sinaliza o resultado pelo seu [código de saída](/?c=langages&s=bash&p=scripts-et-shebang#codigos-de-saida-exit): `0` se tudo coincide, outro número se não. Um script pode assim parar antes de usar um arquivo suspeito:

```bash
# "&&" só executa a extração (tar -xf) se a verificação teve êxito
sha256sum -c SHA256SUMS && tar -xf arquivo.tar
```

Para ir além: o mesmo comando com MD5 nos [comandos básicos](/?c=langages&s=bash&p=commandes-de-base), a [armadilha do pipe com uma soma de verificação](/?c=langages&s=bash&p=redirections-et-pipes), e a verificação durante a [construção de uma imagem Docker](/?c=infrastructure-devops&s=docker&p=dockerfile#baixar-um-arquivo-e-verifica-lo).

## De onde vem a referência?

Se um atacante controla o servidor, ele substitui o arquivo **e** a impressão digital exibida ao lado: a verificação dá certo em um arquivo falso.

```text
Mesma fonte      : servidor invadido ──> arquivo falso + hash falso ──> "SUCESSO"

Fontes separadas : servidor invadido ──> arquivo falso ──────────┐
                                                                 ├──> "FALHOU"
                   outra fonte       ──> hash verdadeiro ────────┘
```

| Origem da referência | Detecta um arquivo danificado | Detecta um arquivo substituído |
|---|---|---|
| Mesmo servidor do arquivo | Sim | Não |
| Outra fonte (site oficial distinto do servidor de download, documentação) | Sim | Sim, se essa fonte não estiver comprometida também |
| Arquivo de somas assinado pelo autor | Sim | Sim, se a chave pública for autêntica |

Uma conexão **HTTPS** (web criptografada, com verificação da identidade do servidor) protege o trajeto entre o servidor e você, não contra um servidor cujos arquivos foram substituídos. Veja também [desativar a verificação TLS](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls).

## A assinatura do arquivo de somas

Uma [assinatura digital](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) é calculada com a **chave privada** do autor, que ele guarda em segredo, e é verificada com a **chave pública**, que ele divulga. Um atacante que substitui o arquivo de somas não consegue refazer a assinatura. A ferramenta `gpg` (GnuPG) faz essa verificação.

```bash
gpg --import autor.asc                  # registra a chave pública do autor
gpg --fingerprint                       # exibe o identificador longo de cada chave
gpg --verify SHA256SUMS.asc SHA256SUMS  # a assinatura corresponde ao arquivo?
sha256sum -c SHA256SUMS                 # depois: o arquivo corresponde às somas?
```

| Mensagem do `gpg --verify` (em inglês) | Significado |
|---|---|
| `Good signature from ...` | O arquivo de somas foi assinado com essa chave e não mudou |
| `BAD signature from ...` | Arquivo alterado ou assinatura de outro arquivo: rejeitar tudo |
| Aviso: chave não certificada | Nada prova ainda que a chave pertence ao autor |

O identificador exibido por `--fingerprint` (a **impressão digital da chave**) se compara com o que o autor publica em outro lugar. Sem essa verificação, um atacante pode fornecer a própria chave com a própria assinatura.

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Pegar a impressão digital no mesmo lugar do arquivo | Uma corrupção é detectada, não uma substituição |
| Confiar em MD5 ou SHA-1 contra um atacante | Colisões podem ser fabricadas |
| Comparar só os primeiros e os últimos caracteres | Uma diferença no meio passa despercebida |
| Renomear o arquivo baixado | O nome listado no arquivo de somas fica inencontrável |
| Usar o arquivo antes de verificá-lo | Um programa malicioso já pode ter sido executado |
| `--ignore-missing` em um arquivo com nome errado | Ler a saída: o arquivo desejado deve aparecer com `SUCESSO` |

## Boas práticas

| Boa prática | Efeito |
|---|---|
| Verificar antes de extrair, instalar ou executar | Um arquivo suspeito nunca é usado |
| Preferir SHA-256 quando várias impressões digitais são publicadas | Algoritmo sem colisão conhecida |
| Procurar a referência em uma fonte distinta, ou assinada | Um servidor invadido já não basta para enganar |
| Em um script, encadear com `&&` ou verificar o código de saída | A falha bloqueia o que vem depois |
| Para as bibliotecas de um projeto, guardar o arquivo que fixa as versões | Veja [segurança das dependências](/?c=securite&s=cybersecurite&p=securite-des-dependances) |

## O que reter

| Pergunta | Resposta |
|---|---|
| Para que serve uma impressão digital? | Para saber se um conteúdo mudou |
| Qual comando? | `sha256sum -c` com um arquivo de somas |
| O que `SUCESSO` prova? | Que o arquivo corresponde à referência, e nada mais |
| De onde tirar a referência? | De uma fonte distinta, ou de um arquivo assinado cuja chave foi verificada |
