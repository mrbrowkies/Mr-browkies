import { avisarPedido } from "./avisar.mjs";
import { enviarConfirmacion } from "./correo.mjs";
import { cobrosVencidos, estado, guardarCobro, marcarCobrado, soltarReserva } from "./db.mjs";
import { Aviso } from "./validar.mjs";

/* Pago con tarjeta en la página de SumUp. Necesita SUMUP_API_KEY (la privada) y SUMUP_COMERCIO (el código de la cuenta).
   El cliente paga allá: los datos de la tarjeta nunca pasan por aquí. */
export const hayPago = () => Boolean(process.env.SUMUP_API_KEY && process.env.SUMUP_COMERCIO);

/* Minutos para pagar. Las galletas se reservan un poco más, por si el pago parte justo al final. */
const PARA_PAGAR = 15, RESERVA = 20;
export const venceReserva = () => new Date(Date.now() + RESERVA * 6e4);

async function sumup(metodo, ruta, cuerpo) {
  const r = await fetch("https://api.sumup.com/v0.1/checkouts" + ruta, {
    method: metodo, headers: { authorization: "Bearer " + process.env.SUMUP_API_KEY, ...(cuerpo && { "content-type": "application/json" }) },
    body: cuerpo && JSON.stringify(cuerpo), signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`SumUp respondió ${r.status} (${metodo})`);
  return r.json().catch(() => ({}));
}
const consultar = cobro => sumup("GET", "/" + encodeURIComponent(cobro));

/* Abre el cobro y devuelve la dirección donde se paga. Si falla, libera las galletas. */
export async function abrirPago(p, origen) {
  try {
    if (p.cobro) {
      const url = (await consultar(p.cobro)).hosted_checkout_url;
      if (!url) throw new Error("El cobro ya no se puede pagar");
      return url;
    }
    const c = await sumup("POST", "", {
      checkout_reference: p.codigo, amount: p.total, currency: "CLP", merchant_code: process.env.SUMUP_COMERCIO,
      description: `Pedido ${p.codigo} · ${p.galletas} galletas`, valid_until: new Date(Date.now() + PARA_PAGAR * 6e4).toISOString(),
      return_url: `${origen}/api/pago`, redirect_url: `${origen}/?pago=${p.clave}`, hosted_checkout: { enabled: true },
    });
    if (!c.id || !c.hosted_checkout_url) throw new Error("SumUp no entregó la página de pago");
    await guardarCobro(p.id, c.id);
    return c.hosted_checkout_url;
  } catch (e) {
    console.error("Pago con tarjeta:", e.message);
    if (!p.cobro) await soltarReserva(p.id);
    throw new Aviso("No pudimos abrir el pago con tarjeta. Inténtalo de nuevo o elige transferencia.", 502);
  }
}

/* Le pregunta a SumUp: nunca basta con lo que diga el navegador ni el aviso que llega. Los correos salen una sola vez. */
async function confirmarSiPago(p, c) {
  if (c.status !== "PAID") return false;
  if (c.amount !== p.total || c.currency !== "CLP") throw new Error(`El cobro de ${p.codigo} no coincide con su total`);
  const nuevo = await marcarCobrado(p.id);
  if (nuevo) await Promise.all([avisarPedido(nuevo), enviarConfirmacion(nuevo, (await estado()).ajustes)]);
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
  if (p.cobro && !p.pagado) {
    try { await sumup("DELETE", "/" + encodeURIComponent(p.cobro)); }
    catch { if (await confirmarSiPago(p, await consultar(p.cobro))) return "pagado"; }
  }
  await soltarReserva(p.id);
  return "soltado";
}

/* Quien cierra la página sin pagar libera sus galletas; quien pagó y cerró antes de volver queda confirmado.
   Si SumUp no responde, la reserva sigue hasta la próxima revisión. */
export async function revisarVencidos() {
  if (!hayPago()) return;
  await Promise.all((await cobrosVencidos()).map(async p => {
    try { if (!p.cobro || !await confirmarSiPago(p, await consultar(p.cobro))) await soltarReserva(p.id); }
    catch (e) { console.error("Reserva vencida:", e.message); }
  }));
}
