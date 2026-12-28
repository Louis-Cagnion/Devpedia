---
order: 4
---

# Redes de los contenedores y de la nube

Las nociones vistas hasta ahora (red privada, rutas, filtrado, balanceo) existen también donde no se ve ningún cable: entre **contenedores** (programas aislados con sus archivos, ver [los conceptos de Docker](/?c=infrastructure-devops&s=docker&p=concepts-de-base)) y en un proveedor de alojamiento en línea, la [nube](/?c=infrastructure-devops&s=infrastructure&p=le-cloud). Allí la red se fabrica mediante software.

## Docker

**Docker** es la herramienta que lanza los contenedores. Les fabrica redes virtuales; su uso se explica en [Volúmenes y redes](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#redes-los-contenedores-se-ven-por-su-nombre). Una instalación propone tres de entrada.

```bash
# lista las redes que proporciona Docker; --filter conserva las preinstaladas
# --format elige las columnas: el nombre de la red y su controlador
docker network ls --filter type=builtin --format '{{.Name}} : driver {{.Driver}}'
```

```text
bridge : driver bridge
host : driver host
none : driver null
```

El **controlador** (*driver*) es el componente que materializa la red.

| Controlador | Qué da al contenedor ([documentación](https://docs.docker.com/engine/network/drivers/)) |
|---|---|
| `bridge` | Una dirección en una red privada de la máquina (el controlador por defecto) |
| `host` | La red de la propia máquina, sin aislamiento |
| `none` | Ninguna red |
| `overlay` | Una red que une contenedores situados en varias máquinas |
| `macvlan`, `ipvlan` | Una presencia directa en la red local de la máquina |

Salir de la red privada pasa por una [traducción de direcciones](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat), y para entrar hay que [publicar un puerto](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#publicar-un-puerto-hacia-el-exterior).

## Kubernetes

**Kubernetes** reparte contenedores en varias máquinas, llamadas **nodos**, y los vuelve a lanzar cuando caen ([conceptos básicos](/?c=infrastructure-devops&s=kubernetes&p=concepts-de-base)). Un **pod** es su elemento más pequeño: uno o varios contenedores que comparten una dirección.

| Regla del modelo de red | Detalle ([documentación](https://kubernetes.io/docs/concepts/services-networking/)) |
|---|---|
| Una dirección por pod | Única en todo el **clúster** (el conjunto de máquinas) |
| Pods entre sí | Se comunican directamente, sin traducción de direcciones, salvo separación voluntaria |
| Punto de entrada estable | El [Service](/?c=infrastructure-devops&s=kubernetes&p=services-et-ingress), que reparte entre los pods |
| Nombres | Los Services y los pods reciben un nombre [DNS](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) |

Un Service puede exponerse de varias maneras.

| Tipo de Service | Accesible desde |
|---|---|
| `ClusterIP` (por defecto) | El interior del clúster |
| `NodePort` | El exterior, por un mismo puerto en cada nodo |
| `LoadBalancer` | El exterior, por un balanceador suministrado (a menudo por el proveedor) |

Una **política de red** (*NetworkPolicy*) hace de cortafuegos entre pods ([documentación](https://kubernetes.io/docs/concepts/services-networking/network-policies/)). Por defecto, todo está permitido, tanto de entrada como de salida. En cuanto una política apunta a un pod en un sentido, solo pasa en ese sentido lo que alguna política permite. Solo tiene efecto si la extensión de red instalada la admite.

```yaml
# versión de la interfaz de Kubernetes para este tipo de objeto
apiVersion: networking.k8s.io/v1
# tipo de objeto: una política de red
kind: NetworkPolicy
metadata:
  # nombre elegido para la política
  name: denegar-entrada
spec:
  # {}: la política apunta a todos los pods del espacio de nombres (un grupo de objetos)
  podSelector: {}
  # no se lista ninguna regla «ingress»: todo el tráfico entrante se deniega
  policyTypes:
    - Ingress
```

## Nube

En un proveedor de alojamiento, una red privada virtual se llama **VPC** (*Virtual Private Cloud*). Los ejemplos que siguen son los de [Amazon Web Services](https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html) (AWS, uno de los grandes proveedores); los demás tienen equivalentes con otros nombres.

| Elemento (AWS) | Función | Equivalente visto antes |
|---|---|---|
| VPC | Una red aislada, con sus bloques de direcciones | La red local |
| Subred **pública** | Tiene una ruta directa a Internet | La DMZ |
| Subred **privada** | No la tiene; sale, si hace falta, por una pasarela NAT | La red interna |
| [Pasarela de Internet](https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html) | Conecta la VPC con Internet | El router |
| [Grupo de seguridad](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html) | Filtro alrededor de un recurso, **con estado** | Un cortafuegos de máquina |
| [ACL de red](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html) (lista de control de acceso) | Filtro a la entrada de una subred, **sin estado** | Un cortafuegos entre zonas |

[Con o sin estado](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation#con-o-sin-estado) tiene aquí una consecuencia directa: con una ACL de red, las respuestas deben permitirse con su propia regla.

```text
 Internet
    |
 pasarela de Internet
    |
 [ VPC 10.0.0.0/16 ]
    |-- subred pública  10.0.1.0/24 : balanceador, pasarela NAT
    |-- subred privada  10.0.2.0/24 : servidores de aplicación
    |-- subred privada  10.0.3.0/24 : base de datos
```

## Tabla de correspondencias

| Necesidad | Red física | Docker | Kubernetes | Nube (AWS) |
|---|---|---|---|---|
| Una red privada | [LAN](/?c=reseau&s=bases-et-reseau-local&p=client-serveur-lan-wan-et-topologies) (red local) | Red `bridge` | Red de los pods | VPC |
| Separar | VLAN | Redes distintas | Política de red | Subredes |
| Filtrar | Cortafuegos | Redes distintas | Política de red | Grupo de seguridad, ACL de red |
| Entrar desde fuera | Redirección de puertos | Puerto publicado (`-p`) | `NodePort`, `LoadBalancer`, Ingress | Pasarela de Internet y balanceador |
| Encontrar por su nombre | DNS | Nombre del contenedor (red creada) | Nombre DNS del Service | DNS |

El [**Ingress**](/?c=infrastructure-devops&s=kubernetes&p=services-et-ingress#ingress-enrutar-por-nombre-de-dominio) es un proxy inverso del clúster, que elige el Service según el nombre de dominio solicitado.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Elegir un bloque de direcciones que se solapa con el de la oficina | Una [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) ya no sabe a dónde enviar | Mantener un plan de direccionamiento común |
| Creer que los pods están aislados por defecto | Sin política, todo pasa | Poner una denegación por defecto y luego permitir |
| Escribir una política sin una extensión que la aplique | Ningún error, ningún filtrado | Comprobar que un flujo prohibido falla |
| Publicar el puerto de una base de datos en todas las interfaces | Queda accesible desde fuera | No publicar nada, o solo en `127.0.0.1` |
| Abrir un grupo de seguridad a `0.0.0.0/0` (todo Internet) para salir del paso | La apertura se queda tras la prueba | Restringir a una dirección y quitar la regla |

## Buenas prácticas

- Colocar la base de datos en una red sin acceso desde Internet, en todos los niveles.
- Designar los servicios por su nombre, nunca por una dirección que cambia.
- Describir las redes y las reglas en archivos versionados en lugar de hacerlo a mano.
- Comprobar qué es realmente accesible desde el exterior.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Docker | Redes virtuales por máquina; un puerto publicado abre el acceso |
| Kubernetes | Una dirección por pod, todo abierto sin política de red |
| Nube | VPC, subredes públicas y privadas, filtros con y sin estado |
| Idea común | Las mismas nociones, realizadas mediante software |
