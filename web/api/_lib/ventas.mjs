import TIENDA from "../../datos.js";
import { faltaHistoria, guardarAntiguas, guardarVentas, historiaLista, tomarTurno, turnoListo, ventasConocidas } from "./db.mjs";

/* Ventas en persona de SumUp, para que descuenten stock. Solo se leen, con SUMUP_VENTAS_KEY (la privada) y SUMUP_VENTAS_COMERCIO
   (el código de la cuenta con que cobras). Son aparte de las del pago en la página, que puede estar en modo de prueba. */
export const hayVentas = () => Boolean(process.env.SUMUP_VENTAS_KEY && process.env.SUMUP_VENTAS_COMERCIO);

const POR_PAGINA = 25, PAGINAS = 20;

async function pagina(token) {
  const q = new URLSearchParams({ pagination_limit: POR_PAGINA, ...(token && { pagination_token: token }) });
  const r = await fetch(`https://api.sumup.com/v1.0/merchants/${encodeURIComponent(process.env.SUMUP_VENTAS_COMERCIO)}/sales?${q}`, {
    headers: { authorization: "Bearer " + process.env.SUMUP_VENTAS_KEY }, signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`SumUp respondió ${r.status} (ventas)`);
  return r.json();
}

/* "CLÁSICA" → "clasica": el catálogo se reconoce por el nombre, el precio puede ser otro.
   También sirve el código del producto: la Bombón antes se llamaba Bon o Bon y lo conserva. */
const simple = nombre => String(nombre ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
export const sabor = nombre => TIENDA.PRODUCTS.find(p => [p.id, simple(p.name)].includes(simple(nombre)))?.id;

/* Se guarda solo lo que sirve para el stock: nada de quién compró ni de su tarjeta. null si no es una venta en persona */
export function leerVenta(v) {
  const lineas = (v.items ?? []).filter(l => l.type !== "FEE"), pagos = v.payments ?? [];
  /* El pago de un pedido de la página ya se descontó con el pedido */
  if (v.source?.channel === "ONLINE_PAYMENTS" || [v.name, ...lineas.map(l => l.name)].some(t => /\bMB-[A-Z0-9]{5}\b/.test(t ?? ""))) return null;
  const items = {};
  let falta = 0;
  for (const l of lineas) {
    const id = l.type === "CATALOG" && sabor(l.name), q = Number(l.quantity);
    if (id && Number.isInteger(q) && q > 0) items[id] = (items[id] ?? 0) + q;
    else falta++;
  }
  const monto = Math.round((v.price?.gross_amount ?? 0) / 10 ** (v.currency?.scale ?? 0));
  /* Una devolución llega como otra venta, en negativo: no se sabe si la galleta volvió, así que no mueve el stock */
  const devolucion = monto < 0 || pagos.some(p => p.type === "unreferenced_refund") || (pagos.length > 0 && pagos.every(p => p.status !== "SUCCESSFUL"));
  return { id: v.id, vendida: v.closed_at, monto, medio: pagos[0]?.method === "cash" ? "Efectivo" : "Tarjeta", items: devolucion ? {} : items, falta: devolucion ? 0 : falta, ignorada: devolucion };
}

const leerODescartar = v => leerVenta(v) ?? { id: v.id, vendida: v.closed_at, monto: 0, medio: "Página", items: {}, falta: 0, ignorada: true };

/* Trae lo nuevo. Vienen de la más reciente a la más antigua, así que se detiene al llegar a lo que ya está guardado.
   Se guarda todo junto al final: si algo falla a medio camino, la próxima vez parte de nuevo y no quedan huecos. */
async function traer(desde) {
  const nuevas = [];
  let token;
  for (let i = 0; i < PAGINAS; i++) {
    const d = await pagina(token), ventas = (d.items ?? []).filter(v => new Date(v.closed_at) >= desde);
    const ya = await ventasConocidas(ventas.map(v => v.id)), faltan = ventas.filter(v => !ya.has(v.id));
    nuevas.push(...faltan);
    token = d.pagination_token;
    if (!faltan.length || !token) break;
  }
  await guardarVentas(nuevas.map(leerODescartar));
}

/* Una sola vez: lo vendido antes de conectar (SumUp entrega hasta dos años). Es solo para el resumen */
async function traerAnteriores() {
  const desde = await faltaHistoria("sumup");
  if (!desde) return;
  let token;
  do {
    const d = await pagina(token);
    await guardarAntiguas((d.items ?? []).filter(v => new Date(v.closed_at) < desde).map(leerODescartar));
    token = d.pagination_token;
  } while (token);
  await historiaLista("sumup");
}

/* Como mucho una vez por minuto, salvo que se pida en el panel. Devuelve false si SumUp falló */
export async function revisarVentas({ ahora = false } = {}) {
  if (!hayVentas()) return true;
  try {
    const desde = await tomarTurno("sumup", ahora);
    if (!desde) return true;
    await traer(desde);
    await turnoListo("sumup");
    /* Si falla, no afecta al stock y se intenta de nuevo en la próxima revisión */
    if (!ahora) await traerAnteriores().catch(e => console.error("Ventas anteriores de SumUp:", e.message));
    return true;
  } catch (e) { console.error("Ventas de SumUp:", e.message); return false; }
}
