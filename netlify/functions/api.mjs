/* Entrada de Netlify: recibe todo /api/ y lo entrega a las mismas funciones de web/api/ */
import * as alta from "../../web/api/alta.mjs";
import * as baja from "../../web/api/baja.mjs";
import * as codigo from "../../web/api/codigo.mjs";
import * as cuenta from "../../web/api/cuenta.mjs";
import * as disponibilidad from "../../web/api/disponibilidad.mjs";
import * as envio from "../../web/api/envio.mjs";
import * as datos from "../../web/api/panel/datos.mjs";
import * as entrar from "../../web/api/panel/entrar.mjs";
import * as pago from "../../web/api/pago.mjs";
import * as pedidos from "../../web/api/pedidos.mjs";

const RUTAS = { alta, baja, codigo, cuenta, disponibilidad, envio, pago, pedidos, "panel/datos": datos, "panel/entrar": entrar };

export default async (request, context) => {
  const nombre = new URL(request.url).pathname.replace(/^\/api\/|\/$/g, "");
  if (!Object.hasOwn(RUTAS, nombre)) return new Response("No encontrado", { status: 404 });
  const fn = ["GET", "POST", "DELETE"].includes(request.method) && RUTAS[nombre][request.method];
  if (!fn) return new Response(null, { status: 405 });
  /* La IP la informa Netlify; lo que mande el visitante en estos encabezados no cuenta */
  const headers = new Headers(request.headers);
  headers.delete("x-forwarded-for");
  headers.set("x-real-ip", context.ip || "desconocida");
  return fn(new Request(request, { headers }), context);
};

export const config = { path: "/api/*" };
