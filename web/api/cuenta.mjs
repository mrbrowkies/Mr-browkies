import { randomInt } from "node:crypto";
import { enviarCodigo, hayCorreo } from "./_lib/correo.mjs";
import { cuantosIntentos, estado, excedido, guardarCodigo, leerCliente, usarCodigo } from "./_lib/db.mjs";
import { cookieCuenta, correoSesion, firmar } from "./_lib/firma.mjs";
import { despues, huella, json, leer, ruta } from "./_lib/http.mjs";
import { Aviso, correoLimpio } from "./_lib/validar.mjs";

/* Códigos al día entre todos: el plan gratis de Resend tiene un tope diario y los correos de los pedidos van primero */
const CODIGOS_DIA = 30;

/* Entrar sin contraseña: llega un código al correo. Los datos solo se muestran después de escribirlo. */
export const GET = ruta(async request => {
  const correo = await correoSesion(request);
  return json({ cuenta: correo && await leerCliente(correo) });
});

export const POST = ruta(async (request, contexto) => {
  const b = await leer(request), correo = correoLimpio(b?.correo);
  if (!correo) throw new Aviso("Ese correo está incompleto. Ejemplo: nombre@correo.cl");
  const quien = await firmar("quien", correo);
  if (b.accion === "codigo") {
    if (!hayCorreo()) throw new Aviso("Por ahora no podemos enviarte el código. Completa tus datos para pedir.", 503);
    if (await excedido("codigo", huella(request), 10, 60) || await excedido("codigo_correo", quien, 3, 15))
      throw new Aviso("Pediste varios códigos seguidos. Espera 15 minutos.", 429);
    if (await cuantosIntentos("codigo_dia") >= CODIGOS_DIA) throw new Aviso("Hoy no podemos enviar más códigos. Completa tus datos para pedir.", 503);
    /* La respuesta es igual exista o no la cuenta, para no revelar quién es cliente */
    despues(contexto, (async () => {
      if (!await leerCliente(correo)) return;
      await excedido("codigo_dia", "todos", CODIGOS_DIA, 1440);
      const codigo = String(randomInt(1e6)).padStart(6, "0");
      await guardarCodigo(correo, await firmar("codigo", correo, codigo));
      await enviarCodigo(correo, codigo, (await estado()).ajustes.respuestas);
    })().catch(e => console.error("Código:", e.message)));
    return json({ ok: true });
  }
  if (b.accion === "entrar") {
    if (await excedido("entrar_cuenta", huella(request), 20, 60)) throw new Aviso("Demasiados intentos. Espera una hora.", 429);
    const codigo = String(b.codigo ?? "").replace(/\s/g, "");
    if (!/^\d{6}$/.test(codigo) || !await usarCodigo(correo, await firmar("codigo", correo, codigo)))
      throw new Aviso("El código no coincide o ya venció.", 401);
    return json({ cuenta: await leerCliente(correo) }, 200, { "set-cookie": await cookieCuenta(correo) });
  }
  throw new Aviso("Acción no válida.");
});

export const DELETE = ruta(async () => json({ ok: true }, 200, { "set-cookie": await cookieCuenta(null) }));
