---
order: 4
---

# Container and cloud networks

The notions seen so far (private network, routes, filtering, balancing) also exist where no cable is visible: between **containers** (programs isolated with their files, see [Docker concepts](/?c=infrastructure-devops&s=docker&p=concepts-de-base)) and at an online hosting provider, the [cloud](/?c=infrastructure-devops&s=infrastructure&p=le-cloud). There, the network is built by software.

## Docker

**Docker** is the tool that runs containers. It builds virtual networks for them; their use is explained in [Volumes and Networks](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#networking-containers-are-identified-by-their-names). An installation offers three from the start.

```bash
# list the networks provided by Docker; --filter keeps the preinstalled ones
# --format picks the columns: network name and its driver
docker network ls --filter type=builtin --format '{{.Name}}: driver {{.Driver}}'
```

```text
bridge: driver bridge
host: driver host
none: driver null
```

The **driver** is the component that implements the network.

| Driver | What it gives the container ([documentation](https://docs.docker.com/engine/network/drivers/)) |
|---|---|
| `bridge` | An address on a network private to the machine (the default driver) |
| `host` | The machine's own network, with no isolation |
| `none` | No network |
| `overlay` | A network linking containers placed on several machines |
| `macvlan`, `ipvlan` | A direct presence on the machine's local network |

Leaving the private network goes through [address translation](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat), and getting in requires [publishing a port](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#publish-a-port-to-the-outside-world).

## Kubernetes

**Kubernetes** spreads containers over several machines, called **nodes**, and restarts them when they fail ([basic concepts](/?c=infrastructure-devops&s=kubernetes&p=concepts-de-base)). A **pod** is its smallest element: one or more containers sharing an address.

| Network model rule | Detail ([documentation](https://kubernetes.io/docs/concepts/services-networking/)) |
|---|---|
| One address per pod | Unique across the whole **cluster** (the set of machines) |
| Pods among themselves | Reach each other directly, without address translation, unless deliberately separated |
| Stable entry point | The [Service](/?c=infrastructure-devops&s=kubernetes&p=services-et-ingress), which balances between pods |
| Names | Services and pods receive a [DNS](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) name |

A Service can be exposed in several ways.

| Service type | Reachable from |
|---|---|
| `ClusterIP` (default) | Inside the cluster |
| `NodePort` | Outside, through the same port on each node |
| `LoadBalancer` | Outside, through a provided balancer (often by the hosting provider) |

A **network policy** (*NetworkPolicy*) plays the role of the firewall between pods ([documentation](https://kubernetes.io/docs/concepts/services-networking/network-policies/)). By default, everything is allowed, inbound and outbound. As soon as a policy targets a pod in one direction, only what a policy allows passes in that direction. It only takes effect if the installed network plugin supports it.

```yaml
# version of the Kubernetes API for this type of object
apiVersion: networking.k8s.io/v1
# object type: a network policy
kind: NetworkPolicy
metadata:
  # name chosen for the policy
  name: deny-inbound
spec:
  # {}: the policy targets all pods of the namespace (a group of objects)
  podSelector: {}
  # no "ingress" rule is listed: all inbound traffic is refused
  policyTypes:
    - Ingress
```

## Cloud

At a hosting provider, a virtual private network is called a **VPC** (*Virtual Private Cloud*). The examples that follow are those of [Amazon Web Services](https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html) (AWS, one of the large providers); the others have equivalents under other names.

| Element (AWS) | Role | Equivalent seen earlier |
|---|---|---|
| VPC | An isolated network, with your address blocks | The local network |
| **Public** subnet | Has a direct route to the Internet | The DMZ |
| **Private** subnet | Has none; gets out, if needed, through a NAT gateway | The internal network |
| [Internet gateway](https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html) | Connects the VPC to the Internet | The home router |
| [Security group](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html) | Filters around a resource, **stateful** | A host firewall |
| [Network ACL](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html) (access control list) | Filters at the entrance of a subnet, **stateless** | A firewall between zones |

[Stateful or stateless](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation#stateful-or-stateless) has a direct consequence here: with a network ACL, replies must be allowed by their own rule.

```text
 Internet
    |
 Internet gateway
    |
 [ VPC 10.0.0.0/16 ]
    |-- public subnet  10.0.1.0/24: load balancer, NAT gateway
    |-- private subnet 10.0.2.0/24: application servers
    |-- private subnet 10.0.3.0/24: database
```

## Correspondence table

| Need | Physical network | Docker | Kubernetes | Cloud (AWS) |
|---|---|---|---|---|
| A private network | [LAN](/?c=reseau&s=bases-et-reseau-local&p=client-serveur-lan-wan-et-topologies) (local network) | `bridge` network | Pod network | VPC |
| Separating | VLAN | Distinct networks | Network policy | Subnets |
| Filtering | Firewall | Distinct networks | Network policy | Security group, network ACL |
| Getting in from outside | Port forwarding | Published port (`-p`) | `NodePort`, `LoadBalancer`, Ingress | Internet gateway and load balancer |
| Finding by name | DNS | Container name (created network) | Service DNS name | DNS |

The [**Ingress**](/?c=infrastructure-devops&s=kubernetes&p=services-et-ingress#ingress-routing-by-domain-name) is a reverse proxy of the cluster, which picks the Service according to the requested domain name.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Choosing an address block that overlaps the office's | A [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) no longer knows where to send | Keep a shared addressing plan |
| Believing pods are isolated by default | Everything passes without a policy | Set a default deny, then allow |
| Writing a policy without a plugin that applies it | No error, no filtering | Test that a forbidden flow fails |
| Publishing a database port on all interfaces | It becomes reachable from outside | Publish nothing, or on `127.0.0.1` |
| Opening a security group to `0.0.0.0/0` (the whole Internet) to troubleshoot | The opening remains after the test | Restrict to one address and remove the rule |

## Best practices

- Put the database in a network with no access from the Internet, at every level.
- Designate services by their name, never by an address that changes.
- Describe networks and rules in versioned files rather than by hand.
- Check what is really reachable from outside.

## Key Takeaways

| To remember | Detail |
|---|---|
| Docker | Virtual networks per machine; a published port opens access |
| Kubernetes | One address per pod, everything open without a network policy |
| Cloud | VPC, public and private subnets, stateful and stateless filters |
| Common idea | The same notions, implemented by software |
