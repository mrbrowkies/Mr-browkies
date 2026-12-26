import { randomBytes, randomInt } from "node:crypto";
import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";
import TIENDA from "../../datos.js";
import { calendario, local, sumarDias } from "./fechas.mjs";
import { aLaVenta, resumirStock } from "./stock.mjs";
import { Aviso, revisarCupo } from "./validar.mjs";

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const hayBase = () => Boolean(url());

/* Valores iniciales; después mandan los que guardes en el panel */
const AJUSTES = { cupo_dia: 120, salida: TIENDA.SALIDA, dias_reparto: TIENDA.REPARTO, pausados: [], transferencia: "", respuestas: "", partida: "", tramos: TIENDA.TRAMOS };

const TABLAS = `
  create table if not exists ajustes (clave text primary key, valor jsonb not null);
  create table if not exists dias (fecha date primary key, cupo int not null);
  create table if not exists stock (sabor text primary key, producido int not null);
  /* Galletas que sacas para vender en otro lugar. "sobraron" es null mientras andas con ellas */
  create table if not exists apartados (
    id serial primary key,
    clave text not null unique,
    creado timestamptz not null default now(),
    cerrado timestamptz,
    lugar text not null,
    items jsonb not null,
    sobraron jsonb
  );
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
    envio int,
    total int not null,
    correo text not null default '',
    pagado boolean not null default false,
    estado text not null default 'activo' check (estado in ('activo','entregado','cancelado'))
  );
  /* Pago con tarjeta: el cobro en SumUp y hasta cuándo se reservan las galletas mientras se paga */
  alter table pedidos add column if not exists cobro text;
  alter table pedidos add column if not exists vence timestamptz;
  create index if not exists pedidos_cobro_idx on pedidos (cobro);
  create index if not exists pedidos_fecha_idx on pedidos (fecha);
  create index if not exists pedidos_correo_idx on pedidos (correo);
  create table if not exists clientes (
    correo text primary key,
    creado timestamptz not null default now(),
    nombre text not null,
    contacto text not null,
    comuna text not null,
    direccion text not null,
    promos boolean not null default false,
    promos_desde timestamptz
  );
  create table if not exists codigos (correo text primary key, huella text not null, vence timestamptz not null, intentos int not null default 0);
  create table if not exists novedades (clave text primary key, creado timestamptz not null default now(), asunto text not null, mensaje text not null, enviadas int not null default 0);
  create table if not exists secretos (clave text primary key, valor text not null);`;

let pool, listo, secreto;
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
    /* Firma las sesiones de clientes, los valores de envío y los enlaces de baja. Es al azar y no sale de la base:
       si se firmaran con PANEL_CLAVE, un cliente podría intentar adivinarla con lo que recibe. */
    await c.query("insert into secretos values ('firma', $1) on conflict do nothing", [randomBytes(32).toString("hex")]);
    secreto = (await c.query("select valor from secretos where clave = 'firma'")).rows[0].valor;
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

export async function cerrar() { await pool?.end(); pool = listo = secreto = undefined; }
export async function secretoFirma() { await base(); return secreto; }

async function leerEstado(c, ahora) {
  const hoy = local(ahora).fecha;
  const aj = await c.query("select clave, valor from ajustes");
  const cu = await c.query("select fecha::text, cupo from dias where fecha >= $1", [hoy]);
  const oc = await c.query("select fecha::text, sum(galletas)::int as n from pedidos where fecha >= $1 and estado <> 'cancelado' group by fecha", [hoy]);
  const pr = await c.query("select sabor, producido from stock");
  const pe = await c.query(`select key as sabor, estado, sum(value::int)::int as n from pedidos, jsonb_each_text(items)
    where estado <> 'cancelado' group by key, estado`);
  const ap = await c.query(`select key as sabor, coalesce(sum(value::int) filter (where sobraron is null), 0)::int as fuera,
      coalesce(sum(value::int - coalesce((sobraron->>key)::int, 0)) filter (where sobraron is not null), 0)::int as vendidas
    from apartados, jsonb_each_text(items) group by key`);
  const suma = e => Object.fromEntries(pe.rows.filter(r => r.estado === e).map(r => [r.sabor, r.n]));
  const stock = resumirStock(Object.fromEntries(pr.rows.map(r => [r.sabor, r.producido])), suma("activo"), suma("entregado"),
    Object.fromEntries(ap.rows.map(r => [r.sabor, r.fuera])), Object.fromEntries(ap.rows.map(r => [r.sabor, r.vendidas])));
  const ajustes = { ...AJUSTES, ...Object.fromEntries(aj.rows.map(r => [r.clave, r.valor])) };
  /* `cupos` y `ocupadas` traen todas las fechas que vienen, para el calendario del panel; `dias`, solo los que ve el cliente */
  const cupos = Object.fromEntries(cu.rows.map(r => [r.fecha, r.cupo]));
  const ocupadas = Object.fromEntries(oc.rows.map(r => [r.fecha, r.n]));
  const dias = calendario({ ajustes, ahora, cupos, ocupadas });
  return { hoy, ajustes, dias, cupos, ocupadas, stock, venta: aLaVenta(stock, ajustes.pausados) };
}

export async function estado(ahora = new Date()) { return leerEstado(await base(), ahora); }

const LETRAS = "ACDEFGHJKLMNPQRTUVWXY34679";
const codigoNuevo = () => "MB-" + Array.from({ length: 5 }, () => LETRAS[randomInt(LETRAS.length)]).join("");

/* El candado hace que los pedidos entren de a uno: dos personas no pueden tomar la misma galleta */
export async function crearPedido(p, { manual = false, verificado = false, vence = null, ahora = new Date() } = {}) {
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
      `insert into pedidos (codigo, clave, origen, fecha, nombre, contacto, comuna, direccion, pago, items, galletas, subtotal, descuento, total, envio, correo, vence)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning *, fecha::text as fecha`,
      [codigo, p.clave, manual ? "panel" : "web", p.fecha, p.nombre, p.contacto, p.comuna, p.direccion, p.pago,
        JSON.stringify(p.items), p.galletas, p.subtotal, p.descuento, p.total, p.envio, p.correo, vence]);
    if (p.correo) await guardarCliente(c, p, verificado);
    return { pedido: r.rows[0], ajustes, nuevo: true };
  });
}

export async function listarPedidos(ahora = new Date()) {
  const r = await (await base()).query(
    `select id, codigo, creado, origen, fecha::text as fecha, nombre, contacto, comuna, direccion, pago, items, galletas, envio, total, correo, pagado, estado, vence
     from pedidos where fecha >= $1 order by fecha, id`, [sumarDias(local(ahora).fecha, -60)]);
  return r.rows;
}

export async function cambiarPedido(id, { pagado, estado, envio }) {
  const r = await (await base()).query(
    `update pedidos set pagado = coalesce($2, pagado), estado = coalesce($3, estado), envio = coalesce($4, envio),
       vence = case when $2::boolean is null and $3::text is null then vence end,
       total = subtotal - descuento + coalesce($4, envio, 0) where id = $1`, [id, pagado ?? null, estado ?? null, envio ?? null]);
  return r.rowCount > 0;
}

/* ---- pago con tarjeta ---- */
export async function buscarPedido(por, valor) {
  const campo = { id: "id", clave: "clave", cobro: "cobro" }[por];
  return (await (await base()).query(`select *, fecha::text as fecha from pedidos where ${campo} = $1`, [valor])).rows[0] ?? null;
}
export async function guardarCobro(id, cobro) { await (await base()).query("update pedidos set cobro = $2 where id = $1", [id, cobro]); }
/* Devuelve el pedido solo la primera vez. Si ya se había cancelado, vuelve: la plata está pagada. */
export async function marcarCobrado(id) {
  return (await (await base()).query("update pedidos set pagado = true, vence = null, estado = case when estado = 'cancelado' then 'activo' else estado end where id = $1 and not pagado returning *, fecha::text as fecha", [id])).rows[0] ?? null;
}
export async function soltarReserva(id) {
  await (await base()).query("update pedidos set estado = 'cancelado', vence = null where id = $1 and vence is not null and not pagado", [id]);
}
export async function cobrosVencidos() {
  return (await (await base()).query("select *, fecha::text as fecha from pedidos where vence < now() and estado = 'activo' and not pagado order by vence limit 10")).rows;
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

/* ---- Apartar: galletas que llevas a vender a otro lugar ---- */
export async function apartar({ clave, lugar, items }) {
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    if ((await c.query("select 1 from apartados where clave = $1", [clave])).rowCount) return;
    const { stock } = await leerEstado(c, new Date());
    const falta = TIENDA.PRODUCTS.find(p => (items[p.id] ?? 0) > Math.max(0, stock[p.id].disponible));
    if (falta) throw new Aviso(`De ${falta.name} puedes apartar hasta ${Math.max(0, stock[falta.id].disponible)}: las demás no están o ya tienen dueño.`, 409);
    await c.query("insert into apartados (clave, lugar, items) values ($1,$2,$3)", [clave, lugar, JSON.stringify(items)]);
  });
}
/* `sobraron` null = volver a abrirlo para corregir */
export async function cerrarApartado(id, sobraron) {
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    const a = (await c.query("select items from apartados where id = $1", [id])).rows[0];
    if (!a) throw new Aviso("No encontramos ese apartado.", 404);
    const mal = sobraron && TIENDA.PRODUCTS.find(p => a.items[p.id] && !(sobraron[p.id] <= a.items[p.id]));
    if (mal) throw new Aviso(sobraron[mal.id] === undefined ? `Escribe cuántas sobraron de ${mal.name}. Si no sobró ninguna, pon 0.` : `De ${mal.name} llevaste ${a.items[mal.id]}: no pueden sobrar más.`);
    const guardar = sobraron && Object.fromEntries(Object.keys(a.items).map(k => [k, sobraron[k]]));
    await c.query("update apartados set sobraron = $2::jsonb, cerrado = case when $2::jsonb is not null then now() end where id = $1", [id, guardar && JSON.stringify(guardar)]);
  });
}
export async function listarApartados() {
  return (await (await base()).query("select id, creado, cerrado, lugar, items, sobraron from apartados where cerrado is null or cerrado > now() - interval '60 days' order by creado desc")).rows;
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

/* ---- Clientes ---- */

/* `verificado`: entró con el código de su correo. Si no, cualquiera pudo escribir ese correo:
   se crea la ficha, pero no se cambian los datos de una que ya existe. */
async function guardarCliente(c, p, verificado) {
  await c.query(
    `insert into clientes (correo, nombre, contacto, comuna, direccion, promos, promos_desde)
     values ($1,$2,$3,$4,$5,$6::boolean, case when $6 then now() end)
     on conflict (correo) do update set
       nombre = case when $7::boolean then excluded.nombre else clientes.nombre end,
       contacto = case when $7 then excluded.contacto else clientes.contacto end,
       comuna = case when $7 then excluded.comuna else clientes.comuna end,
       direccion = case when $7 then excluded.direccion else clientes.direccion end,
       promos = excluded.promos or (clientes.promos and not $7),
       promos_desde = case when excluded.promos and not clientes.promos then now() else clientes.promos_desde end`,
    [p.correo, p.nombre, p.contacto, p.comuna, p.direccion, p.promos, verificado]);
}

export async function leerCliente(correo) {
  const r = await (await base()).query("select correo, nombre, contacto, comuna, direccion, promos from clientes where correo = $1", [correo]);
  return r.rows[0] ?? null;
}

export async function listarClientes() {
  const r = await (await base()).query(
    `with v as (select * from pedidos where estado <> 'cancelado' and correo <> ''),
       s as (select correo, key as sabor, row_number() over (partition by correo order by sum(value::int) desc, key) as lugar
             from v, jsonb_each_text(items) group by correo, key)
     select c.correo, c.nombre, c.contacto, c.comuna, c.direccion, c.promos,
       count(v.id)::int as pedidos, coalesce(sum(v.total), 0)::int as gastado, max(v.fecha)::text as ultimo,
       (select sabor from s where s.correo = c.correo and lugar = 1) as favorita
     from clientes c left join v on v.correo = c.correo group by c.correo order by max(v.fecha) desc nulls last, c.nombre`);
  return r.rows;
}

/* Borra la ficha y deja sus pedidos antiguos sin datos personales, para no perder tus cuentas */
export async function borrarCliente(correo) {
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    if ((await c.query("select 1 from pedidos where correo = $1 and estado = 'activo'", [correo])).rowCount)
      throw new Aviso("Tiene un pedido pendiente. Entrégalo o cancélalo antes de borrar sus datos.", 409);
    await c.query("delete from codigos where correo = $1", [correo]);
    if (!(await c.query("delete from clientes where correo = $1", [correo])).rowCount) throw new Aviso("Ese cliente no existe.", 404);
    await c.query("update pedidos set nombre = 'Cliente borrado', contacto = '', direccion = '', correo = '' where correo = $1", [correo]);
  });
}

export async function quitarPromos(correo) {
  await (await base()).query("update clientes set promos = false where correo = $1", [correo]);
}

/* ---- Código para entrar ---- */
export async function guardarCodigo(correo, huella) {
  await (await base()).query(
    `insert into codigos values ($1, $2, now() + interval '10 minutes')
     on conflict (correo) do update set huella = excluded.huella, vence = excluded.vence, intentos = 0`, [correo, huella]);
}
/* Cada código sirve una vez y admite 5 intentos */
export async function usarCodigo(correo, huella) {
  const b = await base();
  const r = await b.query("update codigos set intentos = intentos + 1 where correo = $1 and vence > now() and intentos < 5 returning huella", [correo]);
  if (r.rows[0]?.huella !== huella) return false;
  return (await b.query("delete from codigos where correo = $1 and huella = $2", [correo, huella])).rowCount > 0;
}

/* ---- Novedades ---- */
export async function anotarNovedad({ clave, asunto, mensaje }) {
  const b = await base();
  const r = await b.query("insert into novedades (clave, asunto, mensaje) values ($1,$2,$3) on conflict do nothing", [clave, asunto, mensaje]);
  if (!r.rowCount) throw new Aviso("Ese mensaje ya se envió.", 409);
  return (await b.query("select correo from clientes where promos order by correo")).rows.map(x => x.correo);
}
export async function contarNovedad(clave, enviadas) {
  await (await base()).query(enviadas ? "update novedades set enviadas = $2 where clave = $1" : "delete from novedades where clave = $1 and $2 = 0", [clave, enviadas]);
}
export async function ultimaNovedad() {
  return (await (await base()).query("select asunto, creado, enviadas from novedades order by creado desc limit 1")).rows[0] ?? null;
}
