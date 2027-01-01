import { createHash } from "node:crypto";
import TIENDA from "../../datos.js";
import TEXTOS from "../../terminos/texto.js";
import { anotarFallaCorreo } from "./db.mjs";
import { partesEnlace } from "./firma.mjs";
import { envioActivo } from "./mapa.mjs";
import { formatoDia, formatoPlazo } from "./texto.mjs";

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
  html: `<div style="max-width:520px;margin:0 auto;padding:24px;font:16px/1.6 Arial,sans-serif;color:#291612"><img src="${SITIO}/img/logo-correo.png" alt="Mr. Browkies" height="64"><p style="white-space:pre-line">${esc(text)}</p>${pie}</div>`,
});

/* Los correos de un pedido no deben hacerlo fallar: queda anotado y el panel lo avisa */
const sinFallar = async p => {
  try { await p; }
  catch (e) { console.error("No se pudo enviar el correo:", e.message); await anotarFallaCorreo().catch(() => {}); }
};

export const enviarCodigo = (correo, codigo, respuestas) => sinFallar(enviar("emails", armar(correo, `${codigo} es tu código de Mr. Browkies`,
  `Tu código para entrar es ${codigo}.\n\nDura 10 minutos y sirve una sola vez. Si no lo pediste, ignora este correo.`, respuestas)));

const detalle = p => TIENDA.PRODUCTS.filter(x => p.items[x.id]).map(x => `${p.items[x.id]} × ${x.name}`).join("\n");

/* Te avisa que entró un pedido de la página, si está activado en Más, Pagos y correo. Va al mismo correo de las respuestas.
   No lleva nombre, contacto ni dirección: esos datos se ven en el panel. */
export function enviarAviso(p, ajustes) {
  if (!hayCorreo() || !ajustes.respuestas || !ajustes.avisar) return;
  /* Netlify entrega en URL la dirección principal del sitio */
  const panel = `${process.env.URL || SITIO}/panel/`, cuantas = `${p.galletas} ${p.galletas === 1 ? "galleta" : "galletas"}`;
  const falta = p.envio === null && envioActivo(ajustes);
  const asunto = `Pedido nuevo: ${cuantas} para el ${formatoDia(p.fecha)}`, texto = `Entró el pedido ${p.codigo}.\n\n${detalle(p)}\n\nEntrega: ${formatoDia(p.fecha)}, ${p.comuna}\nTotal: ${clp(p.total)}${p.envio === null ? " + envío" : ""}\nPago: ${p.pagado ? "ya pagó con tarjeta" : "falta la transferencia"}${falta ? "\n\nOjo: no se pudo calcular el envío. Ponle el valor en el panel y escríbele para que transfiera todo junto." : ""}`;
  /* Con diseño va el botón; sin diseño, el enlace escrito */
  return sinFallar(enviar("emails", {
    ...armar(ajustes.respuestas, asunto, `${texto}\n\nVer en el panel: ${panel}`),
    html: armar(ajustes.respuestas, asunto, texto, "", `<p><a href="${esc(panel)}" style="display:inline-block;background:#5A231C;color:#fff;padding:12px 22px;border-radius:99px;text-decoration:none;font-weight:bold">Abrir el panel</a></p>`).html,
  }, "aviso-" + p.codigo));
}

/* La ley pide que la confirmación lleve una copia completa de los términos, no solo el enlace */
const terminos = ajustes => `Términos y condiciones (actualizados el ${TEXTOS.ACTUALIZADOS})\n\n` + TEXTOS.TERMINOS(TIENDA, ajustes.vendedor).map((s, i) => `${i + 1}. ${s.t}\n${s.p.join("\n")}`).join("\n\n");

export async function enviarConfirmacion(p, ajustes) {
  if (!hayCorreo() || !p.correo) return;
  const lineas = detalle(p);
  const pago = p.pago === "Tarjeta" ? "Ya pagaste con tarjeta." : p.pago === "Efectivo" ? "Pagas en efectivo al recibir."
    /* Lo mismo que dice la página al terminar */
    : p.envio === null && envioActivo(ajustes) ? "Espera nuestro mensaje con el valor del envío para transferir todo junto." + (ajustes.transferencia ? ` Ahí escribe ${p.codigo} en el mensaje. Estos son los datos:\n${ajustes.transferencia}` : "")
    : ajustes.transferencia ? `${p.plazo ? `Tienes hasta ${formatoPlazo(p.plazo)} para transferir. Escribe` : "Paga por transferencia y escribe"} ${p.codigo} en el mensaje:\n${ajustes.transferencia}` : "Te escribiremos con los datos para transferir.";
  const cuerpo = `¡Gracias por tu pedido!\n\n${lineas}\n\nEnvío: ${p.envio !== null ? clp(p.envio) : envioActivo(ajustes) ? "por confirmar, te escribiremos con el valor" : "lo pagas al recibir"}\nTotal: ${clp(p.total)}${p.envio === null ? " + envío" : ""}\nEntrega: ${formatoDia(p.fecha)}, desde las ${String(ajustes.salida).padStart(2, "0")}:00\n\n${pago}\n\nPuedes cancelar o cambiar el día hasta el día anterior a la entrega. Sin derecho a retracto: son alimentos frescos.\n\n¿Dudas? Escríbenos en Instagram: @${TIENDA.IG}${ajustes.whatsapp ? `, o por WhatsApp: https://wa.me/${ajustes.whatsapp.slice(1)}` : ""}`, copia = terminos(ajustes);
  /* Cualquiera puede escribir un correo ajeno en el pedido: las novedades parten cuando lo confirma desde su correo */
  const alta = p.promos && `${process.env.URL || SITIO}/api/alta?${await partesEnlace("alta", p.correo)}`;
  const correo = armar(p.correo, `Recibimos tu pedido ${p.codigo}`, cuerpo, ajustes.respuestas, (alta ? `<p>Marcaste que quieres recibir novedades. <a href="${esc(alta)}" style="color:#5A231C;font-weight:bold">Confirmar que las quiero</a></p>` : "") + `<p style="white-space:pre-line;border-top:1px solid #EFE5DA;margin-top:28px;padding-top:20px;font-size:13px;color:#6E5A52">${esc(copia)}</p>`);
  return sinFallar(enviar("emails", { ...correo, text: `${cuerpo}${alta ? `\n\nMarcaste que quieres recibir novedades. Para confirmarlo, abre este enlace: ${alta}` : ""}\n\n${copia}` }, "pedido-" + p.codigo));
}

/* Devuelve a cuántas personas se envió; si una tanda falla, se detiene ahí. `alEnviar` anota cada tanda */
export async function enviarNovedad({ clave, asunto, mensaje }, correos, respuestas, alEnviar) {
  let enviadas = 0;
  for (let i = 0; i < correos.length; i += POR_TANDA) {
    const tanda = await Promise.all(correos.slice(i, i + POR_TANDA).map(async correo => {
      const baja = `${SITIO}/api/baja?${await partesEnlace("baja", correo)}`;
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
