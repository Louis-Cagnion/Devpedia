---
order: 4
---

# O Wi-Fi

O **Wi-Fi** liga aparelhos a uma rede local pelas ondas de rádio, sem cabo. Ele segue os padrões [IEEE 802.11](https://standards.ieee.org/ieee/802.11/7028/) (IEEE: uma associação de engenheiros que padroniza). Este capítulo sucede [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs): os mesmos endereços MAC (o número de uma placa de rede), mas um meio compartilhado e aberto a todos que estão ao alcance.

## Ponto de acesso e nome da rede

Um **ponto de acesso** é o aparelho que emite e recebe as ondas e liga os aparelhos sem fio ao resto da rede. Em uma casa, ele é embutido no roteador doméstico.

```text
  celular   )))        (((
                  ponto de acesso ------ cabo ------ resto da rede
  notebook  )))        (((
```

| Termo | Sentido |
|---|---|
| **SSID** (*Service Set Identifier*) | O nome da rede, o que se escolhe na lista |
| **BSSID** (*Basic Service Set Identifier*) | O endereço MAC do ponto de acesso |
| **Beacon** | Mensagem que o ponto de acesso emite regularmente para anunciar seu nome e sua segurança |
| **Associação** | A etapa em que um aparelho pede para entrar na rede e recebe um aceite |

O percurso de um aparelho que se conecta, segundo a [RFC 8110](https://www.rfc-editor.org/rfc/rfc8110) (um documento de referência da Internet):

| Etapa | O que acontece |
|---|---|
| 1. Descobrir | O aparelho ouve os beacons, ou envia um pedido de busca |
| 2. Autenticar-se | Uma troca preliminar, na maioria das vezes vazia |
| 3. Associar-se | O aparelho pede acesso, o ponto de acesso responde |
| 4. Trocar chaves | Em uma rede protegida, uma troca em quatro mensagens prova que se conhece o segredo e cria as chaves de criptografia |

## Compartilhar o ar

Todos os aparelhos de uma rede Wi-Fi, incluindo o ponto de acesso, **compartilham o mesmo ar**. Se dois emitem ao mesmo tempo, seus sinais se misturam: é uma **colisão**. O Wi-Fi é **half-duplex**: emite-se ou recebe-se, não os dois ao mesmo tempo.

Como um emissor de rádio não consegue detectar a colisão enquanto emite, o Wi-Fi procura evitá-la. O método se chama **CSMA/CA** (*Carrier Sense Multiple Access with Collision Avoidance*, acesso múltiplo com escuta da portadora e prevenção de colisão).

```text
canal ocupado?  --sim-->  esperar
      |
      não
      v
aguardar um atraso curto fixo e depois um atraso sorteado ao acaso
      |
      v
emitir  -->  o destinatário devolve uma confirmação  -->  sem confirmação? recomeçar
```

| Palavra | Sentido |
|---|---|
| **Ouvir antes de falar** | Verificar que o canal está livre |
| **Atraso aleatório** | Evita que dois aparelhos que esperavam recomecem no mesmo instante |
| **Confirmação de recebimento** | Mensagem curta do destinatário que diz "recebido" |
| **Canal** | A faixa de frequências de rádio usada pela rede |

A [RFC 8325](https://www.rfc-editor.org/rfc/rfc8325) descreve esse mecanismo. As mensagens enviadas a **vários** aparelhos ao mesmo tempo (broadcast, ou **multicast** para um grupo) não têm confirmação de recebimento: perdem-se com mais facilidade e muitas vezes partem na taxa mais lenta (a [RFC 9119](https://www.rfc-editor.org/rfc/rfc9119) detalha isso).

A **taxa de transferência** (bits transmitidos por segundo) também varia com a distância até o ponto de acesso: uma ligação distante usa uma codificação mais robusta mas mais lenta, que ocupa o ar por mais tempo e deixa todos mais lentos.

## Criptografia

**Criptografar** é transformar os dados para que só quem tem a chave possa lê-los. Nas ondas, é indispensável: qualquer um ao alcance recebe o sinal.

| Modo | Proteção nas ondas | Observação |
|---|---|---|
| **Aberto** | Nenhuma | O conteúdo não criptografado de outra forma é legível pelos vizinhos |
| **Aberto aprimorado** (*Enhanced Open*, ou **OWE**) | Criptografia sem senha | Não verifica a identidade do ponto de acesso |
| **WPA2** | Criptografia com um segredo compartilhado | Geração anterior |
| **WPA3** | Criptografia reforçada, mais bem protegida contra tentativas de senha | Escolher quando os aparelhos permitirem |

**WPA** (*Wi-Fi Protected Access*) designa os padrões de proteção certificados pela [Wi-Fi Alliance](https://www.wi-fi.org/security), a associação que certifica equipamentos Wi-Fi.

> **Atenção:** uma senha exibida no balcão de um café não protege suas trocas dos outros clientes. Em WPA2, com um segredo conhecido por todos, um observador que capta a troca de chaves de um aparelho pode calcular as chaves dele ([RFC 8110](https://www.rfc-editor.org/rfc/rfc8110)). O WPA3 impede essa escuta passiva, mas não um ponto de acesso falso criado com o mesmo nome e a mesma senha.

A criptografia do Wi-Fi protege apenas **o trecho de rádio**, do aparelho até o ponto de acesso. Além disso, os dados seguem pelo cabo e pela Internet: só uma criptografia de ponta a ponta, como o HTTPS (a web criptografada), os protege até o servidor.

## Ethernet ou Wi-Fi

| Critério | Ethernet (cabo) | Wi-Fi |
|---|---|---|
| Meio | Um cabo por aparelho até o switch | O ar, compartilhado por todos |
| Estabilidade | Regular | Depende da distância, das paredes, dos vizinhos |
| Mobilidade | Nenhuma | Total dentro do alcance |
| Quem pode escutar | Quem acessa o cabo ou um aparelho da rede | Quem está ao alcance das ondas |
| Acesso simultâneo | Cada tomada emite quando quer | Cada um espera sua vez |

Os dois têm sinais que se propagam a uma velocidade próxima da luz: a diferença vem da taxa e da regularidade, não de uma onda "mais lenta" ([do disco ao sinal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal)).

Os quadros Wi-Fi têm seu próprio formato. O ponto de acesso copia o conteúdo de um quadro de rádio para um quadro Ethernet, e vice-versa, o que reúne os aparelhos cabeados e sem fio na mesma rede local.

## As armadilhas

| Armadilha | Por quê | Boa prática |
|---|---|---|
| Achar-se protegido porque há uma senha | Um segredo amplamente compartilhado protege pouco | Usar HTTPS e uma [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (um túnel criptografado) em rede pública |
| Achar que esconder o SSID protege | O SSID serve para designar a rede, não é um segredo | Proteger pela criptografia, não pelo segredo do nome |
| Atribuir toda lentidão à Internet | O próprio Wi-Fi pode ser o gargalo | Comparar com um cabo |
| Conectar-se a uma rede de nome conhecido sem verificar | Qualquer um pode criar um ponto de acesso com o mesmo nome | Não ignorar os avisos do navegador sobre o [certificado](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) (o documento de identidade de um site) |

## Boas práticas

- Escolher WPA3, senão WPA2, com uma senha longa e exclusiva dessa rede.
- Trocar a senha padrão do roteador e mantê-lo atualizado.
- Colocar o ponto de acesso no centro da moradia, longe dos obstáculos.
- Cabear os computadores fixos que transferem muito.

## O que reter

| A reter | Detalhe |
|---|---|
| Ponto de acesso, SSID | Liga o sem fio à rede; o nome escolhido na lista |
| Ar compartilhado | Half-duplex, CSMA/CA, confirmações de recebimento |
| Criptografia | WPA3 de preferência; ela para no ponto de acesso |
| Cabo contra ondas | O cabo é mais regular e menos exposto |
