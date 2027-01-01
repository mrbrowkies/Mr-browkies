import TIENDA from "../../datos.js";
import { excedido } from "./db.mjs";
import { envioActivo, MAXIMO_DIARIO, medir } from "./mapa.mjs";

/* El precio del envío a una dirección. Lo usan la página y el panel, y los dos cuentan para el tope del día */
export async function cotizar(lugar, ajustes) {
  if (!envioActivo(ajustes) || await excedido("envio_dia", "todos", MAXIMO_DIARIO, 1440)) return { estado: "sin_mapa" };
  let m;
  try { m = await medir(ajustes.partida, lugar); }
  catch (e) { console.error("No se pudo medir el envío:", e.message); return { estado: "sin_mapa" }; }
  if (!m) return { estado: "no_ubicada" };
  const tramo = TIENDA.tramo(m.km, ajustes.tramos);
  if (!tramo) return { estado: "fuera", maximo: ajustes.tramos.at(-1).hasta };
  return { estado: "ok", precio: tramo.precio, hasta: tramo.hasta, direccion: m.nombre, ...(m.sinNumero && { sin_numero: true }) };
}
