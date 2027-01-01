import { avisarPedido } from "./avisar.mjs";
import { cobrosPorRevisar, dejarDeRevisar, estado, guardarCobro, marcarCobrado, soltarReserva, soltarSinCobro } from "./db.mjs";
import { Aviso } from "./validar.mjs";

/* Pago con tarjeta en la página de SumUp. Necesita SUMUP_API_KEY (la privada) y SUMUP_COMERCIO (el código de la cuenta).
   El cliente paga allá: los datos de la tarjeta nunca pasan por aquí. */
/* Con la cuenta de pruebas los pedidos quedan pagados sin cobrarse. Se nota porque no es la misma cuenta de las ventas en persona, que es la real */
export const pagoDePrueba = () => Boolean(hayPago() && process.env.SUMUP_VENTAS_COMERCIO && process.env.SUMUP_COMERCIO !== process.env.SUMUP_VENTAS_COMERCIO);
export const hayPago = () => Boolean(process.env.SUMUP_API_KEY && process.env.SUMUP_COMERCIO);

/* Minutos para pagar. Las galletas se reservan un poco más, por si el pago parte justo al final.
   Si cambia PARA_PAGAR, cambiar también los 15 minutos que dicen web/index.html y los términos. */
const PARA_PAGAR = 15, RESERVA = 20;
export const venceReserva = () => new Date(Date.now() + RESERVA * 6e4);

async function sumup(metodo, ruta, cuerpo) {
  const r = await fetch("https://api.sumup.com/v0.1/checkouts" + ruta, {
    method: metodo, headers: { authorization: "Bearer " + process.env.SUMUP_API_KEY, ...(cuerpo && { "content-type": "application/json" }) },
    body: cuerpo && JSON.stringify(cuerpo), signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Object.assign(new Error(`SumUp respondió ${r.status} (${metodo})`), { estado: r.status });
  return r.json().catch(() => ({}));
}
const consultar = cobro => sumup("GET", "/" + encodeURIComponent(cobro));

/* Crea el cobro. Si otro intento del mismo pedido ya lo creó, usa ese */
async function crearCobro(p, origen) {
  try {
    return await sumup("POST", "", {
      checkout_reference: p.codigo, amount: p.total, currency: "CLP", merchant_code: process.env.SUMUP_COMERCIO,
      description: `Pedido ${p.codigo} · ${p.galletas} galletas`, valid_until: new Date(Date.now() + PARA_PAGAR * 6e4).toISOString(),
      return_url: `${origen}/api/pago`, redirect_url: `${origen}/?pago=${p.clave}`, hosted_checkout: { enabled: true },
    });
  } catch (e) {
    if (e.estado !== 409) throw e;
    const previo = (await sumup("GET", "?checkout_reference=" + encodeURIComponent(p.codigo))).find(c => c.checkout_reference === p.codigo && c.status === "PENDING");
    if (!previo) throw e;
    return consultar(previo.id);
  }
}

/* Abre el cobro y devuelve la dirección donde se paga. Si falla, libera las galletas.
   502: el pedido se soltó y hay que empezar otro. 503: sigue reservado y se puede reintentar igual. */
export async function abrirPago(p, origen) {
  const aviso = estado => new Aviso("No pudimos abrir el pago con tarjeta. Inténtalo de nuevo o elige transferencia.", estado);
  if (p.cobro) {
    let c;
    try { c = await consultar(p.cobro); }
    catch (e) { console.error("Pago con tarjeta:", e.message); throw aviso(503); }
    if (c.hosted_checkout_url) return c.hosted_checkout_url;
    throw aviso(502);
  }
  try {
    const c = await crearCobro(p, origen);
    if (!c.id || !c.hosted_checkout_url) throw new Error("SumUp no entregó la página de pago");
    if (!await guardarCobro(p.id, c.id, p.total)) throw new Error("El pedido se soltó antes de abrir el cobro");
    return c.hosted_checkout_url;
  } catch (e) {
    console.error("Pago con tarjeta:", e.message);
    await soltarSinCobro(p.id);
    throw aviso(502);
  }
}

/* Le pregunta a SumUp: nunca basta con lo que diga el navegador ni el aviso que llega. Los correos salen una sola vez. */
async function confirmarSiPago(p, c) {
  if (c.status !== "PAID") return false;
  if (c.amount !== (p.monto_cobro ?? p.total) || c.currency !== "CLP") throw new Error(`El cobro de ${p.codigo} no coincide con su total`);
  const nuevo = await marcarCobrado(p.id);
  if (nuevo) await avisarPedido(nuevo, (await estado()).ajustes);
  return true;
}

/* "pagado", "pendiente" o "soltado" */
export async function revisarPago(p) {
  if (p.pagado) return { resultado: "pagado" };
  if (!p.cobro) return { resultado: "soltado" };
  const c = await consultar(p.cobro);
  if (await confirmarSiPago(p, c)) return { resultado: "pagado" };
  if (p.estado !== "activo") return { resultado: "soltado" };
  /* FAILED es una tarjeta rechazada: puede probar de nuevo mientras dure la reserva */
  if (c.status !== "EXPIRED" && p.vence > new Date()) return { resultado: "pendiente", url: c.hosted_checkout_url, rechazado: c.status === "FAILED" };
  await soltarReserva(p.id);
  return { resultado: "soltado" };
}

/* Cierra el cobro antes de devolver las galletas. Si alcanzó a pagarse, el pedido queda pagado. */
export async function anularPago(p) {
  if (p.pagado) return "pagado";
  if (p.cobro) {
    try { await sumup("DELETE", "/" + encodeURIComponent(p.cobro)); }
    catch { if (await confirmarSiPago(p, await consultar(p.cobro))) return "pagado"; }
  }
  await soltarReserva(p.id);
  return "soltado";
}

/* Quien cierra la página sin pagar libera sus galletas; quien pagó y cerró antes de volver queda confirmado.
   También mira lo soltado hace poco, por si se pagó igual. Va siempre con `despues`: si SumUp está lento, nadie lo espera. */
export async function revisarVencidos() {
  if (!hayPago()) return;
  try {
    await Promise.all((await cobrosPorRevisar()).map(async p => {
      try {
        const c = p.cobro && await consultar(p.cobro);
        if (c && await confirmarSiPago(p, c)) return;
        if (p.estado === "activo") await soltarReserva(p.id);
        else if (c.status === "EXPIRED") await dejarDeRevisar(p.id);
      } catch (e) { console.error("Reserva por revisar:", e.message); }
    }));
  } catch (e) { console.error("Reservas por revisar:", e.message); }
}
