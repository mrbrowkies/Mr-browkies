import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { waitUntil } from "@vercel/functions";
import { hayBase, rondaPanel } from "./db.mjs";
import { Aviso } from "./validar.mjs";

export const json = (datos, estado = 200, extra = {}) =>
  new Response(JSON.stringify(datos), { status: estado, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });

export async function leer(request) {
  /* Exigir JSON impide que otra página envíe formularios a tu nombre */
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new Aviso("Formato no válido.", 415);
  const t = await request.text();
  if (t.length > 10000) throw new Aviso("El mensaje es demasiado largo.", 413);
  try { return JSON.parse(t); } catch { throw new Aviso("Formato no válido."); }
}

/* Envuelve cada ruta: los avisos llegan al cliente y los errores internos solo quedan en el registro */
export const ruta = fn => async (request, contexto) => {
  if (!hayBase()) return json({ error: "Los pedidos por la página aún no están activos." }, 503);
  try { return await fn(request, contexto); }
  catch (e) {
    if (e instanceof Aviso) return json({ error: e.message, campo: e.campo }, e.estado);
    console.error(e);
    return json({ error: "Algo falló de nuestro lado. Inténtalo de nuevo o escríbenos por Instagram." }, 500);
  }
};

/* Sigue trabajando después de responder. Netlify lo ofrece en el contexto; Vercel, en su paquete */
export const despues = (contexto, promesa) =>
  typeof contexto?.waitUntil === "function" ? contexto.waitUntil(promesa) : waitUntil(promesa);

/* Una conexión IPv6 de casa trae millones de direcciones: se cuenta la red (los primeros 4 grupos), no cada una */
export const red = ip => {
  if (!ip.includes(":")) return ip;
  if (ip.includes(".")) return ip.split(":").pop();
  const [a, b] = ip.toLowerCase().split("::").map(x => x ? x.split(":") : []);
  const grupos = b ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
  return grupos.slice(0, 4).map(x => x.replace(/^0+(?=.)/, "")).join(":");
};
/* No se guarda la IP, solo una huella para limitar abusos */
export const huella = request => {
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  return createHash("sha256").update("mrb:" + (process.env.PANEL_CLAVE ?? "") + red(ip)).digest("hex").slice(0, 32);
};

/* ---- Sesión del panel ---- */
const DIAS = 30, COOKIE = "mrb_panel";
export const igual = (a, b) => {
  const h = x => createHash("sha256").update(x).digest();
  return timingSafeEqual(h(a), h(b));
};
/* La ronda cambia al cerrar sesión: desde ahí no sirve ninguna cookie anterior, tampoco una copiada */
const firma = async vence => createHmac("sha256", "mrb-panel:" + process.env.PANEL_CLAVE).update(vence + await rondaPanel()).digest("hex");

export function exigirClave() {
  if ((process.env.PANEL_CLAVE ?? "").length < 10)
    throw new Aviso("Falta configurar PANEL_CLAVE en el hosting, con al menos 10 caracteres.", 503);
}
export const claveCorrecta = c => typeof c === "string" && igual(c, process.env.PANEL_CLAVE);
export async function cookieSesion(abrir) {
  const vence = Date.now() + DIAS * 864e5;
  return `${COOKIE}=${abrir ? `${vence}.${await firma(vence)}` : ""}; Path=/api/panel; HttpOnly; Secure; SameSite=Strict; Max-Age=${abrir ? DIAS * 86400 : 0}`;
}
export async function exigirSesion(request) {
  exigirClave();
  const v = (request.headers.get("cookie") ?? "").split(/;\s*/).find(c => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1) ?? "";
  const [vence, f] = v.split(".");
  if (!f || !(Number(vence) > Date.now()) || !igual(f, await firma(vence))) throw new Aviso("Entra con tu clave.", 401);
}
