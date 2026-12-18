# Intranet corporativa para DistriMuebles S.A.S.

Proyecto final de **Redes Corporativas 301**, Ingeniería en Telemática, Universidad Distrital Francisco José de Caldas. Docente: Andrés Moncada Espitia.

**Autor:** Julián David Cediel Gómez

Este repositorio reúne la documentación y los archivos del montaje de una intranet corporativa sobre **Windows Server 2022, Active Directory y cinco aplicaciones de software libre**, desplegada en una red aislada con **dos máquinas físicas**.

## Contenido

1. [Objetivos del proyecto](#1-objetivos-del-proyecto)
2. [Arquitectura](#2-arquitectura)
3. [Requisitos](#3-requisitos)
4. [Estructura del repositorio](#4-estructura-del-repositorio)
5. [Guía de montaje paso a paso](#5-guía-de-montaje-paso-a-paso)
6. [Aplicaciones y casos de prueba](#6-aplicaciones-y-casos-de-prueba)
7. [Usuarios y datos de prueba](#7-usuarios-y-datos-de-prueba)
8. [Problemas frecuentes y soluciones](#8-problemas-frecuentes-y-soluciones)
9. [Documentación](#9-documentación)

---

## 1. Objetivos del proyecto

**Objetivo principal.** Implementar en el área de mercadeo y ventas el sistema **SuiteCRM** para aumentar las compras de los clientes actuales mediante correos electrónicos, según sus hábitos y preferencias de muebles.

**Objetivos secundarios**

| Área | Aplicación | Función |
|---|---|---|
| Recursos humanos | OrangeHRM Starter | Información del personal y flujo de permisos |
| Soporte técnico | osTicket | Mesa de ayuda con tickets |
| Capacitación | Moodle | Cursos, materiales y evaluaciones |
| Producción y operaciones | Dolibarr | Inventario de materia prima y órdenes de fabricación |

Además se montan los servicios de red de soporte: **Active Directory, DNS, DHCP, servidor de archivos, correo (hMailServer) y una página web interna**.

---

## 2. Arquitectura

```
   Portátil (Fedora, KVM/QEMU)                     Equipo de escritorio (Windows, VirtualBox)
 ┌──────────────────────────────┐   cable Ethernet ┌───────────────────────────────────────┐
 │ VM DC01        192.168.50.1  │<────────────────>│ VM APP01              192.168.50.2    │
 │ Windows Server 2022          │      directo     │ Windows Server 2022                   │
 │ AD DS · DNS · DHCP · Archivos│                  │ Apache/PHP/MariaDB (XAMPP) · hMail    │
 │                              │                  │ Intranet · SuiteCRM · OrangeHRM       │
 │ puente br0 sobre Ethernet    │                  │ osTicket · Moodle · Dolibarr          │
 │ (Wi-Fi libre para internet)  │                  │ VM clientes Windows 11 Pro (DHCP)     │
 └──────────────────────────────┘                  └───────────────────────────────────────┘
```

| Elemento | Valor |
|---|---|
| Dominio | `distrimuebles.local` |
| Red | `192.168.50.0/24`, aislada del router |
| DC01 | `192.168.50.1` (fija): AD DS, DNS, DHCP, archivos |
| APP01 | `192.168.50.2` (fija): servidor web, correo y aplicaciones |
| Clientes | DHCP: `192.168.50.100` a `192.168.50.150` |

**Nombres de los servicios (registros DNS en DC01)**

| Servicio | Nombre | Apunta a |
|---|---|---|
| Intranet | `intranet.distrimuebles.local` | APP01 |
| SuiteCRM | `crm.distrimuebles.local` | APP01 |
| OrangeHRM | `rrhh.distrimuebles.local` | APP01 |
| osTicket | `tickets.distrimuebles.local` | APP01 |
| Moodle | `moodle.distrimuebles.local` | APP01 |
| Dolibarr | `erp.distrimuebles.local` | APP01 |
| Correo | `mail.distrimuebles.local` | APP01 |
| Archivos | `fileserver.distrimuebles.local` (CNAME) | DC01 |

**Versiones usadas:** Windows Server 2022 · XAMPP 8.2.12 (PHP 8.2, MariaDB 10.4) · SuiteCRM 7.14.9 · OrangeHRM 5.7 · osTicket 1.18.4 · Moodle 4.2.x · Dolibarr 24.0.1 · hMailServer · Mozilla Thunderbird · Windows 11 Pro (clientes).

---

## 3. Requisitos

**Hardware**

- Dos computadores físicos (mínimo exigido por el curso) y un cable Ethernet. Si uno no tiene puerto de red, un adaptador USB a Ethernet.
- Portátil de DC01: virtualización activada en la BIOS, 4 GB de RAM como mínimo (se usaron 2560 MB para la VM) y 50 GB de disco.
- Equipo de APP01: 8 GB de RAM recomendados para APP01 y un cliente, y 100 GB de disco.

**Software**

- ISO de Windows Server 2022 Evaluation (180 días) y Windows 11 Pro. La edición **Home no se une a un dominio**.
- Fedora con `@virtualization` (KVM, libvirt, virt-manager) en el portátil y VirtualBox en el escritorio. Cualquier hipervisor sirve si respeta la red.
- XAMPP 8.2.x, hMailServer, Thunderbird.
- Los paquetes de las cinco aplicaciones en las versiones indicadas.

---

## 4. Estructura del repositorio

```
.
├── README.md                                          Este archivo
├── docs/
│   ├── Documento-Final-Intranet-DistriMuebles.pdf     Documento final (formato ICONTEC)
│   └── Documento-Final-Intranet-DistriMuebles.docx    Versión editable
└── intranet/                                          Sitio web interno (HTML, CSS, JS, imágenes)
    ├── index.html, historia.html, mision.html, vision.html
    ├── valores.html, organigrama.html, aplicaciones.html, directorio.html
    └── css/, js/, img/
```

---

## 5. Guía de montaje paso a paso

El orden importa: primero la red, después el dominio y al final las aplicaciones. Las contraseñas se escriben como `<CLAVE>`. Use las suyas y no las suba al repositorio.

### 5.1 Red física y virtual

**Portátil con Fedora (KVM)**

```bash
sudo dnf install @virtualization
sudo systemctl enable --now libvirtd
sudo usermod -aG libvirt $USER        # cerrar sesión y volver a entrar
sudo virt-host-validate qemu
```

Cree un puente `br0` sobre la interfaz Ethernet del portátil (el nombre real puede variar; se usó `enp3s0`) y conecte la VM a ese puente:

```bash
nmcli con add type bridge ifname br0 con-name br0 ipv4.method disabled ipv6.method ignore
nmcli con add type bridge-slave ifname enp3s0 master br0
nmcli con up br0
```

En virt-manager, la tarjeta de red de DC01 va como **Dispositivo anfitrión: br0** con modelo **e1000e**. Si tras reiniciar la VM pierde la red, compruebe que `vnet1` sigue en el puente:

```bash
ip link show master br0
sudo ip link set vnet1 master br0
```

> Un puente no funciona sobre Wi-Fi en Linux. Por eso el enlace entre equipos es por cable y el Wi-Fi queda libre para internet.

**Escritorio con VirtualBox:** en APP01 y en las VM cliente, adaptador de red en **Adaptador puente** hacia la tarjeta Ethernet conectada al portátil.

**Verificación:** con IP fija en ambos extremos (`192.168.50.1` y `192.168.50.2`), `ping` entre ellos debe responder. Si no, revise firewall y que no haya otra puerta de enlace configurada (por ejemplo, restos de un plan anterior).

### 5.2 Windows Server 2022 en DC01

1. Crear la VM: 2 CPU, 2560 MB de RAM o más, disco de 50 GB, firmware BIOS, disco SATA.
2. Instalar **Windows Server 2022 Standard Evaluation (Experiencia de escritorio)**. La opción sin "Experiencia de escritorio" no trae interfaz gráfica.
3. Poner la contraseña del Administrador **antes** de crear el dominio. Si queda en blanco, la promoción falla (`net user Administrador <CLAVE>` lo corrige).
4. Configurar red y nombre:

```powershell
New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 192.168.50.1 -PrefixLength 24
Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 127.0.0.1
Set-TimeZone -Id "SA Pacific Standard Time"
Rename-Computer -NewName "DC01" -Restart
```

### 5.3 Active Directory

```powershell
Install-WindowsFeature AD-Domain-Services -IncludeManagementTools
Install-ADDSForest -DomainName "distrimuebles.local" -DomainNetbiosName "DISTRIMUEBLES" -InstallDns
```

**Unidades organizativas.** Una por área, más `Grupos`, `Servers` y `PCS` (esta última con una subunidad por área):

```powershell
$d = "DC=distrimuebles,DC=local"
New-ADOrganizationalUnit -Name "DistriMuebles" -Path $d
$b = "OU=DistriMuebles,$d"
$areas = "Gerencia","Administracion","RecursosHumanos","MercadeoVentas","Produccion","SoporteSistemas","Capacitacion"
$areas + "Grupos","Servers","PCS" | ForEach-Object { New-ADOrganizationalUnit -Name $_ -Path $b }
$areas | ForEach-Object { New-ADOrganizationalUnit -Name $_ -Path "OU=PCS,$b" }
```

**Grupos.** `GG_` por rol y `GA_` por área (el `GA_` se usa para dar permisos de carpeta):

```powershell
"GG_Administradores","GG_Directivos","GG_Lideres","GG_Operativos","GG_Consulta","GG_Invitados" |
  ForEach-Object { New-ADGroup -Name $_ -GroupScope Global -Path "OU=Grupos,$b" }
$areas | ForEach-Object { New-ADGroup -Name "GA_$_" -GroupScope Global -Path "OU=Grupos,$b" }
```

> En Windows en español los grupos del sistema tienen otro nombre (por ejemplo, *Admins. del dominio*). En scripts de permisos use el **SID** y no el nombre.

**Usuarios (14).** Cada uno va en la OU de su área y se agrega a su grupo `GA_`:

| Área | Usuarios (cuenta) |
|---|---|
| Administracion | Andrés Rojas (`arojas`), Laura Pérez (`lperez`) |
| Capacitacion | Julián González (`jgonzalez`), Paula Ruiz (`pruiz`) |
| Gerencia | Jorge Ramírez (`jramirez`) |
| MercadeoVentas | Camila Herrera (`cherrera`), Mauricio Bernal (`mbernal`) |
| Produccion | Camilo Guasca (`cguasca`), Luis Pineda (`lpineda`), Sofía Mora (`smora`) |
| RecursosHumanos | Diana López (`dlopez`), Julián Cediel (`jcediel`) |
| SoporteSistemas | David Díaz (`ddiaz`), Felipe Castro (`fcastro`) |

```powershell
$clave = Read-Host -AsSecureString "Clave inicial"
New-ADUser -Name "Julián Cediel" -GivenName "Julián" -Surname "Cediel" `
  -SamAccountName jcediel -UserPrincipalName jcediel@distrimuebles.local `
  -Path "OU=RecursosHumanos,$b" -AccountPassword $clave -Enabled $true
Add-ADGroupMember -Identity "GA_RecursosHumanos" -Members jcediel
```

### 5.4 DNS

El DNS se instala junto con el dominio. Cree los registros de los servicios:

```powershell
"intranet","crm","rrhh","tickets","moodle","erp","mail","APP01" | ForEach-Object {
  Add-DnsServerResourceRecordA -ZoneName "distrimuebles.local" -Name $_ -IPv4Address 192.168.50.2 }
Add-DnsServerResourceRecordCName -ZoneName "distrimuebles.local" -Name "fileserver" -HostNameAlias "dc01.distrimuebles.local"
Add-DnsServerForwarder -IPAddress 8.8.8.8,1.1.1.1      # solo si DC01 tiene salida a internet
```

### 5.5 DHCP

```powershell
Install-WindowsFeature DHCP -IncludeManagementTools
Add-DhcpServerInDC -DnsName "dc01.distrimuebles.local" -IPAddress 192.168.50.1
Add-DhcpServerv4Scope -Name "DistriMuebles" -StartRange 192.168.50.100 -EndRange 192.168.50.150 -SubnetMask 255.255.255.0
Set-DhcpServerv4OptionValue -ScopeId 192.168.50.0 -DnsServer 192.168.50.1 -DnsDomain "distrimuebles.local"
```

En el Administrador del servidor complete la configuración posterior a la instalación de DHCP. Como la red está aislada, no choca con el DHCP del router. Si algún día conecta DC01 a una red con router, desactive antes este ámbito.

### 5.6 Servidor de archivos

```powershell
Install-WindowsFeature FS-FileServer
$areas | ForEach-Object { New-Item -ItemType Directory -Path "C:\Compartido\$_" -Force }
New-SmbShare -Name "Compartido" -Path "C:\Compartido" -ChangeAccess "Usuarios autenticados"
```

Después, en la pestaña Seguridad (NTFS) de cada carpeta, quite la herencia y deje solo: el grupo `GA_<área>`, los administradores del dominio y SYSTEM. Con `icacls`, usando el SID del grupo de administradores si el sistema está en español. Pruebe con un usuario de otra área: debe recibir **acceso denegado**.

### 5.7 APP01: red, dominio y servidor web

1. Instalar Windows Server 2022 y poner la IP fija con DNS apuntando a DC01:

```powershell
New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 192.168.50.2 -PrefixLength 24
Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 192.168.50.1
Rename-Computer -NewName "APP01" -Restart
Add-Computer -DomainName "distrimuebles.local" -Credential DISTRIMUEBLES\Administrador -Restart
```

2. Instalar **XAMPP 8.2.x** y activar en `php.ini` las extensiones que piden las aplicaciones: `zip`, `gd`, `intl`, `ldap`, `sodium` y, para las campañas de SuiteCRM, `imap`. Reinicie Apache después.
3. Abrir el puerto 80 en el firewall:

```powershell
New-NetFirewallRule -DisplayName "HTTP intranet" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
```

4. **Virtual hosts.** Un solo Apache atiende todos los nombres por el puerto 80 (`xampp\apache\conf\extra\httpd-vhosts.conf`):

```apache
<VirtualHost *:80>
    ServerName crm.distrimuebles.local
    DocumentRoot "C:/xampp/htdocs/crm"
    <Directory "C:/xampp/htdocs/crm">
        Require all granted
        AllowOverride All
    </Directory>
</VirtualHost>
# Repetir para: intranet, rrhh, tickets, moodle, erp (cada uno con su carpeta)
```

5. Cree una base de datos y un usuario por aplicación en phpMyAdmin o con MariaDB.

> Si la aplicación guarda la URL de instalación (Moodle y Dolibarr), actualice `$CFG->wwwroot` en `config.php` de Moodle y `$dolibarr_main_url_root` en `conf.php` de Dolibarr cuando cambie el nombre de acceso.

### 5.8 Correo con hMailServer

1. Instalar hMailServer en APP01 (usa su propia base de datos o la de MariaDB).
2. Crear el dominio `distrimuebles.local` y 17 cuentas: las de los 14 empleados (`jcediel@distrimuebles.local`, etc.) más `admin`, `crm` y `soporte`.
3. Para crear cuentas con script, su componente COM solo se registra para 32 bits. Use `C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe`.
4. Activar la autenticación SASL **Plain** (Settings > Protocols > SMTP > Delivery of e-mail). Sin ella SuiteCRM no puede enviar.
5. En los clientes, configurar Thunderbird con servidor `mail.distrimuebles.local` y el usuario completo como nombre de usuario.

Prueba: enviar un correo de un usuario a otro y verificar la recepción.

### 5.9 Página web interna (intranet)

La intranet es un sitio estático que no depende de internet. Copie la carpeta `intranet/` a `C:\xampp\htdocs\intranet` y cree el virtual host de `intranet.distrimuebles.local`. Páginas: Inicio, Historia, Misión, Visión, Valores, Organigrama, Aplicaciones y Directorio (con buscador).

### 5.10 Cliente Windows 11 Pro

1. Crear la VM (o usar un equipo) con **Windows 11 Pro** en la misma red. Debe obtener `192.168.50.100` o superior por DHCP.
2. Si no encuentra el dominio, revise que reciba como DNS la `192.168.50.1` y deshabilite IPv6 en el adaptador, pues un DNS IPv6 del router puede responder antes.
3. Unir al dominio: *Configuración > Cuentas > Acceder a trabajo o escuela*, o `Add-Computer`. Iniciar sesión con `DISTRIMUEBLES\usuario`.
4. En el DC, mover el equipo a la subunidad de `PCS` de su área.

---

## 6. Aplicaciones y casos de prueba

En todas se cargaron datos de la empresa y se ejecutó un caso real. El paso a paso con capturas está en el documento final (capítulo 4).

### 6.1 SuiteCRM 7.14.9 (`crm.`): campaña de correo

Instalación: descomprimir el paquete en `htdocs\crm` y completar el asistente web.

1. **Correo saliente:** Administration > Email Settings, servidor `mail.distrimuebles.local`, puerto 25, autenticación con la cuenta `crm@`.
2. **Cuenta de rebotes:** buzón `Rebotes` en IMAP `localhost:143` (por eso se necesita `extension=imap`).
3. **Contactos y lista:** crear contactos clientes y una *Target List* ("Clientes Muebles 2026", 4 contactos).
4. **Plantilla:** Email Templates > "Promoción Muebles 2026".
5. **Campaña:** Campaigns > Create Newsletter. Pasos: encabezado, lista, plantilla, marketing (remitente `crm@`, cuenta de rebotes, fecha) y resumen.
6. **Envío:** Administration > Email Queue > *Send Queued Campaign Emails*, o la tarea programada `cron.php`.
7. **Resultado:** los destinatarios reciben "Ofertas especiales en muebles DistriMuebles".

Si la interfaz muestra la palabra `undefined`, ponga `display_errors = Off` en `php.ini`.

### 6.2 OrangeHRM 5.7 (`rrhh.`): permisos

1. Cargar empleados (PIM) y revisar los tipos de permiso (Vacaciones Anuales, Permiso Personal, Calamidad Doméstica, Incapacidad Médica).
2. Asignar 20 días de Vacaciones Anuales a los empleados (Licencias y Permisos > Autorizaciones).
3. Como empleado (`cherrera`): Solicitar > Vacaciones Anuales > fechas > Solicitar.
4. Como RRHH (`jcediel`): Listado de licencias > *Aprobar*.
5. El empleado ve la solicitud aprobada en *Mis Permisos*.

### 6.3 osTicket 1.18.4 (`tickets.`): mesa de ayuda

1. Instalar y borrar la carpeta `setup/` al terminar. No acepta `admin` como usuario ni correos `.local` en el asistente: use un usuario como `Administrador` y ajuste el correo después.
2. Crear la organización `distrimuebles` y los usuarios. Configurar el correo de salida con `soporte@`.
3. Como usuario: portal > *Open a New Ticket* > tema y descripción.
4. Como agente: panel > Tickets > Open > abrir > *Post Reply* con estado *Closed*.
5. El usuario recibe la respuesta por correo.

### 6.4 Moodle 4.2.x (`moodle.`): inducción

1. Moodle 4.2 pide MariaDB 10.6, pero XAMPP trae la 10.4. Edite `lib/environment/environment.xml` para bajar el requisito a 10.4.0 antes de instalar.
2. Crear `moodledata` fuera de `htdocs` y configurar SMTP.
3. Crear el curso **Inducción Corporativa DistriMuebles** (IND-DM) con una página de bienvenida y el cuestionario *Evaluación de Inducción*.
4. Crear usuarios y matricularlos (Participantes > Enrol users).
5. Como estudiante: abrir el curso, responder y revisar la nota.

### 6.5 Dolibarr 24.0.1 (`erp.`): inventario y producción

1. Activar los módulos Productos, Almacenes y MRP.
2. Crear la bodega **BOD-TALLER** y los productos `MAD-001` (tablero MDF), `HER-001` (herrajes), `PIN-001` (pintura) y `CLOSET-001` (producto terminado).
3. Crear la lista de materiales **BOM2611-0001** (5 MAD + 8 HER + 1 PIN por cada closet).
4. MRP > Nueva orden de fabricación > BOM, producto, cantidad, almacén > Crear > Validar.
5. Pestaña Production > *Consumir y producir todo* > Confirmar.
6. Verificar los movimientos de stock: MAD −5, HER −8, PIN −1, CLOSET +1.

---

## 7. Usuarios y datos de prueba

No se guardan contraseñas en el repositorio. Defina las suyas al hacer el montaje.

| Sistema | Usuario | Clave |
|---|---|---|
| Dominio (administrador) | `DISTRIMUEBLES\Administrador` | `<CLAVE>` |
| Usuarios del dominio | `jcediel`, `cherrera`, etc. | `<CLAVE>` |
| hMailServer | `Administrator` | `<CLAVE>` |
| Correo | `usuario@distrimuebles.local` | `<CLAVE>` |
| SuiteCRM / Dolibarr / Moodle | `admin` | `<CLAVE>` |
| osTicket | `Administrador` | `<CLAVE>` |
| OrangeHRM | `jcediel` (administrador), `cherrera` | `<CLAVE>` |

---

## 8. Problemas frecuentes y soluciones

| Problema | Causa | Solución |
|---|---|---|
| DC01 sin internet en Fedora | Docker deja `FORWARD` en DROP | Servicio systemd que reinserte las reglas de reenvío |
| Falla `Install-ADDSForest` | Contraseña del Administrador vacía | `net user Administrador <CLAVE>` y repetir |
| Scripts de permisos fallan | Grupos con nombre en español | Usar SID |
| Usuarios sin acceso al share | Share creado solo para el Administrador | Dar acceso a *Usuarios autenticados* en el share y filtrar con NTFS |
| VMs sin conexión entre equipos | Puente sobre Wi-Fi | Cable Ethernet y `br0` |
| Conflicto de IP con un celular | Rango del router | Red aislada `192.168.50.0/24` |
| `vnet1` fuera del puente | Se reconfiguró `br0` | `ip link set vnet1 master br0` |
| Puerta de enlace fantasma | Quedó la `192.168.10.1` del plan anterior | Eliminarla del adaptador |
| Cliente no halla el dominio | DNS IPv6 del router | Deshabilitar IPv6 y fijar DNS al DC |
| No se une al dominio | Windows 11 Home | Usar Pro |
| SuiteCRM 8 no instala en Windows | Incompatibilidad | Usar 7.14.9 |
| Extensiones de PHP | Desactivadas en XAMPP | Activarlas en `php.ini` |
| Campaña sin enviar | Falta IMAP o SASL Plain | Activar ambos y usar cola o `cron.php` |
| "undefined" en SuiteCRM | Avisos de PHP | `display_errors = Off` |
| Moodle no instala | MariaDB 10.4 | Moodle 4.2 y ajustar `environment.xml` |
| osTicket rechaza datos | `admin` y `.local` | Usuario `Administrador` y correo válido |
| Clave de osTicket no entra | Hash bcrypt | Generar el hash y actualizar la tabla |
| Moodle/Dolibarr no abren | URL guardada | Actualizar `config.php` y `conf.php` |
| COM de hMailServer falla | Solo 32 bits | PowerShell de 32 bits |

---

## 9. Documentación

El documento final está en [`docs/Documento-Final-Intranet-DistriMuebles.pdf`](docs/Documento-Final-Intranet-DistriMuebles.pdf), con su versión editable en Word en la misma carpeta.

El documento final sigue la estructura solicitada: hoja de presentación, introducción, objetivos del documento, desarrollo del tema, conclusiones y bibliografía, en formato ICONTEC (Arial 12, interlineado 1,5, márgenes 3/4/2/3 cm).

---

## Licencia y créditos

Proyecto académico de Redes Corporativas 301. Las aplicaciones usadas son software libre con sus respectivas licencias: SuiteCRM, OrangeHRM, osTicket, Moodle, Dolibarr y hMailServer. DistriMuebles S.A.S. es una empresa ficticia usada con fines educativos.
