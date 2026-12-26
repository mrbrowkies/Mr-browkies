/* Fechas en hora de Chile, como "AAAA-MM-DD" */
const ZONA = "America/Santiago";
const DIAS_A_LA_VISTA = 14;
const formato = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA,
  year: "numeric", month: "2-digit", day: "2-digit",
});

export function local(momento) {
  const p = Object.fromEntries(formato.formatToParts(momento).map(x => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}` };
}

export const sumarDias = (fecha, n) =>
  new Date(Date.parse(`${fecha}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export const esFecha = f =>
  typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f) &&
  !Number.isNaN(Date.parse(`${f}T12:00:00Z`)) && sumarDias(f, 0) === f;

/* La semana (de lunes a domingo) o el mes que contiene esa fecha, hasta hoy, y el período anterior a la misma altura */
export function periodo(tipo, fecha, hoy) {
  if (fecha > hoy) fecha = hoy;
  const inicio = f => tipo === "mes" ? f.slice(0, 8) + "01" : sumarDias(f, -((new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7));
  const desde = inicio(fecha), fin = tipo === "mes" ? sumarDias(inicio(sumarDias(desde, 31)), -1) : sumarDias(desde, 6);
  const antesFin = sumarDias(desde, -1), antesDesde = inicio(antesFin), hasta = fin > hoy ? hoy : fin;
  const largo = Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5), igual = sumarDias(antesDesde, largo);
  return { desde, fin, hasta, enCurso: fin >= hoy, antes: { desde: antesDesde, hasta: fin >= hoy && igual < antesFin ? igual : antesFin } };
}

/* Cuántas galletas caben ese día: el cupo especial del panel o, si toca reparto, el de siempre */
export const cupoDe = (fecha, { ajustes, cupos }) =>
  cupos[fecha] ?? (ajustes.dias_reparto.includes(new Date(`${fecha}T12:00:00Z`).getUTCDay()) ? ajustes.cupo_dia : 0);

/* Los próximos días con su cupo. Se pide a cualquier hora, como mínimo el día anterior: hoy no está `abierto`.
   Los días sin reparto tampoco, salvo que se les ponga un cupo especial en el panel. */
export function calendario({ ajustes, cupos, ocupadas, ahora }) {
  const hoy = local(ahora).fecha;
  const dias = [];
  for (let i = 0; i <= DIAS_A_LA_VISTA; i++) {
    const fecha = sumarDias(hoy, i);
    const reparto = ajustes.dias_reparto.includes(new Date(`${fecha}T12:00:00Z`).getUTCDay());
    const cupo = cupoDe(fecha, { ajustes, cupos });
    const usadas = ocupadas[fecha] ?? 0;
    dias.push({ fecha, reparto, cupo, usadas, libre: Math.max(0, cupo - usadas), abierto: i > 0 && (reparto || cupo > 0) });
  }
  return dias;
}
