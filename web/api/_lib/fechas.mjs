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

/* Los próximos días con su cupo. Se pide a cualquier hora, como mínimo el día anterior: hoy no está `abierto`. */
export function calendario({ ajustes, cupos, ocupadas, ahora }) {
  const hoy = local(ahora).fecha;
  const dias = [];
  for (let i = 0; i <= DIAS_A_LA_VISTA; i++) {
    const fecha = sumarDias(hoy, i);
    const cupo = cupos[fecha] ?? ajustes.cupo_dia;
    const usadas = ocupadas[fecha] ?? 0;
    dias.push({ fecha, cupo, usadas, libre: Math.max(0, cupo - usadas), abierto: i > 0 });
  }
  return dias;
}
