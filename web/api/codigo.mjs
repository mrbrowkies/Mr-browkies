import { excedido, leerCupon } from "./_lib/db.mjs";
import { huella, json, leer, ruta } from "./_lib/http.mjs";
import { Aviso } from "./_lib/validar.mjs";

/* Con un máximo por conexión, para que nadie adivine códigos probando */
export async function cuponDe(codigo, conexion, clave) {
  if (await excedido("codigo", conexion, 30, 60)) throw new Aviso("Probaste muchos códigos seguidos. Espera un momento.", 429);
  return leerCupon(codigo, clave);
}

/* Revisa un código antes de confirmar. Que sea el primer pedido se ve al confirmar, con el correo y el contacto */
export const POST = ruta(async request => json(await cuponDe((await leer(request))?.codigo, huella(request))));
