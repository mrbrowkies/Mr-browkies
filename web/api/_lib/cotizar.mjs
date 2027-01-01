import TIENDA from "../../datos.js";
import { excedido } from "./db.mjs";
import { comunaEscrita, diceCiudad, envioActivo, MAXIMO_DIARIO, medir, otraCiudad } from "./mapa.mjs";

/* El precio del envío a una dirección. Lo usan la página y el panel, y los dos cuentan para el tope del día */
export async function cotizar(lugar, ajustes) {
  if (!envioActivo(ajustes)) return { estado: "sin_mapa" };
  /* Sin comuna se busca en las dos: son dos consultas a Google */
  const comuna = lugar.comuna || comunaEscrita(lugar.direccion);
  const lleno = () => excedido("envio_dia", "todos", MAXIMO_DIARIO, 1440), maximo = ajustes.tramos.at(-1).hasta;
  for (let i = comuna ? 1 : 2; i; i--) if (await lleno()) return { estado: "sin_mapa" };
  let m;
  try {
    m = await medir(ajustes.partida, { ...lugar, comuna });
    /* No calza bien en ninguna de las dos y trae otra cosa al final: puede ser de otra ciudad */
    if (!lugar.comuna && (!m || m.elegir || m.parcial) && diceCiudad(lugar.direccion) && !await lleno()) {
      const ciudad = await otraCiudad(lugar.direccion);
      if (ciudad) return { estado: "fuera", maximo, ciudad };
    }
  }
  catch (e) { console.error("No se pudo medir el envío:", e.message); return { estado: "sin_mapa" }; }
  if (!m) return { estado: "no_ubicada" };
  if (m.elegir) return { estado: "elegir" };
  const tramo = TIENDA.tramo(m.km, ajustes.tramos);
  if (!tramo) return { estado: "fuera", maximo };
  return { estado: "ok", precio: tramo.precio, hasta: tramo.hasta, direccion: m.nombre, comuna: m.comuna, ...(m.sinNumero && { sin_numero: true }) };
}
