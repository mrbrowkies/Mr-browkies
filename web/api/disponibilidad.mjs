import { estado } from "./_lib/db.mjs";
import { json, ruta } from "./_lib/http.mjs";

export const GET = ruta(async () => {
  const { ajustes, dias } = await estado();
  return json({
    pausados: ajustes.pausados,
    salida: ajustes.salida,
    reparto: ajustes.dias_reparto,
    dias: dias.filter(d => d.abierto).map(({ fecha, libre }) => ({ fecha, libre })),
  });
});
