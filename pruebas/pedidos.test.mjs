/* DATABASE_URL debe apuntar a una base de prueba: se vacía en cada prueba.
   DATABASE_URL=... node --test pruebas/pedidos.test.mjs */
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import pg from "../web/node_modules/pg/lib/index.js";

if (!/prueba/.test(process.env.DATABASE_URL ?? "")) throw new Error("Usa una base cuyo nombre incluya 'prueba'.");
process.env.PANEL_CLAVE = "clave-de-prueba-123";
const { default: TIENDA } = await import("../web/datos.js");
const { calendario, local, sumarDias } = await import("../web/api/_lib/fechas.mjs");
const { contactoLimpio } = await import("../web/api/_lib/validar.mjs");
const db = await import("../web/api/_lib/db.mjs");
const { GET: disponibilidad } = await import("../web/api/disponibilidad.mjs");
const { POST: pedir } = await import("../web/api/pedidos.mjs");
const { POST: entrar } = await import("../web/api/panel/entrar.mjs");
const panel = await import("../web/api/panel/datos.mjs");

const sql = new pg.Client({ connectionString: process.env.DATABASE_URL });
await sql.connect();
beforeEach(async () => { await db.estado(); await sql.query("truncate pedidos, dias, ajustes, intentos, stock"); await db.cambiarStock("sumar", { clasica: 500, oreo: 500, "red-velvet": 500, "bon-o-bon": 500 }); await db.guardarAjustes({ cupo_dia: 24, dias_reparto: [0, 1, 2, 3, 4, 5, 6] }); });
after(async () => { await sql.end(); await db.cerrar(); });

const req = (b, h = {}) => new Request("http://x/api", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) });
const pasado = sumarDias(local(new Date()).fecha, 2);
let k = 0;
const pedido = (x = {}) => ({ clave: `prueba-${Date.now()}-${k++}`.padEnd(20, "0"), items: { clasica: 4 }, total: 12800, nombre: "Ana", contacto: "9 1234 5678", comuna: "La Serena", direccion: "Calle 1", pago: "Transferencia", fecha: pasado, ...x });
const enviar = async (x, ip = "1.1.1.1") => { const r = await pedir(req(pedido(x), { "x-real-ip": ip })); return { s: r.status, ...(await r.json()) }; };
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
  const rs = await Promise.all(Array.from({ length: 30 }, (_, i) => enviar({}, "2.2.2." + i)));
  assert.equal(rs.filter(r => r.s === 201).length, 6);
  assert.equal(rs.filter(r => r.s === 409).length, 24);
  assert.equal(await libre(), 0);
});

test("nunca se vende más stock del que hay, aunque pidan 30 a la vez", async () => {
  await db.guardarAjustes({ cupo_dia: 1000 });
  await db.cambiarStock("contar", { clasica: 10 });
  const rs = await Promise.all(Array.from({ length: 30 }, (_, i) => enviar({}, "3.3.3." + i)));
  assert.equal(rs.filter(r => r.s === 201).length, 2);
  assert.equal((await venta()).clasica, 2);
  assert.match(rs.find(r => r.s === 409).error, /De Clásica quedan 2/);
});

test("stock: sumar, contar, entregar y cancelar", async () => {
  const c = await sesion(), st = async b => (await accion(b, c)).stock.clasica;
  assert.deepEqual(await st({ accion: "stock", modo: "contar", cantidades: { clasica: 20 } }), { listas: 20, reservadas: 0, disponible: 20 });
  await enviar(); await enviar();
  const { pedidos } = await accion({ accion: "stock", modo: "sumar", cantidades: { clasica: 6 } }, c);
  assert.deepEqual(await st({ accion: "pedido", id: pedidos[0].id, estado: "entregado" }), { listas: 22, reservadas: 4, disponible: 18 });
  assert.deepEqual(await st({ accion: "pedido", id: pedidos[1].id, estado: "cancelado" }), { listas: 22, reservadas: 0, disponible: 22 });
  assert.deepEqual(await st({ accion: "pedido", id: pedidos[0].id, estado: "activo" }), { listas: 26, reservadas: 4, disponible: 22 });
  /* contar a mano corrige lo que hay, sin perder las reservas */
  assert.deepEqual(await st({ accion: "stock", modo: "contar", cantidades: { clasica: 15 } }), { listas: 15, reservadas: 4, disponible: 11 });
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
