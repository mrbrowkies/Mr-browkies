import { randomInt } from "node:crypto";
import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";
import TIENDA from "../../datos.js";
import { calendario, local, sumarDias } from "./fechas.mjs";
import { aLaVenta, resumirStock } from "./stock.mjs";
import { revisarCupo } from "./validar.mjs";

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const hayBase = () => Boolean(url());

/* Valores iniciales; después mandan los que guardes en el panel */
const AJUSTES = { cupo_dia: 120, salida: TIENDA.SALIDA, dias_reparto: TIENDA.REPARTO, pausados: [], transferencia: "" };

const TABLAS = `
  create table if not exists ajustes (clave text primary key, valor jsonb not null);
  create table if not exists dias (fecha date primary key, cupo int not null);
  create table if not exists stock (sabor text primary key, producido int not null);
  create table if not exists intentos (tipo text not null, quien text not null, creado timestamptz not null default now());
  create index if not exists intentos_idx on intentos (tipo, quien, creado);
  create table if not exists pedidos (
    id serial primary key,
    codigo text not null unique,
    clave text not null unique,
    creado timestamptz not null default now(),
    origen text not null,
    fecha date not null,
    nombre text not null,
    contacto text not null,
    comuna text not null,
    direccion text not null,
    pago text not null,
    items jsonb not null,
    galletas int not null,
    subtotal int not null,
    descuento int not null,
    total int not null,
    pagado boolean not null default false,
    estado text not null default 'activo' check (estado in ('activo','entregado','cancelado'))
  );
  create index if not exists pedidos_fecha_idx on pedidos (fecha);`;

let pool, listo;
async function base() {
  if (!pool) {
    pool = new pg.Pool({ connectionString: url(), max: 4, idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000 });
    pool.on("error", e => console.error("Conexión a la base:", e.message));
    attachDatabasePool(pool);
  }
  /* Las tablas se crean solas la primera vez */
  listo ??= transaccion(pool, async c => {
    await c.query("select pg_advisory_xact_lock(727001)");
    await c.query(TABLAS);
  }).catch(e => { listo = undefined; throw e; });
  await listo;
  return pool;
}

async function transaccion(p, fn) {
  const c = await p.connect();
  try {
    await c.query("begin");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally { c.release(); }
}

export async function cerrar() { await pool?.end(); pool = listo = undefined; }

async function leerEstado(c, ahora) {
  const hoy = local(ahora).fecha;
  const aj = await c.query("select clave, valor from ajustes");
  const cu = await c.query("select fecha::text, cupo from dias where fecha >= $1", [hoy]);
  const oc = await c.query("select fecha::text, sum(galletas)::int as n from pedidos where fecha >= $1 and estado <> 'cancelado' group by fecha", [hoy]);
  const pr = await c.query("select sabor, producido from stock");
  const pe = await c.query(`select key as sabor, estado, sum(value::int)::int as n from pedidos, jsonb_each_text(items)
    where estado <> 'cancelado' group by key, estado`);
  const suma = e => Object.fromEntries(pe.rows.filter(r => r.estado === e).map(r => [r.sabor, r.n]));
  const stock = resumirStock(Object.fromEntries(pr.rows.map(r => [r.sabor, r.producido])), suma("activo"), suma("entregado"));
  const ajustes = { ...AJUSTES, ...Object.fromEntries(aj.rows.map(r => [r.clave, r.valor])) };
  const dias = calendario({
    ajustes, ahora,
    cupos: Object.fromEntries(cu.rows.map(r => [r.fecha, r.cupo])),
    ocupadas: Object.fromEntries(oc.rows.map(r => [r.fecha, r.n])),
  });
  return { hoy, ajustes, dias, stock, venta: aLaVenta(stock, ajustes.pausados) };
}

export async function estado(ahora = new Date()) { return leerEstado(await base(), ahora); }

const LETRAS = "ACDEFGHJKLMNPQRTUVWXY34679";
const codigoNuevo = () => "MB-" + Array.from({ length: 5 }, () => LETRAS[randomInt(LETRAS.length)]).join("");

/* El candado hace que los pedidos entren de a uno: dos personas no pueden tomar la misma galleta */
export async function crearPedido(p, { manual = false, ahora = new Date() } = {}) {
  return transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    const { ajustes, dias, venta } = await leerEstado(c, ahora);
    const previo = await c.query("select *, fecha::text as fecha from pedidos where clave = $1", [p.clave]);
    if (previo.rows[0]) return { pedido: previo.rows[0], ajustes, nuevo: false };
    if (!manual) revisarCupo(p, venta, dias);
    let codigo;
    do codigo = codigoNuevo();
    while ((await c.query("select 1 from pedidos where codigo = $1", [codigo])).rowCount);
    const r = await c.query(
      `insert into pedidos (codigo, clave, origen, fecha, nombre, contacto, comuna, direccion, pago, items, galletas, subtotal, descuento, total)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning *, fecha::text as fecha`,
      [codigo, p.clave, manual ? "panel" : "web", p.fecha, p.nombre, p.contacto, p.comuna, p.direccion, p.pago,
        JSON.stringify(p.items), p.galletas, p.subtotal, p.descuento, p.total]);
    return { pedido: r.rows[0], ajustes, nuevo: true };
  });
}

export async function listarPedidos(ahora = new Date()) {
  const r = await (await base()).query(
    `select id, codigo, creado, origen, fecha::text as fecha, nombre, contacto, comuna, direccion, pago, items, galletas, total, pagado, estado
     from pedidos where fecha >= $1 order by fecha, id`, [sumarDias(local(ahora).fecha, -60)]);
  return r.rows;
}

export async function cambiarPedido(id, { pagado, estado }) {
  const r = await (await base()).query(
    "update pedidos set pagado = coalesce($2, pagado), estado = coalesce($3, estado) where id = $1", [id, pagado ?? null, estado ?? null]);
  return r.rowCount > 0;
}

/* "sumar": lo que acabas de preparar. "contar": lo que hay realmente, contado a mano. */
export async function cambiarStock(modo, cantidades) {
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    const { stock } = await leerEstado(c, new Date());
    for (const [id, q] of Object.entries(cantidades)) {
      const suma = modo === "sumar" ? q : q - stock[id].listas;
      await c.query("insert into stock values ($1,$2) on conflict (sabor) do update set producido = stock.producido + excluded.producido", [id, suma]);
    }
  });
}

/* cupo null = volver al máximo normal */
export async function cambiarDia(fecha, cupo) {
  const b = await base();
  if (cupo === null) await b.query("delete from dias where fecha = $1", [fecha]);
  else await b.query("insert into dias values ($1,$2) on conflict (fecha) do update set cupo = excluded.cupo", [fecha, cupo]);
}

export async function guardarAjustes(cambios) {
  const b = await base();
  for (const [k, v] of Object.entries(cambios))
    await b.query("insert into ajustes values ($1,$2) on conflict (clave) do update set valor = excluded.valor", [k, JSON.stringify(v)]);
}

/* Cuenta un intento y dice si `quien` ya pasó el máximo en ese plazo */
export async function excedido(tipo, quien, maximo, minutos) {
  const b = await base();
  await b.query("delete from intentos where creado < now() - interval '1 day'");
  await b.query("insert into intentos (tipo, quien) values ($1,$2)", [tipo, quien]);
  const r = await b.query("select count(*)::int as n from intentos where tipo = $1 and quien = $2 and creado > now() - make_interval(mins => $3)", [tipo, quien, minutos]);
  return r.rows[0].n > maximo;
}
