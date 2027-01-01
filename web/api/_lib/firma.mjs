import { createHmac } from "node:crypto";
import { secretoFirma } from "./db.mjs";
import { igual } from "./http.mjs";
import { Aviso, validarDireccion } from "./validar.mjs";

export const firmar = async (uso, ...partes) =>
  createHmac("sha256", await secretoFirma()).update(JSON.stringify([uso, ...partes])).digest("hex");

/* ---- Valor del envío: la página lo devuelve al confirmar y la firma impide cambiarlo.
   Termina en ".s" si Google no encontró el número de la casa: así el panel lo advierte ---- */
const HORAS_ENVIO = 6;
export async function firmarEnvio({ direccion, comuna }, precio, sinNumero = false) {
  const vence = Date.now() + HORAS_ENVIO * 36e5;
  const marca = sinNumero ? ["s"] : [];
  return [precio, vence, await firmar("envio", direccion, comuna, precio, vence, ...marca), ...marca].join(".");
}
/* { envio, sin_numero }. Sin cotización, el envío queda por confirmar (null) */
export async function leerEnvio(b) {
  if (!b?.cotizacion) return { envio: null, sin_numero: false };
  const { direccion, comuna } = validarDireccion(b);
  const [precio, vence, f, ...marca] = String(b.cotizacion).split(".");
  if (!f || !(Number(vence) > Date.now()) || !igual(f, await firmar("envio", direccion, comuna, Number(precio), Number(vence), ...marca)))
    throw new Aviso("Volvimos a calcular tu envío. Revisa el total y confirma de nuevo.", 409);
  return { envio: Number(precio), sin_numero: marca.length > 0 };
}

/* ---- Sesión del cliente ---- */
const DIAS = 90, COOKIE = "mrb_cuenta";
const aTexto = c => Buffer.from(c).toString("base64url"), deTexto = t => Buffer.from(t ?? "", "base64url").toString();
export async function cookieCuenta(correo) {
  const vence = Date.now() + DIAS * 864e5;
  const valor = correo ? `${aTexto(correo)}.${vence}.${await firmar("cuenta", correo, vence)}` : "";
  return `${COOKIE}=${valor}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${correo ? DIAS * 86400 : 0}`;
}
export async function correoSesion(request) {
  const v = (request.headers.get("cookie") ?? "").split(/;\s*/).find(c => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  if (!v) return null;
  const [t, vence, f] = v.split("."), correo = deTexto(t);
  return f && Number(vence) > Date.now() && igual(f, await firmar("cuenta", correo, Number(vence))) ? correo : null;
}

/* ---- Enlaces de los correos: "alta" confirma que quiere novedades y "baja" las corta ---- */
export const partesEnlace = async (uso, correo) => `c=${aTexto(correo)}&f=${await firmar(uso, correo)}`;
export async function leerEnlace(uso, url) {
  const q = new URL(url).searchParams, correo = deTexto(q.get("c"));
  return correo && igual(q.get("f") ?? "", await firmar(uso, correo)) ? correo : null;
}
