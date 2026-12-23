import TIENDA from "../../datos.js";
import { esFecha } from "./fechas.mjs";

/* Error con un mensaje que el cliente puede leer */
export class Aviso extends Error {
  constructor(mensaje, estado = 400) { super(mensaje); this.estado = estado; }
}

const COMUNAS = ["La Serena", "Coquimbo"];
const PAGOS = ["Transferencia", "Efectivo"];
const texto = (v, max) => (typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, max);

/* Deja el contacto como "+569XXXXXXXX" o "@usuario"; null si no es ninguno */
export function contactoLimpio(v) {
  const t = texto(v, 60);
  const num = t.replace(/[\s().-]/g, "");
  const fono = num.match(/^(?:\+?56)?(9\d{8})$/);
  if (fono) return "+56" + fono[1];
  const ig = t.match(/^@?([a-z0-9._]{2,30})$/i);
  return ig && /[a-z]/i.test(ig[1]) ? "@" + ig[1].toLowerCase() : null;
}

/* `manual`: pedido que anotas tú en el panel; no exige mínimo ni todos los datos */
export function validarPedido(b, manual = false) {
  if (!b || typeof b !== "object") throw new Aviso("No recibimos el pedido.");
  const items = {};
  for (const p of TIENDA.PRODUCTS) {
    const q = b.items?.[p.id] ?? 0;
    if (!Number.isInteger(q) || q < 0 || q > 500) throw new Aviso("Revisa las cantidades del pedido.");
    if (q) items[p.id] = q;
  }
  const c = TIENDA.calcular(items);
  if (!c.n) throw new Aviso("Elige al menos una galleta.");
  if (!manual && c.n < TIENDA.MINIMO) throw new Aviso(`El pedido mínimo es de ${TIENDA.MINIMO} galletas.`);

  const nombre = texto(b.nombre, 60), direccion = texto(b.direccion, 120);
  const contacto = contactoLimpio(b.contacto);
  if (!nombre) throw new Aviso("Falta tu nombre.");
  if (!contacto && (!manual || texto(b.contacto, 60))) throw new Aviso("Escribe tu Instagram (@usuario) o tu celular (9 1234 5678).");
  if (!direccion && !manual) throw new Aviso("Falta la dirección de entrega.");
  if (!COMUNAS.includes(b.comuna)) throw new Aviso("Elige La Serena o Coquimbo.");
  if (!PAGOS.includes(b.pago)) throw new Aviso("Elige un medio de pago.");
  if (!esFecha(b.fecha)) throw new Aviso("Elige el día de entrega.");
  if (!manual && b.total !== c.total) throw new Aviso("Los precios cambiaron. Recarga la página y revisa tu pedido.", 409);
  if (typeof b.clave !== "string" || !/^[\w-]{16,64}$/.test(b.clave)) throw new Aviso("Recarga la página e inténtalo de nuevo.");

  return {
    clave: b.clave, items, galletas: c.n, subtotal: c.sub, descuento: c.desc, total: c.total,
    nombre, contacto: contacto ?? "", direccion, comuna: b.comuna, pago: b.pago, fecha: b.fecha,
  };
}

/* Solo para pedidos de la página: sabor disponible, día abierto y cupo suficiente */
export function revisarCupo(p, ajustes, dias) {
  const pausada = TIENDA.PRODUCTS.find(x => p.items[x.id] && ajustes.pausados.includes(x.id));
  if (pausada) throw new Aviso(`La ${pausada.name} no está disponible por ahora. Quítala del pedido para continuar.`, 409);
  const dia = dias.find(d => d.fecha === p.fecha);
  if (!dia || dia === dias[0]) throw new Aviso("Los pedidos se hacen a más tardar el día anterior. Elige otro día.", 409);
  if (!dia.abierto) throw new Aviso("Ese día no repartimos. Elige otro día.", 409);
  if (dia.libre < p.galletas)
    throw new Aviso(dia.libre ? `Para ese día ${dia.libre === 1 ? "queda 1 galleta" : `quedan ${dia.libre} galletas`}. Elige otro día o ajusta tu pedido.`
      : "Ese día se acaba de llenar. Elige otro día.", 409);
}

export function validarAjustes(b) {
  const entero = (v, min, max, que) => {
    if (!Number.isInteger(v) || v < min || v > max) throw new Aviso(`Revisa ${que}.`);
    return v;
  };
  const r = {};
  if ("cupo_dia" in b) r.cupo_dia = entero(b.cupo_dia, 0, 1000, "el cupo diario");
  if ("salida" in b) r.salida = entero(b.salida, 0, 23, "la hora de salida");
  if ("dias_reparto" in b) {
    if (!Array.isArray(b.dias_reparto)) throw new Aviso("Revisa los días de reparto.");
    r.dias_reparto = [0, 1, 2, 3, 4, 5, 6].filter(d => b.dias_reparto.includes(d));
    if (!r.dias_reparto.length) throw new Aviso("Elige al menos un día de reparto.");
  }
  if ("transferencia" in b) r.transferencia = (typeof b.transferencia === "string" ? b.transferencia : "").trim().slice(0, 600);
  if ("pausados" in b) {
    if (!Array.isArray(b.pausados)) throw new Aviso("Revisa los sabores.");
    r.pausados = TIENDA.PRODUCTS.map(p => p.id).filter(id => b.pausados.includes(id));
  }
  return r;
}
