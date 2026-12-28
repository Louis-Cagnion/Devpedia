---
order: 2
---

# DNS: resolver um nome

As máquinas se alcançam por números (`203.0.113.10`), os seres humanos guardam nomes (`www.exemple.test`). O **DNS** (*Domain Name System*, sistema de nomes de domínio, [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034), um documento de referência da Internet) é o catálogo distribuído que faz a tradução. **Resolver** um nome é encontrar o que corresponde a ele.

## A árvore dos nomes

Um nome se lê da direita para a esquerda, como um caminho em uma árvore cujo topo é a **raiz**.

```text
                         . (raiz)
              +-------------+-------------+
             com           org           test
              |                           |
           example                      exemple
              |                           |
             www                         www        ->  www.exemple.test.
```

| Parte de `www.exemple.test.` | Nome |
|---|---|
| O ponto final | A raiz, quase sempre subentendida |
| `test` | Domínio de primeiro nível (**TLD**, *Top-Level Domain*) |
| `exemple` | Domínio, dentro de `test` |
| `www` | Nome dentro de `exemple.test` |

| Regra ([RFC 1035](https://www.rfc-editor.org/rfc/rfc1035)) | Limite |
|---|---|
| Um pedaço entre dois pontos (**rótulo**) | No máximo 63 octetos (um **octeto**: 8 bits, aqui um caractere) |
| O nome inteiro | No máximo 255 octetos |
| Maiúsculas e minúsculas | Equivalentes |

Uma **zona** é a parte da árvore que uma mesma organização administra; ela pode **delegar** um ramo a outra.

Os nomes em `.test` e `example.com` são reservados a testes e exemplos ([RFC 6761](https://www.rfc-editor.org/rfc/rfc6761)).

## Resolvedor, raiz, servidores com autoridade

Nenhum servidor conhece todos os nomes: cada um sabe para quem encaminhar.

| Ator | Função |
|---|---|
| **Resolvedor local** (*stub resolver*) | O pedaço do sistema que faz a pergunta e espera a resposta completa |
| **Resolvedor recursivo** | Faz todo o trabalho no lugar do computador (o do roteador, do provedor de acesso ou um serviço público) e guarda as respostas |
| **Servidores raiz** | Conhecem os servidores de cada TLD |
| **Servidores de TLD** | Conhecem os servidores de cada domínio |
| **Servidor com autoridade** | Detém os dados da zona e dá a resposta ([RFC 9499](https://www.rfc-editor.org/rfc/rfc9499), o vocabulário do DNS) |

```text
computador --(1) www.exemple.test ? --> resolvedor recursivo
                                     |--(2)--> raiz        "ver os servidores de test"
                                     |--(3)--> test        "ver os de exemple.test"
                                     |--(4)--> autoridade  "203.0.113.10"
computador <--(5) 203.0.113.10 ------- resolvedor (que guarda a resposta)
```

O computador pede uma resposta completa (pergunta **recursiva**); o resolvedor, por sua vez, segue as indicações uma a uma (perguntas **iterativas**). As perguntas passam em geral pela porta `53` em [UDP ou TCP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (os dois transportes da Internet).

## O arquivo hosts primeiro

Antes de consultar o DNS, o sistema costuma consultar um arquivo local, o **hosts**, que associa endereços a nomes à mão. Sua localização, a ordem das fontes no Linux (`/etc/nsswitch.conf`) e o modo de editá-lo estão em [o arquivo hosts](/?c=infrastructure-devops&s=infrastructure&p=environnement-local-php-sql-server#o-arquivo-hosts-dar-um-nome-a-127-0-0-1).

| Comando | O que ele consulta |
|---|---|
| `getent hosts nome` | As fontes do sistema, na ordem delas (arquivo hosts incluído) |
| `dig nome` | Um servidor DNS; o `dig` não lê ele próprio o arquivo hosts |
| `nslookup nome` | Um servidor DNS; presente também no Windows |

```bash
# endereço do nome "localhost", tal como os programas o veem
getent hosts localhost
```

A resposta do `dig` vem portanto do servidor consultado. Exceção a conhecer: em um sistema que usa `systemd-resolved` (um serviço de resolução local), esse servidor local também lê o arquivo hosts por padrão ([manual](https://man7.org/linux/man-pages/man5/resolved.conf.5.html)).

## dig

O [`dig`](https://bind9.readthedocs.io/en/latest/manpages.html) (*Domain Information Groper*) envia uma pergunta DNS e exibe a resposta detalhada. É preciso ter acesso à rede.

```bash
# pergunta simples: endereços IPv4 (tipo A) do nome, só a resposta
# +noall : não exibir nada; +answer : exceto a seção de resposta
dig +noall +answer example.com A

# refazer por conta própria o caminho raiz -> TLD -> autoridade
dig +trace example.com

# consultar um servidor específico (aqui o do roteador do fio condutor)
dig @192.168.1.1 www.exemple.test
```

Saída do primeiro comando, obtida em 28/12/2026 (os endereços e a duração mudam de uma vez para outra):

```text
example.com.        157    IN    A    172.66.147.243
example.com.        157    IN    A    104.20.23.154
```

| Coluna | Exemplo | Significado |
|---|---|---|
| Nome | `example.com.` | A pergunta |
| Duração | `157` | Segundos durante os quais a resposta pode ser guardada |
| Classe | `IN` | Internet |
| Tipo | `A` | Um endereço IPv4 ([os tipos](/?c=reseau&s=services-reseau&p=dns-enregistrements-et-cache)) |
| Valor | `172.66.147.243` | A resposta |

O segundo comando mostra as etapas: os servidores raiz (`a.root-servers.net.` a `m.root-servers.net.`), depois os de `com`, depois os do domínio. O terceiro supõe um roteador e um nome que não existem: é uma ilustração.

| Status da resposta | Significado |
|---|---|
| `NOERROR` | A pergunta foi tratada (a resposta pode estar vazia) |
| `NXDOMAIN` | Esse nome não existe |
| `SERVFAIL` | O servidor não conseguiu responder |
| `REFUSED` | O servidor se recusa a responder |

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Testar com `dig` um nome escrito no hosts | A resposta depende do servidor consultado, que pode ignorar esse arquivo | Testar com `getent hosts`, que segue a ordem do sistema |
| Esquecer uma linha antiga no hosts | Ela prevalece sobre o DNS | Comentá-la com `#` depois do teste |
| Concluir "a Internet caiu" | O endereço responde mas o nome não: o defeito é o DNS | Comparar um acesso por endereço e por nome |
| Achar que um nome designa uma única máquina | Vários endereços podem ser devolvidos | Ler a resposta inteira |

## Boas práticas

- Usar nos exemplos os nomes reservados (`.test`, `example.com`).
- Anotar o servidor consultado: dois resolvedores podem responder de modo diferente.
- Ler o status antes da resposta.

## O que reter

| A reter | Detalhe |
|---|---|
| Função | Traduzir um nome em endereço |
| Estrutura | Uma árvore lida da direita para a esquerda, dividida em zonas |
| Caminho | Raiz, TLD, servidor com autoridade, seguidos pelo resolvedor recursivo |
| Prioridade local | O arquivo hosts em geral vem antes do DNS |
| Ferramentas | `getent`, `dig`, `nslookup` |
