/* ====== Política de privacidad: cambia aquí ======
   Tiene que decir lo que la página hace de verdad. Si se guarda un dato nuevo o se suma un servicio, cambiarla y poner la fecha.
   VENDEDOR viene de terminos/texto.js */
const PRIVACIDAD_FECHA = "1 de enero de 2027";
const PRIVACIDAD = (T, v) => [
  {t: "Quién guarda tus datos", p: [
    `Mr. Browkies, en Coquimbo, Chile.`,
    ...VENDEDOR(v),
    `Para cualquier cosa sobre tus datos, escríbenos por interno en Instagram (@${T.IG}) o responde el correo de tu pedido.`]},
  {t: "Qué guardamos", p: [
    `Cuando pides en la página: tu nombre, correo, celular o Instagram, dirección, comuna, la referencia para encontrarte si la escribes, y tus pedidos.`,
    `Si pides por Instagram, anotamos a mano lo que necesitamos para entregarte.`,
    `Si te damos un código de descuento personal, por ejemplo por participar en un sorteo, anotamos tu Instagram o tu nombre junto al código, y en qué pedido lo usaste.`,
    `Para frenar abusos guardamos una marca de tu conexión a internet, hecha a partir de tu dirección IP. La IP misma no la guardamos.`,
    `No guardamos los datos de tu tarjeta: los escribes en el sitio de SumUp y nosotros no los vemos.`]},
  {t: "Para qué los usamos", p: [
    `Para preparar, cobrar y entregar tu pedido, escribirte si hace falta y responder si algo sale mal.`,
    `Para recordar tus datos la próxima vez. Los ves solo después de escribir el código que te llega al correo.`,
    `Para enviarte novedades, solo si marcas la casilla y lo confirmas desde tu correo. Cada correo trae un enlace para dejar de recibirlas.`,
    `Los usamos porque tú lo autorizas al confirmar tu pedido. Puedes retirar esa autorización cuando quieras, sin efecto en lo que ya hicimos.`]},
  {t: "Quién más los recibe", p: [
    `No vendemos tus datos ni los publicamos. Usamos estos servicios para que la página funcione, y cada uno recibe solo lo necesario:`,
    `Neon guarda la base de datos y Netlify hace funcionar la página.`,
    `Resend envía los correos.`,
    `Google Maps recibe tu dirección, para calcular el envío y ordenar el reparto. No le enviamos tu nombre ni la referencia. Las letras de la página también vienen de Google.`,
    `SumUp cobra con tarjeta. De nosotros recibe el número de tu pedido, la cantidad de galletas y el total.`,
    `Si nos escribes por Instagram o WhatsApp, esa conversación queda también en esos servicios. Algunos de todos estos servicios guardan la información fuera de Chile.`]},
  {t: "Cuánto tiempo los guardamos", p: [
    `Si pasan 2 años desde tu última entrega sin que vuelvas a pedir, borramos tu nombre, correo, contacto y dirección. Si quieres que los borremos antes, nos escribes.`,
    `Si partes un pago con tarjeta y no lo terminas, ese pedido se borra a los pocos días.`,
    `Tu Instagram o nombre junto a un código de descuento se borra unos 3 meses después de que el código vence.`,
    `La marca de tu conexión se borra al día siguiente. Si tienes un pedido sin pagar, la guardamos hasta que lo pagues o pase la entrega.`,
    `La ubicación en el mapa que usamos para ordenar el reparto se borra después de la entrega.`]},
  {t: "Qué queda en tu teléfono o computador", p: [
    `La página recuerda ahí tu carrito, tu último pedido con su dirección y, hasta que confirmes o cierres la pestaña, lo que vas escribiendo. También si escondiste a Bruki, nuestra mascota, y una clave para reconocerte si entraste con tu código. No usamos publicidad ni seguimiento. Lo puedes borrar desde tu navegador.`]},
  {t: "Ver, corregir o borrar tus datos", id: "derechos", p: [
    `Puedes pedirnos gratis una copia de tus datos, que los corrijamos, que los borremos o que dejemos de usarlos. Te respondemos dentro de 2 días hábiles.`,
    `Para cuidar tus datos, te pedimos escribir desde el mismo correo, celular o Instagram con que hiciste el pedido.`,
    `Al borrarlos, de tus pedidos antiguos queda solo la fecha, la comuna, las galletas y el monto, sin tu nombre ni cómo ubicarte. Si tienes un pedido pendiente, primero lo entregamos o lo cancelamos. Una copia de respaldo anterior puede conservarlos por un tiempo; si tuviéramos que usarla, los volvemos a borrar.`]},
  {t: "Cambios", p: [
    `Si cambiamos esta política, ponemos aquí la fecha nueva. Si vamos a usar tus datos para algo distinto, te lo preguntamos antes.`]}
];
