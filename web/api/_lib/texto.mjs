/* "las 18:30 del lunes 28", en hora de Chile */
export function formatoPlazo(momento) {
  const f = o => new Intl.DateTimeFormat("es-CL", { ...o, timeZone: "America/Santiago" });
  const hora = f({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(momento));
  const p = Object.fromEntries(f({ weekday: "long", day: "numeric" }).formatToParts(new Date(momento)).map(x => [x.type, x.value]));
  return `${hora.startsWith("01") ? "la" : "las"} ${hora} del ${p.weekday} ${p.day}`;
}
export const formatoDia = fecha =>
  new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${fecha}T12:00:00Z`));
