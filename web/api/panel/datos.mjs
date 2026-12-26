import { enviarNovedad, hayCorreo } from "../_lib/correo.mjs";
import { anotarNovedad, anotarTanda, apartar, borrarCliente, buscarPedido, cambiarDia, cambiarPedido, cambiarStock, cerrarApartado, crearPedido, estado, guardarAjustes, listarApartados, listarClientes, listarPedidos, soltarNovedad, ultimaNovedad } from "../_lib/db.mjs";
import { esFecha } from "../_lib/fechas.mjs";
import { despues, exigirSesion, json, leer, ruta } from "../_lib/http.mjs";
import { hayMapa } from "../_lib/mapa.mjs";
import { anularPago, hayPago, revisarVencidos } from "../_lib/pago.mjs";
import { Aviso, validarAjustes, validarApartado, validarClave, validarEnvio, validarNovedad, validarPedido, validarStock } from "../_lib/validar.mjs";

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
    if (envio !== undefined) {
      validarEnvio(envio);
      if ((await buscarPedido("id", id))?.vence) throw new Aviso("Están pagando ese pedido con tarjeta. Cuando termine, podrás sumar el envío.", 409);
    }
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
  async stock({ modo, cantidades, clave }) {
    if (!["sumar", "contar"].includes(modo)) throw new Aviso("Acción no válida.");
    await cambiarStock(modo, validarStock(cantidades), modo === "sumar" ? validarClave(clave) : undefined);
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
    const correos = await anotarNovedad(n), enviadas = correos.length ? await enviarNovedad(n, correos, (await estado()).ajustes.respuestas, grupo => anotarTanda(n.clave, grupo)) : 0;
    if (!enviadas) await soltarNovedad(n.clave);
    if (!correos.length) throw new Aviso("Todavía nadie aceptó recibir novedades.");
    if (enviadas < correos.length) throw new Aviso(`Se envió a ${enviadas} de ${correos.length} personas. Revisa tu cuenta de Resend: puede que hayas llegado al límite del día. Después podrás enviarla solo a los que faltan.`, 502);
  },
  async ajustes({ cambios }) { await guardarAjustes(validarAjustes(cambios ?? {})); },
};

export const GET = ruta(async (request, contexto) => {
  exigirSesion(request);
  despues(contexto, revisarVencidos());
  return json(await todo());
});

export const POST = ruta(async request => {
  exigirSesion(request);
  const b = await leer(request);
  if (!Object.hasOwn(ACCIONES, b?.accion ?? "")) throw new Aviso("Acción no válida.");
  await ACCIONES[b.accion](b);
  return json(await todo());
});
