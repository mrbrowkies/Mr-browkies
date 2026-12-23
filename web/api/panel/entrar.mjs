import { excedido } from "../_lib/db.mjs";
import { claveCorrecta, cookieSesion, exigirClave, huella, json, leer, ruta } from "../_lib/http.mjs";
import { Aviso } from "../_lib/validar.mjs";

export const POST = ruta(async request => {
  exigirClave();
  const { clave } = await leer(request);
  if (await excedido("entrar", huella(request), 10, 15)) throw new Aviso("Demasiados intentos. Espera 15 minutos.", 429);
  if (!claveCorrecta(clave)) throw new Aviso("Esa no es la clave.", 401);
  return json({ ok: true }, 200, { "set-cookie": cookieSesion(true) });
});

export const DELETE = ruta(async () => json({ ok: true }, 200, { "set-cookie": cookieSesion(false) }));
