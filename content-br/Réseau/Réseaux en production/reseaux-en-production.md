---
order: 7
---

# Redes em produção

Uma rede **em produção** é a que atende usuários reais, em oposição à máquina onde se desenvolve. Ela precisa filtrar o que entra, ligar lugares distantes e aguentar quando os pedidos se multiplicam. Esta subseção reúne os equipamentos e os softwares que cuidam disso.

## Esquema de uma arquitetura completa

O servidor `www.exemple.test` já não é uma única máquina: seu endereço público `203.0.113.10` é mantido por um **firewall** (um filtro do tráfego), atrás do qual várias máquinas dividem o trabalho. O roteador de casa faz ali a [tradução de endereços](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) (NAT). Os endereços `10.0.x.x` são [endereços privados](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#enderecos-privados-e-publicos), inventados para o exemplo.

```text
 cliente 192.168.1.10
        |
 box (NAT), gateway 192.168.1.1
        |
    Internet
        |
 [ firewall externo ]  203.0.113.10, porta 443
        |
 DMZ          10.0.1.0/24    10.0.1.10  proxy reverso e balanceador
        |
 [ firewall interno ]
        |
 aplicação    10.0.2.0/24    10.0.2.11 e 10.0.2.12  (porta 3000)
        |
 dados        10.0.3.0/24    10.0.3.10  banco de dados (porta 3306)

 administrador -- VPN (túnel criptografado) --> firewall externo --> redes internas
```

| Elemento | Sua função | Capítulo |
|---|---|---|
| Firewall | Deixar passar somente as trocas previstas | [Firewall e segmentação](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |
| **DMZ** (*demilitarized zone*, zona intermediária) | Isolar as máquinas alcançáveis pela Internet | [Firewall e segmentação](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation#zonas-e-dmz) |
| VPN | Fazer entrar uma pessoa ou um local remoto por um túnel criptografado | [As VPNs](/?c=reseau&s=reseaux-en-production&p=vpn) |
| **Proxy reverso** (intermediário colocado na frente dos servidores) | Receber as requisições e escolher um servidor | [Proxies, distribuição de carga e CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn) |
| **CDN** (rede de servidores de cópias, espalhada pelo mundo) | Entregar os arquivos comuns perto do usuário | [Proxies, distribuição de carga e CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn#cdn) |
| Redes virtuais | Refazer este esquema com contêineres ou em um provedor | [Redes dos contêineres e da nuvem](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud) |

Uma requisição do cliente atravessa o esquema de cima para baixo, e a resposta sobe pelo mesmo caminho. O banco de dados nunca é alcançável pela Internet.

## Nesta subseção

| Ordem | Capítulo | A questão tratada |
|---|---|---|
| 1 | [Firewall e segmentação](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) | Quem tem o direito de falar com quem? |
| 2 | [As VPNs](/?c=reseau&s=reseaux-en-production&p=vpn) | Como ligar lugares distantes pela Internet? |
| 3 | [Proxies, distribuição de carga e CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn) | Como aguentar quando os pedidos se multiplicam? |
| 4 | [Redes dos contêineres e da nuvem](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud) | O que acontece com essas noções em redes virtuais? |
