/* Servidor local para probar la página con sus funciones, sin Vercel.
   DATABASE_URL=... PANEL_CLAVE=... node pruebas/servidor.mjs [puerto] */
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = fileURLToPath(new URL("../web/", import.meta.url));
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".txt": "text/plain", ".xml": "text/xml" };
const RUTAS = ["/api/disponibilidad", "/api/pedidos", "/api/envio", "/api/pago", "/api/codigo", "/api/cuenta", "/api/alta", "/api/baja", "/api/panel/entrar", "/api/panel/datos"];
const puerto = Number(process.argv[2] ?? 3000);

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  if (RUTAS.includes(pathname)) {
    const fn = (await import(join(WEB, pathname + ".mjs")))[req.method];
    if (!fn) return res.writeHead(405).end();
    const partes = []; for await (const p of req) partes.push(p);
    const r = await fn(new Request(`http://localhost:${puerto}` + req.url, { method: req.method, headers: req.headers, body: partes.length ? Buffer.concat(partes) : undefined }));
    return res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
  }
  try {
    const archivo = normalize(join(WEB, pathname.endsWith("/") ? pathname + "index.html" : extname(pathname) ? pathname : pathname + "/index.html"));
    if (!archivo.startsWith(WEB)) throw 0;
    res.writeHead(200, { "content-type": TIPOS[extname(archivo)] ?? "application/octet-stream" }).end(await readFile(archivo));
  } catch { res.writeHead(404).end("No encontrado"); }
}).listen(puerto, () => console.log(`http://localhost:${puerto}`));
