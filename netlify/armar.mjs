/* Copia a publica/ solo lo que ve el visitante: el código del servidor no se publica */
import { cp, readdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("../web/", import.meta.url));
const publica = fileURLToPath(new URL("../publica/", import.meta.url));
const FUERA = ["api", "node_modules", "package.json", "package-lock.json", "vercel.json"];

await rm(publica, { recursive: true, force: true });
for (const n of await readdir(web))
  if (!FUERA.includes(n) && !n.startsWith(".")) await cp(web + n, publica + n, { recursive: true });
