import { cotizar } from "./_lib/cotizar.mjs";
import { estado, excedido } from "./_lib/db.mjs";
import { firmarEnvio } from "./_lib/firma.mjs";
import { huella, json, leer, ruta } from "./_lib/http.mjs";
import { envioActivo } from "./_lib/mapa.mjs";
import { Aviso, validarDireccion } from "./_lib/validar.mjs";

/* Responde el tramo y su precio, nunca los km exactos: con varios se podría deducir dónde está tu cocina */
export const POST = ruta(async request => {
  const lugar = validarDireccion(await leer(request), { buscar: true });
  const { ajustes } = await estado();
  if (!envioActivo(ajustes)) return json({ estado: "sin_mapa" });
  /* Por visitante, para que nadie agote solo las del día */
  const quien = huella(request);
  if (await excedido("envio", quien, 15, 60) || await excedido("envio_quien", quien, 25, 1440)) throw new Aviso("Hiciste muchas consultas seguidas. Espera un momento.", 429);
  const r = await cotizar(lugar, ajustes);
  return json(r.estado === "ok" ? { ...r, cotizacion: await firmarEnvio({ ...lugar, comuna: r.comuna }, r.precio, r.sin_numero) } : r);
});
