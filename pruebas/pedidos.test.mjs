/* DATABASE_URL debe apuntar a una base de prueba: se vacía en cada prueba.
   DATABASE_URL=... node --test pruebas/pedidos.test.mjs */
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import pg from "../web/node_modules/pg/lib/index.js";

if (!/prueba/.test(process.env.DATABASE_URL ?? "")) throw new Error("Usa una base cuyo nombre incluya 'prueba'.");
process.env.PANEL_CLAVE = "clave-de-prueba-123";
const { calendario, instante, local, sumarDias } = await import("../web/api/_lib/fechas.mjs");
const { contactoLimpio } = await import("../web/api/_lib/validar.mjs");
const db = await import("../web/api/_lib/db.mjs");
const { GET: disponibilidad } = await import("../web/api/disponibilidad.mjs");
const { POST: pedir } = await import("../web/api/pedidos.mjs");
const { POST: entrar } = await import("../web/api/panel/entrar.mjs");
const panel = await import("../web/api/panel/datos.mjs");

const sql = new pg.Client({ connectionString: process.env.DATABASE_URL });
await sql.connect();
beforeEach(async () => { await db.estado(); await sql.query("truncate pedidos, dias, ajustes, intentos"); });
after(async () => { await sql.end(); await db.cerrar(); });

const req = (b, h = {}) => new Request("http://x/api", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) });
const pasado = sumarDias(local(new Date()).fecha, 2);
let k = 0;
const pedido = (x = {}) => ({ clave: `prueba-${Date.now()}-${k++}`.padEnd(20, "0"), items: { clasica: 4 }, total: 12800, nombre: "Ana", contacto: "9 1234 5678", comuna: "La Serena", direccion: "Calle 1", pago: "Transferencia", fecha: pasado, hora: "15:00", ...x });
const enviar = async (x, ip = "1.1.1.1") => { const r = await pedir(req(pedido(x), { "x-real-ip": ip })); return { s: r.status, ...(await r.json()) }; };
const sesion = async () => (await entrar(req({ clave: "clave-de-prueba-123" }))).headers.get("set-cookie").split(";")[0];
const accion = async (b, cookie) => { const r = await panel.POST(req(b, cookie ? { cookie } : {})); return { s: r.status, ...(await r.json()) }; };
const libre = async () => (await (await disponibilidad(new Request("http://x"))).json()).dias.find(d => d.fecha === pasado)?.libre;

test("hora de Chile, en verano y en invierno", () => {
  assert.equal(new Date(instante("2026-12-24", "15:00")).toISOString(), "2026-12-24T18:00:00.000Z");
  assert.equal(new Date(instante("2026-07-01", "15:00")).toISOString(), "2026-07-01T19:00:00.000Z");
});

test("respeta las 24 horas de anticipación", () => {
  const dias = calendario({ ajustes: { cupo_dia: 10, hora_desde: 12, hora_hasta: 20 }, cupos: {}, ocupadas: {}, anticipacion: 24, ahora: new Date(instante("2026-12-23", "15:30")) });
  assert.deepEqual(dias[0].horas, []);
  assert.equal(dias[1].fecha, "2026-12-24");
  assert.equal(dias[1].horas[0], "16:00");
  assert.equal(dias[2].horas[0], "12:00");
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
  assert.equal((await enviar({ fecha: sumarDias(pasado, 60) })).s, 409);
  assert.equal((await enviar({ fecha: "2026-02-31" })).s, 400);
  assert.equal((await enviar({ hora: "03:00" })).s, 409);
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
