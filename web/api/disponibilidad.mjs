import { hayCorreo } from "./_lib/correo.mjs";
import { estado, hayCupones } from "./_lib/db.mjs";
import { despues, json, ruta } from "./_lib/http.mjs";
import { envioActivo } from "./_lib/mapa.mjs";
import { hayPago, revisarVencidos } from "./_lib/pago.mjs";
import { revisarVentas } from "./_lib/ventas.mjs";

export const GET = ruta(async (request, contexto) => {
  despues(contexto, Promise.all([revisarVencidos(), revisarVentas()]));
  const { ajustes, dias, venta } = await estado();
  return json({
    stock: venta,
    salida: ajustes.salida,
    reparto: ajustes.dias_reparto,
    /* null: el envío se cobra aparte, como antes */
    tramos: envioActivo(ajustes) ? ajustes.tramos : null,
    /* El espacio para escribir un código sale solo si hay alguno que sirva */
    codigos: await hayCupones(),
    cuentas: hayCorreo(),
    tarjeta: hayPago(),
    /* Horas para transferir */
    plazo: ajustes.transferencia ? ajustes.plazo : null,
    /* Público, si lo escribiste en el panel: es para consultas */
    whatsapp: ajustes.whatsapp && { numero: ajustes.whatsapp, horario: ajustes.whatsapp_horario },
    /* Público: sale en los términos y condiciones */
    vendedor: ajustes.vendedor,
    dias: dias.filter(d => d.abierto).map(({ fecha, libre, cupo }) => ({ fecha, libre, cerrado: !cupo })),
  });
});
