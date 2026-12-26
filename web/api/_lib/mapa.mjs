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

/* null si no encuentra la dirección dentro de la comuna */
async function ubicar(direccion, comuna) {
  const q = new URLSearchParams({
    address: `${direccion}, ${comuna}, Región de Coquimbo, Chile`, components: "country:CL", region: "cl", language: "es", key: process.env.GOOGLE_MAPS_KEY,
  });
  const d = await pedir("https://maps.googleapis.com/maps/api/geocode/json?" + q);
  if (d.status === "ZERO_RESULTS") return null;
  if (d.status !== "OK") throw new Error("Geocoding: " + d.status);
  const x = d.results.find(r => r.types.some(t => PRECISOS.includes(t)) && r.address_components.some(c => c.long_name === comuna && c.types.some(t => DE_COMUNA.includes(t))));
  return x ? { latLng: { latitude: x.geometry.location.lat, longitude: x.geometry.location.lng }, nombre: x.formatted_address.replace(/, Chile$/, "") } : null;
}

/* { km, nombre } o null si no ubica la dirección */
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
  return { km: (d.routes[0].distanceMeters ?? 0) / 1000, nombre: lugar.nombre };
}
