/* DATABASE_URL debe apuntar a una base de prueba: se vacía en cada prueba.
   DATABASE_URL=... node --test pruebas/pedidos.test.mjs */
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import pg from "../web/node_modules/pg/lib/index.js";

if (!/prueba/.test(process.env.DATABASE_URL ?? "")) throw new Error("Usa una base cuyo nombre incluya 'prueba'.");
Object.assign(process.env, { PANEL_CLAVE: "clave-de-prueba-123", GOOGLE_MAPS_KEY: "prueba", SUMUP_API_KEY: "prueba", SUMUP_COMERCIO: "MPRUEBA", RESEND_API_KEY: "prueba", CORREO_DESDE: "Mr. Browkies <hola@example.com>" });
const { default: TIENDA } = await import("../web/datos.js");
const { calendario, local, periodo, sumarDias } = await import("../web/api/_lib/fechas.mjs");
const { contactoLimpio } = await import("../web/api/_lib/validar.mjs");
const db = await import("../web/api/_lib/db.mjs");
const { GET: disponibilidad } = await import("../web/api/disponibilidad.mjs");
const { POST: pedir } = await import("../web/api/pedidos.mjs");
const codigo = await import("../web/api/codigo.mjs");
const { POST: entrar, DELETE: salir } = await import("../web/api/panel/entrar.mjs");
const { red } = await import("../web/api/_lib/http.mjs");
const panel = await import("../web/api/panel/datos.mjs");
const { POST: envio } = await import("../web/api/envio.mjs");
const cuenta = await import("../web/api/cuenta.mjs");
const baja = await import("../web/api/baja.mjs");
const alta = await import("../web/api/alta.mjs");
const pago = await import("../web/api/pago.mjs");

/* Google Maps y Resend de mentira: ninguna prueba sale a internet */
const sumup = { cobros: {}, ventas: [], falla: false }, resend = { tope: Infinity };
const google = { metros: 8200, comuna: "La Serena", tipos: ["street_address"], falla: false }, correos = [];
const buzon = async (n = 1) => { for (let i = 0; i < 100 && correos.length < n; i++) await new Promise(ok => setTimeout(ok, 10)); return correos; };
globalThis.fetch = async (url, o) => {
  const u = new URL(url), r = x => new Response(JSON.stringify(x));
  if (u.host === "api.resend.com") { if (correos.length >= resend.tope) return new Response("", { status: 429 }); correos.push(...[JSON.parse(o.body)].flat()); return r({}); }
  if (u.host === "api.sumup.com") {
    if (sumup.falla) return new Response("", { status: 500 });
    if (u.pathname.endsWith("/sales")) { const i = Number(u.searchParams.get("pagination_token") ?? 0), n = Number(u.searchParams.get("pagination_limit")); sumup.pedidas = (sumup.pedidas ?? 0) + 1; return r({ items: sumup.ventas.slice(i, i + n), ...(i + n < sumup.ventas.length && { pagination_token: String(i + n) }) }); }
    const id = u.pathname.split("/")[3];
    if (o.method === "GET" && !id) return r(Object.values(sumup.cobros).filter(c => c.checkout_reference === u.searchParams.get("checkout_reference")));
    if (o.method === "POST") { const b = JSON.parse(o.body); if (sumup.cobros[`cobro-${b.checkout_reference}`]) return new Response("", { status: 409 }); const c = { ...b, id: `cobro-${b.checkout_reference}`, status: "PENDING", hosted_checkout_url: "https://checkout.sumup.com/pay/x" }; sumup.cobros[c.id] = c; return r(c); }
    if (o.method === "DELETE") { if (sumup.cobros[id].status !== "PENDING") return new Response("", { status: 409 }); sumup.cobros[id].status = "EXPIRED"; }
    return r(sumup.cobros[id]);
  }
  if (google.falla) return new Response("", { status: 500 });
  if (u.host === "maps.googleapis.com") google.consultas = (google.consultas ?? 0) + 1;
  if (u.host === "maps.googleapis.com" && google.segun) return r({ status: "OK", results: [google.segun(u.searchParams.get("address"))].filter(Boolean) });
  if (u.host === "maps.googleapis.com") return r(google.tipos ? { status: "OK", results: [{ types: google.tipos, formatted_address: "Calle 1, La Serena, Chile", address_components: [{ long_name: google.comuna, types: ["locality", "political"] }, { long_name: "Coquimbo", types: ["administrative_area_level_1", "political"] }, ...(google.numero ? [{ long_name: google.numero, types: ["street_number"] }] : [])], geometry: { location: { lat: -29.9, lng: -71.2 } } }] } : { status: "ZERO_RESULTS", results: [] });
  if (u.host === "routes.googleapis.com" && /optimizeWaypointOrder/.test(o.body)) { const b = google.ruta = JSON.parse(o.body); return r({ routes: [{ distanceMeters: 18400, duration: "2700s", optimizedIntermediateWaypointIndex: b.intermediates.length > 1 ? b.intermediates.map((_, i) => i).reverse() : [-1] }] }); }
  if (u.host === "routes.googleapis.com") return r({ routes: [{ distanceMeters: google.metros }] });
  throw new Error("Salida inesperada: " + u.host);
};

const sql = new pg.Client({ connectionString: process.env.DATABASE_URL });
await sql.connect();
beforeEach(async () => { await db.estado(); await sql.query("truncate rutas, apartados, pedidos, dias, ajustes, intentos, stock, clientes, codigos, cupones, novedades, stock_sumas, ventas, revisiones"); await db.cambiarStock("sumar", { clasica: 500, oreo: 500, "red-velvet": 500, "bon-o-bon": 500 }); await db.guardarAjustes({ cupo_dia: 24, dias_reparto: [0, 1, 2, 3, 4, 5, 6], partida: "Cocina secreta 1, Coquimbo" }); Object.assign(google, { metros: 8200, comuna: "La Serena", tipos: ["street_address"], numero: "", falla: false }); correos.length = 0; resend.tope = Infinity; Object.assign(sumup, { cobros: {}, ventas: [], pedidas: 0, falla: false }); });
after(async () => { await sql.end(); await db.cerrar(); });

const req = (b, h = {}) => new Request("http://x/api", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) });
const pasado = sumarDias(local(new Date()).fecha, 2);
let k = 0;
const pedido = (x = {}) => ({ clave: `prueba-${Date.now()}-${k++}`.padEnd(20, "0"), items: { clasica: 4 }, total: 12800, nombre: "Ana", correo: "ana@example.com", contacto: "9 1234 5678", comuna: "La Serena", direccion: "Calle 1", pago: "Transferencia", fecha: pasado, ...x });
const enviar = async (x, ip = "1.1.1.1") => { const r = await pedir(req(pedido(x), { "x-real-ip": ip })); return { s: r.status, ...(await r.json()) }; };
/* Abre el enlace que llega en el último correo del pedido y confirma que quiere novedades */
const enlaceAlta = () => correos.findLast(c => /\/api\/alta/.test(c.text))?.text.match(/https:\S+\/api\/alta\S+/)[0];
const confirmar = async () => { for (let i = 0; i < 100 && !enlaceAlta(); i++) await new Promise(ok => setTimeout(ok, 10)); return (await alta.POST(new Request(enlaceAlta(), { method: "POST" }))).status; };
/* Otra persona cada vez: la misma puede tener solo 2 pedidos sin pagar */
let persona = 0;
const alguien = (x = {}) => ({ correo: `persona${++persona}@example.com`, contacto: "@persona" + persona, ...x });
const sesion = async () => (await entrar(req({ clave: "clave-de-prueba-123" }))).headers.get("set-cookie").split(";")[0];
const accion = async (b, cookie) => { const r = await panel.POST(req(b, cookie ? { cookie } : {})); return { s: r.status, ...(await r.json()) }; };
const venta = async () => (await (await disponibilidad(new Request("http://x"))).json()).stock;
const libre = async () => (await (await disponibilidad(new Request("http://x"))).json()).dias.find(d => d.fecha === pasado)?.libre;

test("se pide hasta la medianoche de Chile para el día siguiente", () => {
  const primero = ahora => calendario({ ajustes: { cupo_dia: 10, dias_reparto: [0, 1, 2, 3, 4, 5, 6] }, cupos: {}, ocupadas: {}, ahora: new Date(ahora) }).find(d => d.abierto).fecha;
  /* verano (UTC-3) e invierno (UTC-4) */
  assert.equal(primero("2026-12-24T02:59:00Z"), "2026-12-24");
  assert.equal(primero("2026-12-24T03:00:00Z"), "2026-12-25");
  assert.equal(primero("2026-07-02T03:59:00Z"), "2026-07-02");
  assert.equal(primero("2026-07-02T04:00:00Z"), "2026-07-03");
});

test("solo ofrece viernes, sábado y domingo, y los días especiales", async () => {
  assert.equal(TIENDA.nombrarDias(TIENDA.REPARTO), "viernes, sábado y domingo");
  assert.equal(TIENDA.nombrarDias([0, 1, 2, 3, 4, 5, 6]), "todos los días");
  const dias = cupos => calendario({ ajustes: { cupo_dia: 10, dias_reparto: TIENDA.REPARTO }, cupos, ocupadas: {}, ahora: new Date("2026-12-23T15:00:00Z") }).filter(d => d.abierto).map(d => d.fecha.slice(5));
  assert.deepEqual(dias({}), ["12-25", "12-26", "12-27", "01-01", "01-02", "01-03"]);
  assert.deepEqual(dias({ "2026-12-31": 8 }), ["12-25", "12-26", "12-27", "12-31", "01-01", "01-02", "01-03"]);
  const otro = new Date(`${pasado}T12:00:00Z`).getUTCDay();
  const c = await sesion();
  await accion({ accion: "ajustes", cambios: { dias_reparto: [(otro + 1) % 7] } }, c);
  const r = await enviar(); assert.equal(r.s, 409); assert.match(r.error, /no repartimos/);
  await accion({ accion: "dia", fecha: pasado, cupo: 4 }, c);
  assert.equal((await enviar()).s, 201);
  assert.equal((await accion({ accion: "ajustes", cambios: { dias_reparto: [] } }, c)).s, 400);
});

test("reconoce celulares y usuarios de Instagram", () => {
  assert.equal(contactoLimpio("+56 9 1234 5678"), "+56912345678");
  assert.equal(contactoLimpio("912345678"), "+56912345678");
  assert.equal(contactoLimpio("@Ana.Perez"), "@ana.perez");
  for (const malo of ["12345", "", "ana perez", "<b>x</b>"]) assert.equal(contactoLimpio(malo), null);
});

test("un pedido descuenta cupo y recibe código", async () => {
  assert.equal(await libre(), 24);
  const r = await enviar();
  assert.equal(r.s, 201); assert.match(r.codigo, /^MB-\w{5}$/); assert.equal(r.total, 12800);
  assert.equal(await libre(), 20);
});

test("30 personas a la vez no pasan el cupo", async () => {
  const rs = await Promise.all(Array.from({ length: 30 }, (_, i) => enviar(alguien(), "2.2.2." + i)));
  assert.equal(rs.filter(r => r.s === 201).length, 6);
  assert.equal(rs.filter(r => r.s === 409).length, 24);
  assert.equal(await libre(), 0);
});

test("nunca se vende más stock del que hay, aunque pidan 30 a la vez", async () => {
  await db.guardarAjustes({ cupo_dia: 1000 });
  await db.cambiarStock("contar", { clasica: 10 });
  const rs = await Promise.all(Array.from({ length: 30 }, (_, i) => enviar(alguien(), "3.3.3." + i)));
  assert.equal(rs.filter(r => r.s === 201).length, 2);
  assert.equal((await venta()).clasica, 2);
  assert.match(rs.find(r => r.s === 409).error, /De Clásica quedan 2/);
});

test("stock: sumar, contar, entregar y cancelar", async () => {
  const c = await sesion(), st = async b => (await accion(b, c)).stock.clasica;
  assert.deepEqual(await st({ accion: "stock", modo: "contar", cantidades: { clasica: 20 } }), { listas: 20, reservadas: 0, apartadas: 0, disponible: 20 });
  await enviar(); await enviar();
  const { pedidos } = await accion({ accion: "stock", modo: "sumar", clave: "sumar-prueba-00001", cantidades: { clasica: 6 } }, c);
  assert.deepEqual(await st({ accion: "pedido", id: pedidos[0].id, estado: "entregado" }), { listas: 22, reservadas: 4, apartadas: 0, disponible: 18 });
  assert.deepEqual(await st({ accion: "pedido", id: pedidos[1].id, estado: "cancelado" }), { listas: 22, reservadas: 0, apartadas: 0, disponible: 22 });
  assert.deepEqual(await st({ accion: "pedido", id: pedidos[0].id, estado: "activo" }), { listas: 26, reservadas: 4, apartadas: 0, disponible: 22 });
  /* contar a mano corrige lo que hay, sin perder las reservas */
  assert.deepEqual(await st({ accion: "stock", modo: "contar", cantidades: { clasica: 15 } }), { listas: 15, reservadas: 4, apartadas: 0, disponible: 11 });
  assert.equal((await venta()).clasica, 11);
  /* un pedido anotado a mano puede pasar el stock: muestra cuántas faltan */
  assert.equal((await st({ accion: "crear", pedido: pedido({ items: { clasica: 14 } }) })).disponible, -3);
  assert.equal((await venta()).clasica, 0);
  for (const mal of [{}, { clasica: -1 }, { clasica: 1.5 }, { otra: 3 }]) assert.equal((await accion({ accion: "stock", modo: "sumar", cantidades: mal }, c)).s, 400);
});

test("reintentar el mismo pedido no lo duplica", async () => {
  const p = pedido();
  const rs = await Promise.all([1, 2, 3].map(() => pedir(req(p)).then(r => r.json())));
  assert.equal(new Set(rs.map(r => r.codigo)).size, 1);
  assert.equal(await libre(), 20);
});

test("el servidor revisa mínimo, precio, sabores, día y datos", async () => {
  assert.equal((await enviar({ items: { clasica: 3 }, total: 9600 })).s, 400);
  assert.equal((await enviar({ total: 100 })).s, 409);
  assert.equal((await enviar({ items: { clasica: 6 }, total: 17280 })).total, 17280);
  assert.equal((await enviar({ items: { clasica: 4.5 } })).s, 400);
  assert.equal((await enviar({ items: { clasica: 8, oreo: -4 } })).s, 400);
  assert.equal((await enviar({ fecha: sumarDias(pasado, -2) })).s, 409);
  assert.equal((await enviar({ fecha: sumarDias(pasado, -1) })).s, 201);
  assert.equal((await enviar({ fecha: sumarDias(pasado, 60) })).s, 409);
  assert.equal((await enviar({ fecha: "2026-02-31" })).s, 400);
  assert.equal((await enviar({ contacto: "" })).s, 400);
  await db.guardarAjustes({ pausados: ["clasica"] });
  const r = await enviar(); assert.equal(r.s, 409); assert.match(r.error, /Clásica/);
});

test("el panel exige la clave", async () => {
  assert.equal((await entrar(req({ clave: "otra" }))).status, 401);
  assert.equal((await panel.GET(new Request("http://x"))).status, 401);
  assert.equal((await accion({ accion: "ajustes", cambios: { cupo_dia: 99 } })).s, 401);
  const falsa = `mrb_panel=${Date.now() + 1e9}.${"0".repeat(64)}`;
  assert.equal((await accion({ accion: "ajustes", cambios: {} }, falsa)).s, 401);
  for (let i = 0; i < 10; i++) await entrar(req({ clave: "x" }));
  assert.equal((await entrar(req({ clave: "clave-de-prueba-123" }))).status, 429);
});

test("panel: cancelar libera cupo, cerrar un día lo bloquea y se anotan pedidos de Instagram", async () => {
  const c = await sesion();
  await enviar();
  let r = await accion({ accion: "ajustes", cambios: { cupo_dia: 10, transferencia: "Banco X" } }, c);
  assert.equal(r.s, 200); assert.equal(await libre(), 6);
  assert.equal((await enviar()).transferencia, "Banco X");
  r = await accion({ accion: "pedido", id: r.pedidos[0].id, estado: "cancelado" }, c);
  assert.equal(await libre(), 6);
  await accion({ accion: "crear", pedido: pedido({ items: { oreo: 2 }, contacto: "", direccion: "" }) }, c);
  assert.equal(await libre(), 4);
  await accion({ accion: "dia", fecha: pasado, cupo: 0 }, c);
  assert.equal(await libre(), 0); assert.equal((await enviar()).s, 409);
  await accion({ accion: "dia", fecha: pasado, cupo: null }, c);
  assert.equal(await libre(), 4);
  assert.equal((await accion({ accion: "constructor" }, c)).s, 400);
});

test("el plazo para transferir corre solo cuando se puede pagar y nunca pasa de las 08:00 de la entrega", async () => {
  const c = await sesion(), ajustar = cambios => accion({ accion: "ajustes", cambios }, c), leer = async () => (await sql.query("select *, extract(epoch from plazo - creado) / 3600 as horas from pedidos order by id desc limit 1")).rows[0];
  let r = await enviar(); assert.equal(r.hasta, ""); assert.equal((await leer()).plazo, null, "sin datos para transferir");
  for (const mal of [0, 13, 2.5, "3"]) assert.equal((await ajustar({ plazo: mal })).s, 400);
  await ajustar({ transferencia: "Banco X" });
  assert.equal((await enviar()).hasta, "", "falta calcular el envío");
  await ajustar({ partida: "" }); correos.length = 0;
  r = await enviar(alguien()); assert.match(r.hasta, /^las? \d\d:\d\d del [a-zé]+ \d+$/); assert.equal(Number((await leer()).plazo), Number((await sql.query(`select ${db.limite("3", "fecha", "creado")} as l from pedidos order by id desc limit 1`)).rows[0].l));
  assert.ok((await buzon())[0].text.includes(`Tienes hasta ${r.hasta} para transferir`));
  /* A mano no corre */
  await accion({ accion: "crear", pedido: pedido() }, c); assert.equal((await leer()).plazo, null);
  /* No se cancela solo, y al reactivar parte de nuevo */
  await enviar(alguien()); const { id } = await leer();
  await sql.query("update pedidos set plazo = now() - interval '1 day' where id = $1", [id]);
  r = await accion({ accion: "ajustes", cambios: { plazo: 1 } }, c); assert.equal(r.pedidos.find(p => p.id === id).estado, "activo");
  await accion({ accion: "pedido", id, estado: "cancelado" }, c); await accion({ accion: "pedido", id, estado: "activo" }, c);
  assert.ok((await leer()).plazo > new Date());
  /* El tope: con la entrega ya encima, manda la hora de hornear */
  const { rows: [t] } = await sql.query("select least(now() + interval '99 hours', ($1::date + time '08:00') at time zone 'America/Santiago') as tope", [pasado]);
  assert.equal(new Date(t.tope).toLocaleTimeString("en-GB", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit" }), "08:00");
});

test("el respaldo recupera todo en una base vacía y nunca pisa datos", async () => {
  const c = await sesion(), bajar = async cookie => { const r = await panel.GET(new Request("http://x/api/panel/datos?respaldo=1", { headers: cookie ? { cookie } : {} })); return { s: r.status, r: await r.json() }; };
  assert.equal((await bajar()).s, 401);
  await enviar(); await enviar({ nombre: 'Ñuñez "Lalo"; =1+1', referencia: "depto 2" }); await accion({ accion: "dia", fecha: pasado, cupo: 50 }, c);
  const { r } = await bajar(c), antes = await db.estado();
  assert.ok(r.tablas.pedidos.length === 2 && !JSON.stringify(r).includes("firma") && !r.tablas.secretos && !r.tablas.codigos);
  /* Todas las tablas están en el respaldo o se dejaron afuera a propósito */
  const { rows } = await sql.query("select table_name as t from information_schema.tables where table_schema = 'public'");
  assert.deepEqual(rows.map(x => x.t).filter(t => !r.tablas[t]).sort(), ["codigos", "intentos", "secretos"]);
  await assert.rejects(db.restaurar(r), /ya tiene pedidos/);
  const foto = async () => (await sql.query("select (select jsonb_agg(to_jsonb(p) order by id) from pedidos p) as p, (select jsonb_agg(to_jsonb(x)) from clientes x) as c")).rows[0], f = await foto();
  await sql.query("truncate rutas, apartados, pedidos, dias, ajustes, stock, clientes, cupones, novedades, stock_sumas, ventas, revisiones");
  await assert.rejects(db.restaurar({ tablas: {} }), /no es un respaldo/);
  delete r.tablas.pedidos[0].referencia; delete r.tablas.pedidos[1].plazo; delete r.tablas.cupones; /* uno de antes de los códigos */
  await db.restaurar(JSON.parse(JSON.stringify(r)));
  assert.deepEqual((await foto()).c, f.c); assert.deepEqual((await db.estado()).stock, antes.stock); assert.deepEqual((await db.estado()).cupos, antes.cupos);
  /* Los números siguen donde iban */
  assert.equal((await enviar(alguien())).s, 201); assert.ok((await sql.query("select max(id) as m from pedidos")).rows[0].m > f.p[1].id);
  assert.ok((await (await panel.GET(new Request("http://x/api/panel/datos", { headers: { cookie: c } }))).json()).respaldo === null, "la fecha del respaldo se anota después de armarlo");
});

test("se entregan y se borran los datos de quien lo pide, con o sin ficha", async () => {
  const c = await sesion(), ver = async (q, cookie = c) => { const r = await panel.GET(new Request("http://x/api/panel/datos?" + q, { headers: { cookie } })); return { s: r.status, ...await r.json() }; };
  assert.equal((await ver("ficha=ana@example.com", "")).s, 401); assert.equal((await ver("contacto=@ana_mano", "")).s, 401);
  await enviar(); await accion({ accion: "crear", pedido: pedido({ correo: "", contacto: "@ana_mano", nombre: "Ana M" }) }, c); await accion({ accion: "crear", pedido: pedido({ correo: "", contacto: "" }) }, c);
  let r = await ver("ficha=ANA@example.com"); assert.equal(r.ficha.correo, "ana@example.com"); assert.equal(r.pedidos.length, 1);
  /* Nada vacío ni mal escrito puede traer los pedidos de otros */
  for (const q of ["ficha=", "ficha=x"]) { r = await ver(q); assert.equal(r.ficha, null); assert.equal(r.pedidos.length, 0); }
  assert.equal((await ver("contacto=")).s, 400); assert.equal((await accion({ accion: "borrar_contacto", contacto: "" }, c)).s, 400);
  r = await ver("contacto=" + encodeURIComponent("@ana_mano")); assert.equal(r.pedidos.length, 1); assert.equal(r.pedidos[0].nombre, "Ana M");
  const borrar = () => accion({ accion: "borrar_contacto", contacto: "@ana_mano" }, c);
  assert.equal((await borrar()).s, 409, "tiene uno pendiente");
  const { id } = (await sql.query("select id from pedidos where contacto = '@ana_mano'")).rows[0];
  await db.guardarPunto(id, { latitude: 1, longitude: 1 }); await accion({ accion: "pedido", id, estado: "entregado", pagado: true }, c);
  assert.equal((await sql.query("select punto from pedidos where id = $1", [id])).rows[0].punto, null, "la ubicación se borra al entregar");
  assert.equal((await borrar()).s, 200);
  const { rows } = await sql.query("select nombre, contacto, direccion, total from pedidos order by id");
  assert.deepEqual(rows.map(x => x.nombre), ["Ana", "Cliente borrado", "Ana"]); assert.equal(rows[1].direccion, ""); assert.equal(rows[1].total, 12800);
  assert.equal((await borrar()).s, 404);
  /* Quien tiene ficha se borra desde su ficha: por contacto no se tocan sus pedidos */
  assert.equal((await accion({ accion: "borrar_contacto", contacto: "9 1234 5678" }, c)).s, 404);
});

test("a los 2 años sin pedir se borran los datos, pero no las ventas ni a quien sigue pidiendo", async () => {
  const c = await sesion(), mano = x => accion({ accion: "crear", pedido: pedido({ correo: "", ...x }) }, c);
  for (const correo of ["vieja@example.com", "vuelve@example.com", "debe@example.com", "limite@example.com"]) await enviar({ correo, contacto: "@" + correo.split("@")[0], promos: true });
  await enviar({ correo: "vuelve@example.com", contacto: "@vuelve" });
  await mano({ contacto: "@mano_vieja" }); await mano({ contacto: "@mano_vuelve" }); await mano({ contacto: "@mano_vuelve" }); await mano({ contacto: "" }); await mano({ contacto: "" });
  const ids = (await sql.query("select id from pedidos order by id")).rows.map(x => x.id), hoy = local(new Date()).fecha;
  await sql.query("update pedidos set estado = 'entregado', fecha = $1::date - interval '2 years' - interval '1 day'", [hoy]);
  await sql.query("update clientes set creado = now() - interval '3 years'");
  await sql.query("update pedidos set fecha = $1 where id = any($2)", [hoy, [ids[4], ids[7], ids[9]]]);
  await sql.query("update pedidos set estado = 'activo' where id = $1", [ids[2]]);
  await sql.query("update pedidos set fecha = $1::date - interval '2 years' where id = $2", [hoy, ids[3]]);
  const total = async () => (await sql.query("select sum(total)::int as t from pedidos")).rows[0].t, antes = await total();
  await sql.query("delete from revisiones where clave = 'antiguos'");
  assert.equal(await db.borrarAntiguos(), 4);
  const borrados = (await sql.query("select id, contacto, correo, direccion from pedidos where nombre = 'Cliente borrado' order by id")).rows;
  assert.deepEqual(borrados.map(x => x.id), [ids[0], ids[5], ids[8]]); assert.ok(borrados.every(x => !x.contacto && !x.correo && !x.direccion));
  assert.deepEqual((await sql.query("select correo from clientes order by correo")).rows.map(x => x.correo), ["debe@example.com", "limite@example.com", "vuelve@example.com"]);
  assert.equal(await total(), antes);
  /* Una vez al día */
  await sql.query("update pedidos set fecha = $1::date - interval '3 years' where id = $2", [hoy, ids[3]]);
  assert.equal(await db.borrarAntiguos(), 0); assert.equal(await db.borrarAntiguos(new Date(Date.now() + 25 * 36e5)), 2);
});

test("los datos legales se validan y salen en los términos", async () => {
  const c = await sesion(), poner = v => accion({ accion: "ajustes", cambios: { vendedor: v } }, c);
  assert.equal((await poner({ razon: "Prueba SpA", rut: "12.345.678-9" })).s, 400);
  assert.equal((await poner({ razon: " Prueba  SpA ", rut: "123456785", domicilio: "Calle 1, Coquimbo" })).s, 200);
  const { vendedor } = await (await disponibilidad(new Request("http://x"))).json();
  assert.deepEqual(vendedor, { razon: "Prueba SpA", rut: "12.345.678-5", domicilio: "Calle 1, Coquimbo", representante: "" });
  correos.length = 0; await enviar();
  const [m] = await buzon(); assert.ok(m.text.includes("RUT: 12.345.678-5") && !m.text.includes("Representante"));
});

/* ---- envío por distancia ---- */
const cotizar = async (x = {}) => (await envio(req({ direccion: "Calle 1", comuna: "La Serena", ...x }))).json();

test("cada distancia cae en su tramo y el descuento no toca el envío", () => {
  const precio = km => TIENDA.tramo(km, TIENDA.TRAMOS)?.precio;
  assert.deepEqual([0, 5, 5.01, 8, 10, 10.1, 13, 16, 16.1, 20, 20.01].map(precio), [1500, 1500, 2000, 2000, 2500, 3000, 3000, 3500, 4500, 4500, undefined]);
  const c = TIENDA.calcular({ clasica: 6 }, 3000);
  assert.deepEqual([c.sub, c.desc, c.total], [19200, 1920, 20280]);
});

test("calcula el envío sin revelar los km ni el punto de partida", async () => {
  const r = await cotizar();
  assert.equal(r.estado, "ok"); assert.equal(r.precio, 2500); assert.equal(r.hasta, 10);
  const d = await (await disponibilidad(new Request("http://x"))).json();
  assert.equal(d.tramos.length, 6);
  /* La firma es al azar y puede traer "8.2" por casualidad */
  assert.doesNotMatch(JSON.stringify([{ ...r, cotizacion: r.cotizacion.split(".")[0] }, d]), /8\.2|8200|secreta/);
  google.metros = 25000; assert.deepEqual(await cotizar(), { estado: "fuera", maximo: 20 });
  google.metros = 8200; google.comuna = "Ovalle"; assert.equal((await cotizar()).estado, "no_ubicada");
  google.comuna = "La Serena"; google.tipos = ["locality", "political"]; assert.equal((await cotizar()).estado, "no_ubicada");
  google.tipos = null; assert.equal((await cotizar()).estado, "no_ubicada");
  google.falla = true; assert.equal((await cotizar()).estado, "sin_mapa");
  await db.guardarAjustes({ partida: "" });
  assert.equal((await cotizar()).estado, "sin_mapa");
  assert.equal((await (await disponibilidad(new Request("http://x"))).json()).tramos, null);
});

test("avisa si Google encuentra la calle, pero no el número", async () => {
  const con = async (tipos, numero, direccion) => { google.tipos = tipos; google.numero = numero; return (await cotizar({ direccion })).sin_numero === true; };
  assert.equal(await con(["route"], "", "Los Pinos 99999"), true);
  assert.equal(await con(["street_address"], "1200", "Los Pinos 1250"), true, "se fue al número de al lado");
  for (const d of ["Los Pinos 1250", "Los Pinos N° 1.250", "Los Pinos 01250, depto 3", "Pasaje 4, casa 1250-B"]) assert.equal(await con(["street_address"], "1250", d), false, d);
  assert.equal(await con(["premise"], "", "Condominio Los Pinos"), false);
  google.tipos = ["route"]; google.numero = "";
  const c = await sesion(), q = await cotizar(), ver = async () => (await accion({ accion: "ajustes", cambios: {} }, c)).pedidos;
  assert.equal(q.estado, "ok"); assert.equal(q.precio, 2500);
  /* La marca va firmada: no se puede quitar ni agregar */
  assert.equal((await enviar({ cotizacion: q.cotizacion.replace(/\.s$/, ""), total: 15300 })).s, 409);
  const { codigo } = await enviar({ cotizacion: q.cotizacion, total: 15300 }), p = (await ver()).find(x => x.codigo === codigo);
  assert.equal(p.sin_numero, true);
  const r = (await accion({ accion: "pedido", id: p.id, confirmada: true }, c)).pedidos.find(x => x.id === p.id);
  assert.deepEqual([r.sin_numero, r.estado, r.pagado, r.total, r.plazo], [false, "activo", false, 15300, p.plazo]);
  google.tipos = ["street_address"];
  const limpia = await cotizar(); assert.equal((await enviar({ cotizacion: limpia.cotizacion + ".s", total: 15300 })).s, 409);
  /* Al corregir la dirección vale lo que diga la nueva; si no cambia, queda como estaba */
  const pd = { items: { clasica: 4 }, fecha: p.fecha, nombre: "Ana", contacto: "@ana", comuna: "La Serena", pago: "Transferencia", envio: 2500 };
  const corregir = async x => (await accion({ accion: "corregir", id: p.id, pedido: { ...pd, ...x } }, c)).pedidos.find(y => y.id === p.id).sin_numero;
  assert.equal(await corregir({ direccion: "Los Pinos 9", sin_numero: true }), true);
  assert.equal(await corregir({ direccion: "Los Pinos 9" }), true);
  assert.equal(await corregir({ direccion: "Los Pinos 1250" }), false);
});

test("el total incluye el envío y nadie puede cambiarlo", async () => {
  const { cotizacion } = await cotizar();
  const r = await enviar({ cotizacion, total: 15300 });
  assert.equal(r.s, 201); assert.equal(r.total, 15300); assert.equal(r.envio, 2500);
  assert.equal((await enviar({ cotizacion, total: 12800 })).s, 409);
  assert.equal((await enviar({ cotizacion: cotizacion.replace("2500", "0"), total: 12800 })).s, 409);
  assert.equal((await enviar({ cotizacion, total: 15300, direccion: "Otra calle 9" })).s, 409);
  assert.equal((await enviar({ cotizacion: "basura", total: 15300 })).s, 409);
  /* sin valor queda por confirmar, y se suma desde el panel */
  const p = await enviar(); assert.equal(p.envio, null); assert.equal(p.envioPorConfirmar, true);
  const c = await sesion(), { pedidos } = await accion({ accion: "ajustes", cambios: {} }, c);
  const x = await accion({ accion: "pedido", id: pedidos.find(q => q.codigo === p.codigo).id, envio: 4000 }, c);
  assert.equal(x.pedidos.find(q => q.codigo === p.codigo).total, 16800);
  assert.equal((await accion({ accion: "pedido", id: 1, envio: -5 }, c)).s, 400);
});

test("los tramos se cambian en el panel", async () => {
  const c = await sesion(), con = tramos => accion({ accion: "ajustes", cambios: { tramos } }, c);
  assert.equal((await con([{ hasta: 30, precio: 6000 }, { hasta: 7.5, precio: 1000 }])).s, 200);
  assert.equal((await cotizar()).precio, 6000);
  google.metros = 7500; assert.equal((await cotizar()).precio, 1000);
  for (const mal of [[], [{ hasta: 0, precio: 1 }], [{ hasta: 5, precio: null }], [{ hasta: 5, precio: 1 }, { hasta: 5, precio: 2 }]]) assert.equal((await con(mal)).s, 400);
});

/* ---- clientes ---- */
const conCuenta = async (b, cookie) => { const r = await cuenta.POST(req(b, cookie ? { cookie } : {})); return { s: r.status, cookie: r.headers.get("set-cookie")?.split(";")[0], ...(await r.json()) }; };
const verCuenta = async cookie => (await (await cuenta.GET(new Request("http://x", { headers: cookie ? { cookie } : {} }))).json()).cuenta;
const codigoDe = async correo => { correos.length = 0; await conCuenta({ accion: "codigo", correo }); return (await buzon())[0].text.match(/\d{6}/)[0]; };

test("entrar con el código del correo muestra los datos guardados", async () => {
  await enviar(); const [aviso] = await buzon(); assert.match(aviso.subject, /Recibimos tu pedido MB-/);
  for (const c of [aviso.text, aviso.html]) for (const x of ["Sin derecho a retracto", "hasta 7 días", "SERNAC"]) assert.ok(c.includes(x), "copia de los términos: " + x);
  const codigo = await codigoDe("ana@example.com");
  assert.equal((await conCuenta({ accion: "entrar", correo: "ana@example.com", codigo: codigo === "000000" ? "000001" : "000000" })).s, 401);
  const r = await conCuenta({ accion: "entrar", correo: "Ana@Example.com", codigo });
  assert.equal(r.s, 200); assert.equal(r.cuenta.direccion, "Calle 1");
  assert.equal((await verCuenta(r.cookie)).nombre, "Ana");
  assert.equal((await conCuenta({ accion: "entrar", correo: "ana@example.com", codigo })).s, 401, "sirve una sola vez");
  assert.equal(await verCuenta(), null);
  assert.equal(await verCuenta(r.cookie.slice(0, -1) + (r.cookie.endsWith("0") ? "1" : "0")), null);
});

test("la referencia se guarda aparte, no cambia el envío y se borra con el cliente", async () => {
  const c = await sesion(), { cotizacion } = await cotizar();
  assert.equal((await enviar({ cotizacion, total: 15300, referencia: "  depto  302 " + "x".repeat(100) })).s, 201);
  await enviar({ referencia: "de otra persona" });
  const d = await accion({ accion: "ajustes", cambios: {} }, c), p = d.pedidos[0];
  assert.equal(p.direccion, "Calle 1"); assert.ok(p.referencia.startsWith("depto 302")); assert.equal(p.referencia.length, 80);
  assert.equal(d.clientes[0].referencia, p.referencia);
  assert.equal((await db.leerCliente("ana@example.com")).referencia, p.referencia);
  for (const x of d.pedidos) await accion({ accion: "pedido", id: x.id, estado: "entregado" }, c);
  const r = await accion({ accion: "borrar_cliente", correo: "ana@example.com" }, c);
  assert.deepEqual(r.pedidos.map(x => x.referencia), ["", ""]);
});

test("ordena la ruta del día y deja aparte las direcciones que no ubica", async () => {
  const c = await sesion(), ruta = () => accion({ accion: "ruta", fecha: pasado }, c);
  assert.equal((await accion({ accion: "ruta", fecha: pasado })).s, 401);
  assert.equal((await ruta()).s, 409, "sin entregas");
  await enviar(); await enviar(); await enviar({ pago: "Transferencia", ...alguien() });
  await accion({ accion: "crear", pedido: pedido({ direccion: "", contacto: "" }) }, c);
  let d = await ruta(); const ids = d.pedidos.map(p => p.id);
  assert.equal(d.s, 200);
  assert.deepEqual(d.rutas[pasado], { orden: ids.slice(0, 3).reverse(), fuera: [ids[3]], km: 18, minutos: 45 });
  assert.deepEqual(google.ruta.origin, google.ruta.destination);
  assert.ok(!("punto" in d.pedidos[0]));
  /* la segunda vez no vuelve a buscar las direcciones, y lo entregado sale de la ruta */
  google.tipos = null;
  await accion({ accion: "pedido", id: ids[0], estado: "entregado" }, c); await accion({ accion: "pedido", id: ids[1], estado: "cancelado" }, c);
  assert.deepEqual((await ruta()).rutas[pasado].orden, [ids[2]]);
  google.falla = true; assert.equal((await ruta()).s, 502);
  assert.deepEqual((await accion({ accion: "ajustes", cambios: {} }, c)).rutas[pasado].orden, [ids[2]], "si falla, queda la anterior");
});

test("un pedido se corrige sin perder su código, lo pagado ni el orden de la ruta", async () => {
  const c = await sesion(); await enviar({ clave: "pedido-por-corregir" });
  const id = await idDe("pedido-por-corregir"), otro = sumarDias(pasado, 1), de = d => d.pedidos.find(p => p.id === id);
  await accion({ accion: "pedido", id, envio: 2000, pagado: true }, c);
  const antes = de(await accion({ accion: "ruta", fecha: pasado }, c));
  const bien = { items: antes.items, fecha: pasado, nombre: "Ana", contacto: "@ana", comuna: "La Serena", direccion: "Calle 1", referencia: "", pago: "Efectivo", envio: 2000 };
  const corregir = x => accion({ accion: "corregir", id, pedido: { ...bien, ...x } }, c);
  assert.equal((await accion({ accion: "corregir", id, pedido: bien })).s, 401);
  for (const x of [{ nombre: "" }, { items: {} }, { contacto: "x" }, { envio: -1 }, { fecha: "ayer" }]) assert.equal((await corregir(x)).s, 400);
  /* otro día y otros sabores: conserva el código, mueve el cupo y el stock, y lo pagado no cambia */
  let d = await corregir({ fecha: otro, items: { oreo: 6 }, referencia: "Depto 3" }), p = de(d);
  assert.equal(d.s, 200);
  assert.deepEqual([p.codigo, p.fecha, p.galletas, p.total, p.recibido, p.pagado, p.correo, p.referencia], [antes.codigo, otro, 6, 19280, 14800, true, "ana@example.com", "Depto 3"]);
  assert.deepEqual([d.ocupadas[pasado] ?? 0, d.ocupadas[otro], d.stock.clasica.reservadas, d.stock.oreo.reservadas], [0, 6, 0, 6]);
  /* al cambiar la dirección pierde su lugar en la ruta; si cambia otra cosa, no */
  await corregir({}); d = await accion({ accion: "ruta", fecha: pasado }, c); assert.deepEqual(d.rutas[pasado].orden, [id]);
  assert.deepEqual((await corregir({ nombre: "Ana María" })).rutas[pasado].orden, [id]);
  assert.deepEqual((await corregir({ direccion: "Calle 2" })).rutas[pasado].orden, []);
  /* si los precios cambiaron y las galletas no, mantiene el precio con que se pidió */
  await sql.query("update pedidos set subtotal = 10000, descuento = 0 where id = $1", [id]);
  assert.equal(de(await corregir({ envio: 1500 })).total, 11500);
  await accion({ accion: "pedido", id, estado: "entregado" }, c);
  assert.equal((await corregir({})).s, 409, "ya entregado");
});

test("el plazo de noche llega hasta la mañana, y el día de la entrega manda la hora de hornear", async () => {
  const ver = async (ahora, horas, entrega) => (await sql.query(`select to_char(${db.limite(`'${horas}'`, `'${entrega}'`, `('${ahora}'::timestamp at time zone 'America/Santiago')`)} at time zone 'America/Santiago', 'DD HH24:MI') as l`)).rows[0].l;
  assert.equal(await ver("2027-01-05 15:20", 3, "2027-01-08"), "05 18:20");
  assert.equal(await ver("2027-01-05 20:30", 3, "2027-01-08"), "05 23:30");
  assert.equal(await ver("2027-01-05 23:49", 3, "2027-01-08"), "06 10:00");
  assert.equal(await ver("2027-01-06 01:00", 1, "2027-01-08"), "06 10:00");
  assert.equal(await ver("2027-01-06 08:00", 3, "2027-01-08"), "06 11:00");
  assert.equal(await ver("2027-01-07 23:49", 3, "2027-01-08"), "08 08:00");
  assert.equal(await ver("2027-01-07 22:00", 12, "2027-01-08"), "08 08:00");
});

test("una suma de stock mal escrita se deshace", async () => {
  const c = await sesion(), antes = (await venta()).clasica, suma = { accion: "stock", cantidades: { clasica: 500 } };
  await accion({ ...suma, modo: "sumar", clave: "suma-equivocada-01" }, c); assert.equal((await venta()).clasica, antes + 500);
  const quitar = { ...suma, modo: "restar", clave: "deshacer-la-suma-1" };
  await accion(quitar, c); await accion(quitar, c); assert.equal((await venta()).clasica, antes, "una sola vez");
  assert.equal((await accion({ ...suma, modo: "restar" }, c)).s, 400, "pide su clave");
});

test("corregir respeta el plazo para transferir y no toca un pedido que se está pagando", async () => {
  const c = await sesion(); await accion({ accion: "ajustes", cambios: { transferencia: "Banco 1" } }, c);
  await accion({ accion: "crear", pedido: pedido({ clave: "pedido-anotado-a-mano" }) }, c);
  const id = await idDe("pedido-anotado-a-mano"), base = { items: { clasica: 4 }, nombre: "Ana", contacto: "@ana", comuna: "La Serena", direccion: "Calle 1", pago: "Transferencia", envio: null, fecha: pasado };
  const corregir = async x => (await accion({ accion: "corregir", id, pedido: { ...base, ...x } }, c)).pedidos.find(p => p.id === id).plazo;
  assert.equal(await corregir({}), null, "sin plazo sigue sin plazo");
  await sql.query("update pedidos set plazo = now() + interval '9 days' where id = $1", [id]);
  assert.ok(new Date(await corregir({})) < new Date(pasado + "T23:59:00Z"), "nunca pasa del día de la entrega");
  assert.equal(await corregir({ pago: "Efectivo" }), null);
  const t = await conTarjeta(), idT = await idDe(t.clave);
  assert.equal((await accion({ accion: "corregir", id: idT, pedido: base }, c)).s, 409);
  /* ya pagado con tarjeta: se corrige y sigue siendo tarjeta. Y uno atrasado se puede corregir sin cambiarle el día */
  t.cobro.status = "PAID"; await volver(t.clave);
  const ayer = sumarDias(local(new Date()).fecha, -1);
  await sql.query("update pedidos set fecha = $2 where id = $1", [idT, ayer]);
  const r = await accion({ accion: "corregir", id: idT, pedido: { ...base, pago: "Tarjeta", fecha: ayer, direccion: "Calle 3" } }, c), x = r.pedidos?.find(p => p.id === idT);
  assert.deepEqual([r.s, x?.pago, x?.fecha, x?.direccion, x?.pagado], [200, "Tarjeta", ayer, "Calle 3", true]);
});

test("el panel calcula el envío con la dirección", async () => {
  const c = await sesion(), medir = (x, k = c) => accion({ accion: "medir", direccion: "Calle 1", comuna: "La Serena", ...x }, k);
  assert.equal((await medir({}, "")).s, 401);
  await accion({ accion: "ajustes", cambios: { partida: "" } }, c);
  assert.equal((await medir()).estado, "sin_mapa", "falta el punto de partida");
  await accion({ accion: "ajustes", cambios: { partida: "Calle Secreta 99, Coquimbo" } }, c);
  const r = await medir(); assert.deepEqual([r.estado, r.precio, r.hasta], ["ok", 2500, 10]);
  assert.equal((await medir({ direccion: "" })).s, 400);
});

test("no revela quién es cliente y limita los intentos", async () => {
  await enviar(); await buzon(); correos.length = 0;
  const a = await conCuenta({ accion: "codigo", correo: "nadie@example.com" }), b = await conCuenta({ accion: "codigo", correo: "ana@example.com" });
  assert.deepEqual(a, b);
  await buzon(); assert.deepEqual(correos.map(c => c.to[0]), ["ana@example.com"]);
  const codigo = correos[0].text.match(/\d{6}/)[0], otro = codigo === "111111" ? "222222" : "111111";
  for (let i = 0; i < 5; i++) await conCuenta({ accion: "entrar", correo: "ana@example.com", codigo: otro });
  assert.equal((await conCuenta({ accion: "entrar", correo: "ana@example.com", codigo })).s, 401);
  await conCuenta({ accion: "codigo", correo: "ana@example.com" }); await conCuenta({ accion: "codigo", correo: "ana@example.com" });
  assert.equal((await conCuenta({ accion: "codigo", correo: "ana@example.com" })).s, 429);
});

test("solo quien entró puede cambiar la ficha", async () => {
  await enviar();
  await enviar({ nombre: "Impostor", direccion: "Otra 9" });
  assert.equal((await db.leerCliente("ana@example.com")).nombre, "Ana");
  await sql.query("update pedidos set pagado = true");
  const { cookie } = await conCuenta({ accion: "entrar", correo: "ana@example.com", codigo: await codigoDe("ana@example.com") });
  await pedir(req(pedido({ nombre: "Ana María", direccion: "Nueva 5" }), { cookie }));
  assert.equal((await db.leerCliente("ana@example.com")).direccion, "Nueva 5");
  const { clientes } = await accion({ accion: "ajustes", cambios: {} }, await sesion());
  assert.equal(clientes.length, 1); assert.equal(clientes[0].pedidos, 3); assert.equal(clientes[0].favorita, "clasica");
});

test("las novedades llegan solo a quien aceptó, y se puede dar de baja", async () => {
  correos.length = 0; await enviar({ promos: true }); await enviar({ correo: "beto@example.com", contacto: "@beto" }); await buzon(2); await confirmar();
  const c = await sesion(), nov = { accion: "novedad", asunto: "Sabor nuevo", mensaje: "Hola <b>", clave: "n".repeat(20) };
  correos.length = 0;
  assert.equal((await accion(nov, c)).novedad.enviadas, 1);
  assert.deepEqual(correos.map(x => x.to[0]), ["ana@example.com"]);
  assert.doesNotMatch(correos[0].html, /<b>/);
  assert.equal((await accion(nov, c)).s, 409, "no se envía dos veces");
  const url = correos[0].headers["List-Unsubscribe"].slice(1, -1);
  assert.equal((await baja.GET(new Request(url))).status, 200);
  assert.equal((await db.leerCliente("ana@example.com")).promos, true, "abrir el enlace no basta");
  assert.equal((await baja.POST(new Request(url.slice(0, -1) + "x", { method: "POST" }))).status, 400);
  assert.equal((await baja.POST(new Request(url, { method: "POST" }))).status, 200);
  assert.equal((await db.leerCliente("ana@example.com")).promos, false);
  assert.equal((await accion({ ...nov, clave: "m".repeat(20) }, c)).s, 400);
});

test("el WhatsApp para consultas aparece solo si está en el panel", async () => {
  const c = await sesion(), poner = (whatsapp, whatsapp_horario = "") => accion({ accion: "ajustes", cambios: { whatsapp, whatsapp_horario, avisar: false } }, c);
  const publico = async () => (await (await disponibilidad(new Request("http://x"))).json()).whatsapp;
  assert.equal(await publico(), "");
  correos.length = 0; await enviar(); assert.doesNotMatch((await buzon())[0].text, /WhatsApp: /);
  for (const malo of ["@mr_browkies", "51 234 567", "hola"]) assert.equal((await poner(malo)).s, 400, malo);
  assert.equal((await poner("9 1234 5678", " De 10 a 19 ")).ajustes.whatsapp, "+56912345678");
  assert.deepEqual(await publico(), { numero: "+56912345678", horario: "De 10 a 19" });
  correos.length = 0; await enviar(); assert.match((await buzon())[0].text, /WhatsApp: https:\/\/wa\.me\/56912345678/);
  await poner(""); assert.equal(await publico(), "");
});

test("las respuestas de los clientes llegan al correo elegido en el panel", async () => {
  const c = await sesion(), poner = v => accion({ accion: "ajustes", cambios: { respuestas: v, avisar: false } }, c);
  correos.length = 0; await enviar({ promos: true }); await confirmar();
  assert.ok(!("reply_to" in (await buzon())[0]), "sin elegir, no cambia nada");
  assert.equal((await poner("no es un correo")).s, 400);
  assert.equal((await poner(" Dulce@Example.com ")).ajustes.respuestas, "dulce@example.com");
  correos.length = 0; await enviar();
  assert.equal((await buzon())[0].reply_to, "dulce@example.com");
  await codigoDe("ana@example.com"); assert.equal(correos[0].reply_to, "dulce@example.com");
  correos.length = 0; await accion({ accion: "novedad", asunto: "Hola", mensaje: "Hola", clave: "r".repeat(20) }, c);
  assert.equal(correos[0].reply_to, "dulce@example.com"); assert.match(correos[0].html, /Dejar de recibirlas/);
  assert.equal((await poner("")).ajustes.respuestas, "");
});

test("el calendario del panel guarda fechas lejanas y el cliente no las recibe", async () => {
  const c = await sesion(), lejos = sumarDias(local(new Date()).fecha, 90);
  const r = await accion({ accion: "dia", fecha: lejos, cupo: 0 }, c);
  assert.equal(r.cupos[lejos], 0);
  const d = await (await disponibilidad(new Request("http://x"))).json();
  assert.ok(!("cupos" in d) && !("ocupadas" in d)); assert.ok(!d.dias.some(x => x.fecha === lejos));
  assert.ok(!(lejos in (await accion({ accion: "dia", fecha: lejos, cupo: null }, c)).cupos));
});

test("borrar un cliente quita sus datos y conserva las cuentas", async () => {
  await enviar(); const c = await sesion(), b = { accion: "borrar_cliente", correo: "ana@example.com" };
  assert.equal((await accion(b, c)).s, 409);
  const { pedidos } = await accion({ accion: "ajustes", cambios: {} }, c);
  await accion({ accion: "pedido", id: pedidos[0].id, estado: "entregado" }, c);
  const r = await accion(b, c);
  assert.equal(r.clientes.length, 0); assert.equal(r.pedidos[0].total, 12800);
  assert.doesNotMatch(JSON.stringify(r.pedidos), /Ana|ana@|Calle 1|1234/);
  assert.equal((await accion(b, c)).s, 404);
});

test("la entrada de Netlify usa las mismas funciones", async () => {
  const { default: netlify, config } = await import("../netlify/functions/api.mjs");
  assert.equal(config.path, "/api/*");
  const tareas = [], ctx = ip => ({ ip, waitUntil: p => tareas.push(p) });
  const ir = (ruta, o, ip = "2.2.2.2") => netlify(new Request("http://x/api/" + ruta, o), ctx(ip));
  assert.equal((await ir("disponibilidad")).status, 200);
  assert.equal((await ir("panel/datos")).status, 401);
  assert.equal((await ir("nada")).status, 404);
  assert.equal((await ir("constructor")).status, 404);
  assert.equal((await ir("pedidos")).status, 405);
  const mandar = (b, falsa) => ({ method: "POST", headers: { "content-type": "application/json", "x-real-ip": falsa, "x-forwarded-for": falsa }, body: JSON.stringify(b) });
  assert.equal((await ir("pedidos", mandar(pedido(), "9.9.9.9"))).status, 201);
  assert.ok(tareas.length, "la confirmación sigue después de responder");
  await Promise.all(tareas); assert.equal((await buzon())[0].to[0], "ana@example.com");
  const e = []; for (let i = 0; i < 11; i++) e.push((await ir("panel/entrar", mandar({ clave: "mala" }, "9.9.9." + i))).status);
  assert.equal(e.at(-1), 429, "cambiar los encabezados no evita el límite");
  assert.equal((await ir("panel/entrar", mandar({ clave: "clave-de-prueba-123" }, "x"), "3.3.3.3")).status, 200);
});

/* ---- pago con tarjeta ---- */
const conTarjeta = async (x = {}) => {
  const c = await (await envio(req({ direccion: "Calle 1", comuna: "La Serena" }, { "x-real-ip": "5.5.5.5" }))).json();
  const p = pedido({ pago: "Tarjeta", total: 12800 + c.precio, cotizacion: c.cotizacion, ...x }), r = await pedir(req(p));
  const d = await r.json();
  return { s: r.status, ...d, clave: p.clave, cobro: sumup.cobros[`cobro-${d.codigo}`] };
};
const volver = async clave => (await pago.GET(new Request("http://x/api/pago?clave=" + clave))).json();
const aviso = b => pago.POST(req(b));
/* Las reservas se revisan después de responder: esta visita las pone en marcha */
const revisar = async () => { await venta(); await new Promise(ok => setTimeout(ok, 150)); };

test("la tarjeta reserva las galletas y el pedido se confirma una sola vez al pagar", async () => {
  const p = await conTarjeta();
  assert.equal(p.s, 201);
  assert.match(p.pagar, /^https:\/\/checkout\.sumup\.com/);
  assert.equal(p.cobro.currency, "CLP");
  assert.equal(p.cobro.merchant_code, "MPRUEBA");
  assert.equal((await venta()).clasica, 496);
  assert.equal(correos.length, 0);
  /* un aviso falso no paga nada */
  await aviso({ event_type: "CHECKOUT_STATUS_CHANGED", id: p.cobro.id });
  assert.equal((await volver(p.clave)).resultado, "pendiente");
  p.cobro.status = "PAID";
  await Promise.all([aviso({ id: p.cobro.id }), volver(p.clave)]);
  const r = await volver(p.clave);
  assert.equal(r.resultado, "pagado");
  assert.equal(r.pedido.pago, "Tarjeta");
  assert.equal(correos.length, 1);
  assert.match(correos[0].text, /Ya pagaste con tarjeta/);
  assert.equal((await venta()).clasica, 496);
});

test("si no se paga, las galletas vuelven a la venta", async () => {
  const p = await conTarjeta();
  assert.equal((await (await aviso({ accion: "soltar", clave: p.clave })).json()).resultado, "soltado");
  assert.equal(p.cobro.status, "EXPIRED");
  assert.equal((await venta()).clasica, 500);
  /* quien cierra la página: se libera solo al vencer */
  await conTarjeta();
  assert.equal((await venta()).clasica, 496);
  await sql.query("update pedidos set vence = now() - interval '1 minute' where vence is not null");
  await revisar();
  assert.equal((await venta()).clasica, 500);
});

test("una tarjeta rechazada permite reintentar y un pago nunca se pierde", async () => {
  const p = await conTarjeta();
  p.cobro.status = "FAILED";
  assert.deepEqual(await volver(p.clave), { resultado: "pendiente", url: p.pagar, rechazado: true });
  /* pagó y cerró antes de volver: se confirma al vencer la reserva */
  p.cobro.status = "PAID";
  await sql.query("update pedidos set vence = now() - interval '1 minute'");
  await revisar();
  assert.equal((await venta()).clasica, 496);
  assert.equal((await sql.query("select pagado, estado from pedidos")).rows[0].pagado, true);
  /* toca "volver" justo después de pagar */
  const q = await conTarjeta();
  q.cobro.status = "PAID";
  assert.equal((await (await aviso({ accion: "soltar", clave: q.clave })).json()).resultado, "pagado");
});

test("si SumUp falla no quedan galletas tomadas, y sin envío calculado no se cobra", async () => {
  sumup.falla = true;
  assert.equal((await conTarjeta()).s, 502);
  assert.equal((await venta()).clasica, 500);
  sumup.falla = false;
  assert.equal((await enviar({ pago: "Tarjeta" })).s, 409);
  const p = await conTarjeta();
  sumup.falla = true;
  await sql.query("update pedidos set vence = now() - interval '1 minute' where cobro is not null");
  await revisar();
  assert.equal((await venta()).clasica, 496, "si no se puede consultar, la reserva sigue");
  sumup.falla = false;
  p.cobro.status = "PAID"; p.cobro.amount = 100;
  await volver(p.clave);
  assert.equal((await sql.query("select pagado from pedidos where clave = $1", [p.clave])).rows[0].pagado, false, "un monto distinto no confirma");
});

test("el panel no cancela a ciegas un pedido que se está pagando", async () => {
  const cookie = await sesion(), p = await conTarjeta();
  const id = Number((await sql.query("select id from pedidos where clave = $1", [p.clave])).rows[0].id);
  p.cobro.status = "PAID";
  assert.equal((await accion({ accion: "pedido", id, estado: "cancelado" }, cookie)).s, 409);
  assert.equal((await sql.query("select estado from pedidos")).rows[0].estado, "activo");
  const q = await conTarjeta(), id2 = Number((await sql.query("select id from pedidos where clave = $1", [q.clave])).rows[0].id);
  assert.equal((await accion({ accion: "pedido", id: id2, estado: "cancelado" }, cookie)).s, 200);
  assert.equal(q.cobro.status, "EXPIRED");
});

test("lo apartado sale de la venta y al volver regresa solo lo que sobró", async () => {
  const cookie = await sesion(), clave = "apartar-prueba-0001";
  const salir = { accion: "apartar", clave, lugar: "Playa", cantidades: { clasica: 20, oreo: 5 } };
  assert.equal((await accion(salir)).s, 401);
  let d = await accion(salir, cookie);
  await accion(salir, cookie);
  assert.equal(d.apartados[0].lugar, "Playa");
  assert.deepEqual(await venta(), { clasica: 480, oreo: 495, "red-velvet": 500, "bon-o-bon": 500 }, "repetir el envío no aparta dos veces");
  assert.deepEqual(d.stock.clasica, { listas: 500, reservadas: 0, apartadas: 20, disponible: 480 });
  /* contar a mano con galletas afuera no las pierde */
  await accion({ accion: "stock", modo: "contar", cantidades: { clasica: 500 } }, cookie);
  assert.equal((await venta()).clasica, 480);
  const id = d.apartados[0].id, volver = sobraron => accion({ accion: "volver", id, sobraron }, cookie);
  assert.match((await volver({ clasica: 3 })).error, /Oreo/);
  assert.equal((await volver({ clasica: 21, oreo: 0 })).s, 400);
  d = await volver({ clasica: 3, oreo: 0 });
  assert.deepEqual(d.stock.clasica, { listas: 483, reservadas: 0, apartadas: 0, disponible: 483 });
  assert.equal((await venta()).oreo, 495);
  await volver(null);
  assert.equal((await venta()).clasica, 480);
  await volver({ clasica: 20, oreo: 5 });
  assert.equal((await venta()).clasica, 500);
});

test("no se puede apartar lo que ya está pedido", async () => {
  const cookie = await sesion();
  await accion({ accion: "stock", modo: "contar", cantidades: { clasica: 10 } }, cookie);
  await enviar();
  const r = n => accion({ accion: "apartar", clave: `apartar-pedidas-${n}`, lugar: "Outlet", cantidades: { clasica: n } }, cookie);
  assert.equal((await r(7)).s, 409);
  assert.equal((await r(6)).s, 200);
  assert.equal((await enviar()).s, 409);
  assert.equal((await accion({ accion: "apartar", clave: "apartar-sin-lugar", lugar: " ", cantidades: { oreo: 1 } }, cookie)).s, 400);
});

const idDe = async clave => Number((await sql.query("select id from pedidos where clave = $1", [clave])).rows[0].id);

test("dos intentos del mismo pago abren un solo cobro", async () => {
  const c = await (await envio(req({ direccion: "Calle 1", comuna: "La Serena" }))).json();
  const p = pedido({ pago: "Tarjeta", total: 12800 + c.precio, cotizacion: c.cotizacion });
  const rs = await Promise.all([pedir(req(p)), pedir(req(p)), pedir(req(p))]);
  assert.deepEqual(rs.map(r => r.status), [201, 201, 201]);
  assert.equal(Object.keys(sumup.cobros).length, 1);
  assert.equal((await sql.query("select estado from pedidos")).rows[0].estado, "activo");
  /* si SumUp no responde al volver a abrirlo, el pedido sigue reservado */
  sumup.falla = true;
  assert.equal((await pedir(req(p))).status, 503);
  assert.equal((await sql.query("select estado from pedidos")).rows[0].estado, "activo");
});

test("un pago que entra después de soltar el pedido se recupera sin aviso de SumUp", async () => {
  const p = await conTarjeta();
  await sql.query("update pedidos set estado = 'cancelado', vence = null, revisar = now() - interval '1 minute'");
  await revisar();
  assert.equal((await sql.query("select estado from pedidos")).rows[0].estado, "cancelado");
  p.cobro.status = "PAID";
  await revisar();
  assert.equal((await sql.query("select pagado from pedidos")).rows[0].pagado, false, "no se pregunta en cada visita");
  await sql.query("update pedidos set revisar = now() - interval '1 minute'");
  await revisar();
  assert.deepEqual((await sql.query("select pagado, estado from pedidos")).rows[0], { pagado: true, estado: "activo" });
});

test("el envío no cambia mientras se paga, y si se suma después queda por cobrar", async () => {
  const cookie = await sesion(), p = await conTarjeta(), id = await idDe(p.clave);
  assert.equal((await accion({ accion: "pedido", id, envio: 9000 }, cookie)).s, 409);
  p.cobro.status = "PAID";
  assert.equal((await volver(p.clave)).resultado, "pagado");
  await enviar({ clave: "pedido-sin-envio-01" });
  const id2 = await idDe("pedido-sin-envio-01"), ver = async b => { const x = (await accion({ accion: "pedido", id: id2, ...b }, cookie)).pedidos.find(q => q.id === id2); return [x.pagado, x.recibido, x.total]; };
  assert.deepEqual(await ver({ pagado: true }), [true, 12800, 12800]);
  assert.deepEqual(await ver({ envio: 3000 }), [true, 12800, 15800]);
  assert.deepEqual(await ver({ pagado: true }), [true, 15800, 15800]);
  assert.deepEqual(await ver({ pagado: false }), [false, null, 15800]);
});

test("una visita no espera a SumUp aunque esté lento", async () => {
  await conTarjeta();
  await sql.query("update pedidos set vence = now() - interval '1 minute'");
  const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => { await new Promise(ok => setTimeout(ok, 1500)); return real(u, o); };
  const antes = Date.now();
  await venta();
  globalThis.fetch = real;
  assert.ok(Date.now() - antes < 1000);
  await new Promise(ok => setTimeout(ok, 1700));
});

test("una dirección de otra ciudad no pasa como Coquimbo por el nombre de la región", async () => {
  assert.equal((await cotizar({ comuna: "Coquimbo" })).estado, "no_ubicada");
  google.comuna = "Coquimbo";
  assert.equal((await cotizar({ comuna: "Coquimbo" })).estado, "ok");
});

test("sin decir la comuna, la descubre con la dirección", async () => {
  await db.guardarAjustes({ partida: "Calle secreta 123, Coquimbo" });
  const lugar = (comuna, x = {}) => ({ types: [x.calle ? "route" : "street_address"], formatted_address: `Calle 1, ${comuna}, Chile`, partial_match: x.parcial, geometry: { location: { lat: -29.9, lng: -71.2 } },
    address_components: [{ long_name: comuna, types: ["locality", "political"] }, { long_name: "Coquimbo", types: ["administrative_area_level_1", "political"] }] });
  const en = (serena, coquimbo, otra) => { google.segun = a => a.includes(", La Serena, Región") ? serena : a.includes(", Coquimbo, Región") ? coquimbo : otra; };
  const sin = (direccion = "Calle 1") => cotizar({ direccion, comuna: "" });
  try {
    en(null, lugar("Coquimbo"));
    const r = await sin(); assert.equal(r.estado, "ok"); assert.equal(r.comuna, "Coquimbo");
    /* La cotización vale para la comuna que descubrió, y no para la otra */
    const con = comuna => pedir(req(pedido({ direccion: "Calle 1", comuna, cotizacion: r.cotizacion, total: 12800 + r.precio })));
    assert.equal((await con("La Serena")).status, 409); assert.equal((await con("Coquimbo")).status, 201); assert.equal((await con("")).status, 400);
    en(lugar("La Serena"), lugar("Coquimbo", { calle: true })); assert.equal((await sin()).comuna, "La Serena");
    en(lugar("La Serena", { parcial: true }), lugar("Coquimbo")); assert.equal((await sin()).comuna, "Coquimbo");
    en(lugar("La Serena"), lugar("Coquimbo")); assert.deepEqual(await sin(), { estado: "elegir" });
    assert.equal((await sin("Calle 1, La Serena")).comuna, "La Serena");
    en(null, null); assert.equal((await sin()).estado, "no_ubicada");
    en(lugar("La Serena", { parcial: true }), null, lugar("Santiago")); assert.deepEqual(await sin("Calle 1, Santiago, Chile"), { estado: "fuera", maximo: 20, ciudad: "Santiago" });
    for (const c of ["Ovalle", "Vicuña", "Andacollo"]) { en(null, null, lugar(c)); assert.equal((await sin(`Calle 1, ${c.normalize("NFD").replace(/[\u0300-\u036f]/g, "")}, Región de Coquimbo`)).ciudad, c); }
    /* Google ubica Ovalle aunque se le pida Coquimbo: no recibe precio, ni con la comuna elegida a mano */
    en(lugar("Ovalle"), lugar("Ovalle"), lugar("Ovalle")); assert.equal((await sin("Calle 1, Ovalle")).estado, "fuera"); assert.equal((await cotizar({ comuna: "Coquimbo" })).estado, "no_ubicada");
    /* Tongoy es de la comuna de Coquimbo, pero queda lejos */
    const tongoy = lugar("Tongoy"); tongoy.address_components.push({ long_name: "Coquimbo", types: ["administrative_area_level_3", "political"] });
    google.metros = 45000; en(null, tongoy, tongoy); assert.deepEqual(await sin("Calle 1, Tongoy"), { estado: "fuera", maximo: 20 }); google.metros = 8200;
    /* Un sector de aquí no es otra ciudad, y sin nada al final no se consulta de más */
    en(lugar("La Serena", { parcial: true }), null, lugar("La Serena")); assert.equal((await sin("Calle 1, La Florida")).estado, "ok");
    en(null, null, lugar("Santiago")); google.consultas = 0; assert.equal((await sin("Calle Santiago 12")).estado, "no_ubicada"); assert.equal(google.consultas, 2);
  } finally { google.segun = null; google.metros = 8200; }
});

test("reintentar una suma de stock no la repite, y el máximo vacío no se guarda", async () => {
  const cookie = await sesion(), b = { accion: "stock", modo: "sumar", clave: "sumar-repetida-001", cantidades: { clasica: 40 } };
  await accion(b, cookie);
  assert.equal((await accion(b, cookie)).stock.clasica.listas, 540);
  assert.equal((await accion({ ...b, clave: undefined }, cookie)).s, 400);
  assert.equal((await accion({ accion: "ajustes", cambios: { cupo_dia: null } }, cookie)).s, 400);
});

test("una novedad a medias sigue con los que faltan y no se repite", async () => {
  await sql.query("insert into clientes (correo, nombre, contacto, comuna, direccion, promos) select 'c' || lpad(i::text, 3, '0') || '@example.com', 'C', '', 'Coquimbo', '', true from generate_series(1, 150) i");
  const cookie = await sesion(), b = { accion: "novedad", asunto: "Hola", mensaje: "Hola", clave: "novedad-a-medias-1" };
  resend.tope = 100;
  assert.equal((await accion(b, cookie)).s, 502);
  resend.tope = Infinity;
  assert.equal((await accion({ ...b, mensaje: "Otro" }, cookie)).s, 409);
  await db.quitarPromos("c150@example.com");
  const r = await accion(b, cookie);
  assert.equal(r.s, 200); assert.equal(r.novedad.enviadas, 149); assert.equal(r.novedad.faltan, 0);
  assert.equal(new Set(correos.map(c => c.to[0])).size, 149); assert.equal(correos.length, 149);
  assert.equal((await accion(b, cookie)).s, 409);
});

test("nadie queda inscrito en las novedades hasta que lo confirma desde su correo", async () => {
  const promos = async () => (await db.leerCliente("ana@example.com")).promos;
  correos.length = 0; const p = await enviar({ promos: true });
  assert.equal(p.confirmarNovedades, true); assert.equal(await promos(), false);
  await buzon(); const url = enlaceAlta(); assert.ok(correos[0].html.includes("Confirmar que las quiero"));
  assert.equal((await alta.GET(new Request(url))).status, 200); assert.equal(await promos(), false, "abrir el enlace no basta");
  assert.equal((await alta.POST(new Request(url.slice(0, -1) + "x", { method: "POST" }))).status, 400);
  assert.equal((await alta.POST(new Request(url.replace("/alta", "/baja"), { method: "POST" }))).status, 200, "cada enlace sirve para lo suyo");
  assert.equal((await baja.POST(new Request(url.replace("/alta", "/baja"), { method: "POST" }))).status, 400);
  assert.equal(await promos(), true);
  /* ya inscrito: no se le vuelve a pedir, y sin la casilla no se da de baja */
  correos.length = 0; assert.equal((await enviar({ promos: true })).confirmarNovedades, false); await buzon(); assert.equal(enlaceAlta(), undefined); assert.equal(await promos(), true);
  /* después de darse de baja, un pedido solo no lo reinscribe */
  await sql.query("delete from pedidos"); await db.quitarPromos("ana@example.com"); correos.length = 0;
  await enviar({ promos: true }); assert.equal(await promos(), false); await confirmar(); assert.equal(await promos(), true);
  /* quien entró con su código no necesita confirmar */
  await db.quitarPromos("ana@example.com"); const { cookie } = await conCuenta({ accion: "entrar", correo: "ana@example.com", codigo: await codigoDe("ana@example.com") });
  await pedir(req(pedido({ promos: true }), { cookie })); assert.equal(await promos(), true);
});

/* ---- ventas en persona ---- */
let nv = 0;
const vender = (items, x = {}) => { const v = { id: `venta-${nv++}`, name: null, currency: { code: "CLP", scale: 0 }, price: { gross_amount: 3000 }, closed_at: new Date().toISOString(), source: { channel: "POS" },
  payments: [{ method: "cash", type: "purchase", status: "SUCCESSFUL" }], items: items.map(([name, quantity, type = "CATALOG"]) => ({ name, quantity, type })), ...x }; sumup.ventas.unshift(v); return v.id; };
const conVentas = async fn => { Object.assign(process.env, { SUMUP_VENTAS_KEY: "x", SUMUP_VENTAS_COMERCIO: "MREAL" }); try { await fn(await sesion()); } finally { delete process.env.SUMUP_VENTAS_KEY; delete process.env.SUMUP_VENTAS_COMERCIO; } };

test("las ventas de SumUp descuentan stock una sola vez y solo desde que se conecta", () => conVentas(async c => {
  vender([["OREO", 50]], { closed_at: new Date(Date.now() - 36e5).toISOString() });
  const ver = async () => { const d = await accion({ accion: "ventas" }, c); return TIENDA.PRODUCTS.map(p => d.stock[p.id].disponible); };
  assert.deepEqual(await ver(), [500, 500, 500, 500], "lo anterior no cuenta");
  vender([["BOMBÓN", 1], ["CLÁSICA", 2]]); vender([["RED VELVET", 1]]);
  vender([["Pedido MB-ACDEF · 4 galletas", 1, "CUSTOM"]]); vender([["OREO", 3]], { source: { channel: "ONLINE_PAYMENTS" } });
  vender([["OREO", 1]], { price: { gross_amount: -3000 } });
  assert.deepEqual(await ver(), [498, 500, 499, 499]);
  assert.deepEqual(await ver(), [498, 500, 499, 499]);
  /* más ventas que una página, y una falla a medio camino no deja huecos */
  for (let i = 0; i < 60; i++) vender([["OREO", 1]]);
  sumup.falla = true; assert.equal((await accion({ accion: "ventas" }, c)).s, 502);
  assert.equal((await accion({ accion: "stock", modo: "contar", cantidades: { oreo: 9 } }, c)).s, 503);
  sumup.falla = false;
  assert.deepEqual(await ver(), [498, 440, 499, 499]);
  const p = sumup.pedidas; await venta(); await venta(); await new Promise(ok => setTimeout(ok, 100));
  assert.equal(sumup.pedidas, p, "no se pregunta en cada visita");
  vender([["OREO", 2]]);
  assert.equal((await accion({ accion: "stock", modo: "contar", cantidades: { oreo: 100 } }, c)).stock.oreo.listas, 100);
  assert.equal((await ver())[1], 100, "lo vendido antes de contar no se descuenta después");
}));

test("una venta sin sabor espera a que lo digas, y se puede no descontar", () => conVentas(async c => {
  await accion({ accion: "ventas" }, c);
  const id = vender([["Monto personalizado", 1, "CUSTOM"], ["OREO", 1]]);
  let d = await accion({ accion: "ventas" }, c);
  assert.equal(d.ventas[0].falta, 1); assert.equal(d.stock.oreo.disponible, 499);
  assert.equal((await accion({ accion: "venta", id, items: { clasica: 0 }, ignorada: false }, c)).s, 400);
  d = await accion({ accion: "venta", id, items: { clasica: 2, oreo: 1 }, ignorada: false }, c);
  assert.deepEqual([d.ventas[0].falta, d.stock.clasica.disponible, d.stock.oreo.disponible], [0, 498, 499]);
  d = await accion({ accion: "venta", id, ignorada: true }, c); assert.equal(d.stock.clasica.disponible, 500);
  d = await accion({ accion: "venta", id, ignorada: false }, c); assert.equal(d.stock.clasica.disponible, 498);
  assert.equal((await accion({ accion: "venta", id: "nada", ignorada: true }, c)).s, 404);
  assert.equal((await accion({ accion: "venta", id, ignorada: true })).s, 401);
}));

test("lo vendido de un apartado no se descuenta dos veces", () => conVentas(async c => {
  await accion({ accion: "ventas" }, c);
  let d = await accion({ accion: "apartar", clave: "apartar-sumup-0001", lugar: "Playa", cantidades: { clasica: 10 } }, c);
  const id = d.apartados[0].id; await new Promise(ok => setTimeout(ok, 5));
  vender([["CLÁSICA", 4]]); vender([["OREO", 1]]); vender([["CLÁSICA", 8]]);
  d = await accion({ accion: "ventas" }, c);
  assert.deepEqual(d.apartados[0].sumup, { clasica: 10 });
  assert.deepEqual([d.stock.clasica.disponible, d.stock.oreo.disponible], [488, 499], "las 2 que no alcanzan salen del stock");
  /* sobraron 7: solo 3 salieron del apartado y las otras 9 del stock */
  d = await accion({ accion: "volver", id, sobraron: { clasica: 7 } }, c);
  assert.equal(d.stock.clasica.disponible, 488);
  d = await accion({ accion: "volver", id, sobraron: null }, c);
  assert.equal(d.stock.clasica.disponible, 488);
}));

test("el resumen junta la página, Instagram, SumUp y las apartadas", () => conVentas(async c => {
  const hoy = local(new Date()).fecha;
  const ver = async (q = `resumen=mes&fecha=${hoy}`) => { const r = await panel.GET(new Request("http://x/api?" + q, { headers: { cookie: c } })); return { s: r.status, ...(await r.json()) }; };
  await accion({ accion: "ventas" }, c);
  let d = await ver(); assert.deepEqual([d.monto, d.antes, d.sinMarcar], [0, null, 0]);
  for (let i = 0; i < 4; i++) await enviar(alguien());
  await sql.query("update pedidos set fecha = $1, envio = 2000, total = total + 2000", [hoy]);
  const ids = (await sql.query("select id from pedidos order by id")).rows.map(r => r.id);
  await sql.query("update pedidos set pagado = true where id = $1", [ids[0]]);
  await sql.query("update pedidos set estado = 'entregado', origen = 'panel' where id = $1", [ids[1]]);
  await sql.query("update pedidos set estado = 'cancelado', pagado = true where id = $1", [ids[2]]);
  await accion({ accion: "apartar", clave: "apartar-resumen-01", lugar: "Playa", cantidades: { oreo: 10 } }, c); await new Promise(ok => setTimeout(ok, 5));
  vender([["OREO", 2]]); vender([["Monto personalizado", 1, "CUSTOM"]]); vender([["OREO", 1]], { price: { gross_amount: -1000 } });
  const no = vender([["RED VELVET", 1]]); vender([["Pedido MB-ACDEF", 1, "CUSTOM"]]);
  d = await accion({ accion: "ventas" }, c); await accion({ accion: "venta", id: no, ignorada: true }, c);
  await accion({ accion: "volver", id: d.apartados[0].id, sobraron: { oreo: 5 } }, c);
  d = await ver();
  assert.deepEqual(d.canales, {
    pagina: { ventas: 1, monto: 12800, sabores: { clasica: 4 } }, instagram: { ventas: 1, monto: 12800, sabores: { clasica: 4 } },
    persona: { ventas: 2, monto: 5000, sabores: { oreo: 2 } }, salidas: { ventas: 0, monto: 0, sabores: { oreo: 3 } },
  });
  assert.deepEqual([d.monto, d.envios, d.sinSabor, d.sinMarcar, d.inicio], [30600, 4000, 1, 1, hoy]);
  assert.deepEqual([d.dias, d.tramos], [[{ dia: hoy, monto: 30600, ventas: 4 }], [{ desde: hoy.slice(0, 8) + "01", monto: 30600, ventas: 4 }]]);
  /* La evolución llena con cero las semanas sin ventas */
  await sql.query("update pedidos set fecha = $1 where id = $2", [sumarDias(hoy, -21), ids[0]]);
  const s = await ver("resumen=semana&fecha=" + hoy); assert.deepEqual(s.tramos.map(x => x.monto), [12800, 0, 0, 17800]); assert.equal(s.monto, 17800);
  await sql.query("update pedidos set fecha = $1 where id = $2", [hoy, ids[0]]);
  assert.equal((await ver("resumen=siglo&fecha=" + hoy)).s, 400); assert.equal((await ver("resumen=mes&fecha=x")).s, 400);
  assert.equal((await panel.GET(new Request("http://x/api?resumen=mes&fecha=" + hoy))).status, 401);
}));

test("la semana parte el lunes y se compara a la misma altura", () => {
  assert.deepEqual(periodo("semana", "2026-12-26", "2026-12-26"), { desde: "2026-12-21", fin: "2026-12-27", hasta: "2026-12-26", enCurso: true, antes: { desde: "2026-12-14", hasta: "2026-12-19" } });
  assert.deepEqual(periodo("semana", "2026-12-20", "2026-12-26"), { desde: "2026-12-14", fin: "2026-12-20", hasta: "2026-12-20", enCurso: false, antes: { desde: "2026-12-07", hasta: "2026-12-13" } });
  assert.deepEqual(periodo("mes", "2027-03-31", "2027-03-31").antes, { desde: "2027-02-01", hasta: "2027-02-28" });
  assert.deepEqual(periodo("mes", "2027-02-10", "2027-03-31"), { desde: "2027-02-01", fin: "2027-02-28", hasta: "2027-02-28", enCurso: false, antes: { desde: "2027-01-01", hasta: "2027-01-31" } });
  assert.equal(periodo("mes", "2099-01-01", "2026-12-05").antes.hasta, "2026-11-05");
});

test("las ventas de antes de conectar SumUp van al resumen una vez y no tocan el stock", () => conVentas(async c => {
  const ayer = { closed_at: new Date(Date.now() - 864e5).toISOString() }, fecha = local(new Date(ayer.closed_at)).fecha;
  const get = async q => { const tareas = [], r = await panel.GET(new Request("http://x/api" + q, { headers: { cookie: c } }), { waitUntil: t => tareas.push(t) }); await Promise.all(tareas); return r.json(); };
  for (let i = 0; i < 55; i++) vender([["Monto personalizado", 1, "CUSTOM"]], ayer);
  vender([["BON O BON", 1]], ayer);
  const ver = () => get(`?resumen=mes&fecha=${fecha}`), listas = async () => { for (let i = 0; i < 100; i++) { if ((await sql.query("select historia from revisiones where clave = 'sumup'")).rows[0]?.historia) return; await new Promise(ok => setTimeout(ok, 20)); } assert.fail("no terminó"); };
  await get(""); await listas();
  const otra = async () => { await sql.query("update revisiones set intento = null, historia = false"); await get(""); await listas(); };
  await otra();
  const d = await ver();
  assert.deepEqual([d.monto, d.canales.persona, d.antiguas, d.sinSabor, d.inicio], [168000, { ventas: 56, monto: 168000, sabores: { "bon-o-bon": 1 } }, 55, 0, null]);
  assert.deepEqual(d.dias, [{ dia: fecha, monto: 168000, ventas: 56 }]); assert.deepEqual(d.tramos[0], { desde: fecha.slice(0, 8) + "01", monto: 168000, ventas: 56 });
  const p = await get("");
  assert.deepEqual([p.ventas.length, p.stock["bon-o-bon"].disponible], [0, 500]);
  vender([["BON O BON", 1]]);
  assert.equal((await accion({ accion: "ventas" }, c)).stock["bon-o-bon"].disponible, 499);
  assert.equal((await accion({ accion: "venta", id: sumup.ventas.at(-1).id, ignorada: true }, c)).s, 404);
}));

/* ---- revisión independiente ---- */
test("en la página se piden hasta 24 y sin efectivo; en el panel no hay ese límite", async () => {
  assert.equal((await enviar({ items: { clasica: 25 }, total: 72000 })).s, 400);
  assert.equal((await enviar({ items: { clasica: 24 }, total: 69120 })).s, 201);
  assert.match((await enviar({ pago: "Efectivo" })).error, /medio de pago/);
  const c = await sesion();
  assert.equal((await accion({ accion: "crear", pedido: pedido({ items: { oreo: 40 }, pago: "Efectivo" }) }, c)).s, 200);
  assert.equal((await enviar({ contacto: "x" })).campo, "contacto"); assert.equal((await enviar({ fecha: "2020-01-01" })).campo, "dia");
});

test("no se cuenta el stock si falta aclarar ventas o cerrar una salida", () => conVentas(async c => {
  await accion({ accion: "ventas" }, c);
  const contar = cantidades => accion({ accion: "stock", modo: "contar", cantidades }, c);
  const id = vender([["Monto personalizado", 1, "CUSTOM"]]);
  let d = await contar({ clasica: 498 }); assert.equal(d.s, 409); assert.match(d.error, /sin sabor/);
  await accion({ accion: "venta", id, items: { clasica: 2 }, ignorada: false }, c);
  assert.equal((await contar({ clasica: 498 })).stock.clasica.listas, 498);
  d = await accion({ accion: "apartar", clave: "apartar-contar-001", lugar: "Playa", cantidades: { oreo: 10 } }, c);
  assert.match((await contar({ oreo: 499 })).error, /Playa/); assert.equal((await contar({ clasica: 400 })).s, 200, "los demás sabores sí");
  await accion({ accion: "volver", id: d.apartados[0].id, sobraron: { oreo: 9 } }, c);
  assert.equal((await contar({ oreo: 499 })).stock.oreo.listas, 499);
}));

test("reactivar avisa si ya no quedan galletas y lo viejo pendiente no desaparece", async () => {
  const c = await sesion(); await db.cambiarStock("contar", { clasica: 6 });
  await enviar(); const id = (await sql.query("select id from pedidos")).rows[0].id, cambiar = x => accion({ accion: "pedido", id, ...x }, c);
  await cambiar({ estado: "cancelado" }); assert.equal((await cambiar({ estado: "activo" })).s, 200);
  await cambiar({ estado: "cancelado" }); await enviar();
  const d = await cambiar({ estado: "activo" }); assert.equal(d.s, 409); assert.match(d.error, /Clásica/);
  assert.equal((await cambiar({ estado: "activo", igual: true })).stock.clasica.disponible, -2);
  await sql.query("update pedidos set fecha = '2025-01-01'");
  assert.equal((await db.listarPedidos()).length, 2); await sql.query("update pedidos set estado = 'entregado'"); assert.equal((await db.listarPedidos()).length, 0);
});

test("sin el valor del envío, el correo pide esperar antes de transferir", async () => {
  await db.guardarAjustes({ transferencia: "Banco X 123" });
  await enviar(); await buzon();
  assert.match(correos[0].text, /Espera nuestro mensaje con el valor del envío/); assert.match(correos[0].text, /Banco X 123/);
});

test("un visitante no agota los envíos del día, y las tablas no se ajustan en cada arranque", async () => {
  const pedirEnvio = ip => envio(req({ direccion: "Calle 123", comuna: "La Serena" }, { "x-real-ip": ip }));
  let ok = 0; for (let i = 0; i < 20; i++) ok += (await pedirEnvio("9.9.9.9")).status === 200;
  assert.equal(ok, 15);
  await sql.query("insert into intentos (tipo, quien) select 'envio_dia', 'todos' from generate_series(1, 300)");
  assert.equal((await (await pedirEnvio("8.8.8.8")).json()).estado, "sin_mapa");
  assert.equal((await accion({ accion: "ajustes", cambios: {} }, await sesion())).envioAgotado, true);
  await db.cerrar(); await sql.query("begin"); await sql.query("lock table clientes in access share mode");
  await Promise.race([db.estado(), new Promise((_, no) => setTimeout(() => no(new Error("arrancar esperó por una tabla ocupada")), 3000))]).finally(() => sql.query("rollback"));
});

test("reactivar avisa si el día se pasa del máximo, y un día cerrado no figura como agotado", async () => {
  const c = await sesion(); await sql.query("insert into dias (fecha, cupo) values ($1, 6)", [pasado]);
  await enviar(); const id = (await sql.query("select id from pedidos")).rows[0].id, cambiar = x => accion({ accion: "pedido", id, ...x }, c);
  await cambiar({ estado: "cancelado" }); await enviar();
  const d = await cambiar({ estado: "activo" }); assert.equal(d.s, 409); assert.match(d.error, /máximo de 6/);
  assert.equal((await cambiar({ estado: "activo", igual: true })).s, 200);
  const dia = async () => (await (await disponibilidad(new Request("http://x"))).json()).dias.find(x => x.fecha === pasado);
  assert.deepEqual(await dia(), { fecha: pasado, libre: 0, cerrado: false });
  await sql.query("update dias set cupo = 0"); assert.equal((await dia()).cerrado, true);
});

test("cada pedido de la página avisa a tu correo una sola vez y sin datos del cliente", async () => {
  const c = await sesion(), poner = x => accion({ accion: "ajustes", cambios: x }, c), espera = () => new Promise(ok => setTimeout(ok, 80));
  const avisos = () => correos.filter(x => x.to[0] === "yo@example.com");
  correos.length = 0; await enviar(); await espera(); assert.equal(correos.length, 1, "sin correo puesto no avisa");
  await poner({ respuestas: "yo@example.com" });
  correos.length = 0; const p = pedido({}); await enviar(p); await enviar(p); await espera();
  assert.equal(avisos().length, 1); assert.equal(correos[0].to[0], "ana@example.com", "primero el cliente");
  const a = avisos()[0]; assert.match(a.subject, /^Pedido nuevo: \d+ galletas para el /); assert.match(a.text, /× Clásica/); assert.match(a.text, /falta la transferencia/); assert.match(a.text, /no se pudo calcular el envío/); assert.match(a.text, /\/panel\//);
  for (const x of [p.nombre, p.contacto, p.direccion, p.correo]) assert.ok(!a.html.includes(x) && !a.text.includes(x), x);
  correos.length = 0; await accion({ accion: "crear", pedido: pedido({}) }, c); await espera(); assert.equal(avisos().length, 0, "los que anotas tú no avisan");
  correos.length = 0; const q = await conTarjeta(alguien()); await espera(); assert.equal(avisos().length, 0, "con tarjeta, solo cuando paga");
  q.cobro.status = "PAID"; await volver(q.clave); await espera(); assert.equal(avisos().length, 1); assert.match(avisos()[0].text, /ya pagó con tarjeta/);
  correos.length = 0;
  assert.equal((await poner({ avisar: false })).ajustes.avisar, false);
  assert.equal((await enviar(alguien())).s, 201); await espera(); assert.equal(avisos().length, 0);
});

test("nadie se queda con todo el stock sin pagar", async () => {
  await db.guardarAjustes({ cupo_dia: 1000 });
  assert.equal((await enviar()).s, 201); assert.equal((await enviar()).s, 201);
  const r = await enviar(); assert.equal(r.s, 409); assert.match(r.error, /2 pedidos sin pagar/);
  assert.equal((await enviar({ correo: "otra@example.com" })).s, 409, "mismo contacto");
  assert.equal((await enviar({ contacto: "@otra" })).s, 409, "mismo correo");
  const c = await sesion(), id = (await sql.query("select id from pedidos order by id limit 1")).rows[0].id;
  assert.equal((await accion({ accion: "crear", pedido: pedido() }, c)).s, 200, "en el panel no hay límite");
  await accion({ accion: "pedido", id, pagado: true }, c);
  assert.equal((await sql.query("select conexion from pedidos where id = $1", [id])).rows[0].conexion, null);
  assert.equal((await enviar()).s, 201, "al pagar uno puede hacer otro");
  /* con datos distintos, desde la misma conexión: 60 galletas */
  const n = i => enviar({ items: { clasica: 20 }, total: 57600, correo: `x${i}@example.com`, contacto: "@x" + i }, "7.7.7.7");
  assert.deepEqual((await Promise.all([1, 2, 3, 4, 5].map(n))).map(x => x.s).sort(), [201, 201, 201, 409, 409]);
  assert.equal((await enviar({ correo: "z@example.com", contacto: "@zz" }, "7.7.7.8")).s, 201);
});

test("una red IPv6 cuenta como un solo visitante", () => {
  for (const [ip, esperada] of [["2001:db8:5:5::1", "2001:db8:5:5"], ["2001:0DB8:5:5:a:b:c:d", "2001:db8:5:5"], ["2001:db8::1", "2001:db8:0:0"], ["::1", "0:0:0:0"], ["::ffff:1.2.3.4", "1.2.3.4"], ["1.2.3.4", "1.2.3.4"], ["desconocida", "desconocida"]])
    assert.equal(red(ip), esperada);
});

test("cerrar sesión en el panel invalida también las copias", async () => {
  const a = await sesion(), b = await sesion(), entra = async c => (await panel.GET(new Request("http://x", { headers: { cookie: c } }))).status;
  await salir(new Request("http://x", { method: "DELETE" })); assert.equal(await entra(a), 200, "sin sesión no se le cierra a nadie");
  await salir(new Request("http://x", { method: "DELETE", headers: { cookie: a } }));
  assert.equal(await entra(a), 401); assert.equal(await entra(b), 401); assert.equal(await entra(await sesion()), 200);
});

test("los códigos tienen un tope diario entre todos y el panel avisa si un correo no sale", async () => {
  correos.length = 0; await enviar(); await buzon(); const c = await sesion(), ver = async () => (await accion({ accion: "ajustes", cambios: {} }, c)).correoFalla;
  assert.equal(await ver(), false);
  await sql.query("insert into intentos (tipo, quien) select 'codigo_dia', 'todos' from generate_series(1, 30)");
  const pide = correo => conCuenta({ accion: "codigo", correo });
  assert.deepEqual(await pide("ana@example.com"), await pide("nadie@example.com")); assert.equal((await pide("ana@example.com")).s, 503);
  resend.tope = 0; await enviar({ correo: "beto@example.com", contacto: "@beto" }); await new Promise(ok => setTimeout(ok, 80)); resend.tope = Infinity;
  assert.equal(await ver(), true);
});

test("volver al pedido después de pagar no lo da por perdido, y lo que nunca se pagó se borra", async () => {
  const p = await conTarjeta(); p.cobro.status = "PAID"; await aviso({ id: p.cobro.id });
  assert.equal((await (await aviso({ accion: "soltar", clave: p.clave })).json()).resultado, "pagado");
  const q = await conTarjeta({ correo: "beto@example.com", contacto: "@beto" }); await aviso({ accion: "soltar", clave: q.clave });
  await enviar({ correo: "caro@example.com", contacto: "@caro" });
  await db.borrarAntiguos(); assert.equal((await sql.query("select 1 from pedidos")).rowCount, 3);
  await sql.query("update pedidos set creado = now() - interval '3 days'"); await db.borrarAntiguos(new Date(Date.now() + 25 * 36e5));
  assert.deepEqual((await sql.query("select correo from pedidos order by id")).rows.map(x => x.correo), ["ana@example.com", "caro@example.com"]);
  assert.deepEqual((await sql.query("select correo from clientes order by 1")).rows.map(x => x.correo), ["ana@example.com", "caro@example.com"]);
});

test("un código descuenta una vez, en el primer pedido, y no se suma al descuento por cantidad", async () => {
  const c = await sesion(), hoy = local(new Date()).fecha, crear = x => accion({ accion: "cupones", nombres: "@sorteo1\nSorteo2, @sorteo3", pct: 10, vence: sumarDias(hoy, 30), ...x }, c);
  const mirar = async valor => { const r = await codigo.POST(req({ codigo: valor }, { "x-real-ip": "8.8.8.8" })); return { s: r.status, ...await r.json() }; };
  const hay = async () => (await (await disponibilidad(new Request("http://x"))).json()).codigos;
  assert.equal((await accion({ accion: "cupones", nombres: "@x", pct: 10, vence: hoy })).s, 401, "solo desde el panel");
  assert.equal(await hay(), false);
  for (const mal of [{ nombres: " \n" }, { pct: 11 }, { pct: 0 }, { pct: 5.5 }, { vence: sumarDias(hoy, -1) }, { vence: "pronto" }]) assert.equal((await crear(mal)).s, 400, JSON.stringify(mal));
  let r = await crear(); assert.equal(r.s, 200, r.error); assert.equal(r.cupones.length, 3); assert.equal(await hay(), true);
  assert.equal((await crear()).s, 409, "repetir la lista no regala dos veces"); assert.equal((await crear({ nombres: "@sorteo1\n@nueva" })).cupones.length, 4);
  const de = n => r.cupones.find(x => x.nombre.includes(n)).codigo, A = de("sorteo1"), B = de("orteo2"), C = de("sorteo3");
  assert.match(A, /^MRB-[A-Z0-9]{6}$/); assert.equal((await mirar(A.toLowerCase().replace("-", " "))).pct, 10); assert.equal((await mirar("MRB-NADA00")).s, 409);
  /* El total sin el descuento no calza, y el servidor es el que manda */
  assert.equal((await enviar({ codigo: A })).s, 409);
  const clave = "prueba-codigo-repetido-1"; let p = await enviar({ codigo: A, total: 11520, clave }); assert.equal(p.s, 201, p.error);
  assert.equal((await enviar({ codigo: A, total: 11520, clave })).codigo, p.codigo, "reintentar no lo cuenta como otro uso");
  assert.equal((await mirar(A)).error, "Ese código ya se usó."); assert.equal((await enviar(alguien({ codigo: A, total: 11520 }))).s, 409);
  r = await accion({ accion: "ajustes", cambios: {} }, c); let u = r.cupones.find(x => x.codigo === A); assert.equal(u.pedido, p.codigo); assert.equal(u.descuento, 1280);
  /* Solo el primer pedido, por correo o por contacto */
  for (const x of [{ correo: "otra@example.com" }, { contacto: "@otra" }]) { const n = await enviar({ codigo: B, total: 11520, ...x }); assert.equal(n.s, 409); assert.equal(n.campo, "codigo"); }
  /* Con 6 ya tiene el 10%: el código no se gasta */
  const seis = await enviar(alguien({ items: { clasica: 6 }, total: 17280, codigo: B })); assert.equal(seis.s, 201, seis.error); assert.equal((await mirar(B)).s, 200);
  /* Corregir mantiene su descuento; cancelar lo libera y reactivar avisa si ya se usó en otro */
  const id = u.id, leer = async () => (await sql.query("select total, descuento, cupon from pedidos where id = $1", [id])).rows[0];
  const arreglo = { items: { clasica: 5 }, fecha: pasado, nombre: "Ana", contacto: "@ana", comuna: "La Serena", direccion: "Calle 1", pago: "Transferencia", envio: null };
  assert.equal((await accion({ accion: "corregir", id, pedido: arreglo }, c)).s, 200); assert.deepEqual(await leer(), { total: 14400, descuento: 1600, cupon: A });
  await accion({ accion: "pedido", id, estado: "cancelado" }, c); assert.equal((await mirar(A)).s, 200);
  assert.equal((await enviar(alguien({ codigo: A, total: 11520 }))).s, 201);
  assert.equal((await accion({ accion: "pedido", id, estado: "activo" }, c)).s, 409); assert.equal((await accion({ accion: "pedido", id, estado: "activo", igual: true }, c)).s, 200);
  /* Dos personas con el mismo código a la vez: pasa una sola */
  const dos = await Promise.all([1, 2].map(() => enviar(alguien({ codigo: C, total: 11520 })))); assert.deepEqual(dos.map(x => x.s).sort(), [201, 409]);
  assert.equal((await accion({ accion: "borrar_cupon", codigo: C }, c)).s, 409); assert.equal((await accion({ accion: "borrar_cupon", codigo: B }, c)).s, 200); assert.equal((await mirar(B)).s, 409);
  /* Vencido no sirve. A los 3 meses se borra el que nadie usó, y el usado queda sin nombre */
  await sql.query("update cupones set vence = $1", [sumarDias(hoy, -1)]); assert.equal((await mirar((await sql.query("select codigo from cupones where nombre = '@nueva'")).rows[0].codigo)).error, "Ese código ya venció."); assert.equal(await hay(), false);
  await sql.query("update cupones set vence = $1", [sumarDias(hoy, -100)]); await db.borrarAntiguos(new Date(Date.now() + 25 * 36e5));
  const quedan = (await sql.query("select nombre from cupones")).rows; assert.equal(quedan.length, 2); assert.ok(quedan.every(x => x.nombre === ""));
});

test("probar códigos tiene un tope, y borrar los datos de alguien borra también los suyos", async () => {
  const c = await sesion(), hoy = local(new Date()).fecha;
  let s; for (let i = 0; i < 31; i++) s = (await codigo.POST(req({ codigo: "MRB-AAAAAA" }, { "x-real-ip": "7.7.7.7" }))).status; assert.equal(s, 429);
  const r = await accion({ accion: "cupones", nombres: "@ana_sorteo\n@beto_sorteo", pct: 5, vence: hoy }, c), de = n => r.cupones.find(x => x.nombre === n).codigo;
  const m = await accion({ accion: "crear", pedido: pedido({ codigo: de("@ana_sorteo"), total: 12160, contacto: "@ana_sorteo", envio: null }) }, c); assert.equal(m.s, 200, m.error); assert.equal(m.pedidos[0].total, 12160);
  const ver = await (await panel.GET(new Request("http://x/api/panel/datos?contacto=@beto_sorteo", { headers: { cookie: c } }))).json(); assert.equal(ver.cupones.length, 1);
  assert.equal((await accion({ accion: "borrar_contacto", contacto: "@beto_sorteo" }, c)).s, 200);
  assert.deepEqual((await sql.query("select nombre from cupones")).rows, [{ nombre: "@ana_sorteo" }]);
});
