/* Las páginas que se abren desde los enlaces de los correos */
export const pagina = (titulo, cuerpo, estado = 200) => new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titulo} · Mr. Browkies</title>
<body style="margin:0;padding:15vh 20px;font:17px/1.6 system-ui,sans-serif;color:#291612;text-align:center"><img src="/img/logo-w.png" alt="Mr. Browkies" height="52"><h1 style="font-size:1.5rem">${titulo}</h1>${cuerpo}</body></html>`,
{ status: estado, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } });
export const invalido = ayuda => pagina("Este enlace no es válido", `<p>Escríbenos por Instagram y ${ayuda}.</p>`, 400);
export const boton = texto => `<form method="post"><button style="font:700 1rem system-ui;padding:.9em 1.5em;border:0;border-radius:99px;background:#5A231C;color:#fff;cursor:pointer">${texto}</button></form>`;
