import { createHash, randomBytes, randomInt } from "node:crypto";
import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";
import TIENDA from "../../datos.js";
import { calendario, cupoDe, local, sumarDias } from "./fechas.mjs";
import { aLaVenta, resumirStock } from "./stock.mjs";
import { Aviso, codigoLimpio, revisarCupo } from "./validar.mjs";

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const hayBase = () => Boolean(url());

/* Valores iniciales; después mandan los que guardes en el panel */
const AJUSTES = { cupo_dia: 120, salida: TIENDA.SALIDA, dias_reparto: TIENDA.REPARTO, pausados: [], transferencia: "", plazo: 3, respuestas: "", avisar: true, whatsapp: "", whatsapp_horario: "", partida: "", vendedor: { razon: "", rut: "", domicilio: "", representante: "" }, tramos: TIENDA.TRAMOS };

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
  /* Cada suma de stock se anota una vez: reintentarla no la repite */
  create table if not exists stock_sumas (clave text primary key, creado timestamptz not null default now());
  /* Ventas en persona que se leen de SumUp. "falta": líneas sin sabor reconocido. "fuera": las que salieron del apartado "apartado" */
  create table if not exists ventas (
    id text primary key,
    vendida timestamptz not null,
    monto int not null,
    medio text not null,
    items jsonb not null,
    falta int not null default 0,
    ignorada boolean not null default false,
    apartado int,
    fuera jsonb not null default '{}'
  );
  /* "antigua": de antes de conectar SumUp. Está solo para el resumen, no toca el stock */
  alter table ventas add column if not exists antigua boolean not null default false;
  create index if not exists ventas_vendida_idx on ventas (vendida);
  /* Cuándo se revisó por última vez algo que está afuera. "desde": lo anterior a conectarlo no se cuenta */
  create table if not exists revisiones (clave text primary key, desde timestamptz not null default now(), intento timestamptz, listo timestamptz);
  alter table revisiones add column if not exists historia boolean not null default false;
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
  /* "monto_cobro": lo que se cobra en SumUp. "recibido": cuánto se había pagado al marcarlo pagado; si después sube el total, falta la diferencia.
     "revisar": desde cuándo se puede volver a preguntar a SumUp por un cobro sin resolver */
  alter table pedidos add column if not exists monto_cobro int;
  alter table pedidos add column if not exists recibido int;
  alter table pedidos add column if not exists revisar timestamptz;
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
  /* A quiénes les falta, para seguir desde ahí si el envío se corta */
  alter table novedades add column if not exists faltan jsonb not null default '[]';
  /* Cuándo se dio de baja de las novedades: después de eso, solo vuelve si entra con su código */
  alter table clientes add column if not exists baja timestamptz;
  /* Depto, block o seña para encontrar la casa. Va aparte de la dirección para no confundir al mapa */
  alter table pedidos add column if not exists referencia text not null default '';
  alter table clientes add column if not exists referencia text not null default '';
  /* Ubicación de cada entrega, para ordenar la ruta sin volver a buscarla. Se borra al entregar o cancelar, y si no, cuando pasa el día */
  alter table pedidos add column if not exists punto jsonb;
  /* Hasta cuándo puede transferir quien pidió en la página. Al pasar, el panel avisa: no se cancela solo */
  alter table pedidos add column if not exists plazo timestamptz;
  /* La ruta de cada día: los pedidos en orden y los que no se pudieron ubicar */
  create table if not exists rutas (fecha date primary key, orden jsonb not null, fuera jsonb not null, km int not null, minutos int not null);
  /* Huella de la conexión de un pedido sin pagar, para que nadie tome todo el stock. Se borra al pagar o cuando pasa la entrega */
  alter table pedidos add column if not exists conexion text;
  /* Google ubicó la calle, pero no el número: el panel lo advierte hasta que confirmes la dirección o la corrijas */
  alter table pedidos add column if not exists sin_numero boolean not null default false;
  /* Marcó que quiere novedades y falta que lo confirme desde su correo */
  alter table pedidos add column if not exists promos boolean not null default false;
  /* Códigos de descuento personales. "nombre": para quién es. Está usado si lo tiene un pedido sin cancelar: si se cancela, vuelve a servir */
  create table if not exists cupones (codigo text primary key, creado timestamptz not null default now(), nombre text not null, pct int not null, vence date not null, enviado timestamptz);
  alter table pedidos add column if not exists cupon text;
  create index if not exists pedidos_cupon_idx on pedidos (cupon);
  create table if not exists secretos (clave text primary key, valor text not null);`;
const ESQUEMA = createHash("sha256").update(TABLAS).digest("hex");

let pool, listo, secreto;
async function base() {
  if (!pool) {
    pool = new pg.Pool({ connectionString: url(), max: 4, idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000 });
    pool.on("error", e => console.error("Conexión a la base:", e.message));
    attachDatabasePool(pool);
  }
  /* Las tablas se crean solas la primera vez y cuando cambian. Si ya están al día no se tocan: ajustarlas en cada arranque frenaba los pedidos */
  listo ??= (async () => {
    const s = await leerSecretos(pool);
    if (s.esquema === ESQUEMA && s.firma) { secreto = s.firma; return; }
    await transaccion(pool, prepararTablas);
  })().catch(e => { listo = undefined; throw e; });
  await listo;
  return pool;
}
async function leerSecretos(p) {
  try { return Object.fromEntries((await p.query("select clave, valor from secretos")).rows.map(r => [r.clave, r.valor])); }
  catch (e) { if (e.code === "42P01") return {}; throw e; }
}
async function prepararTablas(c) {
  /* El segundo candado es el de los pedidos: mientras se ajustan las tablas, esperan */
  await c.query("select pg_advisory_xact_lock(727001)");
  await c.query("select pg_advisory_xact_lock(727002)");
  await c.query(TABLAS);
  /* Firma las sesiones de clientes, los valores de envío y los enlaces de baja. Es al azar y no sale de la base:
     si se firmaran con PANEL_CLAVE, un cliente podría intentar adivinarla con lo que recibe. */
  await c.query("insert into secretos values ('firma', $1) on conflict do nothing", [randomBytes(32).toString("hex")]);
  await c.query("insert into secretos values ('esquema', $1) on conflict (clave) do update set valor = excluded.valor", [ESQUEMA]);
  secreto = (await c.query("select valor from secretos where clave = 'firma'")).rows[0].valor;
}

/* Si dos operaciones se bloquean entre sí, Postgres anula una: se repite entera */
async function transaccion(p, fn) {
  for (let i = 0; ; i++) {
    try { return await intentar(p, fn); }
    catch (e) { if (e.code !== "40P01" || i === 2) throw e; }
  }
}
async function intentar(p, fn) {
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
/* Parte de la firma de las sesiones del panel. Vacía hasta que alguien cierra sesión por primera vez */
export async function rondaPanel() { return (await (await base()).query("select valor from secretos where clave = 'panel'")).rows[0]?.valor ?? ""; }
export async function nuevaRonda() { await (await base()).query("insert into secretos values ('panel', $1) on conflict (clave) do update set valor = excluded.valor", ["." + randomBytes(16).toString("hex")]); }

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
  /* Lo vendido de un apartado ya se descuenta con el apartado: aquí solo va lo que salió del stock */
  const ve = await c.query(`select key as sabor, sum(value::int - coalesce((fuera->>key)::int, 0))::int as n from ventas, jsonb_each_text(items) where not ignorada and not antigua group by key`);
  const enPersona = Object.fromEntries(ve.rows.map(r => [r.sabor, r.n]));
  const vendidas = Object.fromEntries(TIENDA.PRODUCTS.map(({ id }) => [id, (ap.rows.find(r => r.sabor === id)?.vendidas ?? 0) + (enPersona[id] ?? 0)]));
  const suma = e => Object.fromEntries(pe.rows.filter(r => r.estado === e).map(r => [r.sabor, r.n]));
  const stock = resumirStock(Object.fromEntries(pr.rows.map(r => [r.sabor, r.producido])), suma("activo"), suma("entregado"),
    Object.fromEntries(ap.rows.map(r => [r.sabor, r.fuera])), vendidas);
  const ajustes = { ...AJUSTES, ...Object.fromEntries(aj.rows.map(r => [r.clave, r.valor])) };
  /* `cupos` y `ocupadas` traen todas las fechas que vienen, para el calendario del panel; `dias`, solo los que ve el cliente */
  const cupos = Object.fromEntries(cu.rows.map(r => [r.fecha, r.cupo]));
  const ocupadas = Object.fromEntries(oc.rows.map(r => [r.fecha, r.n]));
  const dias = calendario({ ajustes, ahora, cupos, ocupadas });
  return { hoy, ajustes, dias, cupos, ocupadas, stock, venta: aLaVenta(stock, ajustes.pausados) };
}

export async function estado(ahora = new Date()) { return leerEstado(await base(), ahora); }

const LETRAS = "ACDEFGHJKLMNPQRTUVWXY34679";
const alAzar = n => Array.from({ length: n }, () => LETRAS[randomInt(LETRAS.length)]).join("");
const codigoNuevo = () => "MB-" + alAzar(5);

/* Las horas que se dan para transferir. Si vencen de madrugada se alargan hasta las 10:00, y nunca pasan de las 08:00 del día de la entrega:
   a esa hora se hornea. La página dice lo mismo antes de confirmar (`textoPlazo` en index.html) */
export const limite = (horas, fecha, ahora = "now()") => {
  const local = `((${ahora} + make_interval(hours => ${horas}::int)) at time zone 'America/Santiago')`;
  return `(least(greatest(${local}, ${local}::date + time '10:00'), ${fecha}::date + time '08:00') at time zone 'America/Santiago')`;
};

/* Lo que se puede tener pedido en la página sin pagar. Por conexión hay más margen, porque muchos celulares salen a internet
   por la misma: hasta la mitad de lo que se hornea en un día */
const SIN_PAGAR = { pedidos: 2, galletas: 60 };
async function revisarSinPagar(c, p, conexion, hoy) {
  const r = (await c.query(`select count(*) filter (where correo = $1 or contacto = $2)::int as suyos, coalesce(sum(galletas) filter (where conexion = $3), 0)::int as juntas
    from pedidos where origen = 'web' and estado = 'activo' and not pagado and fecha >= $4 and (vence is null or vence > now())`, [p.correo, p.contacto, conexion, hoy])).rows[0];
  if (r.suyos >= SIN_PAGAR.pedidos) throw new Aviso(`Ya tienes ${r.suyos} pedidos sin pagar. Paga uno para hacer otro, o escríbenos por Instagram.`, 409);
  if (r.juntas + p.galletas > SIN_PAGAR.galletas) throw new Aviso("Hay muchas galletas pedidas sin pagar desde tu conexión. Escríbenos por Instagram y te ayudamos.", 409);
}

/* El candado hace que los pedidos entren de a uno: dos personas no pueden tomar la misma galleta */
export async function crearPedido(p, { manual = false, verificado = false, vence = null, conexion = null, conPlazo = () => false, ahora = new Date() } = {}) {
  return transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    const { ajustes, dias, venta, hoy } = await leerEstado(c, ahora);
    const previo = await c.query("select *, fecha::text as fecha from pedidos where clave = $1", [p.clave]);
    if (previo.rows[0]) return { pedido: previo.rows[0], ajustes, nuevo: false };
    if (!manual) { revisarCupo(p, venta, dias); await revisarSinPagar(c, p, conexion, hoy); }
    if (p.cupon) await revisarCupon(c, p.cupon, hoy, { quien: p });
    let codigo;
    do codigo = codigoNuevo();
    while ((await c.query("select 1 from pedidos where codigo = $1", [codigo])).rowCount);
    const r = await c.query(
      `insert into pedidos (codigo, clave, origen, fecha, nombre, contacto, comuna, direccion, pago, items, galletas, subtotal, descuento, total, envio, correo, vence, referencia, plazo, conexion, promos, sin_numero, cupon)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18, case when $19::int is not null then ${limite("$19", "$4")} end,
         $20, $21::boolean and not exists (select 1 from clientes where correo = $16 and promos), $22, $23) returning *, fecha::text as fecha`,
      [codigo, p.clave, manual ? "panel" : "web", p.fecha, p.nombre, p.contacto, p.comuna, p.direccion, p.pago,
        JSON.stringify(p.items), p.galletas, p.subtotal, p.descuento, p.total, p.envio, p.correo, vence, p.referencia, conPlazo(ajustes) ? ajustes.plazo : null, conexion, Boolean(p.promos) && !verificado, Boolean(p.sin_numero), p.cupon ?? null]);
    if (p.correo) await guardarCliente(c, p, verificado);
    return { pedido: r.rows[0], ajustes, nuevo: true };
  });
}

export async function listarPedidos(ahora = new Date()) {
  const r = await (await base()).query(
    `select id, codigo, creado, origen, fecha::text as fecha, nombre, contacto, comuna, direccion, referencia, pago, items, galletas, envio, total, correo, pagado, recibido, estado, vence, plazo, sin_numero, cupon, descuento,
       (select pct from cupones where codigo = cupon) as pct
     from pedidos where fecha >= $1 or estado = 'activo' order by fecha, id`, [sumarDias(local(ahora).fecha, -60)]);
  return r.rows;
}

/* ---- Ruta de reparto ---- */

/* Las entregas pendientes de ese día. De paso borra las ubicaciones de los días que ya pasaron */
export async function paradas(fecha) {
  const b = await base();
  await b.query("update pedidos set punto = null where punto is not null and fecha < $1", [local(new Date()).fecha]);
  return (await b.query("select id, direccion, comuna, punto from pedidos where fecha = $1 and estado = 'activo' and (vence is null or pagado) order by id", [fecha])).rows;
}
export async function guardarPunto(id, punto) { await (await base()).query("update pedidos set punto = $2 where id = $1", [id, JSON.stringify(punto)]); }
export async function guardarRuta(fecha, { orden, fuera, km, minutos }) {
  await (await base()).query(`insert into rutas values ($1,$2,$3,$4,$5)
    on conflict (fecha) do update set orden = excluded.orden, fuera = excluded.fuera, km = excluded.km, minutos = excluded.minutos`,
    [fecha, JSON.stringify(orden), JSON.stringify(fuera), km, minutos]);
}
export async function listarRutas() {
  const r = await (await base()).query("select fecha::text as fecha, orden, fuera, km, minutos from rutas where fecha >= $1", [local(new Date()).fecha]);
  return Object.fromEntries(r.rows.map(({ fecha, ...x }) => [fecha, x]));
}

/* El envío no se cambia mientras alguien está pagando con tarjeta: el cobro ya tiene su monto.
   Reactivar uno cancelado vuelve a tomar sus galletas: si ya no alcanzan o el día está lleno, se avisa, salvo que venga `igual`. */
export async function cambiarPedido(id, { pagado, estado, envio, igual, confirmada }) {
  return transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    if (estado === "activo" && !igual) {
      const p = (await c.query("select items, galletas, estado, cupon, fecha::text as fecha from pedidos where id = $1", [id])).rows[0];
      if (p?.estado === "cancelado") {
        const e = await leerEstado(c, new Date()), { stock } = e;
        const falta = TIENDA.PRODUCTS.find(x => (p.items[x.id] ?? 0) > stock[x.id].disponible);
        if (falta) throw new Aviso(`Ya no quedan ${p.items[falta.id]} ${falta.name} para ese pedido. Prepara más, o toca “Reactivar” otra vez para dejarlo igual.`, 409);
        if (p.cupon && (await c.query("select 1 from pedidos where cupon = $1 and estado <> 'cancelado'", [p.cupon])).rowCount)
          throw new Aviso(`Su código ${p.cupon} ya se usó en otro pedido. Toca “Reactivar” otra vez para dejarlo igual.`, 409);
        const cupo = cupoDe(p.fecha, e);
        if (p.fecha >= e.hoy && (e.ocupadas[p.fecha] ?? 0) + p.galletas > cupo)
          throw new Aviso(cupo ? `Con ese pedido, el día pasa el máximo de ${cupo} galletas. Toca “Reactivar” otra vez para dejarlo igual.` : "Ese día está cerrado. Toca “Reactivar” otra vez para dejarlo igual.", 409);
      }
    }
    /* Al reactivar uno cancelado, el plazo para transferir parte de nuevo */
    if (estado === "activo") {
      const { ajustes } = await leerEstado(c, new Date());
      await c.query(`update pedidos set plazo = greatest(${limite("$2", "fecha")}, now() + interval '1 hour') where id = $1 and estado = 'cancelado' and plazo is not null`, [id, ajustes.plazo]);
    }
    const r = await c.query(
      `update pedidos set pagado = coalesce($2, pagado), estado = coalesce($3, estado), envio = coalesce($4, envio), sin_numero = sin_numero and not $5::boolean,
         punto = case when coalesce($3, estado) = 'activo' then punto end,
         vence = case when $2::boolean is null and $3::text is null then vence end,
         conexion = case when coalesce($2, pagado) or coalesce($3, estado) <> 'activo' then null else conexion end,
         recibido = case when $2 then subtotal - descuento + coalesce($4, envio, 0) when not $2 then null
           else coalesce(recibido, case when pagado then total end) end,
         total = subtotal - descuento + coalesce($4, envio, 0) where id = $1 and ($4::int is null or vence is null)`, [id, pagado ?? null, estado ?? null, envio ?? null, confirmada === true]);
    return r.rowCount > 0;
  });
}

/* Corrige un pedido pendiente sin perder su código ni lo que ya pagaron. Si las galletas no cambian, conserva el precio con que se pidió.
   Si la dirección cambia, su lugar en la ruta ya no sirve */
export async function corregirPedido(id, p) {
  return transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    const a = (await c.query("select *, fecha::text as fecha from pedidos where id = $1", [id])).rows[0];
    if (!a) throw new Aviso("Ese pedido no existe.", 404);
    if (a.estado !== "activo") throw new Aviso("Solo se corrigen los pedidos pendientes. Vuelve a dejarlo pendiente primero.", 409);
    if (a.vence && !a.pagado) throw new Aviso("Están pagando ese pedido con tarjeta. Cuando termine, podrás corregirlo.", 409);
    const iguales = TIENDA.PRODUCTS.every(x => (a.items[x.id] ?? 0) === (p.items[x.id] ?? 0));
    const pct = a.cupon && (await c.query("select pct from cupones where codigo = $1", [a.cupon])).rows[0]?.pct;
    const subtotal = iguales ? a.subtotal : p.subtotal, descuento = iguales ? a.descuento : TIENDA.calcular(p.items, 0, pct).desc;
    const movio = a.direccion !== p.direccion || a.comuna !== p.comuna, pago = a.pago === "Tarjeta" ? a.pago : p.pago;
    await c.query(
      `update pedidos set items = $2, galletas = $3, subtotal = $4, descuento = $5, envio = $6, total = $4::int - $5::int + coalesce($6::int, 0),
         recibido = coalesce(recibido, case when pagado then total end), nombre = $7, contacto = $8, direccion = $9, referencia = $10, comuna = $11, pago = $12,
         plazo = case when plazo is not null and $12 <> 'Efectivo' then least(plazo, ($13::date + time '08:00') at time zone 'America/Santiago') end,
         punto = case when $14 then null else punto end, sin_numero = case when $14 then $15 else sin_numero end, fecha = $13 where id = $1`,
      [id, JSON.stringify(p.items), p.galletas, subtotal, descuento, p.envio, p.nombre, p.contacto, p.direccion, p.referencia, p.comuna, pago, p.fecha, movio, Boolean(p.sin_numero)]);
    if (movio) await c.query(`update rutas set orden = coalesce((select jsonb_agg(x) from jsonb_array_elements(orden::jsonb) x where x <> to_jsonb($1::int)), '[]'),
      fuera = coalesce((select jsonb_agg(x) from jsonb_array_elements(fuera::jsonb) x where x <> to_jsonb($1::int)), '[]') where fecha = $2`, [id, a.fecha]);
  });
}

/* ---- pago con tarjeta ---- */
export async function buscarPedido(por, valor) {
  const campo = { id: "id", clave: "clave", cobro: "cobro" }[por];
  return (await (await base()).query(`select *, fecha::text as fecha from pedidos where ${campo} = $1`, [valor])).rows[0] ?? null;
}
/* false si el pedido ya se soltó: ese cobro no se le muestra a nadie */
export async function guardarCobro(id, cobro, monto) {
  return (await (await base()).query("update pedidos set cobro = $2, monto_cobro = $3 where id = $1 and estado = 'activo' and vence is not null", [id, cobro, monto])).rowCount > 0;
}
/* Devuelve el pedido solo la primera vez. Si ya se había cancelado, vuelve: la plata está pagada. */
export async function marcarCobrado(id) {
  return (await (await base()).query("update pedidos set pagado = true, recibido = coalesce(monto_cobro, total), vence = null, conexion = null, estado = case when estado = 'cancelado' then 'activo' else estado end where id = $1 and not pagado returning *, fecha::text as fecha", [id])).rows[0] ?? null;
}
/* Lo soltado se sigue revisando un día, por si el pago entró justo después */
export async function soltarReserva(id) {
  await (await base()).query("update pedidos set estado = 'cancelado', vence = null, revisar = now() + interval '2 minutes' where id = $1 and vence is not null and not pagado", [id]);
}
/* Cuando no se pudo abrir el cobro. Si otro intento del mismo pedido sí lo abrió, no lo toca */
export async function soltarSinCobro(id) {
  await (await base()).query("update pedidos set estado = 'cancelado', vence = null where id = $1 and vence is not null and cobro is null and not pagado", [id]);
}
export async function dejarDeRevisar(id) { await (await base()).query("update pedidos set revisar = null where id = $1", [id]); }
/* Toma los que toca revisar y los aparta un rato, para no preguntar por lo mismo en cada visita */
export async function cobrosPorRevisar() {
  return (await (await base()).query(
    `update pedidos set revisar = now() + case when estado = 'activo' then interval '1 minute' else interval '10 minutes' end
     where id in (select id from pedidos where not pagado and (
         (estado = 'activo' and vence < now() and (revisar is null or revisar < now()))
         or (estado = 'cancelado' and cobro is not null and revisar < now() and creado > now() - interval '1 day'))
       order by estado, vence limit 10 for update skip locked)
     returning *, fecha::text as fecha`)).rows;
}

/* "sumar": lo que acabas de preparar. "contar": lo que hay realmente, contado a mano. */
export async function cambiarStock(modo, cantidades, clave) {
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    if (clave && !(await c.query("insert into stock_sumas (clave) values ($1) on conflict do nothing", [clave])).rowCount) return;
    /* Lo que falta aclarar se descuenta después: si ya se contó sin esas galletas, saldrían dos veces */
    if (modo === "contar") {
      if ((await c.query("select 1 from ventas where falta > 0 and not ignorada and not antigua limit 1")).rowCount)
        throw new Aviso("Antes de contar, dinos en Ventas qué galletas eran las ventas sin sabor. Si no, se descontarían dos veces.", 409);
      const a = (await c.query("select lugar from apartados where sobraron is null and items ?| $1::text[] limit 1", [Object.keys(cantidades)])).rows[0];
      if (a) throw new Aviso(`Antes de contar, cierra en Apartar la salida a ${a.lugar}. Si no, esas galletas se descontarían dos veces.`, 409);
    }
    const { stock } = await leerEstado(c, new Date());
    for (const [id, q] of Object.entries(cantidades)) {
      const suma = modo === "sumar" ? q : modo === "restar" ? -q : q - stock[id].listas;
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
    await repartirApartado(c, id);
  });
}
export async function listarApartados() {
  return (await (await base()).query("select id, creado, cerrado, lugar, items, sobraron, (select coalesce(jsonb_object_agg(sabor, n), '{}') from (select key as sabor, sum(value::int)::int as n from ventas, jsonb_each_text(fuera) where apartado = apartados.id and not ignorada group by key) v) as sumup from apartados where cerrado is null or cerrado > now() - interval '60 days' order by creado desc")).rows;
}

/* ---- Ventas en persona (SumUp) ---- */

/* Desde cuándo contar, o null si otra visita lo revisó hace menos de un minuto */
export async function tomarTurno(clave, ahora) {
  const b = await base();
  await b.query("insert into revisiones (clave) values ($1) on conflict do nothing", [clave]);
  return (await b.query("update revisiones set intento = now() where clave = $1 and ($2 or intento is null or intento < now() - interval '1 minute') returning desde", [clave, ahora])).rows[0]?.desde ?? null;
}
export async function turnoListo(clave) { await (await base()).query("update revisiones set listo = now() where clave = $1", [clave]); }
export async function ultimaRevision(clave) {
  return (await (await base()).query("select listo, intento > coalesce(listo, desde) + interval '3 minutes' as atrasada from revisiones where clave = $1", [clave])).rows[0] ?? null;
}
export async function ventasConocidas(ids) {
  return new Set((await (await base()).query("select id from ventas where id = any($1)", [ids])).rows.map(r => r.id));
}

/* Reparte lo vendido de un apartado: no puede ser más de lo que se llevó menos lo que sobró. El resto salió del stock */
async function repartirApartado(c, id) {
  const a = (await c.query("select items, sobraron from apartados where id = $1", [id])).rows[0];
  if (!a) return;
  const queda = Object.fromEntries(Object.entries(a.items).map(([k, n]) => [k, n - (a.sobraron?.[k] ?? 0)]));
  for (const v of (await c.query("select id, items from ventas where apartado = $1 and not ignorada order by vendida, id", [id])).rows) {
    const fuera = {};
    for (const [k, n] of Object.entries(v.items)) {
      const x = Math.min(n, queda[k] ?? 0);
      if (x > 0) { fuera[k] = x; queda[k] -= x; }
    }
    await c.query("update ventas set fuera = $2 where id = $1", [v.id, JSON.stringify(fuera)]);
  }
}
/* Si andabas con galletas apartadas de ese sabor, la venta se toma de ahí: así no se descuenta dos veces */
async function ubicarVenta(c, id) {
  const antes = (await c.query("select apartado from ventas where id = $1", [id])).rows[0]?.apartado;
  const { apartado } = (await c.query(`update ventas v set fuera = '{}', apartado = case when ignorada then null else
      (select a.id from apartados a where a.creado <= v.vendida and (a.cerrado is null or a.cerrado >= v.vendida)
         and exists (select 1 from jsonb_object_keys(v.items) k where a.items ? k) order by a.creado desc limit 1) end
    where id = $1 returning apartado`, [id])).rows[0];
  for (const a of new Set([antes, apartado])) if (a) await repartirApartado(c, a);
}
export async function guardarVentas(ventas) {
  if (!ventas.length) return;
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    for (const v of ventas) {
      const r = await c.query("insert into ventas (id, vendida, monto, medio, items, falta, ignorada) values ($1,$2,$3,$4,$5,$6,$7) on conflict do nothing",
        [v.id, v.vendida, v.monto, v.medio, JSON.stringify(v.items), v.falta, v.ignorada]);
      if (r.rowCount) await ubicarVenta(c, v.id);
    }
  });
}
/* Lo vendido antes de conectar SumUp: se trae una sola vez. Repetir una página no la duplica */
export async function faltaHistoria(clave) {
  return (await (await base()).query("select desde from revisiones where clave = $1 and not historia", [clave])).rows[0]?.desde ?? null;
}
export async function historiaLista(clave) { await (await base()).query("update revisiones set historia = true where clave = $1", [clave]); }
export async function guardarAntiguas(ventas) {
  if (ventas.length) await (await base()).query(`insert into ventas (id, vendida, monto, medio, items, falta, ignorada, antigua)
    select id, vendida, monto, medio, items, falta, ignorada, true from jsonb_to_recordset($1::jsonb) as v(id text, vendida timestamptz, monto int, medio text, items jsonb, falta int, ignorada boolean) on conflict do nothing`, [JSON.stringify(ventas)]);
}
/* Lo que dices tú en el panel: qué sabores eran, o que esa venta no descuente */
export async function corregirVenta(id, { items, ignorada }) {
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    const r = await c.query("update ventas set items = coalesce($2::jsonb, items), falta = case when $2::jsonb is null then falta else 0 end, ignorada = $3 where id = $1 and not antigua", [id, items ? JSON.stringify(items) : null, ignorada]);
    if (!r.rowCount) throw new Aviso("No encontramos esa venta.", 404);
    await ubicarVenta(c, id);
  });
}
/* Todas las que esperan sabor y las de la última semana */
export async function listarVentas() {
  return (await (await base()).query("select id, vendida, monto, medio, items, falta, ignorada, apartado from ventas where medio <> 'Página' and not antigua and ((falta > 0 and not ignorada) or vendida > now() - interval '7 days') order by vendida desc, id limit 300")).rows;
}

/* ---- Resumen de ventas ---- */

/* Lo vendido entre dos fechas. Un pedido cuenta el día de su entrega, si está pagado o entregado, y el envío va aparte.
   Lo de SumUp cuenta el día del cobro; lo que marcaste "No descontar" no suma, pero una devolución sí resta.
   Los pedidos anotados en el panel son los que llegan por Instagram.
   "salidas": lo vendido de un apartado que no pasó por SumUp, del que solo se sabe cuántas fueron. */
export async function resumirVentas(desde, hasta) {
  const b = await base(), dia = "(vendida at time zone 'America/Santiago')::date between $1 and $2", cuenta = "fecha between $1 and $2 and estado <> 'cancelado' and (pagado or estado = 'entregado')";
  const [ped, pedS, ven, venS, sal, sin] = (await Promise.all([
    `select origen as canal, count(*)::int as ventas, sum(subtotal - descuento)::int as monto, coalesce(sum(envio), 0)::int as envios from pedidos where ${cuenta} group by origen`,
    `select origen as canal, key as sabor, sum(value::int)::int as n from pedidos, jsonb_each_text(items) where ${cuenta} group by origen, key`,
    `select count(*) filter (where not ignorada)::int as ventas, coalesce(sum(monto) filter (where not ignorada or monto < 0), 0)::int as monto, count(*) filter (where falta > 0 and not ignorada and not antigua)::int as sin_sabor, count(*) filter (where falta > 0 and not ignorada and antigua)::int as antiguas from ventas where medio <> 'Página' and ${dia}`,
    `select key as sabor, sum(value::int)::int as n from ventas, jsonb_each_text(items) where not ignorada and ${dia} group by key`,
    `select key as sabor, sum(value::int - (sobraron->>key)::int - coalesce((select sum((v.fuera->>key)::int) from ventas v where v.apartado = a.id and not v.ignorada), 0))::int as n
       from apartados a, jsonb_each_text(items) where sobraron is not null and (creado at time zone 'America/Santiago')::date between $1 and $2 group by key`,
    `select count(*)::int as n from pedidos where fecha between $1 and $2 and estado = 'activo' and not pagado and vence is null`,
  ].map(q => b.query(q, [desde, hasta])))).map(r => r.rows);
  const canal = (datos, filas) => ({ ventas: 0, monto: 0, ...datos, sabores: Object.fromEntries(filas.filter(f => f.n > 0).map(f => [f.sabor, f.n])) });
  const pedidos = c => { const { ventas = 0, monto = 0 } = ped.find(p => p.canal === c) ?? {}; return canal({ ventas, monto }, pedS.filter(p => p.canal === c)); };
  const canales = { pagina: pedidos("web"), instagram: pedidos("panel"), persona: canal({ ventas: ven[0].ventas, monto: ven[0].monto }, venS), salidas: canal({}, sal) };
  return { canales, monto: Object.values(canales).reduce((a, c) => a + c.monto, 0), envios: ped.reduce((a, p) => a + p.envios, 0), sinSabor: ven[0].sin_sabor, antiguas: ven[0].antiguas, sinMarcar: sin[0].n };
}
/* Lo vendido cada día, con las mismas reglas del resumen. Los días sin ventas no vienen */
export async function ventasPorDia(desde, hasta) {
  return (await (await base()).query(`select dia::text as dia, sum(monto)::int as monto, sum(n)::int as ventas from (
      select fecha as dia, subtotal - descuento as monto, 1 as n from pedidos where estado <> 'cancelado' and (pagado or estado = 'entregado')
      union all select (vendida at time zone 'America/Santiago')::date, monto, case when ignorada then 0 else 1 end from ventas where medio <> 'Página' and (not ignorada or monto < 0)
    ) v where dia between $1 and $2 group by 1 order by 1`, [desde, hasta])).rows;
}
/* Desde qué día se leen las ventas de SumUp. null si ya están también las anteriores */
export async function inicioVentas() {
  return (await (await base()).query("select (desde at time zone 'America/Santiago')::date::text as dia from revisiones where clave = 'sumup' and not historia")).rows[0]?.dia ?? null;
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

/* `excedido` cuenta un intento y dice si `quien` ya pasó el máximo en ese plazo */
export async function cuantosIntentos(tipo) {
  return (await (await base()).query("select count(*)::int as n from intentos where tipo = $1 and creado > now() - interval '1 day'", [tipo])).rows[0].n;
}
export async function excedido(tipo, quien, maximo, minutos) {
  const b = await base();
  await b.query("delete from intentos where creado < now() - interval '1 day'");
  await b.query("insert into intentos (tipo, quien) values ($1,$2)", [tipo, quien]);
  const r = await b.query("select count(*)::int as n from intentos where tipo = $1 and quien = $2 and creado > now() - make_interval(mins => $3)", [tipo, quien, minutos]);
  return r.rows[0].n > maximo;
}

/* ---- Códigos de descuento ---- */

const LIBRE = "not exists (select 1 from pedidos p where p.cupon = cupones.codigo and p.estado <> 'cancelado')";
/* Devuelve el código si sirve. `clave`: el pedido que se está reintentando no cuenta como otro uso.
   `quien`: al confirmar, para ver que sea su primer pedido */
async function revisarCupon(c, codigo, hoy, { clave = "", quien } = {}) {
  const no = t => { throw new Aviso(t, 409, "codigo"); };
  const q = (await c.query(`select codigo, pct, vence::text as vence, exists (select 1 from pedidos p where p.cupon = cupones.codigo and p.estado <> 'cancelado' and p.clave <> $2) as usado
    from cupones where codigo = $1`, [codigoLimpio(codigo), clave])).rows[0];
  if (!q) no("Ese código no existe. Revisa que esté bien escrito.");
  if (q.usado) no("Ese código ya se usó.");
  if (q.vence < hoy) no("Ese código ya venció.");
  if (quien && (await c.query("select 1 from pedidos where estado <> 'cancelado' and ((correo <> '' and correo = $1) or (contacto <> '' and contacto = $2)) limit 1", [quien.correo, quien.contacto])).rowCount)
    no("Ese código es para el primer pedido y ya hay uno con ese correo o contacto.");
  return { codigo: q.codigo, pct: q.pct, vence: q.vence };
}
export async function leerCupon(codigo, clave) { return revisarCupon(await base(), codigo, local(new Date()).fecha, { clave: typeof clave === "string" ? clave : "" }); }
export async function hayCupones() { return (await (await base()).query(`select 1 from cupones where vence >= $1 and ${LIBRE} limit 1`, [local(new Date()).fecha])).rowCount > 0; }

/* Quien ya tiene uno que sirve no recibe otro: así, repetir la lista no regala dos veces */
export async function crearCupones({ nombres, pct, vence }) {
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    const tienen = new Set((await c.query(`select nombre from cupones where vence >= $1 and ${LIBRE}`, [local(new Date()).fecha])).rows.map(r => r.nombre)), faltan = nombres.filter(n => !tienen.has(n));
    if (!faltan.length) throw new Aviso(nombres.length === 1 ? `${nombres[0]} ya tiene un código sin usar.` : "Todos ellos ya tienen un código sin usar.", 409);
    for (const n of faltan) while (!(await c.query("insert into cupones (codigo, nombre, pct, vence) values ($1,$2,$3,$4) on conflict do nothing", ["MRB-" + alAzar(6), n, pct, vence])).rowCount);
  });
}
export async function listarCupones() {
  return (await (await base()).query(`select c.codigo, c.creado, c.nombre, c.pct, c.vence::text as vence, c.enviado, p.id, p.codigo as pedido, p.nombre as cliente, p.descuento, p.total
    from cupones c left join lateral (select * from pedidos where cupon = c.codigo and estado <> 'cancelado' order by id desc limit 1) p on true order by c.creado desc, c.nombre`)).rows;
}
export async function marcarCupon(codigo) { await (await base()).query("update cupones set enviado = coalesce(enviado, now()) where codigo = $1", [codigo]); }
/* Borrarlo lo anula. Uno usado queda, para saber de dónde salió ese descuento */
export async function borrarCupon(codigo) {
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    if (!(await c.query(`delete from cupones where codigo = $1 and ${LIBRE}`, [codigo])).rowCount) throw new Aviso("Ese código ya se usó o ya no existe.", 409);
  });
}
/* Al borrar los datos de alguien: los suyos sin usar se eliminan y los usados quedan sin nombre */
async function soltarCupones(c, contacto, correo) {
  const suyos = "((nombre <> '' and nombre = $1) or codigo in (select cupon from pedidos where cupon is not null and (($2 <> '' and correo = $2) or ($1 <> '' and contacto = $1))))";
  const r = await c.query(`delete from cupones where ${suyos} and ${LIBRE}`, [contacto, correo]);
  return r.rowCount + (await c.query(`update cupones set nombre = '' where ${suyos}`, [contacto, correo])).rowCount;
}

/* ---- Clientes ---- */

/* `verificado`: entró con el código de su correo. Si no, cualquiera pudo escribir ese correo:
   se crea la ficha, pero no se cambian los datos de una que ya existe, y las novedades esperan a que las confirme
   desde su correo (confirmarPromos). */
async function guardarCliente(c, p, verificado) {
  await c.query(
    `insert into clientes (correo, nombre, contacto, comuna, direccion, promos, promos_desde, referencia)
     values ($1,$2,$3,$4,$5,$6::boolean, case when $6 then now() end, $8)
     on conflict (correo) do update set
       nombre = case when $7::boolean then excluded.nombre else clientes.nombre end,
       contacto = case when $7 then excluded.contacto else clientes.contacto end,
       comuna = case when $7 then excluded.comuna else clientes.comuna end,
       direccion = case when $7 then excluded.direccion else clientes.direccion end,
       referencia = case when $7 then excluded.referencia else clientes.referencia end,
       baja = case when not $7 or excluded.promos = clientes.promos then clientes.baja when excluded.promos then null else now() end,
       promos = case when $7 then excluded.promos else clientes.promos end,
       promos_desde = case when $7 and excluded.promos and not clientes.promos then now() else clientes.promos_desde end`,
    [p.correo, p.nombre, p.contacto, p.comuna, p.direccion, verificado && p.promos, verificado, p.referencia]);
}

export async function leerCliente(correo) {
  const r = await (await base()).query("select correo, nombre, contacto, comuna, direccion, referencia, promos from clientes where correo = $1", [correo]);
  return r.rows[0] ?? null;
}

export async function listarClientes() {
  const r = await (await base()).query(
    `with v as (select * from pedidos where estado <> 'cancelado' and correo <> ''),
       s as (select correo, key as sabor, row_number() over (partition by correo order by sum(value::int) desc, key) as lugar
             from v, jsonb_each_text(items) group by correo, key)
     select c.correo, c.nombre, c.contacto, c.comuna, c.direccion, c.referencia, c.promos,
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
    await soltarCupones(c, (await c.query("select contacto from clientes where correo = $1", [correo])).rows[0]?.contacto ?? "", correo);
    if (!(await c.query("delete from clientes where correo = $1", [correo])).rowCount) throw new Aviso("Ese cliente no existe.", 404);
    await c.query("update novedades set faltan = faltan - $1::text", [correo]);
    await c.query("update pedidos set nombre = 'Cliente borrado', contacto = '', direccion = '', referencia = '', punto = null, conexion = null, correo = '' where correo = $1", [correo]);
  });
}

/* Lo que se sabe de alguien, para entregárselo si lo pide. Con ficha se busca por correo; los pedidos anotados a mano, por contacto */
const SUYOS = "(($1 <> '' and correo = $1) or ($2 <> '' and correo = '' and contacto = $2))";
export async function datosDe({ correo = "", contacto = "" }) {
  const b = await base();
  return { ficha: correo ? await leerCliente(correo) : null, pedidos: (await b.query(
    `select codigo, creado, fecha::text as fecha, nombre, contacto, comuna, direccion, referencia, pago, items, galletas, envio, total, estado from pedidos where ${SUYOS} order by fecha, id`, [correo, contacto])).rows,
    cupones: (await b.query(`select codigo, vence::text as vence from cupones where (nombre <> '' and (nombre = $2 or nombre = (select contacto from clientes where correo = $1)))
      or codigo in (select cupon from pedidos where ${SUYOS}) order by creado`, [correo, contacto])).rows };
}
/* Lo mismo que borrarCliente, para quien pidió por Instagram y no tiene ficha */
export async function borrarContacto(contacto) {
  await transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    if ((await c.query(`select 1 from pedidos where ${SUYOS} and estado = 'activo'`, ["", contacto])).rowCount)
      throw new Aviso("Tiene un pedido pendiente. Entrégalo o cancélalo antes de borrar sus datos.", 409);
    const codigos = await soltarCupones(c, contacto, "");
    if (!(await c.query(`update pedidos set nombre = 'Cliente borrado', contacto = '', direccion = '', referencia = '', punto = null, conexion = null where ${SUYOS}`, ["", contacto])).rowCount && !codigos)
      throw new Aviso("No hay pedidos anotados con ese contacto.", 404);
  });
}

/* Una vez al día borra los datos de quien no pide hace 2 años, contados desde su última entrega. Las ventas quedan, sin nombre.
   Cada persona se reconoce por su correo o, si se anotó a mano, por su contacto. Con un pedido pendiente no se toca nada */
export async function borrarAntiguos(ahora = new Date()) {
  const hoy = local(ahora).fecha, quien = "coalesce(nullif(correo, ''), nullif(contacto, ''), 'pedido ' || id)";
  return transaccion(await base(), async c => {
    const toca = await c.query(`insert into revisiones (clave, listo) values ('antiguos', $1)
      on conflict (clave) do update set listo = excluded.listo where revisiones.listo < excluded.listo - interval '1 day' returning 1`, [ahora]);
    if (!toca.rowCount) return 0;
    await c.query("select pg_advisory_xact_lock(727002)");
    /* Los pagos con tarjeta que nunca se hicieron no son pedidos: se borran a los 2 días, con la ficha de quien no tiene otro */
    await c.query("update pedidos set conexion = null where conexion is not null and fecha < $1", [hoy]);
    /* Los códigos vencidos hace 3 meses: se borran los que nadie usó, y los demás quedan sin nombre */
    await c.query(`delete from cupones where vence < $1::date - 90 and ${LIBRE}`, [hoy]);
    await c.query("update cupones set nombre = '' where nombre <> '' and vence < $1::date - 90", [hoy]);
    await c.query(`with fuera as (delete from pedidos where origen = 'web' and pago = 'Tarjeta' and estado = 'cancelado' and not pagado and recibido is null and creado < now() - interval '2 days' returning id, correo)
      delete from clientes where not promos and correo in (select correo from fuera) and not exists (select 1 from pedidos p where p.correo = clientes.correo and p.id not in (select id from fuera))`);
    const vigentes = `(select ${quien} from pedidos where estado = 'activo' or fecha >= $1::date - interval '2 years')`;
    const fuera = (await c.query(`delete from clientes where creado < $1::date - interval '2 years' and correo not in ${vigentes} returning correo`, [hoy])).rows.map(x => x.correo);
    if (fuera.length) {
      await c.query("delete from codigos where correo = any($1)", [fuera]);
      await c.query("update novedades set faltan = faltan - $1::text[]", [fuera]);
    }
    const r = await c.query(`update pedidos set nombre = 'Cliente borrado', contacto = '', direccion = '', referencia = '', punto = null, conexion = null, correo = ''
      where nombre <> 'Cliente borrado' and ${quien} not in ${vigentes}`, [hoy]);
    return r.rowCount + fuera.length;
  });
}

/* Abrió el enlace de su correo: vale también para quien se había dado de baja. false si ya no hay ficha */
export async function confirmarPromos(correo) {
  const b = await base();
  await b.query("update pedidos set promos = false where correo = $1 and promos", [correo]);
  return (await b.query("update clientes set promos_desde = case when promos then promos_desde else now() end, promos = true, baja = null where correo = $1", [correo])).rowCount > 0;
}
export async function quitarPromos(correo) {
  await (await base()).query("update clientes set promos = false, baja = now() where correo = $1", [correo]);
}

/* Para avisar en el panel si hoy no salió algún correo de un pedido */
export async function anotarFallaCorreo() { await (await base()).query("insert into revisiones (clave, intento) values ('correo', now()) on conflict (clave) do update set intento = now()"); }
export async function correoConFallas() { return (await (await base()).query("select 1 from revisiones where clave = 'correo' and intento > now() - interval '1 day'")).rowCount > 0; }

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
/* Devuelve a quiénes enviar. Si ese mensaje quedó a medias, solo a los que faltan y todavía aceptan recibirlas */
export async function anotarNovedad({ clave, asunto, mensaje }) {
  const b = await base();
  const r = await b.query(`insert into novedades (clave, asunto, mensaje, faltan)
    values ($1,$2,$3,(select coalesce(jsonb_agg(correo order by correo), '[]') from clientes where promos)) on conflict do nothing returning faltan`, [clave, asunto, mensaje]);
  if (r.rowCount) return r.rows[0].faltan;
  const n = (await b.query("select asunto, mensaje, faltan from novedades where clave = $1", [clave])).rows[0];
  if (!n?.faltan.length) throw new Aviso("Ese mensaje ya se envió.", 409);
  if (n.asunto !== asunto || n.mensaje !== mensaje) throw new Aviso("Ese mensaje ya se envió a una parte. Usa “Enviar a los que faltan”, o recarga el panel para enviar uno distinto.", 409);
  const correos = (await b.query("select correo from clientes where promos and $1::jsonb ? correo order by correo", [JSON.stringify(n.faltan)])).rows.map(x => x.correo);
  /* Quien se dio de baja entremedio ya no cuenta como pendiente */
  await b.query("update novedades set faltan = $2 where clave = $1", [clave, JSON.stringify(correos)]);
  if (!correos.length) throw new Aviso("Ya no queda nadie pendiente de recibirla.", 409);
  return correos;
}
/* Se llama después de cada tanda, para que lo enviado quede anotado aunque lo demás falle */
export async function anotarTanda(clave, correos) {
  await (await base()).query("update novedades set enviadas = enviadas + (select count(*) from jsonb_array_elements_text(faltan) f where f = any($2::text[])), faltan = faltan - $2::text[] where clave = $1", [clave, correos]);
}
/* Si no le llegó a nadie, se puede corregir y volver a enviar */
export async function soltarNovedad(clave) { await (await base()).query("delete from novedades where clave = $1 and enviadas = 0", [clave]); }
export async function ultimaNovedad() {
  return (await (await base()).query("select clave, asunto, mensaje, creado, enviadas, jsonb_array_length(faltan) as faltan from novedades order by creado desc limit 1")).rows[0] ?? null;
}

/* ---- respaldo ----
   Copia de todo lo que no se puede volver a escribir. Quedan afuera los códigos de entrada, los intentos y la firma de las sesiones */
const RESPALDO = ["ajustes", "dias", "stock", "stock_sumas", "apartados", "ventas", "revisiones", "pedidos", "clientes", "novedades", "rutas", "cupones"];
/* Las que se sumaron después: un respaldo anterior no las trae */
const NUEVAS = ["cupones"];
export async function respaldar() {
  return transaccion(await base(), async c => {
    /* Una sola foto: un pedido que entra justo ahora no queda a medias entre dos tablas */
    await c.query("set transaction isolation level repeatable read");
    const tablas = {};
    for (const t of RESPALDO) tablas[t] = (await c.query(`select coalesce(jsonb_agg(to_jsonb(t)), '[]') as filas from ${t} t`)).rows[0].filas;
    return { negocio: "Mr. Browkies", version: 1, creado: new Date().toISOString(), tablas };
  });
}
export async function anotarRespaldo() { await (await base()).query("insert into revisiones (clave, listo) values ('respaldo', now()) on conflict (clave) do update set listo = now()"); }
export async function ultimoRespaldo() { return (await (await base()).query("select listo from revisiones where clave = 'respaldo'")).rows[0]?.listo ?? null; }

/* Solo en una base sin pedidos ni clientes: nunca pisa datos. O entra todo o no entra nada */
export async function restaurar(r) {
  if (r?.negocio !== "Mr. Browkies" || r.version !== 1 || RESPALDO.some(t => !Array.isArray(r.tablas?.[t]) && !(r.tablas && NUEVAS.includes(t) && r.tablas[t] === undefined))) throw new Error("Ese archivo no es un respaldo de Mr. Browkies.");
  return transaccion(await base(), async c => {
    await c.query("select pg_advisory_xact_lock(727002)");
    if ((await c.query("select 1 from pedidos union all select 1 from clientes limit 1")).rowCount) throw new Error("Esa base ya tiene pedidos o clientes. Usa una vacía.");
    const cuantas = {};
    for (const t of RESPALDO) {
      const filas = r.tablas[t] ?? [], suyas = (await c.query("select column_name as c from information_schema.columns where table_schema = current_schema() and table_name = $1", [t])).rows.map(x => x.c);
      await c.query(`delete from ${t}`);
      /* Las columnas que no trae un respaldo antiguo quedan con su valor de fábrica */
      const cols = suyas.filter(x => filas.length && x in filas[0]).map(x => `"${x}"`).join(", ");
      if (filas.length) await c.query(`insert into ${t} (${cols}) select ${cols} from jsonb_populate_recordset(null::${t}, $1::jsonb)`, [JSON.stringify(filas)]);
      if (suyas.includes("id") && t !== "ventas") await c.query(`select setval(pg_get_serial_sequence('${t}', 'id'), coalesce(max(id), 0) + 1, false) from ${t}`);
      cuantas[t] = filas.length;
    }
    return cuantas;
  });
}
