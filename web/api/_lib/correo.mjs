import { createHash } from "node:crypto";
import TIENDA from "../../datos.js";
import { partesBaja } from "./firma.mjs";
import { envioActivo } from "./mapa.mjs";
import { formatoDia } from "./texto.mjs";

/* Correos con Resend. Necesita RESEND_API_KEY y CORREO_DESDE, por ejemplo: Mr. Browkies <hola@mrbrowkies.com> */
export const hayCorreo = () => Boolean(process.env.RESEND_API_KEY && process.env.CORREO_DESDE);
const SITIO = "https://www.mrbrowkies.com";
const POR_TANDA = 100;
const clp = n => "$" + n.toLocaleString("es-CL");
const esc = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

async function enviar(ruta, cuerpo, unico) {
  const r = await fetch("https://api.resend.com/" + ruta, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + process.env.RESEND_API_KEY, ...(unico && { "idempotency-key": unico }) },
    body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`Resend respondió ${r.status}`);
}
/* `respuestas` es el correo del panel donde llega lo que contesta el cliente */
const armar = (para, subject, text, respuestas, pie = "") => ({
  from: process.env.CORREO_DESDE, to: [para], subject, text, ...(respuestas && { reply_to: respuestas }),
  html: `<div style="max-width:520px;margin:0 auto;padding:24px;font:16px/1.6 Arial,sans-serif;color:#291612"><img src="${SITIO}/img/logo-w.png" alt="Mr. Browkies" height="44"><p style="white-space:pre-line">${esc(text)}</p>${pie}</div>`,
});

/* Los correos de un pedido no deben hacerlo fallar */
const sinFallar = async p => { try { await p; } catch (e) { console.error("No se pudo enviar el correo:", e.message); } };

export const enviarCodigo = (correo, codigo, respuestas) => sinFallar(enviar("emails", armar(correo, `${codigo} es tu código de Mr. Browkies`,
  `Tu código para entrar es ${codigo}.\n\nDura 10 minutos y sirve una sola vez. Si no lo pediste, ignora este correo.`, respuestas)));

export function enviarConfirmacion(p, ajustes) {
  if (!hayCorreo() || !p.correo) return;
  const lineas = TIENDA.PRODUCTS.filter(x => p.items[x.id]).map(x => `${p.items[x.id]} × ${x.name}`).join("\n");
  const pago = p.pago === "Tarjeta" ? "Ya pagaste con tarjeta." : p.pago === "Efectivo" ? "Pagas en efectivo al recibir."
    /* Lo mismo que dice la página al terminar */
    : p.envio === null && envioActivo(ajustes) ? "Espera nuestro mensaje con el valor del envío para transferir todo junto." + (ajustes.transferencia ? ` Ahí escribe ${p.codigo} en el mensaje. Estos son los datos:\n${ajustes.transferencia}` : "")
    : ajustes.transferencia ? `Paga por transferencia y escribe ${p.codigo} en el mensaje:\n${ajustes.transferencia}` : "Te escribiremos con los datos para transferir.";
  return sinFallar(enviar("emails", armar(p.correo, `Recibimos tu pedido ${p.codigo}`,
    `¡Gracias por tu pedido!\n\n${lineas}\n\nEnvío: ${p.envio !== null ? clp(p.envio) : envioActivo(ajustes) ? "por confirmar, te escribiremos con el valor" : "lo pagas al recibir"}\nTotal: ${clp(p.total)}${p.envio === null ? " + envío" : ""}\nEntrega: ${formatoDia(p.fecha)}, desde las ${String(ajustes.salida).padStart(2, "0")}:00\n\n${pago}\n\n¿Dudas? Escríbenos en Instagram: @${TIENDA.IG}`, ajustes.respuestas), "pedido-" + p.codigo));
}

/* Devuelve a cuántas personas se envió; si una tanda falla, se detiene ahí. `alEnviar` anota cada tanda */
export async function enviarNovedad({ clave, asunto, mensaje }, correos, respuestas, alEnviar) {
  let enviadas = 0;
  for (let i = 0; i < correos.length; i += POR_TANDA) {
    const tanda = await Promise.all(correos.slice(i, i + POR_TANDA).map(async correo => {
      const baja = `${SITIO}/api/baja?${await partesBaja(correo)}`;
      return {
        ...armar(correo, asunto, `${mensaje}\n\nMr. Browkies · ${SITIO}\nRecibes esto porque pediste novedades. Para dejar de recibirlas: ${baja}`, respuestas),
        html: armar(correo, asunto, mensaje, respuestas, `<p style="font-size:13px;color:#6E5A52">Mr. Browkies · <a href="${SITIO}">mrbrowkies.com</a><br>Recibes esto porque pediste novedades. <a href="${esc(baja)}">Dejar de recibirlas</a></p>`).html,
        headers: { "List-Unsubscribe": `<${baja}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      };
    }));
    const grupo = correos.slice(i, i + POR_TANDA), marca = createHash("sha256").update(grupo.join()).digest("hex").slice(0, 16);
    try { await enviar("emails/batch", tanda, `novedad-${clave}-${marca}`); }
    catch (e) { console.error("Novedades:", e.message); break; }
    await alEnviar(grupo);
    enviadas += tanda.length;
  }
  return enviadas;
}
