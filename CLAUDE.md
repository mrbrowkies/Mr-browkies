# Mr. Browkies

Galletas estilo New York rellenas, hechas a mano en Coquimbo, Chile, con chocolate belga.
Pedidos por interno en Instagram: [@mr_browkies](https://instagram.com/mr_browkies).
Idioma de todo el contenido: español de Chile.

Frase de marca: "Tus mejores momentos, ¡con el mejor sabor!"
Frase de portada: "Una mordida **Basta** / Para entenderlo **Todo**", con "Hecho a mano, con chocolate belga." debajo.

## Galletas
Precio por unidad. No cambiar los nombres de las galletas.

| Galleta | Precio | Relleno | Descripción |
|---|---|---|---|
| Clásica | $3.200 | Ganache de chocolate | Masa de vainilla con chips de chocolate semiamargo belga. La de siempre, con corazón de chocolate. |
| Oreo | $3.200 | Cheesecake | Masa de Oreo con chips de chocolate semiamargo belga. Para quienes van directo a la crema. |
| Red Velvet | $3.500 | Cheesecake | Masa de cacao con chips de chocolate blanco belga. Tan roja como cremosa. |
| Bombón | $3.200 | Cremoso, sabor bombón | Masa de vainilla con chips de chocolate de leche belga. El sabor de toda la vida, hecho galleta. Contiene maní. |

La Bombón antes se llamaba Bon o Bon. En el código sigue como `bon-o-bon`: no cambiarlo, porque el stock y los pedidos guardados lo usan. Su relleno es receta propia: decir "sabor bombón", nunca que lleva un bombón adentro, y no publicar la receta. El maní sí se avisa siempre en los alérgenos.

Van en ese orden: la portada ya muestra la Red Velvet, así que la carta parte con la Clásica. No agregar los gramos.
Chocolates Callebaut: blanco W2 (Red Velvet), semiamargo 811 (Oreo y Clásica) y de leche 823 (Bombón).

Novedades en camino (por ahora sin fecha ni detalle): se anuncian primero en Instagram.

## Pedidos
- **Pedido mínimo:** 4 galletas.
- **Máximo en la página:** 24 galletas por pedido (`MAXIMO`). Los más grandes, por Instagram.
- **Pedidos sin pagar:** hasta 2 a la vez por persona (mismo correo o contacto) y 60 galletas por conexión a internet (`SIN_PAGAR` en `db.mjs`), para que nadie se quede con todo el stock. Los anotados en el panel no cuentan.
- **Descuento:** 10% en las galletas desde 6 unidades.
- **Anticipación:** se pide como mínimo el día anterior, a cualquier hora (hasta las 23:59), y se hornea la mañana de la entrega.
- **Pago:** transferencia o tarjeta en la página. El efectivo no se ofrece al cliente; solo está en el panel, para anotar pedidos de Instagram. En la página se elige con dos botones, al final del formulario. La tarjeta se paga en el sitio de SumUp: las galletas quedan reservadas mientras tanto (15 minutos para pagar, y la página lo avisa: si cambia, cambiar `PARA_PAGAR` en `pago.mjs`, `ponerPlazo` en `web/index.html` y los términos) y, si no se completa, vuelven a la venta. Cancelar en el panel un pedido pagado con tarjeta no devuelve la plata: eso se hace en SumUp. Mientras alguien paga no se le puede cambiar el envío; si el envío se suma a un pedido ya pagado, el panel muestra cuánto falta por recibir.
- **Entregas:** en Coquimbo y La Serena, los viernes, sábados y domingos, en un solo recorrido desde las 17:00. Se puede pedir cualquier día de la semana y el cliente elige qué día recibe, no la hora. El envío se suma al total según los km por calle desde la cocina: hasta 5 km $1.500, hasta 8 km $2.000, hasta 10 km $2.500, hasta 13 km $3.000, hasta 16 km $3.500 y hasta 20 km $4.500. Más lejos, se ve por Instagram. El 10% de descuento no se aplica al envío. Mientras no esté conectado Google Maps, el envío es por pagar, como antes.
- **Cómo se pide:** en la página, eligiendo el día y confirmando ahí mismo. Se guardan nombre, correo, contacto, dirección y pedidos, para entregar y para recordarlos la próxima vez. El total con el envío se repite junto al botón para confirmar, los datos que faltan se marcan todos juntos y la confirmación dice los sabores y la dirección. Lo que se va escribiendo queda en la pestaña del cliente (`mrb-datos` en `sessionStorage`) hasta confirmar o cerrarla, por si la página se recarga. También se puede pedir por interno en Instagram: la página arma el mensaje para copiarlo y de ahí no guardamos nada.
- **Producción y stock:** se preparan unas 120 galletas al día durante la semana y se hornean el día de la entrega (18 a 24 cada 30 minutos). El límite es el stock preparado de cada sabor: se actualiza a mano en el panel (`/panel`), cada pedido lo descuenta y la página vende solo lo que hay.
- **Menú del panel:** cuatro secciones: Pedidos, Stock (con Apartar adentro), Ventas y Más (Días de reparto, Clientes, Enviar novedades, Envío y ruta, Pagos y correo, Datos legales, Respaldo, Conexiones y cerrar sesión). En el celular va abajo y en pantallas anchas, arriba. No sumar más secciones al menú: lo de uso ocasional va en Más. Cada formulario de Más se guarda por separado.
- **Pedidos en el panel:** con más de 5 pedidos aparecen el buscador y el filtro Todos / Falta pagar / Pagados; con más de 8 pendientes se abre solo el próximo día y los demás muestran su resumen. Lo de uso ocasional de cada pedido (Corregir, Quitar pago, Cancelar) va detrás de “⋯”. Entregado, pagado y cancelar se pueden deshacer desde el aviso.
- **Corregir un pedido:** se cambian el día, los sabores, los datos, el envío y el pago (menos uno con tarjeta), y conserva el código y lo ya pagado: el panel dice cuánto falta o cuánto hay que devolver. No se le avisa solo al cliente. El correo no se cambia, porque con él entra a su ficha. Si las galletas no cambian, mantiene el precio con que se pidió. No se corrige mientras alguien lo paga con tarjeta. Al anotar o corregir, el envío se calcula solo con la dirección (cuenta para el tope de 300 al día) y manda el que se escriba a mano.
- **Guardar en el panel:** lo que se toca va en fila (`encolar`), así no se pierde nada con mala señal. Los errores se ven en blanco y rojo y quedan hasta que se toca otra cosa (`fallar`); lo demás, en café y se va solo (`avisar`). Los formularios de Más avisan si quedó algo sin guardar.
- **Hoja de reparto:** en Pedidos, cada día tiene su hoja: cuántas hornear de cada sabor, las entregas por comuna con la dirección, cómo llegar, lo que falta cobrar y el botón para marcar cada una como entregada. “Ordenar la ruta” usa Google Maps para dejar las entregas en la vuelta más corta desde la cocina (hasta 25 por vez, 20 veces al día) y abrirla en Google Maps; si no ubica alguna dirección, un aviso rojo sobre el botón dice cuál quedó fuera. El depto, block o referencia se pide aparte de la dirección, es opcional y no se envía a Google Maps.
- **Antes de abrir:** en Más → Conexiones, el panel muestra qué falta para vender (`paraAbrir` en `web/panel/index.html`), incluido si SumUp sigue con la cuenta de pruebas (`pagoDePrueba`). Las entregas “PRUEBA …” que hayan quedado cargadas se quitan todas juntas al final de Más → Envío y ruta; esa tarjeta aparece solo si hay alguna.
- **Lanzamiento:** los pasos, en orden, están en `LANZAMIENTO.md`.
- **Apartar:** dentro de Stock, para las galletas que se llevan a vender a otro lugar (universidad, outlet, playa). Mientras están apartadas la página no las vende; al volver se anota cuántas sobraron, esas regresan a la venta y las demás cuentan como vendidas.
- **Clientes:** cada pedido en la página crea una ficha con su correo. La próxima vez entran con un código que les llega ahí, sin contraseña. Las novedades se envían desde el panel y solo a quienes marcaron la casilla; cada correo trae un enlace de baja. Si un envío queda a medias, el panel permite seguir solo con los que faltan. Quien ya tiene ficha solo cambia sus datos si entró con su código. Para recibir novedades hay que marcar la casilla y confirmarlo con el enlace que va en el correo del pedido (`/api/alta`), porque cualquiera puede escribir un correo ajeno; quien entró con su código queda de inmediato. Se envían hasta 30 códigos al día entre todos (`CODIGOS_DIA`), para que los correos de los pedidos siempre tengan espacio. Si alguno no sale, el panel avisa en Pedidos.
- **Plazo para transferir:** 3 horas, ajustable de 1 a 12 en Más → Pagos y correo, sin pasar de las 08:00 del día de la entrega. El cliente lo ve antes de confirmar, al terminar y en su correo. Si se pasa, el panel marca el pedido en rojo, pero no lo cancela solo: la página no sabe si la plata llegó. No corre si falta calcular el envío, si no hay datos para transferir ni en los pedidos anotados a mano.
- **Cancelaciones y devoluciones:** hasta el día anterior a la entrega se cancela con devolución completa, envío incluido, o se cambia el día si queda cupo. El mismo día no hay devolución por cancelar, porque ya está horneado. Si no hay nadie al entregar y no responde, se coordina otra entrega y paga de nuevo el envío. Si algo llega mal, equivocado o incompleto, tiene 7 días desde que lo recibe (plazo de la ley para perecibles: no acortarlo) y elige entre reposición o devolución. Si no podemos entregar, elige otro día o devolución completa. Se devuelve por el mismo medio de pago.
- **Términos y condiciones:** están en `/terminos/` y su texto en `web/terminos/texto.js`, que también va completo en el correo de confirmación porque la ley pide enviar copia. Al cambiar una regla, cambiar ese texto y su fecha, la pregunta frecuente y este archivo. El aviso “Sin derecho a retracto” va en el recuadro del pedido, junto al botón para confirmar, con esas palabras y nunca más chico que los precios: lo exige el Decreto 52. En la carta no va: se decidió sacarlo de ahí. La razón social, el RUT, el domicilio y el representante legal se escriben en el panel (Más → Datos legales) y salen en los términos y en el correo; no escribirlos en el código.
- **Privacidad:** la política está en `/privacidad/` y su texto en `web/privacidad/texto.js`. Tiene que decir lo que la página hace de verdad: si se guarda un dato nuevo, cambia un plazo o se suma un servicio que recibe datos, actualizarla con su fecha. La autorización para guardar los datos va en el recuadro del pedido (Ley 19.628, art. 4: expresa e informada). A quien pide ver, corregir o borrar sus datos se le responde en 2 días hábiles: en Más → Clientes se copian o se borran, también los de pedidos anotados a mano. A los 2 años de la última entrega se borran solos el nombre, correo, contacto y dirección (`borrarAntiguos`, una vez al día al abrir el panel, y también a quien recibe novedades); las ventas quedan. Ahí mismo se borran los pagos con tarjeta que nunca se hicieron, a los 2 días. La ley nueva (21.719) empieza el 15 de octubre de 2027: antes hay que revisar la política.
- **Dirección de la cocina:** es privada. Nunca mostrar al cliente la dirección de partida ni los km exactos, solo el tramo. Con muchas consultas de precio se puede deducir más o menos dónde está: conviene que el punto de partida sea una esquina o lugar público cercano.
- **Panel:** además del stock, ahí se cambian los días de reparto, los días cerrados o especiales, el máximo de galletas por día de reparto (120), los sabores pausados, la hora de salida, los tramos de envío, el punto de partida, los datos para transferir y el correo donde llegan las respuestas de los clientes (no escribirlo en el código: el repositorio es público). También están los clientes y el envío de novedades. Días de reparto es un calendario mensual con los feriados de Chile: están cargados los de 2027 en `FERIADOS`, en `web/panel/index.html`, y hay que agregar los de cada año nuevo. Los pedidos que llegan por Instagram se anotan en el panel para que descuenten stock.
- **Respaldo:** en Más → Respaldo se descarga una copia completa (`.json`, para recuperar todo) y una planilla de pedidos (`.csv`, para mirar). Llevan datos de clientes: nunca subirlos al repositorio. Para recuperar: `pruebas/restaurar.mjs` con una base nueva y vacía. No incluye la firma de los enlaces, así que después de recuperar los clientes vuelven a entrar con su código y los enlaces de baja de correos antiguos dejan de servir. Si después del respaldo alguien pidió borrar sus datos, hay que volver a borrarlos. Al crear una tabla nueva, sumarla a `RESPALDO` en `db.mjs`.
- **Aviso de pedido nuevo:** cada pedido de la página llega al correo de las respuestas, si ese correo está puesto y el aviso encendido (Más → Pagos y correo). Los de tarjeta avisan cuando el pago se confirma. No lleva nombre, contacto ni dirección: esos se ven en el panel. Los anotados a mano no avisan.
- **Resumen de ventas:** en Ventas, por semana (lunes a domingo) o por mes: cuánto se vendió, qué sabores y dónde (página, Instagram, SumUp y apartadas), con gráficos día a día y de las últimas 8 semanas o 12 meses, que se leen tocando una columna (`columnas` en `web/panel/index.html`; una sola tinta, porque verde, naranjo y rojo son del pago). Un pedido cuenta el día de su entrega, si está pagado o entregado; el envío va aparte. También trae una vez las ventas de SumUp anteriores a conectarlo (desde octubre de 2026): son solo para el resumen, no tocan el stock, y casi ninguna trae sabor porque se cobraban con el monto escrito a mano. Ahí mismo están las ventas en persona.
- **Ventas en persona:** el panel lee las ventas de SumUp (tarjeta y efectivo) y las descuenta del stock, como mucho una vez por minuto mientras alguien usa la página o el panel. Reconoce la galleta por el nombre del catálogo de SumUp, que es el mismo de la página (no cambiarlo; la Bombón se reconoce también como Bon o Bon); los precios de allá son otros, más bajos. Lo cobrado con el monto escrito a mano llega sin sabor y el panel pregunta cuál era. Si hay galletas apartadas de ese sabor, la venta se toma de ahí. El stock solo se descuenta desde que se conecta. No se puede corregir el conteo si hay ventas sin sabor, o una salida abierta con ese sabor, porque se descontarían dos veces.

## Datos para clientes
- **Conservación:** en el refrigerador apenas se reciben, en un envase bien sellado. También se pueden congelar y descongelar en el refrigerador. No prometer una cantidad de días: todavía no se sabe con certeza cuánto dura cada una.
- **Cómo calentarlas:** en el microondas, en tandas de 15 segundos. El detalle está en las preguntas frecuentes.
- **Alérgenos:** todas contienen gluten (trigo), huevo, leche y soya. La Bombón además lleva maní y puede contener trazas de frutos secos. Los utensilios se limpian bien, pero todas se preparan en la misma cocina. Ante alergias, escribir antes de pedir. Está en las preguntas frecuentes y en el recuadro del pedido: si cambia, cambiar los dos. Pendiente: confirmar con los envoltorios de los ingredientes del relleno de la Bombón, Oreo y Callebaut.

## Historia
Mr. Browkies empezó en 2026 con una pregunta: ¿por qué no hacer la galleta que siempre quisimos encontrar? Probaron, fallaron y volvieron a hornear hasta dar con ella. Es un equipo pequeño con una obsesión: que devores una galleta y ya estés pensando en la siguiente. Se habla de la marca sin limitarla a las galletas, porque más adelante podría haber brownies.

## Marca
- **Colores:**

  | Rol | Nombre | Código |
  |---|---|---|
  | Fondo de página | Blanco, igual que el fondo del logo | `#FFFFFF` |
  | Botones y acciones importantes ("Pedir", "Ver la carta") | Marrón Cacao, el rojizo del recuadro "MR." | `#5A231C` |
  | Texto y títulos | Marrón Espresso | `#291612` |
  | Etiquetas de precio y fondo de las fotos | Beige claro | `#F4E9D8` |
  | Etiquetas del panel que no son de pago | Beige Galleta | `#F1E1B8` |

  En el panel, la etiqueta de pago de cada pedido va en verde con ✓ si está pagado, en naranjo si falta pagar y en rojo si se pasó el plazo para transferir (`pago` en `web/panel/index.html`). Los tres colores son solo para eso.

  Los colores de la página mandan por sobre el manual de marca.
- **Tipografías web:** Jost para títulos y Poppins para texto y etiquetas pequeñas. Son equivalentes cercanas a las del manual de marca.
- **Logo:**
  - `web/img/logo-w.png`: original sobre fondo blanco, el que usa la página.
  - `web/img/logo-correo.png`: el mismo, en un recuadro blanco redondeado, para que se lea en los correos con modo oscuro. Los correos lo cargan desde www.mrbrowkies.com.
  - `marca/logo-cafe.png` y `marca/logo-crema.png`: versiones con fondo transparente.
- **Isotipo:** `web/img/icono-pestana.png` (esquinas redondeadas y transparentes, para la pestaña del navegador) y `web/img/isotipo-180.png` (cuadrado a propósito: el iPhone le redondea las esquinas solo).
- **Mascota:** Bruki, una galleta con sombrero. Por ahora no aparece en la página; se espera un mejor diseño.
- **Estilo de la página:** limpia y blanca, sin amarillo, sin exceso de café y sin contornos en las galletas.
- **Recuadros de la página:** todos con la misma esquina, sombra y espacio interior (`--r`, `--sombra` y `--pad` en `web/index.html`).
- **Movimiento de la página:** corto y suave, y solo cuando ayuda a entender qué cambió (`--rebote` y `--suave` en `web/index.html`): los botones se hunden al apretar, los precios cuentan hasta su valor, el color del día se desliza, las líneas del pedido y las preguntas abren y cierran su espacio, y lo que se quita del pedido se puede deshacer. Nada que dependa del mouse. Si el celular tiene “reducir movimiento”, no se anima.
- **Tono:** cercano y directo, tuteando, antojable. Hablar de "galletas" o "cookies" y de pedir "por interno".

## Proyecto
- `web/index.html`: landing con carta, carrito, pedido en la página o por interno en Instagram, envíos, historia y preguntas frecuentes.
- `web/datos.js`: precios, mínimo, descuento, tramos de envío e Instagram. Lo usan la página, el panel y el servidor.
- `web/terminos/` y `web/privacidad/`: términos y condiciones, y política de privacidad. Comparten `terminos/estilo.css` y `terminos/pintar.js`.
- `web/panel/index.html`: panel privado de pedidos, stock, días, clientes y ajustes. Se entra con la clave `PANEL_CLAVE`. Cerrar sesión la cierra en todos los dispositivos.
- `web/api/`: funciones del servidor (`disponibilidad`, `envio`, `pedidos`, `pago`, `cuenta`, `alta`, `baja`, `panel/entrar`, `panel/datos`); lo compartido está en `web/api/_lib/`. Usan Postgres; las tablas se crean solas y se ajustan solo cuando cambia `TABLAS` en `db.mjs`.
- `netlify.toml`, `netlify/` y el `package.json` de la raíz: versión para Netlify, donde se publicarán los pedidos en enero de 2027 porque su plan gratis permite vender. `netlify/functions/api.mjs` entrega todo `/api/` a las funciones de `web/api/` y `netlify/armar.mjs` copia a `publica/` solo lo que ve el visitante. Netlify toma las dependencias de la raíz: mantenerlas iguales a las de `web/package.json`. Cada publicación en producción gasta créditos del mes, así que conviene juntar los cambios.
- `pruebas/`: `pedidos.test.mjs` (necesita una base Postgres cuyo nombre incluya "prueba", porque la vacía) y `servidor.mjs` para ver todo en local.
- `web/img/`: `portada.webp`, fotos en plato para la carta (`*-plato.webp` entera y `*-cut-plato.webp` partida), galletas recortadas sin fondo (las enteras se usan en la caja del pedido), logo, isotipo y `og.jpg` (imagen que aparece al compartir el enlace).
- `web/robots.txt` y `web/sitemap.xml`: para Google.
- Dominio: https://www.mrbrowkies.com (comprado en HostGator; `mrbrowkies.com` redirige a `www`). Publicada en Vercel, proyecto `mrbrowkiesweb`, también en https://mrbrowkiesweb.vercel.app (se actualiza sola al subir cambios a `main`; carpeta raíz del proyecto: `web`). Si cambia la dirección, actualizar `canonical`, `og:url`, `og:image` y el JSON-LD en `web/index.html`, además de `robots.txt` y `sitemap.xml`.
- `.claude/skills/ig-*`: skills de Instagram, tomadas de github.com/Jakeschincariol/instagram-agent-skill. La licencia está incluida.

Los precios, el mínimo, el descuento, la hora de salida, los días de reparto, los tramos de envío y el usuario de Instagram se configuran en `web/datos.js`: `PRODUCTS`, `MINIMO`, `MAXIMO`, `DESC_DESDE`, `DESC`, `SALIDA`, `REPARTO`, `TRAMOS` e `IG`. Si cambian, actualizar también este archivo y los textos de `web/index.html` que los mencionan.

Variables del hosting (Netlify o Vercel): `DATABASE_URL` (la base Neon), `PANEL_CLAVE` (10 caracteres o más) y, opcionales: `GOOGLE_MAPS_KEY` para el envío por distancia (con las API Geocoding y Routes; falta además escribir el punto de partida en el panel), `RESEND_API_KEY` y `CORREO_DESDE` para códigos, confirmaciones y novedades por correo, `SUMUP_API_KEY` (la clave privada) y `SUMUP_COMERCIO` (el código de la cuenta) para pagar con tarjeta, `SUMUP_VENTAS_KEY` y `SUMUP_VENTAS_COMERCIO` (los de la cuenta real) para leer las ventas en persona, y `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` para avisos al celular. Si falta la base o falla, la página vuelve sola al pedido por Instagram.

Estado en Netlify (proyecto `mr-browkies`, en privado hasta el lanzamiento): por ahora publica la rama `claude/awesome-planck-n5q7m7`; al lanzar, cambiarla a `main`. Ya tiene su propia base Neon y los correos salen por Resend desde `pedidos@mrbrowkies.com`, con el dominio verificado en la zona DNS de HostGator (registros `resend._domainkey`, `rsend`, `send` y `_dmarc`: no borrarlos). Las variables nuevas solo empiezan a funcionar al volver a publicar. La rama `prueba` se publica aparte, en https://prueba--mr-browkies.netlify.app, para revisar cambios antes de publicarlos; según Netlify, esas versiones no gastan créditos. No enviar novedades antes del lanzamiento: el enlace de baja apunta a www.mrbrowkies.com, que todavía no tiene esa función.

SumUp: en Netlify están puestas la clave y el código de la cuenta de pruebas (`MBSS49NT`), que no cobra plata real. Al lanzar hay que cambiar las dos por las de la cuenta real; si no, los pedidos quedarían como pagados sin haberse cobrado. Las ventas en persona se leen de la cuenta real con `SUMUP_VENTAS_KEY` y `SUMUP_VENTAS_COMERCIO`, que ya están en Netlify y no cambian al lanzar.

Google Maps: la clave `GOOGLE_MAPS_KEY` está guardada en Netlify y restringida a Geocoding API y Routes API. La cuenta de Google Cloud está en prueba gratis hasta el 26 de marzo de 2027: antes de esa fecha hay que pasarla a cuenta completa o el cálculo del envío deja de funcionar (el pedido sigue, con el envío por confirmar). El servidor consulta como máximo 300 envíos al día para no pasar lo gratis (y 15 por hora o 25 al día por visitante); si se acaban, el panel avisa.
