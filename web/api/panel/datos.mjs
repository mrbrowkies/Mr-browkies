import { enviarNovedad, hayCorreo } from "../_lib/correo.mjs";
import { anotarNovedad, apartar, borrarCliente, buscarPedido, cambiarDia, cambiarPedido, cambiarStock, cerrarApartado, contarNovedad, crearPedido, estado, guardarAjustes, listarApartados, listarClientes, listarPedidos, ultimaNovedad } from "../_lib/db.mjs";
import { esFecha } from "../_lib/fechas.mjs";
import { exigirSesion, json, leer, ruta } from "../_lib/http.mjs";
import { hayMapa } from "../_lib/mapa.mjs";
import { anularPago, hayPago, revisarVencidos } from "../_lib/pago.mjs";
import { Aviso, validarAjustes, validarApartado, validarEnvio, validarNovedad, validarPedido, validarStock } from "../_lib/validar.mjs";

const todo = async () => ({
  ...(await estado()), pedidos: await listarPedidos(), apartados: await listarApartados(), clientes: await listarClientes(), novedad: await ultimaNovedad(),
  conexiones: { mapa: hayMapa(), correo: hayCorreo(), tarjeta: hayPago() },
});

const ACCIONES = {
  async crear(b) {
    const envio = b.pedido?.envio ?? null;
    await crearPedido(validarPedido(b.pedido, { manual: true, envio: envio === null ? null : validarEnvio(envio) }), { manual: true });
  },
  async pedido({ id, pagado, estado, envio }) {
    if (!Number.isInteger(id) || (pagado !== undefined && typeof pagado !== "boolean") ||
        (estado !== undefined && !["activo", "entregado", "cancelado"].includes(estado))) throw new Aviso("Cambio no válido.");
    if (envio !== undefined) validarEnvio(envio);
    if (estado === "cancelado") {
      /* Si alguien está pagando ahora, primero se cierra su cobro */
      const p = await buscarPedido("id", id);
      if (p?.vence && await anularPago(p) === "pagado") throw new Aviso("Ese pedido se acaba de pagar. Si lo cancelas, devuelve la plata en SumUp.", 409);
    }
    if (!await cambiarPedido(id, { pagado, estado, envio })) throw new Aviso("Ese pedido no existe.", 404);
  },
  async dia({ fecha, cupo }) {
    if (!esFecha(fecha) || !(cupo === null || (Number.isInteger(cupo) && cupo >= 0 && cupo <= 1000))) throw new Aviso("Revisa el máximo de ese día.");
    await cambiarDia(fecha, cupo);
  },
  async stock({ modo, cantidades }) {
    if (!["sumar", "contar"].includes(modo)) throw new Aviso("Acción no válida.");
    await cambiarStock(modo, validarStock(cantidades));
  },
  async apartar(b) { await apartar(validarApartado(b)); },
  async volver({ id, sobraron }) {
    if (!Number.isInteger(id)) throw new Aviso("Cambio no válido.");
    await cerrarApartado(id, sobraron === null ? null : validarStock(sobraron));
  },
  async borrar_cliente({ correo }) { await borrarCliente(String(correo)); },
  async novedad(b) {
    const n = validarNovedad(b);
    if (!hayCorreo()) throw new Aviso("Falta conectar el correo en el hosting (RESEND_API_KEY y CORREO_DESDE).", 503);
    const correos = await anotarNovedad(n), enviadas = correos.length ? await enviarNovedad(n, correos, (await estado()).ajustes.respuestas) : 0;
    await contarNovedad(n.clave, enviadas);
    if (!correos.length) throw new Aviso("Todavía nadie aceptó recibir novedades.");
    if (enviadas < correos.length) throw new Aviso(`Se envió a ${enviadas} de ${correos.length} personas. Revisa tu cuenta de Resend: puede que hayas llegado al límite del día.`, 502);
  },
  async ajustes({ cambios }) { await guardarAjustes(validarAjustes(cambios ?? {})); },
};

export const GET = ruta(async request => {
  exigirSesion(request);
  await revisarVencidos();
  return json(await todo());
});

export const POST = ruta(async request => {
  exigirSesion(request);
  const b = await leer(request);
  if (!Object.hasOwn(ACCIONES, b?.accion ?? "")) throw new Aviso("Acción no válida.");
  await ACCIONES[b.accion](b);
  return json(await todo());
});
