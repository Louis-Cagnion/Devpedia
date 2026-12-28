---
order: 6
---

# Boas práticas e segurança

## Uma imagem mínima

Cada pacote instalado em uma imagem é uma **superfície de ataque** (mais um ponto de entrada potencial que um atacante poderia explorar: uma vulnerabilidade em um pacote nunca usado continua sendo uma vulnerabilidade) e um peso a mais no download. Prefira uma imagem base mínima ([`alpine`](https://alpinelinux.org), ou uma variante `-slim`) e um [build multi-estágio](/?c=docker&p=dockerfile) para entregar apenas o estritamente necessário à execução, nunca as ferramentas de compilação.

## Fixar as versões, nunca usar `latest` em produção

```dockerfile
# a evitar: o conteúdo real de "latest" muda com o tempo, sem avisar
FROM node:latest
# reproduzível: o mesmo Dockerfile sempre constrói a mesma coisa
FROM node:20.11.1
```

Uma imagem `latest` que muda silenciosamente sob os pés de uma implantação falha da pior forma possível: o build tem sucesso, mas com um conteúdo diferente da última vez: seria melhor que uma versão ausente fizesse o build falhar explicitamente em vez de construir mesmo assim com um conteúdo imprevisível.

## Nunca rodar um contêiner como `root`

Por padrão, um processo em um contêiner é executado como `root`; um `USER` explícito no Dockerfile limita os danos se o contêiner for comprometido:

```dockerfile
RUN adduser -D meuapp
USER meuapp
```

Essa precaução se conecta ao [princípio do menor privilégio](/?c=domain-specific-languages-dsl&p=sql) já visto para uma conta de conexão a um banco de dados, tópico SQL: um processo nunca deveria ter mais permissões do que realmente precisa.

Um contêiner como `root` contorna as permissões sobre tudo o que se [monta a partir do hospedeiro](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#a-quem-pertencem-os-arquivos-gravados): limitar as montagens e definir `USER` reduz esse risco.

### Isolamento e menor privilégio: duas defesas

| Defesa | O que limita | Exemplo |
|---|---|---|
| Isolamento do contêiner | O que o programa **vê** | Ele não vê os processos do hospedeiro |
| Menor privilégio | O que o programa **tem direito de fazer** | Um `USER` não `root` não modifica os arquivos do `root` |

Elas se complementam: se um programa for comprometido (um atacante assume o controle), cada uma reduz os danos possíveis.

## Nunca embarcar um segredo em uma imagem

Um valor passado por `ENV` ou `ARG` continua legível nos metadados da imagem (`docker history`), mesmo depois de um build multi-estágio que não o copia para a imagem final: o segredo existiu em uma camada intermediária, e essa camada continua inspecionável.

```dockerfile
# EVITAR: a senha continua visível no histórico da imagem
ARG DB_PASSWORD=minhasenha123
```

Os segredos devem ser injetados **na execução** (variáveis de ambiente passadas ao `docker run -e`, arquivos montados via um volume, ou um gerenciador de segredos dedicado), nunca gravados em uma camada da imagem, o mesmo princípio de nunca commitar uma chave de API no código fonte (cf. capítulo [Protegendo seus dados](/?c=langages-de-programmation&s=php&p=securite), tópico [PHP](/?c=langages-de-programmation&s=php&p=php)).

### Secrets do Docker Compose vs simples variáveis de ambiente

Uma variável de ambiente (`environment:` no Compose) continua legível por qualquer um que consiga inspecionar o contêiner (`docker inspect`, ou ler `/proc/<pid>/environ` a partir do hospedeiro), suficiente para uma configuração comum, mas pouco adequado para uma senha. Os **secrets** do Compose passam antes por um arquivo, montado somente leitura apenas nos contêineres que o declaram explicitamente:

```yaml
services:
  banco:
    secrets:
      - db_password        # montado somente leitura em /run/secrets/db_password

secrets:
  db_password:
    file: ./secrets/db_password.txt   # nunca commitado, cf. .gitignore
```

A aplicação lê então a senha como um arquivo comum (`cat /run/secrets/db_password`) em vez de como uma variável de ambiente: um segredo montado assim não aparece nem no `docker inspect`, nem nas variáveis de ambiente do processo.

## `.dockerignore` sistemático

Sem [`.dockerignore`](/?c=docker&p=dockerfile), um `COPY . .` embarca tudo que está no diretório, incluindo um `.env` local, um `.git/` completo, ou credenciais de configuração esquecidas. A lista mínima a excluir: `.git/`, `.env`, `node_modules/` (ou equivalente), qualquer arquivo de log.

## O isolamento de um contêiner não é o de uma máquina virtual

Um contêiner compartilha o kernel da máquina hospedeira (veja [Os conceitos básicos](/?c=docker&p=concepts-de-base)): uma falha nesse kernel, ou uma configuração incorreta (contêiner iniciado em modo privilegiado `--privileged`, socket Docker montado dentro de um contêiner) pode permitir sair dele e alcançar o hospedeiro diretamente. Uma VM opõe uma fronteira de hardware bem mais estanque. Para um serviço exposto publicamente e particularmente sensível, essa diferença deve pesar na escolha entre contêiner e VM: o Docker isola processos, não kernels.

O compartilhamento do kernel pode ser constatado em um hospedeiro Linux:

```bash
# uname -r exibe a versão do kernel: aqui a do hospedeiro
uname -r
# mesmo comando em um contêiner: mesma versão
docker run --rm alpine:3.22 uname -r
```

Uma falha do kernel atinge, portanto, todos os contêineres do hospedeiro. Uma máquina virtual tem seu próprio kernel.

## Um banco de dados em um contêiner?

Manter um banco de dados de produção em um contêiner é uma questão de equilíbrio, não uma regra. Os dados permanecem se forem colocados em um [volume](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux), um espaço de armazenamento externo ao contêiner.

| A pesar | Pergunta a fazer |
|---|---|
| Armazenamento | Como o contêiner acessa o disco? |
| Rede | Como as aplicações alcançam o banco? |
| Desempenho | O acesso ao disco e à rede continua rápido o bastante? |
| Manutenção | O contêiner simplifica as atualizações e os backups da equipe? |

## As armadilhas

| Armadilha | Consequência |
|---|---|
| Usar `latest` em produção | Conteúdo imprevisível de um build para outro |
| Passar um segredo por `ARG` ou `ENV` | Legível no histórico da imagem, mesmo após um build multi-estágio |
| Deixar o contêiner como `root` com pastas do hospedeiro montadas | As permissões dos arquivos são contornadas |
| Executar com `--privileged` ou montar o socket do Docker | O hospedeiro pode ser alcançado |
| Tomar um contêiner por uma máquina virtual | Uma falha do kernel atinge todos os contêineres |

## Boas práticas

| Prática | Por quê |
|---|---|
| Partir de uma imagem mínima, construída em vários estágios | Menos superfície de ataque |
| Fixar a versão de cada imagem base | O build continua reproduzível |
| Definir um `USER` não `root` e limitar as montagens | Um programa comprometido causa menos danos |
| Injetar os segredos na execução (variável na inicialização, arquivo montado, gerenciador dedicado) | Eles não ficam gravados na imagem |
| Manter um `.dockerignore` | `.env` e `.git/` ficam fora da imagem |

## O que reter

| Noção | Resumo |
|---|---|
| Imagem mínima | Reduz a superfície de ataque |
| `root` e segredos | Nem `root` no contêiner, nem segredo nas camadas |
| Isolamento e menor privilégio | O que se vê / o que se tem direito de fazer |
| Kernel compartilhado | A fronteira é menos estanque que a de uma máquina virtual |
| Ferramentas | `USER`, secrets do Docker Compose, `.dockerignore` |
