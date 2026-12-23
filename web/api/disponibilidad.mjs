import { estado } from "./_lib/db.mjs";
import { json, ruta } from "./_lib/http.mjs";

export const GET = ruta(async () => {
  const { ajustes, dias } = await estado();
  return json({
    pausados: ajustes.pausados,
    dias: dias.filter(d => d.horas.length).map(({ fecha, libre, horas }) => ({ fecha, libre, horas })),
  });
});
