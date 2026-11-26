<div align="center">
  <img src="public/img/logo-visagshop.png" alt="Logo de VisagShop" width="115" />

  # VISAGSHOP

  **Tienda virtual de moda urbana · Aplicación web full stack**

  [**🌐 Explorar la tienda**](https://visagshop.onrender.com) · [**📖 Arquitectura**](docs/ARQUITECTURA.md) · [**🧪 Pruebas**](docs/PRUEBAS_Y_LIMITACIONES.md)

  ![Node.js](https://img.shields.io/badge/Node.js-20%2B-262626?logo=nodedotjs&logoColor=white)
  ![Express](https://img.shields.io/badge/Express-4-262626?logo=express&logoColor=white)
  ![EJS](https://img.shields.io/badge/EJS-Plantillas-262626)
  ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-262626?logo=postgresql&logoColor=white)
  ![Sequelize](https://img.shields.io/badge/Sequelize-6-262626?logo=sequelize&logoColor=white)
  ![Estado](https://img.shields.io/badge/Estado-Demo%20en%20l%C3%ADnea-1f6f50)
  [![Pruebas](https://github.com/stiven-triana-dev/VisagShop/actions/workflows/tests.yml/badge.svg)](https://github.com/stiven-triana-dev/VisagShop/actions/workflows/tests.yml)
</div>

---

## Descripción

**VisagShop** es una aplicación web para explorar y gestionar un catálogo de moda urbana. Integra una interfaz adaptable a móviles, herramientas para encontrar prendas, un carrito de compra y un **flujo de solicitud de pedidos por WhatsApp**. En el servidor dispone de cuentas de clientes, sesiones y administración del catálogo.

El proyecto se desarrolló como práctica de arquitectura web con **Node.js, Express, plantillas EJS, PostgreSQL y Sequelize**. Con `DATABASE_URL` usa una base relacional PostgreSQL (Neon en producción); sin ella funciona con archivos JSON para abrirlo rápido en local.

> **Alcance real:** la plataforma permite **solicitar** y preparar pedidos, no efectuar cobros automáticos. Disponibilidad, costos de envío y pagos anticipados se confirman con la tienda. La página de recuperación de contraseña por correo aún no está implementada.

## Vista previa

<div align="center">
  <a href="https://visagshop.onrender.com"><img src="docs/capturas/inicio-escritorio.png" alt="Portada y navegación de VisagShop en escritorio" width="85%"></a>
  <p><em>Portada de VisagShop, basada en las plantillas del código de este repositorio.</em></p>
</div>

| Inicio en móvil | Checkout de pedido |
| :---: | :---: |
| <img src="docs/capturas/inicio-movil.png" alt="VisagShop en dispositivo móvil" width="275"> | <img src="docs/capturas/checkout.png" alt="Formulario de entrega y resumen del pedido" width="460"> |

> Capturas tomadas de una **representación local del código EJS del repositorio** con datos de demostración (no contienen datos de clientes). Para comprobar el servicio desplegado, visita la [demo en línea](https://visagshop.onrender.com).

## Funcionalidades

| Área | Funciones incluidas |
| --- | --- |
| **Catálogo** | Productos por categoría, buscador (`/products?q=`), orden por nombre/precio y favoritos locales. |
| **Fichas** | Fotografías, referencias, precio, tallas y colores. En los zapatos, el enlace «Guía de tallas» abre una ventana con la guía. |
| **Guía de tallas** | Cómo medir el pie, con dibujos propios en SVG y el logo de la tienda, y la tabla de tallas 37 a 43 con el largo del pie en centímetros. Se abre en una ventana desde cada zapato y también tiene su página, `/guia-de-tallas`. |
| **Carrito** | Cantidades, selección de talla, subtotal y ficha descargable con fotos. |
| **Pedidos** | Cada compra se guarda en la base con un número (VS-1001…) y se envía por WhatsApp. El administrador los gestiona en `/admin/orders` (estados: nuevo, confirmado, enviado, entregado, cancelado) y el cliente con cuenta los ve en su perfil. |
| **Pago solicitado** | Contraentrega, Nequi o tarjeta por enlace enviado por la tienda; **sin cobro integrado**. |
| **Clientes** | Registro, acceso, cierre de sesión, “recordarme”, perfil y cambio de contraseña. |
| **Administración** | Alta, consulta, edición y eliminación de productos con validación de imágenes. |
| **Persistencia** | PostgreSQL con Sequelize (tablas relacionadas); JSON local como alternativa de desarrollo. |
| **Asistente con IA** | Burbuja de chat de [VisagAssist](https://github.com/stiven-triana-dev/VisagAssist) (servicio en Python): responde sobre productos, tallas y precios; al cliente con sesión, sobre sus pedidos; y en el panel, sobre pedidos pendientes y ventas. El servidor de VisagShop firma quién pregunta (JWT HS256), así nadie puede ver pedidos ajenos. |

El catálogo inicial incluye **108 referencias y 108 fotografías**, todas con precio. Los zapatos se venden en tallas 37 a 43 (talla colombiana).

## Tecnologías

- **Frontend:** HTML5, CSS3, JavaScript y plantillas EJS.
- **Backend:** Node.js, Express 4, controladores y rutas HTTP.
- **Datos:** PostgreSQL con el ORM **Sequelize** (modelos y relaciones en `database/`); archivos JSON como alternativa local.
- **Autenticación:** contraseñas derivadas con `scrypt` y sesiones revocables almacenadas en el servidor.
- **Despliegue:** GitHub como repositorio, Render como servidor y Neon para PostgreSQL.
- **Calidad:** pruebas automatizadas con `node:test`, formato con **Prettier** y reglas con **ESLint**, revisados en GitHub Actions en cada cambio.

## Arquitectura

```mermaid
flowchart TD
    A[Cliente / Navegador] --> B[Express + EJS]
    B --> C[Catálogo y productos]
    B --> D[Cuentas y sesiones]
    B --> E[Panel administrativo]
    C --> F{Persistencia}
    D --> F
    E --> F
    F -->|Desarrollo local| G[Archivos JSON]
    F -->|Sequelize| H[(PostgreSQL / Neon)]
    A --> I[Pedido preparado en WhatsApp]
```

Consulta [**la documentación de arquitectura**](docs/ARQUITECTURA.md) para entender las carpetas, las tablas y cómo se migraron los datos.

## Base de datos (Sprint 6)

| Entregable | Archivo |
| --- | --- |
| Diagrama entidad-relación | [`docs/sprint6/DER-VisagShop.pdf`](docs/sprint6/DER-VisagShop.pdf) |
| Script de estructura | [`database/structure.sql`](database/structure.sql) |
| Script de datos | [`database/data.sql`](database/data.sql) (se regenera con `npm run db:data-sql`) |
| Configuración y modelos de Sequelize | [`database/config/`](database/config/config.js), [`database/models/`](database/models/index.js) |
| Retrospectiva | [`retro.md`](retro.md) |

Para crear la base en un PostgreSQL local:

```bash
psql -U postgres -f database/structure.sql
psql -U postgres -d visagshop -f database/data.sql
```

Luego arranca la tienda apuntando a esa base (en Git Bash):

```bash
DATABASE_URL=postgresql://postgres:TU_CLAVE@localhost:5432/visagshop npm start
```

Si la base está vacía, la aplicación crea las tablas y carga el catálogo sola al arrancar. `data.sql` incluye dos clientes ficticios (`andrea.demo@example.test` y `mateo.demo@example.test`, contraseña `VisagDemo-2026`) solo para pruebas locales.

## Validaciones (Sprint 7)

Cada formulario se valida dos veces con las mismas reglas: en el **navegador** con JavaScript propio ([`public/js/validation.js`](public/js/validation.js)), que muestra el error debajo de cada campo, y en el **servidor** con **express-validator** ([`validations/`](validations/)), que es la protección real porque el navegador se puede saltar.

| Formulario | Reglas |
| --- | --- |
| Registro | Nombre y apellido obligatorios (mín. 2 caracteres). Correo obligatorio, válido y no registrado. Contraseña obligatoria de mín. 8 caracteres con mayúscula, minúscula, número y carácter especial; confirmación igual. Foto de perfil opcional: JPG, JPEG, PNG, GIF o WebP, máx. 3 MB y con contenido de imagen real. |
| Login | Correo obligatorio, válido y registrado. Contraseña obligatoria y correcta. |
| Productos (crear y editar) | Nombre obligatorio (mín. 5). Descripción opcional; si se escribe, mín. 20. La categoría debe existir en la tabla `categories`. Precio entero. Foto obligatoria al crear: JPG, JPEG, PNG, GIF o WebP. |
| Perfil y contraseña | Mismas reglas de nombre, correo y contraseña; teléfono opcional con formato válido. |

Los errores del servidor llegan como `{error, errors: {campo: mensaje}}` y el navegador los coloca en el campo correspondiente.

## Instalación local

Necesitas **Node.js 20 o superior** y npm.

```bash
# Abre una terminal dentro de la carpeta que contiene package.json
npm install
npm start
```

Visita **http://localhost:3000**. En desarrollo local, sin `DATABASE_URL`, la aplicación usa archivos JSON.

Otros comandos disponibles:

```bash
npm run dev         # Recarga de Node al cambiar archivos
npm test            # Pruebas automatizadas
npm run test:db     # Pruebas contra PostgreSQL (requiere TEST_DATABASE_URL)
npm run db:data-sql # Regenera database/data.sql desde data/products.json
npm run check       # Validación sintáctica del servidor
npm run lint        # Reglas de calidad con ESLint
npm run format      # Da formato al código con Prettier (format:check solo revisa)
```

> **No ejecutes `npm install` desde una carpeta superior sin `package.json`.** En Windows, usa Visual Studio Code → **Archivo → Abrir carpeta** y selecciona la carpeta del proyecto.

### Variables para publicar en la nube

| Variable | Función |
| --- | --- |
| `NODE_ENV` | `production` al publicar. |
| `DATABASE_URL` | Cadena privada de conexión PostgreSQL de Neon. |
| `ADMIN_USERNAME` | Usuario privado para el panel. |
| `ADMIN_PASSWORD` | Contraseña larga y única para el panel. |
| `WHATSAPP_NUMBER` | Número oficial para abrir el chat con el pedido preparado (opcional). |
| `PORT` | Puerto del servidor; Render lo establece automáticamente. |

Toma como referencia [`.env.example`](.env.example), **sin escribir credenciales reales en archivos que se suban a GitHub**. El servidor exige `DATABASE_URL` cuando `NODE_ENV=production`.

La URL de comprobación del servicio es `/health`.

## Rutas destacadas

| Ruta | Descripción |
| --- | --- |
| `/` | Inicio y catálogo. |
| `/products` | Listado de productos y buscador (`?q=texto&categoria=Gorras`). |
| `/products/:id` | Detalle de producto. |
| `/guia-de-tallas` | Cómo medir el pie y tabla de tallas de zapatos. |
| `/productCart` | Carrito y solicitud de compra. |
| `/register`, `/login` | Registro y acceso. |
| `/profile` | Área privada de cliente. |
| `/admin/products` | Administración de productos con credenciales. |
| `/admin/orders` | Pedidos recibidos, detalle y cambio de estado. |
| `POST /api/orders` | Registra un pedido del carrito (precios calculados en el servidor). |
| `/api/products` | Consulta JSON del catálogo. |
| `POST /api/asistente/chat` | Pregunta al asistente (invitado o cliente); en el panel, `POST /admin/api/asistente/chat`. |
| `/health` | Comprobación básica del servicio. |

## Pruebas y consideraciones

Ejecuta `npm test` desde la raíz: revisa las rutas del CRUD, la protección de administrador, las fotos del catálogo y el importador de precios.

`npm run test:db` prueba contra un PostgreSQL real: que `structure.sql` y `data.sql` funcionen, el CRUD de productos y usuarios con Sequelize y la migración de los datos del esquema anterior. Necesita `TEST_DATABASE_URL` apuntando a un servidor de pruebas: crea bases temporales `visag_test_*` y las borra al terminar. **Nunca uses la URL de producción.**

Para conocer las restricciones actuales y las verificaciones recomendadas antes de mostrar la tienda a un reclutador o usarla con clientes, consulta [**Pruebas y limitaciones**](docs/PRUEBAS_Y_LIMITACIONES.md).

## Lo que aprendí con este proyecto

VisagShop empezó guardando todo en archivos JSON porque era lo más rápido para tener la tienda funcionando. Eso me sirvió para entender rutas, controladores y vistas con Express y EJS sin pelear todavía con una base de datos. El problema llegó al publicarla: los archivos se pierden cuando Render reinicia el servidor, así que pasé a PostgreSQL en Neon.

Mi primer intento con PostgreSQL fue guardar cada producto como un bloque JSON en una sola columna (`payload`). Funcionaba, pero no podía buscar ni relacionar nada bien. Lo rehice con Sequelize y tablas relacionadas (productos, categorías, tallas, colores, pedidos), primero con el diagrama entidad-relación y `structure.sql`. Lo difícil fue no perder lo que ya estaba en producción: escribí una migración que lee las tablas viejas y pasa los datos a las nuevas dentro de una transacción, y dejé las tablas anteriores como respaldo.

Otro fallo fue depender de pasos manuales con la contraseña de la base. Intenté correr el importador de precios desde PowerShell con `DATABASE_URL` y me equivoqué al pegar la conexión más de una vez. La solución fue mover esos arreglos al arranque de la aplicación: `database/setup.js` crea lo que falta y aplica cada corrección de datos una sola vez, registrándola en una tabla. Así se aplican solos al desplegar y nadie tiene que manejar la contraseña a mano.

En seguridad aprendí a no guardar contraseñas, sino un hash con `scrypt` y sal aleatoria, y a guardar en el servidor solo la huella SHA-256 del token de sesión, para que una copia de la base no sirva para entrar. También aprendí que validar en el navegador no basta: las mismas reglas están en el servidor con express-validator, porque el navegador se puede saltar.

Con el plan gratis aparecieron problemas que no veía en local. Cada foto, CSS o archivo JS consultaba la sesión en Neon y gastaba la cuota, así que moví los archivos públicos antes de esa consulta. El asistente con IA (VisagAssist) se duerme en Render y tarda en despertar, entonces la burbuja lo despierta en cuanto el cliente la abre y el servidor espera hasta 100 segundos antes de mostrar un error amable.

Hubo errores pequeños que también enseñan. El número de WhatsApp de la tienda no abría el chat si se escribía con espacios o sin el 57; ahora se normaliza. Algunos productos quedaron sin precio y había textos de sprints anteriores visibles para el cliente, como «SPRINT 5 / TU CUENTA», que tuve que limpiar. Una auditoría con Lighthouse mostró textos de 7 a 9 px en el celular y contraste insuficiente, y los corregí.

Las pruebas con `node:test` y GitHub Actions me salvaron varias veces: corren en cada cambio, incluso contra un PostgreSQL real, y así detecté fallos de la migración antes de publicar. Al final agregué Prettier y ESLint porque mi código era muy compacto y difícil de leer para otra persona; al formatearlo se rompió una prueba que comparaba el texto exacto del código, y la cambié para que ignore los espacios.

Al hacer VisagStock (el inventario de la tienda) noté que el nombre de VisagShop no se veía igual en todas las páginas. En la página de pago salía «VISAG» en negro, «SHOP» en azul y debajo «ROPA URBANA / COLOMBIA», pero en el resto de la tienda salía todo en negro. Pasaba porque fui agregando hojas de estilo nuevas (`modern.css` y `atelier.css`) encima de la original, y una de ellas volvía negro el «SHOP». Lo unifiqué con el diseño de la página de pago en el encabezado y en el pie de página. Aprendí a medir los estilos en la página publicada y no solo leer los archivos, porque con varias hojas de estilo lo que manda es la última regla que se aplica.

Después hice VisagQA, un repositorio con pruebas de punta a punta que usan la tienda como un cliente, y esas pruebas encontraron dos errores que se me habían pasado. El primero: el detalle de cada producto todavía decía «VISAGSHOP / STREETWEAR COLLECTION», aunque en el Sprint 7 había cambiado los letreros a «ropa urbana»; ahora dice «VISAGSHOP / COLECCIÓN URBANA». El segundo era de seguridad: al iniciar sesión, la tienda respondía «No hay una cuenta registrada con este correo» o «La contraseña no es correcta» según el caso, y con eso cualquiera podía averiguar qué correos tienen cuenta. Ahora los dos casos responden lo mismo: «El correo o la contraseña no son correctos.». Al arreglarlo noté algo más: cuando el correo no existía, el servidor respondía más rápido porque se saltaba la comprobación de la contraseña, y midiendo ese tiempo también se podía adivinar. Por eso, aunque el correo no exista, ahora se compara la contraseña contra una clave ficticia y la respuesta tarda lo mismo.

Los zapatos se publicaron sin tallas, y VisagStock los mostraba con talla «Única». Al agregar las tallas 37 a 43 tuve que pensar en lo que ya estaba en línea: la base de producción no se vuelve a cargar desde `data/products.json`, así que agregué un paso en `database/setup.js` que, una sola vez, les pone las tallas a los zapatos que todavía no tienen. Además, en VisagStock ya había 5 pares registrados como «Única». Si agregaba las tallas sin más, esas unidades quedaban escondidas, porque el inventario solo muestra las tallas que el producto tiene. Lo ensayé primero en una copia local: ajustar «Única» a 0, publicar las tallas y registrar los pares en su talla real, así el kárdex muestra cada paso. También hice la guía de tallas. Tomé la idea de otras tiendas, pero dibujé las ilustraciones desde cero con el logo, los colores y las letras de VisagShop, porque copiar sus imágenes no era correcto. La guía se abre en una ventana (`<dialog>`) sin salir del producto; si el navegador no tiene JavaScript, el mismo enlace lleva a la página de la guía.

## Posibles mejoras futuras

- Pasarela de pagos real gestionada por un proveedor especializado.
- Gestión de pedidos con historial, estados y seguimiento.
- Recuperación de contraseña con verificación por correo.
- Completar precios, tallas y demás datos de todo el catálogo.
- Mejoras de pruebas end-to-end, rendimiento, accesibilidad y respaldo de datos.

## Presentación del proyecto

Esta aplicación muestra experiencia práctica con **desarrollo full stack, separación de responsabilidades, CRUD, persistencia, autenticación y despliegue**. Se presenta como **proyecto demostrativo y evolutivo**, sin atribuirle características aún no implementadas.

**Demo:** https://visagshop.onrender.com

> **Licencia:** este repositorio no incluye una licencia de reutilización. Los nombres, logotipos y fotografías pertenecen a sus respectivos titulares; su inclusión en el portafolio no autoriza reutilizarlos sin permiso.
