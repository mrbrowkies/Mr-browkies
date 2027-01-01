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
  return x ? { latLng: { latitude: x.geometry.location.lat, longitude: x.geometry.location.lng }, nombre: x.formatted_address.replace(/, Chile$/, ""), sinNumero: sinNumero(x, direccion) } : null;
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

/* { km, nombre, sinNumero } o null si no ubica la dirección */
export async function medir(partida, { direccion, comuna }) {
  const lugar = await ubicar(direccion, comuna);
  if (!lugar) return null;
  const d = await pedir("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GOOGLE_MAPS_KEY, "x-goog-fieldmask": "routes.distanceMeters" },
    body: JSON.stringify({ origin: { address: partida }, destination: { location: { latLng: lugar.latLng } }, travelMode: "DRIVE", regionCode: "CL" }),
  });
  if (!d.routes?.length) return null;
  /* Google omite distanceMeters cuando es 0 */
  return { km: (d.routes[0].distanceMeters ?? 0) / 1000, nombre: lugar.nombre, sinNumero: lugar.sinNumero };
}
