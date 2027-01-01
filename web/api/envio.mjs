import TIENDA from "../datos.js";
import { estado, excedido } from "./_lib/db.mjs";
import { firmarEnvio } from "./_lib/firma.mjs";
import { huella, json, leer, ruta } from "./_lib/http.mjs";
import { envioActivo, MAXIMO_DIARIO, medir } from "./_lib/mapa.mjs";
import { Aviso, validarDireccion } from "./_lib/validar.mjs";

/* Responde el tramo y su precio, nunca los km exactos: con varios se podría deducir dónde está tu cocina */
export const POST = ruta(async request => {
  const lugar = validarDireccion(await leer(request));
  const { ajustes } = await estado();
  if (!envioActivo(ajustes)) return json({ estado: "sin_mapa" });
  /* Por visitante, para que nadie agote solo las del día */
  const quien = huella(request);
  if (await excedido("envio", quien, 15, 60) || await excedido("envio_quien", quien, 25, 1440)) throw new Aviso("Hiciste muchas consultas seguidas. Espera un momento.", 429);
  if (await excedido("envio_dia", "todos", MAXIMO_DIARIO, 1440)) return json({ estado: "sin_mapa" });
  let m;
  try { m = await medir(ajustes.partida, lugar); }
  catch (e) { console.error("No se pudo medir el envío:", e.message); return json({ estado: "sin_mapa" }); }
  if (!m) return json({ estado: "no_ubicada" });
  const tramo = TIENDA.tramo(m.km, ajustes.tramos);
  if (!tramo) return json({ estado: "fuera", maximo: ajustes.tramos.at(-1).hasta });
  return json({ estado: "ok", precio: tramo.precio, hasta: tramo.hasta, direccion: m.nombre, cotizacion: await firmarEnvio(lugar, tramo.precio) });
});
