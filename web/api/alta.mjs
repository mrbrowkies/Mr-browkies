import { confirmarPromos } from "./_lib/db.mjs";
import { leerEnlace } from "./_lib/firma.mjs";
import { ruta } from "./_lib/http.mjs";
import { boton, invalido, pagina } from "./_lib/pagina.mjs";

/* Confirma que quiere novedades. Igual que en la baja, abrir el enlace no basta: algunos correos los abren solos */
export const GET = ruta(async request => await leerEnlace("alta", request.url)
  ? pagina("¿Quieres recibir novedades?", boton("Sí, quiero recibirlas"))
  : invalido("te sumamos a la lista"));

export const POST = ruta(async request => {
  const correo = await leerEnlace("alta", request.url);
  if (!correo || !await confirmarPromos(correo)) return invalido("te sumamos a la lista");
  return pagina("¡Listo!", "<p>Te avisaremos de promociones y sabores nuevos. Cada correo trae un enlace para dejar de recibirlos.</p>");
});
