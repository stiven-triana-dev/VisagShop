# Guía de la sesión en AWS

Pasos para montar la copia de VisagShop en AWS en **una sola sesión**, sin improvisar. Está pensada para el sandbox de 8 horas del AWS Builder Center, que se borra al terminar, o para el AWS Academy Learner Lab. Tiempo estimado: **4 a 5 horas**.

Todo lo que se escribe a mano (claves, contraseñas) lo escribe la persona que hace la sesión y nunca se sube a GitHub. Lo demás ya está listo en este repositorio: la imagen `ghcr.io/stiven-triana-dev/visagshop`, el script `deploy/aws/instalar.sh`, las copias y el [runbook](runbook-aws.md).

## Antes de empezar

- [ ] Una contraseña larga para la base de datos y otra para el panel de administración (mínimo 10 caracteres), guardadas en un lugar seguro.
- [ ] Esta guía y el runbook abiertos en otra pestaña.
- [ ] Una carpeta para las capturas. Cada captura tiene su nombre en la lista de abajo.
- [ ] Región: **us-east-1 (Norte de Virginia)**. Revisarla arriba a la derecha de la consola antes de cada paso; si el entorno de práctica obliga a otra, usar esa en todo.

Al iniciar la sesión, anotar la hora: el sandbox se cierra solo a las 8 horas.

## Fase 4 · Red (20 min)

Consola → **EC2** → **Grupos de seguridad** → **Crear grupo de seguridad**. Usar la VPC por defecto.

1. **sg-web** (para el servidor):
   - Entrada: HTTP, puerto 80, origen `0.0.0.0/0`.
   - Entrada: HTTPS, puerto 443, origen `0.0.0.0/0`.
   - **No** agregar el puerto 22: al servidor se entra con Session Manager.
2. **sg-db** (para la base):
   - Entrada: PostgreSQL, puerto 5432, origen: el grupo **sg-web** (escribir `sg-` y elegirlo de la lista).

**Salió bien si:** sg-db tiene una sola regla y su origen es sg-web, no una IP.

📸 `01-grupos-seguridad.png`: las reglas de entrada de sg-db.

## Fase 2 (resto) · Rol del servidor (15 min)

Consola → **IAM** → **Roles** → **Crear rol** → Servicio de AWS → **EC2**.

- Permisos: **AmazonSSMManagedInstanceCore** y **CloudWatchAgentServerPolicy**.
- Nombre: `visagshop-ec2-rol`.
- El permiso para S3 se agrega en la fase 8, cuando exista el bucket.

> Plan B: el Learner Lab de AWS Academy no deja crear roles. Ahí se usa el perfil que ya trae, llamado **LabInstanceProfile** (o `LabRole`), en el paso de la EC2.

## Fase 5 · Base de datos RDS (15 min de clics + 10 de espera)

Consola → **RDS** → **Crear base de datos**.

| Opción | Valor |
| --- | --- |
| Motor | PostgreSQL (la versión que ofrezca por defecto) |
| Plantilla | Capa gratuita, o Desarrollo/Pruebas |
| Despliegue | Instancia de base de datos de una zona (Single-AZ) |
| Identificador | `visagshop-db` |
| Usuario maestro | `visag` |
| Contraseña | la que preparaste |
| Clase | `db.t4g.micro` o `db.t3.micro` |
| Almacenamiento | 20 GB, gp3, sin escalado automático |
| Acceso público | **No** |
| Grupo de seguridad | **sg-db** (quitar el `default`) |
| Nombre de la base inicial | `visagshop` (en «Configuración adicional») |
| Copias automáticas | 1 día |
| Cifrado | activado |

Mientras se crea, seguir con la fase 6. Cuando diga **Disponible**, copiar el **punto de enlace** (endpoint).

📸 `02-rds.png`: la base Disponible, con «Acceso público: No».

## Fase 6 · Servidor EC2 (30 min)

Consola → **EC2** → **Lanzar instancia**.

| Opción | Valor |
| --- | --- |
| Nombre | `visagshop` |
| Imagen | Ubuntu Server 24.04 LTS |
| Tipo | `t3.micro` (o `t2.micro`) |
| Par de claves | **Continuar sin un par de claves** |
| Grupo de seguridad | **sg-web** |
| Almacenamiento | 20 GB gp3 |
| Perfil de instancia IAM | `visagshop-ec2-rol` (en «Detalles avanzados») |

Luego: **Direcciones IP elásticas** → Asignar → Asociar a la instancia `visagshop`. Anotar la IP.

Entrar: instancia → **Conectar** → **Session Manager** → Conectar. Puede tardar 2 o 3 minutos en aparecer disponible. Ya en la terminal:

```bash
curl -fsSLO https://raw.githubusercontent.com/stiven-triana-dev/VisagShop/main/deploy/aws/instalar.sh
sudo bash instalar.sh
```

El script instala Docker, Compose, `psql` y AWS CLI, deja los archivos en `/opt/visagshop` y programa la copia diaria.

Llenar el `.env` (`sudo nano /opt/visagshop/.env`):

```text
DOMINIO=<IP-con-guiones>.sslip.io
DATABASE_URL=postgresql://visag:<contraseña>@<endpoint-de-rds>:5432/visagshop?sslmode=verify-full
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<la contraseña del panel>
BUCKET_COPIAS=<se llena en la fase 8>
```

Si la contraseña tiene símbolos como `@`, `:` o `/`, se escriben codificados (`@` → `%40`), o se elige una sin símbolos.

Arrancar y comprobar:

```bash
cd /opt/visagshop
sudo docker compose -f docker-compose.prod.yml up -d
sudo docker ps
curl -s http://localhost:3000/health
sudo docker logs --tail 20 visagshop
```

**Salió bien si:** `/health` dice `{"status":"ok"}` y el registro dice `Catálogo inicial cargado: 108 productos`.

📸 `03-ec2.png`: la instancia en ejecución con sus 2 comprobaciones aprobadas.
📸 `04-docker-ps.png`: la terminal con `docker ps` y `/health` en `ok`.

## Fase 7 · HTTPS (10 min)

Caddy ya está corriendo: con `DOMINIO` lleno, pide el certificado solo.

```bash
sudo docker logs --tail 30 caddy
```

Abrir `https://<IP-con-guiones>.sslip.io` en el navegador.

**Salió bien si:** la tienda carga con candado y muestra el catálogo.

📸 `05-tienda-https.png`: la tienda abierta en el navegador, con el candado y la dirección visibles.

## Fase 8 · Copias en S3 (25 min)

1. Consola → **S3** → Crear bucket: `visagshop-backups-<algo-único>`, misma región, **Bloquear todo el acceso público** activado.
2. Bucket → **Administración** → Regla de ciclo de vida → caducar objetos de la carpeta `diarias/` a los **7 días**.
3. IAM → Roles → `visagshop-ec2-rol` → Agregar permisos → Crear política en línea (JSON):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::visagshop-backups-<algo-único>/diarias/*"
    },
    {
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::visagshop-backups-<algo-único>"
    }
  ]
}
```

4. Poner el nombre del bucket en `BUCKET_COPIAS` del `.env` y probar:

```bash
cd /opt/visagshop
sudo ./copia.sh
psql "$(sudo grep -E '^DATABASE_URL=' .env | cut -d= -f2-)" -c 'CREATE DATABASE visagshop_prueba'
```

5. Restaurar en la base de prueba, como dice el incidente 6 del runbook, y comparar los productos.

**Salió bien si:** la copia aparece en S3 y la restauración dice `Productos: 108`.

📸 `06-s3-copia.png`: la carpeta `diarias/` con la copia.
📸 `07-restauracion.png`: la terminal con la restauración y los 108 productos.

## Fase 9 · Alarmas y monitoreo (40 min)

1. **SNS** → Temas → Crear tema estándar `alertas-visagshop` → Crear suscripción: correo electrónico. Confirmar desde el correo.
2. **CloudWatch** → Alarmas → Crear alarma, una por cada métrica, todas avisando a `alertas-visagshop`:

| Alarma | Métrica | Condición |
| --- | --- | --- |
| CPU alta | EC2 → `CPUUtilization` de `visagshop` | > 80 % durante 5 minutos |
| Servidor caído | EC2 → `StatusCheckFailed` | ≥ 1 durante 2 minutos |
| Disco de la base | RDS → `FreeStorageSpace` | < 2 GB |
| Conexiones | RDS → `DatabaseConnections` | > 20 durante 5 minutos |

3. CloudWatch → **Paneles** → Crear `VisagShop` con las 4 métricas.
4. Probar la alarma de CPU (unos 6 minutos):

```bash
timeout 420 sh -c 'while :; do :; done' &
timeout 420 sh -c 'while :; do :; done' &
```

**Salió bien si:** la alarma pasa a «En alarma» y llega el correo.

📸 `08-alarmas.png`: la lista de alarmas.
📸 `09-panel.png`: el panel con las gráficas.
📸 `10-correo-alarma.png`: el correo de la alarma (tapando la dirección).

> Plan B: si el entorno no deja crear temas de SNS o alarmas, sacar captura del error y de las métricas en CloudWatch; la alarma queda descrita en el README.

## Simulacros (45 min)

Cada uno se resuelve con el runbook y se anota con su plantilla de ticket. Medir el tiempo desde que se rompe hasta que vuelve el `ok`.

1. **La tienda se cae:** `sudo docker stop visagshop` → la página da `502` → incidente 1.
2. **La base no responde:** cambiar una letra de la contraseña en `DATABASE_URL` → `sudo docker compose -f docker-compose.prod.yml up -d` → `/health` da `503` → incidente 2.
3. **Se cierra el HTTPS:** quitar la regla del puerto 443 de sg-web → el sitio no abre → incidente 5.

📸 `11-simulacro-1.png`, `12-simulacro-2.png`, `13-simulacro-3.png`: el síntoma y la solución de cada uno.

## Al terminar

- [ ] Todas las capturas guardadas en el computador.
- [ ] Copiar el texto de los 3 tickets.
- [ ] **AWS Academy:** borrar la base de RDS (sin instantánea final), terminar la EC2, liberar la IP elástica y vaciar y borrar el bucket. Lo que queda prendido gasta el presupuesto del curso.
- [ ] **Sandbox:** se borra solo; igual conviene terminar la EC2 y la base para cerrar limpio.

Después de la sesión, las capturas y los tickets se agregan al README de VisagShop.
