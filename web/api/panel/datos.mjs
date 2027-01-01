import { enviarNovedad, hayCorreo } from "../_lib/correo.mjs";
import { cotizar } from "../_lib/cotizar.mjs";
import { borrarCupon, crearCupones, leerCupon, listarCupones, marcarCupon, anotarNovedad, anotarRespaldo, anotarTanda, apartar, borrarAntiguos, borrarCliente, borrarContacto, buscarPedido, cambiarDia, cambiarPedido, cambiarStock, cerrarApartado, corregirPedido, corregirVenta, correoConFallas, crearPedido, cuantosIntentos, datosDe, estado, excedido, guardarAjustes, guardarPunto, guardarRuta, inicioVentas, listarApartados, listarClientes, listarPedidos, listarRutas, listarVentas, paradas, resumirVentas, soltarNovedad, ultimaNovedad, ultimaRevision, ventasPorDia, respaldar, ultimoRespaldo } from "../_lib/db.mjs";
import { esFecha, local, periodo, sumarDias } from "../_lib/fechas.mjs";
import { despues, exigirSesion, json, leer, ruta } from "../_lib/http.mjs";
import { envioActivo, hayMapa, MAXIMO_DIARIO, MAXIMO_PARADAS, ordenar, ubicar } from "../_lib/mapa.mjs";
import { anularPago, hayPago, pagoDePrueba, revisarVencidos } from "../_lib/pago.mjs";
import { hayVentas, revisarVentas } from "../_lib/ventas.mjs";
import { Aviso, contactoLimpio, correoLimpio, validarAjustes, validarApartado, validarClave, validarCupones, validarDireccion, validarEnvio, validarNovedad, validarPedido, validarStock } from "../_lib/validar.mjs";

function contactoExigido(v) {
  const c = contactoLimpio(v);
  if (!c) throw new Aviso("Escribe su Instagram (@usuario) o su celular (9 1234 5678).");
  return c;
}

const todo = async () => ({
  ...(await estado()), pedidos: await listarPedidos(), rutas: await listarRutas(), apartados: await listarApartados(), clientes: await listarClientes(), novedad: await ultimaNovedad(), cupones: await listarCupones(),
  ventas: await listarVentas(), revision: hayVentas() ? await ultimaRevision("sumup") : null,
  respaldo: await ultimoRespaldo(),
  envioAgotado: hayMapa() && await cuantosIntentos("envio_dia") > MAXIMO_DIARIO,
  correoFalla: hayCorreo() && await correoConFallas(),
  conexiones: { mapa: hayMapa(), correo: hayCorreo(), tarjeta: hayPago(), prueba: pagoDePrueba(), ventas: hayVentas() },
});

const ACCIONES = {
  async crear(b) {
    const envio = b.pedido?.envio ?? null, cupon = b.pedido?.codigo ? await leerCupon(b.pedido.codigo, b.pedido.clave) : null;
    await crearPedido({ ...validarPedido(b.pedido, { manual: true, cupon, envio: envio === null ? null : validarEnvio(envio) }), sin_numero: b.pedido.sin_numero === true }, { manual: true });
  },
  /* El correo no se corrige: con él entra la persona a su ficha */
  async corregir({ id, pedido }) {
    if (!Number.isInteger(id)) throw new Aviso("Cambio no válido.");
    const envio = pedido?.envio ?? null;
    await corregirPedido(id, { ...validarPedido({ ...pedido, correo: "", clave: "correccion-panel" }, { manual: true, envio: envio === null ? null : validarEnvio(envio) }), sin_numero: pedido.sin_numero === true });
  },
  /* `confirmada`: revisaste la dirección que Google ubicó sin número */
  async pedido({ id, pagado, estado, envio, igual, confirmada }) {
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
    if (!await cambiarPedido(id, { pagado, estado, envio, igual: igual === true, confirmada: confirmada === true })) throw new Aviso("Ese pedido no existe.", 404);
  },
  async ruta({ fecha }) {
    if (!esFecha(fecha)) throw new Aviso("Día no válido.");
    const { ajustes } = await estado();
    if (!envioActivo(ajustes)) throw new Aviso("Para ordenar la ruta, escribe tu punto de partida en Más, Envío y ruta.", 409);
    const ps = await paradas(fecha), con = ps.filter(p => p.direccion);
    if (!con.length) throw new Aviso("Ese día no tiene entregas pendientes con dirección.", 409);
    if (con.length > MAXIMO_PARADAS) throw new Aviso(`Google ordena hasta ${MAXIMO_PARADAS} entregas y quedan ${con.length}. Marca algunas como entregadas e inténtalo de nuevo.`, 409);
    if (await excedido("ruta", "todos", 20, 1440)) throw new Aviso("Ya ordenaste la ruta muchas veces hoy. Inténtalo mañana.", 429);
    let r;
    try {
      await Promise.all(con.filter(p => !p.punto).map(async p => {
        p.punto = (await ubicar(p.direccion, p.comuna))?.latLng;
        if (p.punto) await guardarPunto(p.id, p.punto);
      }));
      const van = con.filter(p => p.punto);
      if (van.length) { r = await ordenar(ajustes.partida, van.map(p => p.punto)); r.orden = r.orden.map(i => van[i].id); }
    } catch (e) { console.error("Ruta:", e.message); throw new Aviso("Google Maps no pudo ordenar la ruta. Inténtalo en un momento.", 502); }
    if (!r) throw new Aviso("No encontramos ninguna de esas direcciones en el mapa. Revísalas antes de salir.", 409);
    await guardarRuta(fecha, { ...r, fuera: ps.filter(p => !r.orden.includes(p.id)).map(p => p.id) });
  },
  async dia({ fecha, cupo }) {
    if (!esFecha(fecha) || !(cupo === null || (Number.isInteger(cupo) && cupo >= 0 && cupo <= 1000))) throw new Aviso("Revisa el máximo de ese día.");
    await cambiarDia(fecha, cupo);
  },
  async stock({ modo, cantidades, clave }) {
    /* `restar` deshace una suma mal escrita */
    if (!["sumar", "restar", "contar"].includes(modo)) throw new Aviso("Acción no válida.");
    /* Antes de contar, se anota lo recién vendido: si no, se descontaría otra vez al llegar */
    if (modo === "contar" && !await revisarVentas({ ahora: true })) throw new Aviso("No pudimos revisar tus ventas de SumUp. Espera un momento y guarda el conteo de nuevo.", 503);
    await cambiarStock(modo, validarStock(cantidades), modo === "contar" ? undefined : validarClave(clave));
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
  async cupones(b) { await crearCupones(validarCupones(b, local(new Date()).fecha)); },
  async cupon_enviado({ codigo }) { await marcarCupon(String(codigo)); },
  async borrar_cupon({ codigo }) { await borrarCupon(String(codigo)); },
  async borrar_cliente({ correo }) { await borrarCliente(String(correo)); },
  async borrar_contacto({ contacto }) { await borrarContacto(contactoExigido(contacto)); },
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
  const hoy = local(new Date()).fecha, p = periodo(tipo, fecha, hoy);
  /* La evolución muestra 12 meses u 8 semanas, partiendo por la primera con ventas */
  const parte = periodo(tipo, sumarDias(periodo(tipo, hoy, hoy).desde, tipo === "mes" ? -320 : -49), hoy).desde;
  const [ahora, antes, inicio, dias] = await Promise.all([resumirVentas(p.desde, p.hasta), resumirVentas(p.antes.desde, p.antes.hasta), hayVentas() ? inicioVentas() : null, ventasPorDia(parte < p.desde ? parte : p.desde, hoy)]);
  const tramos = [];
  for (let d = parte; d <= hoy;) {
    const { desde, fin } = periodo(tipo, d, hoy), suyos = dias.filter(x => x.dia >= desde && x.dia <= fin);
    if (tramos.length || suyos.length) tramos.push({ desde, monto: suyos.reduce((a, x) => a + x.monto, 0), ventas: suyos.reduce((a, x) => a + x.ventas, 0) });
    d = sumarDias(fin, 1);
  }
  /* Solo se compara si el período anterior tiene las mismas fuentes */
  return { tipo, ...p, ...ahora, inicio, tramos, dias: dias.filter(x => x.dia >= p.desde && x.dia <= p.hasta), antes: antes.monto > 0 && !(inicio > p.antes.desde) ? antes.monto : null };
}

export const GET = ruta(async (request, contexto) => {
  await exigirSesion(request);
  const q = new URL(request.url).searchParams;
  if (q.has("respaldo")) { const r = await respaldar(); await anotarRespaldo(); return json(r); }
  if (q.has("planilla")) return json({ tablas: { pedidos: (await respaldar()).tablas.pedidos } });
  if (q.has("ficha")) return json(await datosDe({ correo: correoLimpio(q.get("ficha")) ?? "" }));
  if (q.has("contacto")) return json(await datosDe({ contacto: contactoExigido(q.get("contacto")) }));
  if (q.has("resumen")) return json(await resumen(q.get("resumen"), q.get("fecha")));
  despues(contexto, Promise.all([revisarVencidos(), revisarVentas(), borrarAntiguos().catch(e => console.error("Datos antiguos:", e.message))]));
  return json(await todo());
});

export const POST = ruta(async request => {
  await exigirSesion(request);
  const b = await leer(request);
  if (b?.accion === "medir") return json(await cotizar(validarDireccion(b), (await estado()).ajustes));
  if (!Object.hasOwn(ACCIONES, b?.accion ?? "")) throw new Aviso("Acción no válida.");
  await ACCIONES[b.accion](b);
  return json(await todo());
});
