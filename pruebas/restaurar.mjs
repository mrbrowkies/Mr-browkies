/* Carga un respaldo descargado del panel en una base nueva y vacía. No pisa datos: si ya hay pedidos o clientes, se detiene.
   DATABASE_URL=... node pruebas/restaurar.mjs mr-browkies-respaldo-AAAA-MM-DD.json */
import { readFile } from "node:fs/promises";
import { cerrar, restaurar } from "../web/api/_lib/db.mjs";

try { console.log("Listo:", await restaurar(JSON.parse(await readFile(process.argv[2], "utf8")))); }
catch (e) { console.error("No se cargó nada:", e.message); process.exitCode = 1; }
finally { await cerrar(); }
