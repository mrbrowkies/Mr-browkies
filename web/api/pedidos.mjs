import { avisarPedido } from "./_lib/avisar.mjs";
import { hayCorreo } from "./_lib/correo.mjs";
import { crearPedido, estado, excedido } from "./_lib/db.mjs";
import { correoSesion, leerEnvio } from "./_lib/firma.mjs";
import { envioActivo } from "./_lib/mapa.mjs";
import { despues, huella, json, leer, ruta } from "./_lib/http.mjs";
import { abrirPago, hayPago, revisarVencidos, venceReserva } from "./_lib/pago.mjs";
import { formatoPlazo } from "./_lib/texto.mjs";
import { Aviso, validarPedido } from "./_lib/validar.mjs";
import { cuponDe } from "./codigo.mjs";

/* Lo que ve el cliente al terminar */
export const resumenPedido = ({ codigo, fecha, galletas, envio, total, pago, plazo, promos }, ajustes) => ({
  codigo, fecha, salida: ajustes.salida, galletas, envio, total, pago, copia: hayCorreo(), confirmarNovedades: hayCorreo() && promos,
  envioPorConfirmar: envio === null && envioActivo(ajustes), transferencia: pago === "Transferencia" ? ajustes.transferencia : "",
  hasta: plazo && pago === "Transferencia" ? formatoPlazo(plazo) : "",
});

export const POST = ruta(async (request, contexto) => {
  const b = await leer(request);
  const conexion = huella(request);
  const cupon = b?.codigo ? await cuponDe(b.codigo, conexion, b.clave) : null;
  const { envio, sin_numero } = await leerEnvio(b), datos = { ...validarPedido(b, { envio, cupon }), sin_numero }, conTarjeta = datos.pago === "Tarjeta";
  if (conTarjeta && !hayPago()) throw new Aviso("Por ahora no recibimos tarjetas en la página. Elige otro medio de pago.", 409);
  if (conTarjeta && datos.envio === null && envioActivo((await estado()).ajustes))
    throw new Aviso("Para pagar con tarjeta necesitamos calcular tu envío. Revisa la dirección o elige transferencia.", 409, "direccion");
  if (await excedido("pedido", conexion, 15, 60))
    throw new Aviso("Recibimos muchos pedidos seguidos desde tu conexión. Escríbenos por Instagram.", 429);
  despues(contexto, revisarVencidos());
  const { pedido, ajustes, nuevo } = await crearPedido(datos, { conexion, verificado: await correoSesion(request) === datos.correo, vence: conTarjeta ? venceReserva() : null,
    /* El plazo corre solo si ya sabe cuánto transferir y a qué cuenta */
    conPlazo: a => datos.pago === "Transferencia" && Boolean(a.transferencia) && !(datos.envio === null && envioActivo(a)) });
  if (conTarjeta && !pedido.pagado) {
    if (pedido.estado !== "activo") throw new Aviso("Ese pago ya no está disponible. Confirma de nuevo.", 409);
    /* Los avisos salen cuando SumUp confirma el pago */
    return json({ codigo: pedido.codigo, pagar: await abrirPago(pedido, new URL(request.url).origin) }, 201);
  }
  if (nuevo) despues(contexto, avisarPedido(pedido, ajustes));
  return json(resumenPedido(pedido, ajustes), 201);
});
