<div align="center">
  <img src="public/img/logo-visagshop.png" alt="Logo de VisagShop" width="115" />

  # VISAGSHOP

  **Tienda virtual de ropa urbana · Node.js, Express, EJS y PostgreSQL**

  [**Ver la tienda**](https://visagshop.onrender.com) · [**Arquitectura**](docs/ARQUITECTURA.md) · [**Pruebas y limitaciones**](docs/PRUEBAS_Y_LIMITACIONES.md)

  ![Node.js](https://img.shields.io/badge/Node.js-20%2B-262626?logo=nodedotjs&logoColor=white)
  ![Express](https://img.shields.io/badge/Express-4-262626?logo=express&logoColor=white)
  ![EJS](https://img.shields.io/badge/EJS-Plantillas-262626)
  ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-262626?logo=postgresql&logoColor=white)
  ![Sequelize](https://img.shields.io/badge/Sequelize-6-262626?logo=sequelize&logoColor=white)
  [![Pruebas](https://github.com/stiven-triana-dev/VisagShop/actions/workflows/tests.yml/badge.svg)](https://github.com/stiven-triana-dev/VisagShop/actions/workflows/tests.yml)
</div>

---

VisagShop es la tienda en línea de mi negocio de ropa urbana en Lebrija (Santander). La hice para que los clientes vean el catálogo, elijan talla, armen el carrito y envíen el pedido por WhatsApp, y para que yo pueda administrar productos y pedidos desde un panel.

Es el proyecto con el que aprendí desarrollo web completo: rutas y vistas con Express y EJS, una base de datos relacional, cuentas con sesiones seguras, validaciones y publicación en la nube.

> **Lo que hace y lo que no.** La tienda guarda el pedido y lo envía por WhatsApp. El pago (contraentrega, Nequi o enlace de tarjeta) y el envío se acuerdan con la tienda. También se puede **pagar en línea con Mercado Pago**, por ahora solo en **modo de prueba**: no se cobra dinero real. Si un cliente olvida su contraseña, la recupera con un enlace que le llega al correo.

## Pruébalo

<https://visagshop.onrender.com>. Está en el plan gratis de Render: si nadie la ha abierto en un rato, la primera carga puede tardar cerca de un minuto.

<div align="center">
  <a href="https://visagshop.onrender.com"><img src="docs/capturas/inicio-escritorio.png" alt="Portada de VisagShop en el computador" width="85%"></a>
</div>

| En el celular | Datos de entrega y resumen del pedido |
| :---: | :---: |
| <img src="docs/capturas/inicio-movil.png" alt="VisagShop en el celular" width="275"> | <img src="docs/capturas/checkout.png" alt="Formulario de entrega y resumen del pedido" width="460"> |

Las capturas son de mi copia local, con datos de demostración y sin datos de clientes.

## Qué hace

| Parte | Qué incluye |
| --- | --- |
| **Catálogo** | 108 productos con foto y precio, filtro por categoría, buscador (`/products?q=`), orden por nombre o precio y favoritos. |
| **Detalle** | Fotos, referencia, precio, tallas y colores. En los zapatos, el enlace «Guía de tallas» abre una ventana con la guía. |
| **Guía de tallas** | Cómo medir el pie, con dibujos propios en SVG, y la tabla de tallas 37 a 43 con el largo del pie en centímetros. También tiene su página, `/guia-de-tallas`. |
| **Carrito** | Talla, cantidades, subtotal y una ficha descargable con fotos. |
| **Pedidos** | Cada pedido se guarda con un número (VS-1001…) antes de abrir WhatsApp. El precio lo calcula el servidor, no el navegador. En `/admin/orders` cambio su estado (nuevo, confirmado, enviado, entregado, cancelado), y el cliente con cuenta los ve en su perfil. |
| **Pago en línea (prueba)** | Con Mercado Pago Checkout Pro el cliente paga en la página de Mercado Pago y vuelve a la tienda. El valor sale de los precios del servidor; un pedido con prendas sin precio no se puede pagar en línea. El pedido queda «Esperando el pago», «Pagado», «Pago rechazado» o «Pago devuelto», y ese estado se ve en el panel y en el perfil. |
| **Cuentas** | Registro, inicio y cierre de sesión, «recordarme», perfil y cambio de contraseña. |
| **Recuperar la contraseña** | En «Recuperar acceso» el cliente escribe su correo y recibe un enlace que sirve una sola vez y vence en 30 minutos. Al elegir la contraseña nueva se cierran sus sesiones en todos los dispositivos. |
| **Panel** | Crear, ver, editar y eliminar productos, con validación de las imágenes. |
| **Asistente con IA** | La burbuja de chat de [VisagAssist](https://github.com/stiven-triana-dev/VisagAssist) responde sobre productos, tallas y precios, y al cliente con sesión, sobre sus propios pedidos. El servidor de VisagShop firma quién pregunta (JWT HS256), así nadie puede ver pedidos ajenos. El chat avisa que la conversación se guarda hasta 90 días y pide no escribir contraseñas ni datos de pago. |

## Tecnologías y por qué

| Tecnología | Para qué | Por qué la elegí |
| --- | --- | --- |
| **Node.js + Express 4** | El servidor y las rutas | Es JavaScript en el servidor y en el navegador, así aprendía un solo lenguaje. Express es simple y deja ver cómo funciona cada ruta. |
| **EJS** | Las páginas | Las páginas se arman en el servidor con HTML normal; no necesitaba un framework de frontend para una tienda. |
| **PostgreSQL en Neon** | Guardar productos, cuentas y pedidos | Los archivos JSON se perdían cada vez que Render reiniciaba el servidor. Neon da PostgreSQL gratis. |
| **Sequelize 6** | Hablar con la base | Define las tablas y sus relaciones en código y evita escribir SQL a mano en cada consulta. |
| **express-validator** | Validar en el servidor | Las mismas reglas del navegador se repiten en el servidor, que es donde no se pueden saltar. |
| **scrypt (de Node)** | Guardar contraseñas | Viene con Node, usa sal aleatoria y es lento a propósito para que adivinar sea caro. |
| **node:test** | Pruebas | Viene con Node, sin instalar nada más. |
| **c8** | Cobertura de código | Usa la cobertura que ya mide Node y, con `--all`, también cuenta los archivos que ninguna prueba carga. |
| **Prettier + ESLint** | Formato y reglas del código | Mi código era muy compacto y difícil de leer para otra persona. |
| **GitHub Actions** | Correr pruebas, formato y reglas en cada cambio | Es gratis y levanta un PostgreSQL de verdad para las pruebas de la base. |
| **Render** | Publicarla | Plan gratis y se actualiza solo cuando subo a `main`. |

## Cómo está armada

```mermaid
flowchart TD
    A[Navegador] --> B[Express + EJS]
    B --> C[Catálogo y productos]
    B --> D[Cuentas y sesiones]
    B --> E[Panel de administración]
    C --> F{Datos}
    D --> F
    E --> F
    F -->|Sin DATABASE_URL, en local| G[Archivos JSON]
    F -->|Sequelize| H[(PostgreSQL / Neon)]
    A --> I[Pedido preparado en WhatsApp]
```

En [la documentación de arquitectura](docs/ARQUITECTURA.md) explico las carpetas, las tablas y cómo pasé los datos de producción al modelo nuevo.

### Base de datos

| Qué | Archivo |
| --- | --- |
| Diagrama entidad-relación | [`docs/sprint6/DER-VisagShop.pdf`](docs/sprint6/DER-VisagShop.pdf) |
| Estructura (13 tablas) | [`database/structure.sql`](database/structure.sql) |
| Datos | [`database/data.sql`](database/data.sql) (se regenera con `npm run db:data-sql`) |
| Configuración y modelos de Sequelize | [`database/config/`](database/config/config.js), [`database/models/`](database/models/index.js) |
| Retrospectiva | [`retro.md`](retro.md) |

Si la base está vacía, la tienda crea las tablas y carga el catálogo sola al arrancar. `data.sql` trae dos clientes ficticios (`andrea.demo@example.test` y `mateo.demo@example.test`, contraseña `VisagDemo-2026`) solo para probar en local.

### Validaciones

Cada formulario se valida dos veces con las mismas reglas: en el navegador ([`public/js/validation.js`](public/js/validation.js)), que muestra el error debajo de cada campo, y en el servidor con express-validator ([`validations/`](validations/)).

| Formulario | Reglas |
| --- | --- |
| Registro | Nombre y apellido de mínimo 2 caracteres. Correo válido y no registrado. Contraseña de mínimo 8 caracteres con mayúscula, minúscula, número y carácter especial, y su confirmación. Foto opcional: JPG, JPEG, PNG, GIF o WebP, máximo 3 MB y que de verdad sea una imagen. |
| Inicio de sesión | Correo y contraseña obligatorios. Si alguno está mal, responde siempre «El correo o la contraseña no son correctos.», sin decir cuál. |
| Productos | Nombre de mínimo 5 caracteres; descripción opcional de mínimo 20; categoría que exista en `categories`; precio entero; foto obligatoria al crear. |
| Perfil y contraseña | Las mismas reglas de nombre, correo y contraseña; teléfono opcional con formato válido. |

## Correrla en tu computador

Necesitas **Node.js 20 o superior**. Abre la terminal en la carpeta que tiene `package.json`:

```bash
npm install
npm start
```

Abre <http://localhost:3000>. Sin `DATABASE_URL` la tienda usa archivos JSON, para probarla rápido.

Con PostgreSQL local:

```bash
psql -U postgres -f database/structure.sql
psql -U postgres -d visagshop -f database/data.sql
DATABASE_URL=postgresql://postgres:TU_CLAVE@localhost:5432/visagshop npm start
```

Otros comandos:

```bash
npm run dev         # reinicia al cambiar archivos
npm test            # todas las pruebas
npm run test:db     # solo las de PostgreSQL (necesita TEST_DATABASE_URL)
npm run db:data-sql # regenera database/data.sql desde data/products.json
npm run check       # revisa la sintaxis del servidor
npm run lint        # ESLint
npm run format      # Prettier (format:check solo revisa)
```

### Variables para publicarla

| Variable | Para qué |
| --- | --- |
| `NODE_ENV` | `production` al publicar; ahí `DATABASE_URL` es obligatoria. |
| `DATABASE_URL` | La conexión a PostgreSQL en Neon. |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Usuario y contraseña del panel. |
| `WHATSAPP_NUMBER` | El número que recibe los pedidos (opcional). |
| `VISAGASSIST_URL` / `VISAGASSIST_SECRETO` | Dirección del asistente y el secreto compartido para firmar quién pregunta. Sin ellas, la burbuja no aparece. |
| `BREVO_API_KEY` / `MAIL_FROM` | La llave de la API de Brevo y el remitente verificado en Brevo, para enviar el correo de recuperación. Sin ellas no se envía nada; en local el enlace sale en la consola. |
| `MP_ACCESS_TOKEN` | La credencial de la cuenta vendedora **de prueba** de Mercado Pago. Sin ella, la opción de pago en línea no aparece. |
| `MP_WEBHOOK_SECRET` | La clave secreta de los avisos (webhooks) de Mercado Pago, para comprobar que el aviso es de verdad suyo. Sin ella, los avisos se rechazan. |
| `ENCABEZADO_IP_CLIENTE` | Opcional. El encabezado donde el intermediario pone la IP real del visitante, para los límites de intentos. En Render no hace falta: usa `CF-Connecting-IP`. En otros servidores solo se debe poner si el intermediario siempre lo reemplaza. |
| `PUBLIC_URL` | La dirección pública de la tienda para armar el enlace del correo y las direcciones de regreso del pago. En Render no hace falta: se usa `RENDER_EXTERNAL_URL`. |
| `PORT` | Lo pone Render. |

Usa [`.env.example`](.env.example) como guía y nunca subas claves reales a GitHub. La ruta `/health` dice si el servicio está en pie.

## Rutas principales

| Ruta | Qué hace |
| --- | --- |
| `/` | Inicio |
| `/products`, `/products/:id` | Catálogo con buscador (`?q=texto&categoria=Gorras`) y detalle |
| `/guia-de-tallas` | Cómo medir el pie y tabla de tallas |
| `/productCart` | Carrito y datos de entrega |
| `/register`, `/login`, `/profile` | Cuentas de cliente |
| `/recover`, `/reset-password` | Pedir el enlace de recuperación y elegir la contraseña nueva |
| `POST /api/account/forgot-password`, `POST /api/account/reset-password` | Envía el enlace (responde igual exista o no el correo) y cambia la contraseña con él |
| `/admin/products`, `/admin/orders` | Panel de productos y pedidos |
| `POST /api/orders` | Guarda un pedido (el servidor calcula los precios); con Mercado Pago devuelve el enlace de pago |
| `/pago/resultado` | Adonde vuelve el cliente después de pagar; consulta el pago a Mercado Pago |
| `POST /api/pagos/mercadopago` | Recibe los avisos de Mercado Pago (con firma) |
| `/api/products` | Catálogo en JSON |
| `POST /api/asistente/chat` | Pregunta al asistente; en el panel, `POST /admin/api/asistente/chat` |
| `/health` | Estado del servicio |

## Pruebas

**89 pruebas con `node:test`** en 12 archivos: ataques de seguridad (`security.test.js`), páginas y rutas, protección del panel, pedidos (precio calculado en el servidor, tallas y cantidades inválidas), validaciones, el importador de precios, las exportaciones, el enlace con el asistente y la recuperación de contraseña. Esas 10 últimas levantan un servidor falso que hace de Brevo, así comprueban el correo que se enviaría sin mandar correos reales: el enlace que sirve una sola vez, el vencido, el inventado, que se cierren las sesiones y que la respuesta no deje saber qué correos tienen cuenta. Las 12 de pagos hacen lo mismo con un Mercado Pago falso: que se cobren los precios del servidor, que una firma falsa reciba 401, que un pago con otro valor, otra moneda o de otro pedido no apruebe nada, que un aviso repetido no cambie nada y que la página de regreso no crea en el estado escrito en la dirección.

Tres de ellas corren contra un **PostgreSQL real**: que `structure.sql` y `data.sql` funcionen, el CRUD con Sequelize (incluida la recuperación de contraseña, con dos intentos al mismo tiempo sobre el mismo enlace, y los pagos, con dos avisos al mismo tiempo sobre el mismo pago) y la migración de los datos del esquema anterior. Usan `TEST_DATABASE_URL`, crean bases temporales `visag_test_*` y las borran al terminar. Sin esa variable se saltan. **Nunca uses la base de producción.**

**Cobertura (medida en GitHub Actions el 12 de diciembre de 2026): 85 % de las líneas, 76 % de las ramas y 88 % de las funciones del servidor.** La mide `c8` con `--all`, así que también cuenta los archivos que ninguna prueba abre. Si baja de 83 % en líneas, 73 % en ramas u 86 % en funciones, el CI falla. El JavaScript del navegador (`public/js`) no entra en esa cuenta, porque lo prueba VisagQA desde el navegador.

Además, [VisagQA](https://github.com/stiven-triana-dev/VisagQA) prueba la tienda desde afuera, como un cliente, con Playwright y Postman. Lo que falta revisar está en [Pruebas y limitaciones](docs/PRUEBAS_Y_LIMITACIONES.md).

## Lo que aprendí

1. **Empezar simple y cambiar cuando hace falta.** Empecé guardando todo en JSON para entender rutas, controladores y vistas sin pelear con una base de datos. Al publicarla en Render los archivos se perdían en cada reinicio, y ahí pasé a PostgreSQL.
2. **Diseñar la base antes de llenarla.** Mi primer intento fue guardar cada producto como un bloque JSON en una sola columna; funcionaba, pero no podía buscar ni relacionar nada. Lo rehice con el diagrama entidad-relación, 12 tablas y Sequelize.
3. **Cambiar el modelo sin perder datos.** La tienda ya tenía datos en producción. Escribí una migración que lee las tablas viejas y pasa todo a las nuevas dentro de una transacción, y dejé las anteriores como respaldo.
4. **No depender de pasos manuales con contraseñas.** Me equivoqué varias veces pegando la conexión de la base en PowerShell. Ahora `database/setup.js` aplica cada corrección de datos una sola vez al arrancar y la anota en una tabla; al publicar se aplica sola.
5. **Guardar lo mínimo que sirva para entrar.** Las contraseñas se guardan como hash con `scrypt` y sal, y de cada sesión solo se guarda la huella SHA-256 del token: una copia de la base no sirve para entrar.
6. **Validar en el servidor siempre.** El navegador ayuda, pero se puede saltar. Las mismas reglas están en los dos lados.
7. **Medir en la página publicada.** Con varias hojas de estilo, lo que se ve es la última regla que se aplica, no lo que dice un archivo.
8. **Pensar en lo que ya está en línea.** Para agregar tallas a los zapatos no bastaba con cambiar el archivo de productos: producción no se vuelve a cargar desde ahí, y VisagStock ya tenía pares registrados como «Única». Lo ensayé primero en una copia local.
9. **Un enlace de recuperación es una llave.** Lo traté como las sesiones: solo guardo su huella, vence en 30 minutos y se borra con una sola sentencia (`DELETE … RETURNING`), así dos clics al mismo tiempo no lo pueden usar dos veces. Va después del `#` de la dirección, que el navegador nunca manda al servidor, y la página lo quita de la barra apenas lo lee.
10. **En un pago no se le cree al navegador.** La dirección de regreso de Mercado Pago dice `status=approved`, pero cualquiera la puede escribir. Por eso el servidor pregunta a Mercado Pago por el pago y revisa que sea de ese pedido, por el mismo valor y en pesos. Los avisos automáticos llegan con una firma HMAC-SHA256 que compruebo antes de hacerles caso.
11. **Lo publicado también se vence.** Que funcione hoy no basta: una llave sin uso, una versión sin fijar o una versión de Node sin soporte la rompen sin que nadie toque el código. Por eso fijé las versiones, uso la llave de Brevo cada día y anoté abajo cuándo hay que actualizar.
12. **Una cobertura que solo cuenta lo que se carga engaña.** La cobertura que trae Node daba 69 %, pero solo contaba los archivos que alguna prueba abría. Con `c8 --all`, que también cuenta los que nadie abre, bajó a 59 % sin base de datos. Con las pruebas de PostgreSQL llega a 85 %, y ese es el número que publico.
13. **Que una prueba pase no significa que el archivo se pueda usar.** El certificado de RDS estaba dentro de la imagen, pero sin permiso de lectura para el usuario `node`. La prueba que cuenta los certificados *desde dentro* del contenedor, con el mismo usuario de la tienda, fue la que lo encontró.
14. **Un analizador avisa; la decisión es mía.** Al activar las alertas de GitHub y CodeQL salieron 13 avisos. El crítico (`cross-spawn`) se arreglaba con `npm audit fix`. Los otros venían de paquetes que fijan versiones viejas, como `sequelize`, que trae `uuid` 8; los forcé a versiones corregidas con `overrides` en `package.json` y comprobé que las pruebas dieran lo mismo antes y después. No todo era real: CodeQL marcó como «hash débil» el SHA-256 que uso solo para comparar la clave del panel en tiempo constante. Lo descarté explicando por qué, en vez de cambiar código que estaba bien.
15. **Un límite que no se prueba en línea puede no existir.** Escribí 18 pruebas en las que ataco mi propia tienda como visitante, como cliente y como administrador, y las corrí antes de corregir nada: 6 ataques funcionaron y 12 no. El más grave no se veía en mi computador, porque ahí no hay ningún intermediario entre el visitante y la tienda. Ya lo había resuelto en VisagStock y no revisé si VisagShop tenía el mismo problema; ahora, cuando corrijo una falla en un proyecto, la busco en los demás.

## Problemas que tuve y cómo los resolví

| Problema | Por qué pasaba | Cómo lo resolví |
| --- | --- | --- |
| Los productos y cuentas desaparecían en Render. | Render borra los archivos del servidor cada vez que reinicia. | Pasé los datos a PostgreSQL en Neon. |
| No podía buscar ni relacionar productos en la base. | Cada producto estaba guardado como un bloque JSON en una columna `payload`. | Las rehice como tablas relacionadas con Sequelize y migré los datos en una transacción. |
| La cuota gratis de Neon se gastaba rápido. | Cada foto, CSS o JS consultaba la sesión en la base. | Los archivos públicos se sirven antes de revisar la sesión. |
| El chat de VisagAssist fallaba la primera vez. | Render duerme el asistente y tarda en despertar. | La burbuja lo despierta apenas el cliente la abre y el servidor espera hasta 100 segundos antes de mostrar un error amable. |
| WhatsApp no abría el chat. | El número estaba escrito con espacios o sin el 57. | Ahora se normaliza antes de armar el enlace. |
| El cliente veía textos como «SPRINT 5 / TU CUENTA», y había productos sin precio. | Quedaron de entregas anteriores. | Los limpié y completé los precios con el importador. |
| Lighthouse mostró textos de 7 a 9 px en el celular y poco contraste. | Tamaños y colores pensados solo para el computador. | Subí los tamaños y ajusté los colores. |
| Al aplicar Prettier se rompió una prueba. | La prueba comparaba el texto exacto del código. | La cambié para que ignore los espacios. |
| «SHOP» salía en negro en casi toda la tienda y en azul solo en el pago. | Fui agregando hojas de estilo (`modern.css`, `atelier.css`) y una lo volvía negro. | Unifiqué el encabezado y el pie con el diseño de la página de pago. |
| El detalle decía «STREETWEAR COLLECTION» (lo encontró VisagQA). | Se escapó al cambiar los letreros a «ropa urbana». | Ahora dice «VISAGSHOP / COLECCIÓN URBANA». |
| El inicio de sesión dejaba saber qué correos tienen cuenta (lo encontró VisagQA). | Respondía mensajes distintos, y cuando el correo no existía respondía más rápido. | Un solo mensaje para los dos casos, y la contraseña se compara contra una clave ficticia para que tarde lo mismo. |
| Los zapatos salían con talla «Única». | Se publicaron sin tallas y producción no se recarga desde `data/products.json`. | Un paso en `database/setup.js` les pone las tallas 37 a 43 una sola vez; los 5 pares de VisagStock se ajustaron a su talla real. |
| No podía enviar el correo de recuperación desde Render con Gmail. | El plan gratis de Render bloquea la salida por SMTP. | Lo envío por la API de Brevo, que va por HTTPS como cualquier página. |
| Pedir el enlace con el correo de otra persona dejaba ver si tenía cuenta. | Enviar el correo tarda, así que la respuesta llegaba más tarde cuando el correo existía. | El correo se envía después de responder, y la respuesta es la misma en los dos casos. |
| Alguien podía cambiar la dirección del enlace del correo. | Armarlo con el `Host` que manda el navegador permite poner otro dominio. | En producción el enlace sale de `PUBLIC_URL` o `RENDER_EXTERNAL_URL`, nunca de la petición. |
| Una base creada con el `structure.sql` anterior no aceptaba pedidos con Mercado Pago. | La columna `payment_method` tenía una regla `CHECK` con solo tres métodos. | Un paso de `database/setup.js` que se aplica una sola vez agrega las columnas del pago y cambia esa regla. Lo probé con una base creada con la estructura vieja. |
| Mercado Pago puede mandar el mismo aviso varias veces o en desorden. | Un intento rechazado podía llegar después del pago aprobado. | Si el pedido ya está pagado con otro pago, el aviso se ignora; si nada cambia, no se escribe nada. |
| El registro de Render solo decía «Brevo respondió 403» y no sabía por qué. | Guardaba el número de la respuesta, pero no la explicación que manda Brevo. | Ahora el registro guarda también el código y el motivo de Brevo (sin la llave). Así encontré que la cuenta estaba en revisión. |
| La llave de Brevo se apaga si pasan 90 días sin usarse. | En una tienda pequeña puede pasar un trimestre sin que nadie pida recuperar su contraseña. | Al arrancar y una vez al día la tienda pide a Brevo una plantilla de correo transaccional, sin enviar nada. Primero consultaba la cuenta, pero el registro mostró que la llave no tiene ese permiso (`not authorized for resource "account"`): la llave solo puede manejar correos transaccionales, y así debe seguir. La revisión diaria de VisagQA la despierta cada mañana, así que la consulta se hace aunque nadie la visite. |
| Render instalaba los paquetes con `yarn` y sin archivo de versiones. | El comando de construcción de Render no era el de `render.yaml`, y `yarn` ignora `package-lock.json`. | Construir con `npm ci`, que instala exactamente las versiones probadas. |
| El paquete `pg` avisaba que `sslmode=require` cambiará de significado. | En su próxima versión grande `require` dejará de verificar el certificado del servidor. | `database/connectionUrl.js` lo cambia a `verify-full`, que es lo que ya hacía, para que no cambie en silencio al actualizar. |
| La prueba de la imagen falló con «Permission denied» al leer el certificado de RDS. | `ADD --chmod=644` también le quitó a la carpeta el permiso de entrada, y sin ese permiso no se lee nada de lo que tiene adentro. En AWS, Node habría ignorado el certificado y la tienda no se habría podido conectar a RDS. | Descargo el archivo con `ADD` y luego pongo `755` a la carpeta y `644` al archivo con `chmod`. La prueba revisa que haya más de 10 certificados y que Node no diga que los ignoró. |
| Las pruebas de la tienda y las de la imagen fallaban al descargar PostgreSQL. | Docker Hub respondía `429` y el espejo público de Amazon «Data limit exceeded»: las máquinas de GitHub comparten dirección y agotan el cupo de descargas anónimas. | Uso el PostgreSQL que ya viene instalado en la máquina de GitHub Actions y solo lo enciendo, así las pruebas no dependen de ningún registro. |
| Una consulta del runbook pedía la columna `total` de los pedidos, que no existe: se llama `subtotal`. | Escribí las consultas de memoria. En un incidente real, un comando que falla hace perder tiempo justo cuando más importa. | La corregí y el CI ahora corre las 5 consultas del runbook contra una base real: si cambia una columna, la prueba avisa. |
| El runbook decía `curl http://localhost:3000/health` desde el servidor, pero ese comando no habría funcionado. | El `docker-compose.prod.yml` solo exponía el puerto 3000 dentro de la red de Docker, para Caddy. | Lo publiqué solo en `127.0.0.1:3000`: el servidor puede probarlo y sigue cerrado hacia afuera, porque `sg-web` solo abre el 80 y el 443. |
| En línea se podían hacer intentos de inicio de sesión sin que el límite de 12 bloqueara: hice 15 seguidos y ninguno se detuvo. | Delante de Render está Cloudflare, y la tienda contaba los intentos por la IP de sus servidores, que cambia en cada petición. También afectaba el registro, la recuperación de contraseña, los pedidos y el asistente. | `middleware/clientIp.js` usa en Render la IP real que manda Cloudflare y agrupa las direcciones IPv6 de una misma red. Fuera de Render ese encabezado se ignora, porque cualquiera lo podría inventar. |
| Un pedido podía llegar sin talla, aunque la prenda tuviera varias. | La página obliga a elegirla, pero el servidor solo revisaba la talla si venía escrita. Le podía pasar a un cliente normal: si guardó unos zapatos en el carrito antes de que publicara sus tallas, el carrito los conservaba sin talla. | El servidor rechaza la talla vacía cuando la prenda tiene tallas, y el carrito muestra «Falta elegir la talla» con el enlace para escogerla. No la pongo sola ni cuando hay una única talla, porque el cliente debe saber cuál compra. |
| La clave del panel se podía intentar adivinar sin límite desde `/products/create` y `/products/:id/edit`. | El límite estaba en `/admin`, pero esas dos rutas piden la misma clave por fuera de ahí. | El límite quedó dentro de la revisión de la clave: 20 fallos cada 15 minutos entre todas las rutas. |
| Con una sesión abierta se podía adivinar la contraseña actual o averiguar qué correos tienen cuenta, sin límite. | Solo limitaba las rutas para quien no había iniciado sesión. | Cambiar la contraseña permite 10 intentos y guardar el perfil 20, cada 15 minutos por cuenta. |
| Con una sesión abierta en otro equipo alguien podía quedarse con la cuenta: cambiaba el correo por el suyo y pedía una contraseña nueva. | Guardar el perfil no pedía la contraseña para cambiar el correo, que es la llave para recuperar la cuenta. | Al cambiar el correo aparece el campo de la contraseña actual y el servidor la exige. El nombre y el teléfono se guardan como antes. |
| Una petición mal escrita respondía 503, como si la tienda estuviera caída. | El manejador de errores trataba igual los errores del visitante y los del servidor. | Los errores de la petición responden 400 y solo los del servidor responden 503. |

## Despliegue en AWS (en preparación)

La tienda pública sigue en Render y Neon. Aparte estoy preparando una **copia en AWS** para aprender infraestructura en la nube: un servidor EC2 con Docker, la base en RDS, copias de seguridad en S3, alarmas en CloudWatch y permisos con IAM. Lo voy haciendo por fases; aquí va lo que ya está hecho.

**Fase 3, la imagen Docker (hecha):**

- `Dockerfile`: Node 24 en Alpine, solo las dependencias de producción (`npm ci --omit=dev`), el usuario `node` en vez de root y un `HEALTHCHECK` contra `/health`.
- Con base de datos no necesita volumen: las fotos subidas se guardan en PostgreSQL y, si la base está vacía, el catálogo se carga solo al arrancar.
- Trae el paquete oficial de certificados de RDS (`NODE_EXTRA_CA_CERTS`). La tienda verifica la conexión segura de forma estricta (`verify-full`) y Node no reconoce por defecto la autoridad que firma los certificados de RDS.
- `deploy/aws/docker-compose.prod.yml`: la tienda más **Caddy**, que saca el certificado HTTPS solo. `deploy/aws/.env.example` lista las variables; los valores reales viven solo en el servidor.
- CI (`imagen.yml`): construye la imagen, la arranca con PostgreSQL y 512 MB de memoria y revisa que `/health` diga `ok`, que el catálogo tenga productos, que no corra como root, que pueda leer los certificados de RDS y que no lleve pruebas, `.git` ni herramientas de desarrollo. Al fusionar a `main`, publica la imagen en `ghcr.io/stiven-triana-dev/visagshop`.

**Fase 10, el runbook de soporte (hecho):** [`docs/runbook-aws.md`](docs/runbook-aws.md) explica qué hacer en 8 incidentes (la página no carga, la base no responde, servidor lento, disco lleno, HTTPS caído, restaurar la base, desplegar y volver atrás, rotar una clave), siempre en el mismo orden: síntoma, cómo confirmarlo, causa probable, solución y cuándo escalar. Empieza con un diagnóstico de un minuto: como `/health` le pregunta a la base, un `curl` ya dice si el problema es la tienda (`502`) o la base (`503`).

Los scripts `deploy/aws/copia.sh` y `deploy/aws/restaurar.sh` sacan una copia con `pg_dump`, la suben a S3 con el rol del servidor (sin claves) y la restauran. `restaurar.sh` se niega a sobrescribir la base de producción si no se confirma con `CONFIRMO_PRODUCCION=si`. **Una copia que no se ha restaurado no sirve**, así que el CI saca una copia, la sube a un S3 simulado, la restaura en otra base y compara: 108 productos en las dos. También corre las 5 consultas del runbook contra una base real.

**La sesión, preparada:** [`docs/guia-sesion-aws.md`](docs/guia-sesion-aws.md) lleva paso a paso la red, el rol, RDS, la EC2, el HTTPS, las copias, las alarmas y los 3 simulacros, con qué valor poner en cada pantalla, cómo saber que salió bien y qué captura tomar. `deploy/aws/instalar.sh` prepara el servidor con un solo comando (Docker, Compose, `psql`, AWS CLI, los archivos en `/opt/visagshop`, el `.env` con permiso `600` y la copia diaria a las 3:00 a. m.); el CI lo corre dos veces en un Ubuntu como el de AWS para comprobar que no daña nada al repetirlo.

**Lo que falta:** la cuenta de AWS (necesita una tarjeta para verificar la cuenta, así que lo haré con un entorno de práctica de AWS sin tarjeta), y después la red, RDS, EC2, S3, CloudWatch y el *runbook* de soporte.

## Mantenimiento

| Qué | Versión | Hasta cuándo tiene soporte | Qué hacer entonces |
| --- | --- | --- | --- |
| Node.js | 24 (fija en `package.json` y en las pruebas) | Abril de 2028 | Subir a la siguiente versión LTS y correr las pruebas. |
| PostgreSQL en las pruebas | 16 | Noviembre de 2028 | Subir la imagen de las pruebas. |
| Llave de Brevo | Sin vencimiento | Se apaga tras 90 días sin uso | Nada: la tienda la usa cada día. |

Los paquetes no se actualizan solos: `npm ci` instala siempre las versiones de `package-lock.json`, que solo cambian cuando yo las actualizo y pasan las pruebas.

## Lo que falta

- Un dominio propio para el correo. Brevo no deja autenticar un remitente de Gmail, así que el mensaje puede caer en spam.
- Pasar Mercado Pago a cobros reales: hoy solo funciona con cuentas de prueba.

> **Licencia:** este repositorio no tiene licencia de reutilización. Los nombres, logotipos y fotografías pertenecen a sus titulares; que estén en mi portafolio no autoriza usarlos sin permiso.
