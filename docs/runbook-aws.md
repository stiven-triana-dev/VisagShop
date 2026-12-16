# Runbook de soporte: VisagShop en AWS

Qué hacer cuando algo falla en la copia de VisagShop que corre en AWS. Cada incidente sigue el mismo orden: **síntoma → cómo confirmarlo → causa probable → solución → cuándo escalar**.

> **Estado:** las copias y la restauración ya se prueban solas en GitHub Actions (`imagen.yml`). El resto de los comandos se comprobará al montar la copia en AWS; lo que cambie al probarlo se corrige aquí y queda anotado en el README.

## Dónde está cada cosa

| Pieza | Dónde | Cómo se entra |
| --- | --- | --- |
| Servidor | EC2 t3.micro con Ubuntu, región us-east-1 | Consola → EC2 → instancia → **Conectar → Session Manager** (no hay puerto 22 abierto) |
| Archivos del despliegue | `/opt/visagshop` en el servidor: `docker-compose.prod.yml`, `Caddyfile`, `.env`, `copia.sh`, `restaurar.sh` | `cd /opt/visagshop` |
| Tienda | Contenedor `visagshop`, imagen `ghcr.io/stiven-triana-dev/visagshop`, puerto 3000 interno | `docker logs visagshop` |
| HTTPS | Contenedor `caddy`, puertos 80 y 443 | `docker logs caddy` |
| Base de datos | RDS PostgreSQL, sin acceso público, solo desde el grupo `sg-web` | `psql "$DATABASE_URL"` desde el servidor |
| Copias | Bucket S3 `visagshop-backups-…`, carpeta `diarias/`, se borran solas a los 7 días | `aws s3 ls s3://<bucket>/diarias/` |
| Alarmas | CloudWatch → tema SNS `alertas-visagshop` → correo | Consola → CloudWatch → Alarmas |

Para usar `psql` con la dirección de la base sin copiarla a mano:

```bash
cd /opt/visagshop
export DATABASE_URL="$(grep -E '^DATABASE_URL=' .env | cut -d= -f2-)"
```

## Diagnóstico en un minuto

La ruta `/health` le pregunta a la base de datos antes de responder, así que un solo `curl` ya dice dónde está el problema:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://<dominio>/health
```

| Respuesta | Qué significa | Ir a |
| --- | --- | --- |
| `200` y `{"status":"ok"}` | La tienda y la base están bien. Si alguien ve un error, es de una página concreta. | Incidente 2, con el registro de esa página |
| `503` y `{"status":"unavailable"}` | La tienda está viva, pero **no llega a la base**. | Incidente 2 |
| `502` o `504` | Caddy está vivo, pero **la tienda no responde**. | Incidente 1 |
| No responde, o error de certificado | Se cayó el servidor, Caddy, el puerto 443 o el certificado. | Incidentes 1 y 5 |

## 1. La página no carga

**Síntoma.** El navegador se queda cargando o muestra «502 Bad Gateway».

**Cómo confirmarlo.**

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}'
docker logs --tail 100 visagshop
curl -s http://localhost:3000/health
```

En la consola: EC2 → la instancia debe estar **en ejecución** y con las 2 comprobaciones de estado aprobadas.

**Causa probable.**
- El contenedor `visagshop` se detuvo o se reinicia en bucle. En el registro aparece `Error al iniciar la tienda:` seguido del motivo.
- Una variable del `.env` está mal escrita.
- El servidor se quedó sin memoria (ver el incidente 3).

**Solución.**

```bash
cd /opt/visagshop
docker compose -f docker-compose.prod.yml up -d
docker restart visagshop
docker inspect --format '{{.State.Health.Status}}' visagshop
```

Debe terminar en `healthy`. Si el registro dice que falta una variable, corrígela en `.env` y vuelve a hacer `up -d`.

**Cuándo escalar.** Si el contenedor no queda `healthy` después de reiniciarlo dos veces, o si EC2 marca la instancia con la comprobación de estado fallida (es un problema de la máquina, no de la tienda).

## 2. Error 500/503 o la base de datos no responde

**Síntoma.** `/health` responde `503`, o la tienda muestra «La tienda está temporalmente no disponible».

**Cómo confirmarlo.**

```bash
docker logs --tail 50 visagshop | grep 'Solicitud'
psql "$DATABASE_URL" -c 'SELECT 1'
```

En la consola: RDS → la base debe estar **Disponible**. Revisa la métrica **DatabaseConnections**.

**Causa probable.**
- RDS está detenida, reiniciándose o en mantenimiento.
- Alguien cambió el grupo de seguridad `sg-db` y ya no deja entrar desde `sg-web`.
- Hay demasiadas conexiones abiertas (la tienda usa máximo 3).
- `DATABASE_URL` del `.env` apunta a otra base o tiene la clave vieja.

**Solución.**
1. Si RDS está detenida, iníciala desde la consola y espera a que diga **Disponible**.
2. Revisa `sg-db`: debe tener una sola regla de entrada, el puerto **5432** con origen el grupo **sg-web**.
3. Si la clave cambió, actualiza `DATABASE_URL` en `.env` y haz `docker compose -f docker-compose.prod.yml up -d`.
4. Comprueba con `curl -s http://localhost:3000/health`: debe volver a decir `ok`.

**Cuándo escalar.** Si RDS no pasa a **Disponible**, si hay errores de almacenamiento, o si hay que restaurar datos (incidente 6).

## 3. El servidor está lento

**Síntoma.** Las páginas tardan varios segundos o la alarma de CPU llegó al correo.

**Cómo confirmarlo.**

```bash
top -bn1 | head -15
free -m
df -h /
docker stats --no-stream
```

En CloudWatch: CPU de la instancia y créditos de CPU (un t3.micro trabaja con créditos y, si se le acaban, se pone lento).

**Causa probable.** Se acabaron los créditos de CPU, falta memoria (la máquina tiene 1 GB), un bucle en la tienda o mucho tráfico.

**Solución.**
- Si `docker stats` muestra que `visagshop` usa casi toda la memoria, reinícialo: `docker restart visagshop`.
- Si la CPU sigue alta sin tráfico, revisa el registro por errores repetidos: `docker logs --since 10m visagshop | sort | uniq -c | sort -rn | head`.
- Si se acabaron los créditos, espera a que se recuperen. Subir de tamaño cuesta dinero: no lo hagas sin aprobarlo.

**Cuándo escalar.** Si la lentitud sigue después de reiniciar y no hay tráfico que la explique.

## 4. Se llenó el disco

**Síntoma.** `df -h /` muestra 90 % o más, o Docker falla con «no space left on device».

**Cómo confirmarlo.**

```bash
df -h /
docker system df
sudo du -sh /var/lib/docker /var/log 2>/dev/null
```

**Causa probable.** Imágenes viejas de cada despliegue, registros de Docker que crecen sin límite o copias que se quedaron en `/tmp`.

**Solución.**

```bash
docker image prune -a -f
sudo journalctl --vacuum-time=7d
```

`docker image prune -a` borra las imágenes que **no está usando** ningún contenedor; las que están corriendo no se tocan.

**Cuándo escalar.** Si el disco se vuelve a llenar en menos de un día: algo está escribiendo de más y hay que encontrarlo.

## 5. El HTTPS falla o el certificado venció

**Síntoma.** El navegador dice «La conexión no es privada», o el sitio solo responde por `http`.

**Cómo confirmarlo.**

```bash
docker logs --tail 100 caddy
curl -vI https://<dominio> 2>&1 | grep -iE 'expire|issuer|HTTP/'
```

**Causa probable.**
- El puerto **80** o el **443** está cerrado en `sg-web`. Caddy necesita el 80 para renovar el certificado.
- La IP del servidor cambió y el dominio `sslip.io` apunta a la vieja (pasa si se liberó la IP elástica).
- La variable `DOMINIO` del `.env` está vacía o mal escrita.

**Solución.**
1. Revisa que `sg-web` tenga abiertos el 80 y el 443 desde `0.0.0.0/0`.
2. Revisa que `DOMINIO` en `.env` coincida con la IP actual (`<ip-con-guiones>.sslip.io`).
3. `docker restart caddy` y mira el registro: debe decir que obtuvo el certificado.

**Cuándo escalar.** Si Caddy sigue sin poder obtener el certificado con los puertos abiertos y el dominio correcto.

## 6. Hay que restaurar la base de datos

**Síntoma.** Se borraron o se dañaron datos.

**Cómo confirmarlo.** Ver qué falta con consultas (ver «Consultas útiles») y anotar desde cuándo.

**Solución.** **Primero se restaura en una base de prueba, nunca encima de producción.**

```bash
cd /opt/visagshop
aws s3 ls s3://<bucket>/diarias/ | tail -5
psql "$DATABASE_URL" -c 'CREATE DATABASE visagshop_prueba'
./restaurar.sh visagshop-AAAAMMDDTHHMMSSZ.sql.gz "<la DATABASE_URL, cambiando el nombre de la base por visagshop_prueba>"
```

El script dice cuántos productos quedaron. Revisa los datos en `visagshop_prueba`. Solo si todo está bien, se decide si restaurar en producción, con `CONFIRMO_PRODUCCION=si`: el script se niega a sobrescribir la base de producción sin esa confirmación.

**Cuándo escalar.** Siempre, antes de restaurar en producción: esa decisión no la toma una sola persona.

## 7. Desplegar una versión nueva (y volver atrás)

Cada vez que se fusiona un cambio a `main`, GitHub Actions publica la imagen nueva en `ghcr.io` con dos etiquetas: `latest` y el código del commit.

```bash
cd /opt/visagshop
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
curl -s http://localhost:3000/health
```

**Volver a la versión anterior.** Cambia en `docker-compose.prod.yml` la etiqueta `latest` por el código del commit que funcionaba (está en GitHub → VisagShop → Actions → «Imagen Docker») y repite `pull` y `up -d`.

**Cuándo escalar.** Si la versión anterior tampoco arranca: el problema está en la base o en el `.env`, no en la imagen.

## 8. Rotar una clave o un secreto

1. Genera la clave nueva donde corresponda: RDS (modificar la base → contraseña nueva), Brevo o la clave del panel de administración.
2. Edita `.env` en el servidor (`chmod 600 .env`; nunca se sube a GitHub).
3. `docker compose -f docker-compose.prod.yml up -d` para que la tienda la tome.
4. Comprueba `/health` y entra al panel.
5. **Invalida la clave vieja** en el servicio que la emitió.

**Cuándo escalar.** Si la clave se filtró: además de rotarla, hay que revisar en los registros si alguien la usó.

## Consultas útiles

```sql
SELECT count(*) AS productos FROM products;
SELECT c.name AS categoria, count(*) AS productos
  FROM products p JOIN categories c ON c.id = p.category_id
  GROUP BY c.name ORDER BY productos DESC;
SELECT status, count(*) FROM orders GROUP BY status;
SELECT number, subtotal, created_at FROM orders ORDER BY created_at DESC LIMIT 10;
SELECT count(*) FROM sessions WHERE expires_at > now();
```

Estas cinco consultas se corren solas en GitHub Actions contra una base real cada vez que cambia el código, así que si cambia una columna, la prueba avisa.

## Plantilla de ticket

```text
Ticket: VS-AWS-001        Prioridad: Alta | Media | Baja
Reportado: fecha y hora   Resuelto: fecha y hora (tiempo total)
Síntoma: lo que vio el usuario o la alarma
Diagnóstico: comandos que corrí y lo que mostraron (pegar la salida)
Causa: lo que de verdad pasó
Solución: lo que hice, paso a paso
Prevención: qué cambio evita que se repita
```

## Simulacros pendientes

Cuando la copia esté en AWS se simularán tres incidentes y se documentarán con la plantilla: detener el contenedor `visagshop`, poner mal `DATABASE_URL` y cerrar el puerto 443.
