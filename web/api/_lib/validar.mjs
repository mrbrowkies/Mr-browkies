import TIENDA from "../../datos.js";
import { esFecha } from "./fechas.mjs";

/* Error con un mensaje que el cliente puede leer */
export class Aviso extends Error {
  /* `campo`: a qué parte del formulario se refiere, para mostrarlo ahí */
  constructor(mensaje, estado = 400, campo) { super(mensaje); this.estado = estado; this.campo = campo; }
}

export const COMUNAS = ["La Serena", "Coquimbo"];
/* El efectivo es solo para los pedidos que anotas tú */
const PAGOS = ["Transferencia", "Tarjeta", "Efectivo"];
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

/* null si no parece un correo */
export function correoLimpio(v) {
  const t = texto(v, 120).toLowerCase();
  return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(t) ? t : null;
}

/* `buscar`: la comuna puede venir vacía y la descubre el mapa */
export function validarDireccion(b, { buscar = false } = {}) {
  const direccion = texto(b?.direccion, 120);
  if (!direccion) throw new Aviso("Falta la dirección de entrega.");
  if (buscar && !b.comuna) return { direccion, comuna: "" };
  if (!COMUNAS.includes(b.comuna)) throw new Aviso("Elige La Serena o Coquimbo.", 400, "comuna");
  return { direccion, comuna: b.comuna };
}

export function validarEnvio(v) {
  if (!Number.isInteger(v) || v < 0 || v > 50000) throw new Aviso("Revisa el valor del envío.");
  return v;
}

/* `manual`: pedido que anotas tú en el panel; no exige mínimo ni todos los datos.
   `envio`: valor ya calculado, o null si queda por confirmar. `cupon`: su código de descuento, ya revisado */
export function validarPedido(b, { manual = false, envio = null, cupon = null } = {}) {
  if (!b || typeof b !== "object") throw new Aviso("No recibimos el pedido.");
  const items = {};
  for (const p of TIENDA.PRODUCTS) {
    const q = b.items?.[p.id] ?? 0;
    if (!Number.isInteger(q) || q < 0 || q > 500) throw new Aviso("Revisa las cantidades del pedido.");
    if (q) items[p.id] = q;
  }
  const c = TIENDA.calcular(items, envio, cupon?.pct);
  if (!c.n) throw new Aviso("Elige al menos una galleta.");
  if (!manual && c.n < TIENDA.MINIMO) throw new Aviso(`El pedido mínimo es de ${TIENDA.MINIMO} galletas.`);
  if (!manual && c.n > TIENDA.MAXIMO) throw new Aviso(`En la página se piden hasta ${TIENDA.MAXIMO} galletas. Para más, escríbenos por Instagram.`);

  const nombre = texto(b.nombre, 60), direccion = texto(b.direccion, 120);
  const contacto = contactoLimpio(b.contacto), correo = correoLimpio(b.correo);
  if (!nombre) throw new Aviso(manual ? "Falta el nombre." : "Falta tu nombre.", 400, "nombre");
  if (!contacto && (!manual || texto(b.contacto, 60))) throw new Aviso("Escribe tu Instagram (@usuario) o tu celular (9 1234 5678).", 400, "contacto");
  if (!correo && (!manual || texto(b.correo, 120))) throw new Aviso("Ese correo está incompleto. Ejemplo: nombre@correo.cl", 400, "correo");
  if (!direccion && !manual) throw new Aviso("Falta la dirección de entrega.", 400, "direccion");
  if (!COMUNAS.includes(b.comuna)) throw new Aviso("Elige La Serena o Coquimbo.", 400, "comuna");
  if (!PAGOS.includes(b.pago) || (b.pago === "Efectivo" && !manual)) throw new Aviso("Elige un medio de pago. Si no ves el tuyo, recarga la página.");
  if (!esFecha(b.fecha)) throw new Aviso("Elige el día de entrega.", 400, "dia");
  if (!manual && b.total !== c.total) throw new Aviso("Los precios cambiaron. Recarga la página y revisa tu pedido.", 409);
  if (typeof b.clave !== "string" || !/^[\w-]{16,64}$/.test(b.clave)) throw new Aviso("Recarga la página e inténtalo de nuevo.");

  return {
    /* Si no descuenta nada más que lo que ya tiene por cantidad, el código no se gasta */
    cupon: c.conCodigo ? cupon.codigo : null,
    clave: b.clave, items, galletas: c.n, subtotal: c.sub, descuento: c.desc, envio, total: c.total,
    correo: correo ?? "", promos: !manual && b.promos === true,
    nombre, contacto: contacto ?? "", direccion, referencia: texto(b.referencia, 80), comuna: b.comuna, pago: b.pago, fecha: b.fecha,
  };
}

/* Solo para pedidos de la página: stock de cada sabor, día abierto y espacio en ese día */
export function revisarCupo(p, venta, dias) {
  const falta = TIENDA.PRODUCTS.find(x => (p.items[x.id] ?? 0) > venta[x.id]);
  if (falta) throw new Aviso(venta[falta.id] ? `De ${falta.name} ${venta[falta.id] === 1 ? "queda 1" : `quedan ${venta[falta.id]}`}. Revisa tu pedido y confirma de nuevo.`
    : `La ${falta.name} se acaba de agotar. Revisa tu pedido y confirma de nuevo.`, 409);
  const dia = dias.find(d => d.fecha === p.fecha);
  if (!dia || dia === dias[0]) throw new Aviso("Los pedidos se hacen a más tardar el día anterior. Elige otro día.", 409, "dia");
  if (!dia.abierto) throw new Aviso("Ese día no repartimos. Elige otro día.", 409, "dia");
  if (dia.libre < p.galletas)
    throw new Aviso(dia.libre ? `Para ese día ${dia.libre === 1 ? "queda 1 galleta" : `quedan ${dia.libre} galletas`}. Elige otro día o ajusta tu pedido.`
      : "Ese día se acaba de llenar. Elige otro día.", 409, "dia");
}

/* Cantidades por sabor que escribes en el panel */
export function validarStock(b) {
  const r = {};
  for (const { id } of TIENDA.PRODUCTS) {
    const q = b?.[id];
    if (q === undefined) continue;
    if (!Number.isInteger(q) || q < 0 || q > 5000) throw new Aviso("Revisa las cantidades.");
    r[id] = q;
  }
  if (!Object.keys(r).length) throw new Aviso("Escribe al menos una cantidad.");
  return r;
}

/* Marca al azar de cada envío, para que un reintento no se repita */
export function validarClave(v) {
  if (typeof v !== "string" || !/^[\w-]{16,64}$/.test(v)) throw new Aviso("Recarga el panel e inténtalo de nuevo.");
  return v;
}

export function validarApartado(b) {
  const lugar = texto(b?.lugar, 40);
  if (!lugar) throw new Aviso("Escribe a dónde las llevas.");
  const items = Object.fromEntries(Object.entries(validarStock(b.cantidades)).filter(([, q]) => q));
  if (!Object.keys(items).length) throw new Aviso("Escribe al menos una cantidad.");
  if (typeof b.clave !== "string" || !/^[\w-]{16,64}$/.test(b.clave)) throw new Aviso("Recarga la página e inténtalo de nuevo.");
  return { clave: b.clave, lugar, items };
}

/* "mrb abc123" → "MRB-ABC123"; "" si no parece un código */
export const codigoLimpio = v => /^(MRB)([A-Z0-9]{6})$/.exec(texto(v, 40).toUpperCase().replace(/[^A-Z0-9]/g, ""))?.slice(1).join("-") ?? "";

export function validarCupones(b, hoy) {
  const nombres = [...new Set((typeof b?.nombres === "string" ? b.nombres : "").split(/[\n,;]+/).map(t => contactoLimpio(t) ?? texto(t, 60)).filter(Boolean))];
  if (!nombres.length) throw new Aviso("Escribe al menos un Instagram.");
  if (nombres.length > 200) throw new Aviso("Crea hasta 200 códigos por vez.");
  if (!Number.isInteger(b.pct) || b.pct < 1 || b.pct > TIENDA.CODIGO_MAX) throw new Aviso(`El descuento va de 1% a ${TIENDA.CODIGO_MAX}%.`);
  if (!esFecha(b.vence) || b.vence < hoy) throw new Aviso("Elige hasta cuándo sirven.");
  return { nombres, pct: b.pct, vence: b.vence };
}

export function validarNovedad(b) {
  const asunto = texto(b?.asunto, 90), mensaje = (typeof b?.mensaje === "string" ? b.mensaje : "").trim().slice(0, 3000);
  if (!asunto || !mensaje) throw new Aviso("Escribe el asunto y el mensaje.");
  if (typeof b.clave !== "string" || !/^[\w-]{16,64}$/.test(b.clave)) throw new Aviso("Recarga el panel e inténtalo de nuevo.");
  return { asunto, mensaje, clave: b.clave };
}

/* "12345678-5" → "12.345.678-5"; null si el dígito verificador no calza */
export function rutLimpio(v) {
  const [, n, d] = /^(\d{7,8})([\dk])$/.exec(v.toLowerCase().replace(/[.\s-]/g, "")) ?? [];
  if (!n) return null;
  const resto = 11 - [...n].reverse().reduce((a, c, i) => a + c * (i % 6 + 2), 0) % 11;
  return d === (resto === 11 ? "0" : resto === 10 ? "k" : String(resto)) ? n.replace(/\B(?=(\d{3})+$)/g, ".") + "-" + d.toUpperCase() : null;
}

export function validarAjustes(b) {
  const entero = (v, min, max, que) => {
    if (!Number.isInteger(v) || v < min || v > max) throw new Aviso(`Revisa ${que}.`);
    return v;
  };
  const r = {};
  if ("cupo_dia" in b) r.cupo_dia = entero(b.cupo_dia, 0, 1000, "el máximo por día");
  if ("salida" in b) r.salida = entero(b.salida, 0, 23, "la hora de salida");
  if ("dias_reparto" in b) {
    if (!Array.isArray(b.dias_reparto)) throw new Aviso("Revisa los días de reparto.");
    r.dias_reparto = [0, 1, 2, 3, 4, 5, 6].filter(d => b.dias_reparto.includes(d));
    if (!r.dias_reparto.length) throw new Aviso("Elige al menos un día de reparto.");
  }
  if ("transferencia" in b) r.transferencia = (typeof b.transferencia === "string" ? b.transferencia : "").trim().slice(0, 600);
  if ("plazo" in b) r.plazo = entero(b.plazo, 1, 12, "el plazo para transferir");
  if ("respuestas" in b) {
    r.respuestas = texto(b.respuestas, 120) && correoLimpio(b.respuestas);
    if (r.respuestas === null) throw new Aviso("Revisa el correo para las respuestas.");
  }
  if ("whatsapp" in b) {
    const t = texto(b.whatsapp, 60), fono = t && contactoLimpio(t);
    if (t && !fono?.startsWith("+")) throw new Aviso("Revisa el WhatsApp: escribe un celular, como 9 1234 5678.");
    r.whatsapp = fono;
  }
  if ("whatsapp_horario" in b) r.whatsapp_horario = texto(b.whatsapp_horario, 80);
  if ("avisar" in b) r.avisar = b.avisar === true;
  if ("partida" in b) r.partida = texto(b.partida, 160);
  if ("vendedor" in b) {
    const v = b.vendedor ?? {}, rut = texto(v.rut, 20);
    r.vendedor = { razon: texto(v.razon, 120), rut: rut && rutLimpio(rut), domicilio: texto(v.domicilio, 160), representante: texto(v.representante, 120) };
    if (r.vendedor.rut === null) throw new Aviso("Revisa el RUT: el dígito verificador no calza.");
  }
  if ("tramos" in b) {
    if (!Array.isArray(b.tramos) || !b.tramos.length || b.tramos.length > 10) throw new Aviso("Escribe entre 1 y 10 tramos de envío.");
    r.tramos = b.tramos.map(t => {
      if (typeof t?.hasta !== "number" || !(t.hasta > 0 && t.hasta <= 200)) throw new Aviso("Revisa los kilómetros de los tramos.");
      return { hasta: Math.round(t.hasta * 10) / 10, precio: validarEnvio(t.precio) };
    }).sort((x, y) => x.hasta - y.hasta);
    if (r.tramos.some((t, i, l) => i && t.hasta === l[i - 1].hasta)) throw new Aviso("Hay dos tramos con los mismos kilómetros.");
  }
  if ("pausados" in b) {
    if (!Array.isArray(b.pausados)) throw new Aviso("Revisa los sabores.");
    r.pausados = TIENDA.PRODUCTS.map(p => p.id).filter(id => b.pausados.includes(id));
  }
  return r;
}
