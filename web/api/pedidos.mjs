import { waitUntil } from "@vercel/functions";
import { avisarPedido } from "./_lib/avisar.mjs";
import { crearPedido, excedido } from "./_lib/db.mjs";
import { huella, json, leer, ruta } from "./_lib/http.mjs";
import { Aviso, validarPedido } from "./_lib/validar.mjs";

export const POST = ruta(async request => {
  const datos = validarPedido(await leer(request));
  if (await excedido("pedido", huella(request), 15, 60))
    throw new Aviso("Recibimos muchos pedidos seguidos desde tu conexión. Escríbenos por Instagram.", 429);
  const { pedido, ajustes, nuevo } = await crearPedido(datos);
  if (nuevo) waitUntil(avisarPedido(pedido));
  const { codigo, fecha, galletas, total, pago } = pedido;
  return json({ codigo, fecha, salida: ajustes.salida, galletas, total, pago, transferencia: pago === "Transferencia" ? ajustes.transferencia : "" }, 201);
});
