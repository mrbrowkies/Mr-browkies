import { formatoDia } from "./texto.mjs";

/* Aviso al celular por Telegram. Es opcional: sin las dos variables, no hace nada.
   No incluye nombre, contacto ni dirección; esos datos se ven en el panel. */
export async function avisarPedido(p) {
  const { TELEGRAM_BOT_TOKEN: bot, TELEGRAM_CHAT_ID: chat } = process.env;
  if (!bot || !chat) return;
  const text = `🍪 Pedido nuevo ${p.codigo}\n${p.galletas} galletas · $${p.total.toLocaleString("es-CL")} · ${p.pago}\nEntrega: ${formatoDia(p.fecha)}, ${p.comuna}`;
  try {
    const r = await fetch(`https://api.telegram.org/bot${bot}/sendMessage`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text }), signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) console.error("Telegram respondió", r.status);
  } catch (e) { console.error("No se pudo avisar por Telegram:", e.name); }
}
