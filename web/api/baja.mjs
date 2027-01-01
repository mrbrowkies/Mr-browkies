import { quitarPromos } from "./_lib/db.mjs";
import { leerEnlace } from "./_lib/firma.mjs";
import { ruta } from "./_lib/http.mjs";
import { boton, invalido, pagina } from "./_lib/pagina.mjs";

/* Abrir el enlace no basta: algunos correos los abren solos para revisarlos */
export const GET = ruta(async request => await leerEnlace("baja", request.url)
  ? pagina("¿Dejar de recibir novedades?", boton("Sí, dejar de recibirlas"))
  : invalido("te sacamos de la lista"));

export const POST = ruta(async request => {
  const correo = await leerEnlace("baja", request.url);
  if (!correo) return invalido("te sacamos de la lista");
  await quitarPromos(correo);
  return pagina("Listo", "<p>Ya no te enviaremos novedades.</p>");
});
