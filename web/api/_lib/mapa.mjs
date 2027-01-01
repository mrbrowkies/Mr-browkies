import { COMUNAS } from "./validar.mjs";

/* Distancia por calle con Google Maps. Necesita GOOGLE_MAPS_KEY con las API Geocoding y Routes. */
export const hayMapa = () => Boolean(process.env.GOOGLE_MAPS_KEY);
/* Hace falta también el punto de partida, que se escribe en el panel. Si no, el envío se cobra aparte. */
export const envioActivo = ajustes => hayMapa() && Boolean(ajustes.partida);

/* Tope de consultas al día, para no pasar lo gratis de Google Maps (10.000 al mes) */
export const MAXIMO_DIARIO = 300;

/* La región también se llama Coquimbo: solo cuenta el nombre de la ciudad o de la comuna */
const DE_COMUNA = ["locality", "administrative_area_level_3"];
/* Una comuna o un sector completo no sirve para medir: tiene que ser una calle o un lugar */
const PRECISOS = ["street_address", "premise", "subpremise", "route", "intersection", "establishment"];

async function pedir(url, opciones = {}) {
  const r = await fetch(url, { ...opciones, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`Google Maps respondió ${r.status}`);
  return r.json();
}

/* Google ubicó la calle, pero no el número que escribieron: pasa con los inventados y con algunos reales que no conoce */
const LUGARES = ["premise", "subpremise", "establishment", "intersection"];
function sinNumero(x, direccion) {
  if (x.types.some(t => LUGARES.includes(t))) return false;
  const suyo = x.address_components.find(c => c.types.includes("street_number"))?.long_name.match(/\d+/g);
  if (!suyo) return x.types.includes("route");
  const escritos = (direccion.replace(/(\d)\.(?=\d{3})/g, "$1").match(/\d+/g) ?? []).map(Number);
  return !suyo.some(n => escritos.includes(Number(n)));
}

/* null si no encuentra la dirección dentro de la comuna */
export async function ubicar(direccion, comuna) {
  const q = new URLSearchParams({
    address: `${direccion}, ${comuna}, Región de Coquimbo, Chile`, components: "country:CL", region: "cl", language: "es", key: process.env.GOOGLE_MAPS_KEY,
  });
  const d = await pedir("https://maps.googleapis.com/maps/api/geocode/json?" + q);
  if (d.status === "ZERO_RESULTS") return null;
  if (d.status !== "OK") throw new Error("Geocoding: " + d.status);
  const x = d.results.find(r => r.types.some(t => PRECISOS.includes(t)) && r.address_components.some(c => c.long_name === comuna && c.types.some(t => DE_COMUNA.includes(t))));
  return x ? { latLng: { latitude: x.geometry.location.lat, longitude: x.geometry.location.lng }, nombre: x.formatted_address.replace(/, Chile$/, ""), sinNumero: sinNumero(x, direccion), parcial: x.partial_match === true, comuna } : null;
}

/* Lo que va después del número o de una coma, sin la región ni el país: ahí la gente escribe su ciudad */
const final = direccion => direccion.replace(/[\s,]+chile[\s,.]*$/i, "").replace(/[\s,]+(?:[ivx]+ )?regi[oó]n\b[^,]*$/i, "").match(/(?:\d\S*|,)\s*(\D*?)[\s,.]*$/)?.[1] ?? "";

/* "Los Pinos 12, La Serena" dice la comuna; "Av. Coquimbo 120" no */
export function comunaEscrita(direccion) {
  const c = final(direccion).match(/\b(la serena|coquimbo)(?:[\s,]+coquimbo)?$/i)?.[1].toLowerCase();
  return COMUNAS.find(x => x.toLowerCase() === c) ?? "";
}

/* La ciudad, si escribieron una que no es La Serena ni Coquimbo ("Providencia 1000, Santiago"), o "" */
const simple = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const diceCiudad = direccion => final(direccion).length > 2;
export async function otraCiudad(direccion) {
  const q = new URLSearchParams({ address: `${direccion}, Chile`, components: "country:CL", region: "cl", language: "es", key: process.env.GOOGLE_MAPS_KEY });
  const d = await pedir("https://maps.googleapis.com/maps/api/geocode/json?" + q), fin = " " + simple(final(direccion)).replace(/,/g, " ");
  for (const r of d.results ?? []) {
    const suyas = r.address_components.filter(c => c.types.some(t => [...DE_COMUNA, "administrative_area_level_2"].includes(t))).map(c => c.long_name.replace(/^Provincia de(?:l)? /, ""));
    const ciudad = suyas.find(c => fin.endsWith(" " + simple(c)));
    if (ciudad && !r.address_components.some(c => COMUNAS.includes(c.long_name) && c.types.some(t => DE_COMUNA.includes(t)))) return ciudad;
  }
  return "";
}

/* Busca en las dos comunas. Gana la que tiene el número, y después la que calza mejor. Si da lo mismo, { elegir: true }: que lo diga el cliente */
async function descubrir(direccion) {
  const [a, b] = await Promise.all(COMUNAS.map(c => ubicar(direccion, c)));
  if (!a || !b) return a ?? b;
  const puntos = x => (x.sinNumero ? 0 : 2) + (x.parcial ? 0 : 1);
  return puntos(a) === puntos(b) ? { elegir: true } : puntos(a) > puntos(b) ? a : b;
}

/* Google ordena hasta 25 paradas por consulta. Las primeras 5.000 del mes son gratis */
export const MAXIMO_PARADAS = 25;

/* La vuelta más corta: sale de la cocina, pasa por todos los puntos y regresa. Devuelve el orden, los km y los minutos manejando */
export async function ordenar(partida, puntos) {
  const cocina = { address: partida };
  const d = await pedir("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GOOGLE_MAPS_KEY, "x-goog-fieldmask": "routes.optimizedIntermediateWaypointIndex,routes.distanceMeters,routes.duration" },
    body: JSON.stringify({ origin: cocina, destination: cocina, intermediates: puntos.map(latLng => ({ location: { latLng } })), travelMode: "DRIVE", optimizeWaypointOrder: true, regionCode: "CL" }),
  });
  const r = d.routes?.[0], orden = puntos.length === 1 ? [0] : r?.optimizedIntermediateWaypointIndex;
  if (!r || orden?.length !== puntos.length || new Set(orden).size !== puntos.length || orden.some(i => !puntos[i])) throw new Error("Google Maps no entregó una ruta completa");
  return { orden, km: Math.round((r.distanceMeters ?? 0) / 1000), minutos: Math.round((parseInt(r.duration, 10) || 0) / 60) };
}

/* { km, nombre, sinNumero, comuna }, { elegir } si está en las dos comunas, o null si no ubica la dirección */
export async function medir(partida, { direccion, comuna }) {
  const lugar = comuna ? await ubicar(direccion, comuna) : await descubrir(direccion);
  if (!lugar || lugar.elegir) return lugar;
  const d = await pedir("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GOOGLE_MAPS_KEY, "x-goog-fieldmask": "routes.distanceMeters" },
    body: JSON.stringify({ origin: { address: partida }, destination: { location: { latLng: lugar.latLng } }, travelMode: "DRIVE", regionCode: "CL" }),
  });
  if (!d.routes?.length) return null;
  /* Google omite distanceMeters cuando es 0 */
  return { km: (d.routes[0].distanceMeters ?? 0) / 1000, nombre: lugar.nombre, sinNumero: lugar.sinNumero, comuna: lugar.comuna, parcial: lugar.parcial };
}
