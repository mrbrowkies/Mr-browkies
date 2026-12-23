/* Fechas en hora de Chile. Las fechas viajan como "AAAA-MM-DD" y las horas como "HH:MM". */
const ZONA = "America/Santiago";
const DIAS_A_LA_VISTA = 14;
const formato = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA, hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

export function local(momento) {
  const p = Object.fromEntries(formato.formatToParts(momento).map(x => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/* Momento exacto (ms) de una fecha y hora de Chile, con horario de verano o de invierno */
export function instante(fecha, hora) {
  const buscado = Date.parse(`${fecha}T${hora}:00Z`);
  let t = buscado;
  for (let i = 0; i < 2; i++) {
    const l = local(new Date(t));
    t += buscado - Date.parse(`${l.fecha}T${l.hora}:00Z`);
  }
  return t;
}

export const sumarDias = (fecha, n) =>
  new Date(Date.parse(`${fecha}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export const esFecha = f =>
  typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f) &&
  !Number.isNaN(Date.parse(`${f}T12:00:00Z`)) && sumarDias(f, 0) === f;

export function horasEntrega({ hora_desde, hora_hasta }) {
  const horas = [];
  for (let h = hora_desde; h <= hora_hasta; h++) horas.push(String(h).padStart(2, "0") + ":00");
  return horas;
}

/* Los próximos días con su cupo. `horas` ya descuenta la anticipación. */
export function calendario({ ajustes, cupos, ocupadas, ahora, anticipacion }) {
  const hoy = local(ahora).fecha;
  const minimo = ahora.getTime() + anticipacion * 36e5;
  const dias = [];
  for (let i = 0; i <= DIAS_A_LA_VISTA; i++) {
    const fecha = sumarDias(hoy, i);
    const cupo = cupos[fecha] ?? ajustes.cupo_dia;
    const usadas = ocupadas[fecha] ?? 0;
    dias.push({
      fecha, cupo, usadas,
      libre: Math.max(0, cupo - usadas),
      horas: horasEntrega(ajustes).filter(h => instante(fecha, h) >= minimo),
    });
  }
  return dias;
}
