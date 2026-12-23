import { waitUntil } from "@vercel/functions";
import { avisarPedido } from "./_lib/avisar.mjs";
import { enviarConfirmacion, hayCorreo } from "./_lib/correo.mjs";
import { crearPedido, excedido } from "./_lib/db.mjs";
import { correoSesion, leerEnvio } from "./_lib/firma.mjs";
import { envioActivo } from "./_lib/mapa.mjs";
import { huella, json, leer, ruta } from "./_lib/http.mjs";
import { Aviso, validarPedido } from "./_lib/validar.mjs";

export const POST = ruta(async request => {
  const b = await leer(request);
  const datos = validarPedido(b, { envio: await leerEnvio(b) });
  if (await excedido("pedido", huella(request), 15, 60))
    throw new Aviso("Recibimos muchos pedidos seguidos desde tu conexión. Escríbenos por Instagram.", 429);
  const { pedido, ajustes, nuevo } = await crearPedido(datos, { verificado: await correoSesion(request) === datos.correo });
  if (nuevo) waitUntil(Promise.all([avisarPedido(pedido), enviarConfirmacion(pedido, ajustes)]));
  const { codigo, fecha, galletas, envio, total, pago } = pedido;
  return json({ codigo, fecha, salida: ajustes.salida, galletas, envio, total, pago, copia: hayCorreo(), envioPorConfirmar: envio === null && envioActivo(ajustes), transferencia: pago === "Transferencia" ? ajustes.transferencia : "" }, 201);
});
