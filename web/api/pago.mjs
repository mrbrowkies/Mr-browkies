import { buscarPedido, estado } from "./_lib/db.mjs";
import { json, leer, ruta } from "./_lib/http.mjs";
import { anularPago, revisarPago } from "./_lib/pago.mjs";
import { Aviso } from "./_lib/validar.mjs";
import { resumenPedido } from "./pedidos.mjs";

/* La clave la crea el navegador de quien pide, es al azar y no se puede adivinar */
const deClave = async clave => {
  const p = typeof clave === "string" && /^[\w-]{16,64}$/.test(clave) && await buscarPedido("clave", clave);
  if (!p || p.pago !== "Tarjeta") throw new Aviso("No encontramos ese pedido.", 404);
  return p;
};

/* Lo consulta la página cuando el cliente vuelve de pagar */
export const GET = ruta(async request => {
  const p = await deClave(new URL(request.url).searchParams.get("clave"));
  const r = await revisarPago(p);
  return json({ ...r, ...(r.resultado === "pagado" && { pedido: resumenPedido(p, (await estado()).ajustes) }) });
});

export const POST = ruta(async request => {
  const b = await leer(request);
  if (b?.accion === "soltar") {
    const p = await deClave(b.clave), resultado = await anularPago(p);
    return json({ resultado, ...(resultado === "pagado" && { pedido: resumenPedido(p, (await estado()).ajustes) }) });
  }
  /* Aviso de SumUp: solo trae el id del cobro, y el estado se le pregunta a SumUp */
  const p = typeof b?.id === "string" && await buscarPedido("cobro", b.id);
  if (p) await revisarPago(p);
  return json({ ok: true });
});
