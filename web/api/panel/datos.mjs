import { enviarNovedad, hayCorreo } from "../_lib/correo.mjs";
import { anotarNovedad, anotarTanda, apartar, borrarCliente, buscarPedido, cambiarDia, cambiarPedido, cambiarStock, cerrarApartado, corregirVenta, crearPedido, cuantosIntentos, estado, guardarAjustes, inicioVentas, listarApartados, listarClientes, listarPedidos, listarVentas, resumirVentas, soltarNovedad, ultimaNovedad, ultimaRevision, ventasPorMes } from "../_lib/db.mjs";
import { esFecha, local, periodo, sumarDias } from "../_lib/fechas.mjs";
import { despues, exigirSesion, json, leer, ruta } from "../_lib/http.mjs";
import { hayMapa, MAXIMO_DIARIO } from "../_lib/mapa.mjs";
import { anularPago, hayPago, revisarVencidos } from "../_lib/pago.mjs";
import { hayVentas, revisarVentas } from "../_lib/ventas.mjs";
import { Aviso, validarAjustes, validarApartado, validarClave, validarEnvio, validarNovedad, validarPedido, validarStock } from "../_lib/validar.mjs";

const todo = async () => ({
  ...(await estado()), pedidos: await listarPedidos(), apartados: await listarApartados(), clientes: await listarClientes(), novedad: await ultimaNovedad(),
  ventas: await listarVentas(), revision: hayVentas() ? await ultimaRevision("sumup") : null,
  envioAgotado: hayMapa() && await cuantosIntentos("envio_dia") > MAXIMO_DIARIO,
  conexiones: { mapa: hayMapa(), correo: hayCorreo(), tarjeta: hayPago(), ventas: hayVentas() },
});

const ACCIONES = {
  async crear(b) {
    const envio = b.pedido?.envio ?? null;
    await crearPedido(validarPedido(b.pedido, { manual: true, envio: envio === null ? null : validarEnvio(envio) }), { manual: true });
  },
  async pedido({ id, pagado, estado, envio, igual }) {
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
    if (!await cambiarPedido(id, { pagado, estado, envio, igual: igual === true })) throw new Aviso("Ese pedido no existe.", 404);
  },
  async dia({ fecha, cupo }) {
    if (!esFecha(fecha) || !(cupo === null || (Number.isInteger(cupo) && cupo >= 0 && cupo <= 1000))) throw new Aviso("Revisa el máximo de ese día.");
    await cambiarDia(fecha, cupo);
  },
  async stock({ modo, cantidades, clave }) {
    if (!["sumar", "contar"].includes(modo)) throw new Aviso("Acción no válida.");
    /* Antes de contar, se anota lo recién vendido: si no, se descontaría otra vez al llegar */
    if (modo === "contar" && !await revisarVentas({ ahora: true })) throw new Aviso("No pudimos revisar tus ventas de SumUp. Espera un momento y guarda el conteo de nuevo.", 503);
    await cambiarStock(modo, validarStock(cantidades), modo === "sumar" ? validarClave(clave) : undefined);
  },
  async apartar(b) { await apartar(validarApartado(b)); },
  async volver({ id, sobraron }) {
    if (!Number.isInteger(id)) throw new Aviso("Cambio no válido.");
    await cerrarApartado(id, sobraron === null ? null : validarStock(sobraron));
  },
  async ventas() { if (!await revisarVentas({ ahora: true })) throw new Aviso("SumUp no respondió. Inténtalo en un momento.", 502); },
  async venta({ id, items, ignorada }) {
    if (typeof id !== "string" || typeof ignorada !== "boolean") throw new Aviso("Cambio no válido.");
    const sabores = items === undefined ? null : Object.fromEntries(Object.entries(validarStock(items)).filter(([, q]) => q));
    if (sabores && !Object.keys(sabores).length) throw new Aviso("Escribe cuántas eran. Si no eran galletas, toca “No descontar”.");
    await corregirVenta(id, { items: sabores, ignorada });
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

async function resumen(tipo, fecha) {
  if (!["semana", "mes"].includes(tipo) || !esFecha(fecha)) throw new Aviso("Período no válido.");
  const hoy = local(new Date()).fecha, p = periodo(tipo, fecha, hoy), [ahora, antes, inicio, meses] = await Promise.all([resumirVentas(p.desde, p.hasta), resumirVentas(p.antes.desde, p.antes.hasta), hayVentas() ? inicioVentas() : null,
    tipo === "mes" ? ventasPorMes(sumarDias(hoy.slice(0, 8) + "01", -340).slice(0, 8) + "01", hoy) : []]);
  /* Solo se compara si el período anterior tiene las mismas fuentes */
  return { tipo, ...p, ...ahora, inicio, meses, antes: antes.monto > 0 && !(inicio > p.antes.desde) ? antes.monto : null };
}

export const GET = ruta(async (request, contexto) => {
  exigirSesion(request);
  const q = new URL(request.url).searchParams;
  if (q.has("resumen")) return json(await resumen(q.get("resumen"), q.get("fecha")));
  despues(contexto, Promise.all([revisarVencidos(), revisarVentas()]));
  return json(await todo());
});

export const POST = ruta(async request => {
  exigirSesion(request);
  const b = await leer(request);
  if (!Object.hasOwn(ACCIONES, b?.accion ?? "")) throw new Aviso("Acción no válida.");
  await ACCIONES[b.accion](b);
  return json(await todo());
});
