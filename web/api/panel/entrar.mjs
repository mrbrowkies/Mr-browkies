import { excedido, nuevaRonda } from "../_lib/db.mjs";
import { claveCorrecta, cookieSesion, exigirClave, exigirSesion, huella, json, leer, ruta } from "../_lib/http.mjs";
import { Aviso } from "../_lib/validar.mjs";

export const POST = ruta(async request => {
  exigirClave();
  const { clave } = await leer(request);
  if (await excedido("entrar", huella(request), 10, 15)) throw new Aviso("Demasiados intentos. Espera 15 minutos.", 429);
  if (!claveCorrecta(clave)) throw new Aviso("Esa no es la clave.", 401);
  return json({ ok: true }, 200, { "set-cookie": await cookieSesion(true) });
});

/* Cierra la sesión en todos los dispositivos. Solo puede hacerlo quien está adentro */
export const DELETE = ruta(async request => {
  if (await exigirSesion(request).then(() => true, e => { if (e instanceof Aviso) return false; throw e; })) await nuevaRonda();
  return json({ ok: true }, 200, { "set-cookie": await cookieSesion(false) });
});
