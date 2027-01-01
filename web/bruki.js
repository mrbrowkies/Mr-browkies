/* Bruki, la mascota, acompañando la visita. Las piezas del dibujo están en bruki-figura.js; aquí, lo que dice y hace.
   Para quitarlo, basta sacar los dos <script> de index.html. */
(() => {                                                              // todo adentro, para no chocar con los nombres de la página
"use strict";
/* ====== Lo que dice: cambia aquí ====== */
const FRASES = {
  hola: "¡Hola! Soy Bruki.",
  /* al tocarlo: lo que dice y el gesto con que lo dice */
  toque: [["¡Un gusto!", "saludar"], ["El sombrero es por lo de Mr.", "lanzar"], ["Soy una gota de chocolate.", "saltar"], ["Tibiecitas son otra cosa.", "saborear"],
    [`Desde ${TIENDA.DESC_DESDE} galletas, ${Math.round(TIENDA.DESC * 100)}% menos.`, "saludar"], ["Chocolate belga, como yo.", "saltar"], ["¿Cuál es tu favorita?", "sorpresa"], ["Me gusta tu estilo.", "lanzar"]],
  pista: "Puedes tomarme y moverme.",
  /* la primera vez que agregas cada sabor */
  sabor: {clasica: "¡La de siempre!", oreo: "¡Directo a la crema!", "red-velvet": "¡Qué roja!", "bon-o-bon": "¡Sabor bombón!"},
  lanzado: "¡Voy volando!",
  seccion: { carta: "¿Cuál te llevas primero?", nosotros: "Esta es nuestra historia.", faq: "¿Te quedó alguna duda?" },
  enojo: "Oye, despacito.",
  perdon: "Ya, te perdono.",
  rapido: "¡Uf, qué rápido!",
  tomado: "¡Mira, estoy flotando!",
  final: "¿Ya pediste tus galletas?",
  faltan: k => k === 1 ? "¡Una más y llegas al mínimo!" : `¡Buena! Faltan ${k} para el mínimo.`,
  minimo: k => k > 0 ? `¡Ya puedes pedir! Con ${k} más, tienes descuento.` : "¡Ya puedes pedir!",
  descuento: `¡${Math.round(TIENDA.DESC * 100)}% de descuento!`,
  copiado: "¡Listo! Ahora pégalo en Instagram.",
  recibido: "¡Gracias por tu pedido!"
};
/* ====================================== */

const cel = matchMedia("(max-width:760px),(max-height:500px)");     // en el celular habla menos, cruza solo si tapa un botón y se aparta más
const $ = id => document.getElementById(id), menos = matchMedia("(prefers-reduced-motion: reduce)"), lim = (x, a, b) => Math.min(b, Math.max(a, x)), ahora = () => performance.now();
const Z = Bruki.brazos, CAFE = Bruki.CAFE, NEGRO = Bruki.NEGRO, CAJA = {x: 60, y: 195, w: 1080, h: 1205};   // lo que ocupa dentro del dibujo
const LIENZO = {x: -260, y: -560, w: 1720, h: 2060};                  // lo que se pinta: más grande, para que quepan el sombrero en el aire y los brazos

document.head.append(Object.assign(document.createElement("style"), {textContent: `
.bruki{position:fixed;left:0;top:0;z-index:19;will-change:transform;--bw:132px;width:var(--bw);height:calc(var(--bw)*${CAJA.h / CAJA.w});pointer-events:none;user-select:none;-webkit-user-select:none}
@media (max-width:760px){.bruki{--bw:80px}}
/* al final de la página queda espacio para que se pare sin tapar los enlaces */
.con-bruki footer{padding-bottom:160px}@media (max-width:760px){.con-bruki footer{padding-bottom:116px}}
.cartbar:not(.fuera)~footer{padding-bottom:110px}.con-bruki .cartbar:not(.fuera)~footer{padding-bottom:190px}
@media (max-height:500px){.bruki{--bw:74px}.con-bruki footer{padding-bottom:96px}}
@media print{.bruki{display:none}}
.bruki canvas{position:absolute;display:block;max-width:none}
.bruki-toca{position:absolute;left:12%;right:12%;top:4%;bottom:0;padding:0;border:0;border-radius:40%;background:none;cursor:grab;pointer-events:auto;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;touch-action:none}
.bruki.tomado{z-index:25}.tomado .bruki-toca{cursor:grabbing}
.bruki-toca:focus-visible{outline:3px solid ${CAFE};outline-offset:2px}
.bruki-dice{position:absolute;margin:0;bottom:42%;width:max-content;max-width:min(230px,calc(100vw - var(--bw) - 34px));background:${NEGRO};color:#fff;font:600 1rem/1.3 var(--f-head);padding:10px 15px;border-radius:18px;opacity:0;transform:translateY(6px) scale(.95);transition:opacity .2s,transform .3s var(--suave),visibility 0s .2s;visibility:hidden}
.bruki[data-lado=der] .bruki-dice{right:calc(100% + 4px);border-bottom-right-radius:5px;transform-origin:100% 100%}
.bruki[data-lado=izq] .bruki-dice{left:calc(100% + 4px);border-bottom-left-radius:5px;transform-origin:0 100%}
.bruki-dice.va{opacity:1;transform:none;visibility:visible;transition-delay:0s}
.bruki-dice button{display:none;margin:2px 0 -6px;min-height:44px;padding:0;border:0;background:none;color:#F4E9D8;font:500 .88rem/1.2 var(--f-body);text-decoration:underline;text-underline-offset:3px;cursor:pointer;pointer-events:auto}
.bruki-dice.toque button{display:block}
.bruki-dice button:focus-visible{outline:2px solid #F4E9D8;outline-offset:-2px}
@media (max-width:760px),(max-height:500px){.bruki-toca{left:2%;right:2%;top:-6px;border-radius:24px}.bruki-dice{font-size:.9rem;padding:7px 12px;border-radius:15px}}
.bruki-vuela{position:fixed;left:0;top:0;z-index:22;width:40px;height:40px;margin:-20px 0 0 -20px;pointer-events:none}
.bruki-vuelve{border:0;background:none;padding:0;min-height:44px;color:var(--brown);font:500 .9rem/1.3 var(--f-body);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
@media (prefers-reduced-motion:reduce){.bruki-dice{transition:none}}`}));

const caja = document.createElement("div");
caja.className = "bruki"; caja.dataset.lado = "der"; caja.hidden = true;
caja.innerHTML = `<button type="button" class="bruki-toca" aria-label="Bruki, la mascota de Mr Browkies. Tócalo para que te salude."></button>
<canvas aria-hidden="true"></canvas>
<p class="bruki-dice"><span></span><button type="button">Esconder a Bruki</button></p>`;
const marca = document.createElement("i"); marca.setAttribute("aria-hidden", "true"); marca.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:0;visibility:hidden;pointer-events:none";
document.body.append(marca, caja);
const abajo = () => marca.getBoundingClientRect().top || innerHeight;   // dónde termina la pantalla: en el iPhone cambia al esconderse las barras de Safari, e innerHeight no siempre calza
const [toca, lienzo, dice] = caja.children, ctx = lienzo.getContext("2d"), texto = dice.firstChild, esconder = dice.lastChild;

/* Galletas planas, con los colores de la marca: [masa, chips] */
const SABOR = {clasica: ["#F1E1B8", NEGRO], oreo: [NEGRO, "#fff"], "red-velvet": [CAFE, "#fff"], "bon-o-bon": ["#F1E1B8", CAFE]};
const CHIPS = [[-44, -40, 17], [22, -58, 14], [52, 2, 18], [-8, 0, 15], [-58, 26, 13], [6, 56, 17]];
const galleta = id => { const [masa, chip] = SABOR[id] ?? SABOR.clasica; return `<circle r="104" fill="${masa}"/>${CHIPS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${chip}"/>`).join("")}`; };
function enMano(id, k) {                                              // la galleta en la mano izquierda, con el corte alrededor de los dedos
  const [masa, chip] = SABOR[id] ?? SABOR.clasica;
  return c => { c.save(); Bruki.salvo(c, 206, 826, 64); c.translate(160, 690 + 60 * (1 - k)); c.scale(k, k); Bruki.disco(c, masa, 0, 0, 104); for (const [x, y, r] of CHIPS) Bruki.disco(c, chip, x, y, r); c.restore(); };
}

/* ---- movimiento: cada valor es un resorte; cuando todos llegan, se deja de dibujar ---- */
const S = {}, R = (k, v, fuerza = 170, freno = 20) => { S[k] = {v, a: v, d: 0, fuerza, freno}; };
R("x", 0, 60, 16); R("piso", 0, 150, 24); R("hunde", 1.3, 110, 21);              // dónde está (px) y cuánto se esconde bajo el borde
R("gira", 0, 90, 9); R("alto", 0, 170, 17); R("estira", 0, 260, 14);
R("sx", 628, 170, 20); R("sy", 520, 170, 16); R("sr", 10, 120, 15);              // sombrero
R("ojoI", 1, 420, 34); R("ojoD", 1, 420, 34); R("miraX", 0); R("miraY", 0); R("ceno", 0, 90, 17);
R("toma", 0, 190, 22); R("alzaI", 0, 170, 18); R("alzaD", 0, 170, 18); R("suelto", 0, 120, 20); R("viento", 0, 90, 19); R("galleta", 0, 200, 17); R("destellos", 0, 120, 20);
const PARADO = {gira: 0, alto: 0, estira: 0, sx: 628, sy: 520, sr: 10, ojoI: 1, ojoD: 1, miraX: 0, miraY: 0, toma: 0, alzaI: 0, alzaD: 0, suelto: 0, viento: 0, galleta: 0, destellos: 0};
let ancho = 132, botas = 0, sabor = "clasica", corre = 0, antes = 0;
const mez = (A, B, t) => A.map((v, i) => v + (B[i] - v) * t);

/* ---- brazos con peso, mientras lo tienen tomado: cada uno es una cuerda de 3 tramos colgada del hombro.
   Se quedan atrás cuando lo mueven, dan latigazos si lo agitan y chocan con el cuerpo en vez de atravesarlo.
   Se calculan en las medidas del dibujo, pero respecto de la pantalla: así sienten el movimiento. ---- */
const TRAMO = 56, FUERZA = 85, PESO = 1600, AIRE = 2.4, FRENO = 3.2;  // más FUERZA, brazos más tiesos; más AIRE, se quedan más atrás
let cuerdas = null;
const cuerpo = () => ({x: S.x.v * CAJA.w / ancho, y: S.piso.v * CAJA.w / ancho, g: S.gira.v * Math.PI / 180});
const EJE = {x: CAJA.x + CAJA.w / 2, y: CAJA.y + CAJA.h / 4};
const afuera = (c, x, y) => [c.x + EJE.x + Math.cos(c.g) * (x - EJE.x) - Math.sin(c.g) * (y - EJE.y), c.y + EJE.y + Math.sin(c.g) * (x - EJE.x) + Math.cos(c.g) * (y - EJE.y)];
const adentro = (c, x, y) => { x -= c.x + EJE.x; y -= c.y + EJE.y; return [EJE.x + Math.cos(c.g) * x + Math.sin(c.g) * y, EJE.y - Math.sin(c.g) * x + Math.cos(c.g) * y]; };
const poseI = () => mez(Z.abajoI, Z.arribaI, S.alzaI.v), poseD = () => mez(Z.abajoD, Z.arribaD, S.alzaD.v);
const nudos = b => { const dx = b[8] - b[0], dy = b[9] - b[1], k = TRAMO / Math.hypot(dx, dy); return [0, 1, 2, 3].map(i => [b[0] + dx * k * i, b[1] + dy * k * i]); };
function mecer(antes, h, pasos) {
  if (S.suelto.v < .01 && !S.suelto.a) { cuerdas = null; return false; }
  const fin = cuerpo(), vx = (fin.x - antes.x) / (h * pasos), vy = (fin.y - antes.y) / (h * pasos), metas = [poseI(), poseD()].map(nudos);
  cuerdas ??= metas.map(m => m.map(([x, y]) => ({p: afuera(antes, x, y), v: [vx, vy]})));
  let inquietud = 0; const hora = ahora() / 1000;
  for (let n = 1; n <= pasos; n++) {
    const t = n / pasos, c = {x: antes.x + (fin.x - antes.x) * t, y: antes.y + (fin.y - antes.y) * t, g: antes.g + (fin.g - antes.g) * t}, [cx, cy] = afuera(c, 600, 860);
    cuerdas.forEach((cuerda, lado) => {
      const aire = S.viento.v * 5 * (1 + .45 * Math.sin(hora * 31 + lado * 2)), meta = metas[lado].map(([x, y]) => afuera(c, x, y)), era = cuerda.map(q => q.p);
      cuerda.forEach((q, i) => {
        if (!i) { q.p = meta[0]; return; }
        q.v = [0, 1].map(j => q.v[j] + h * ((meta[i][j] - q.p[j]) * FUERZA + j * PESO - (q.v[j] - j * aire) * AIRE - (q.v[j] - (j ? vy : vx)) * FRENO));
        q.p = [q.p[0] + q.v[0] * h, q.p[1] + q.v[1] * h];
      });
      for (let vez = 0; vez < 8; vez++) for (let i = 1; i < 4; i++) {
        const a = cuerda[i - 1], b = cuerda[i], dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], d = Math.hypot(dx, dy) || 1, k = (d - TRAMO) / d * (i === 1 ? 1 : .5);
        b.p = [b.p[0] - dx * k, b.p[1] - dy * k]; if (i > 1) a.p = [a.p[0] + dx * k, a.p[1] + dy * k];
        const ox = b.p[0] - cx, oy = b.p[1] - cy, o = Math.hypot(ox, oy) || 1, min = i === 3 ? 366 : 318;
        if (o < min) b.p = [cx + ox / o * min, cy + oy / o * min];
      }
      cuerda.forEach((q, i) => { if (!i) return; q.v = [(q.p[0] - era[i][0]) / h, (q.p[1] - era[i][1]) / h]; inquietud = Math.max(inquietud, Math.hypot(q.v[0] - vx, q.v[1] - vy)); });
    });
  }
  return inquietud > 6;
}
function brazo(lado, pose) {                                          // de la cuerda a la curva del dibujo, pasando por cada nudo
  if (!cuerdas) return pose;
  const c = cuerpo(), [A, B, C, M] = cuerdas[lado].map(q => adentro(c, ...q.p)), d = Math.hypot(M[0] - C[0], M[1] - C[1]) || 1, E = [0, 1].map(j => M[j] + (C[j] - M[j]) / d * 42);
  const c1 = [0, 1].map(j => (-5 * A[j] + 18 * B[j] - 9 * C[j] + 2 * E[j]) / 6), c2 = [0, 1].map(j => (2 * A[j] - 9 * B[j] + 18 * C[j] - 5 * E[j]) / 6);
  return mez(pose, [...A, ...c1, ...c2, ...E, ...M], lim(S.suelto.v, 0, 1));
}

function pintar() {
  const e = ancho / CAJA.w, alto = ancho * CAJA.h / CAJA.w, s = k => S[k].v, baja = Math.max(0, s("hunde")) * alto;
  caja.style.transform = `translate3d(${s("x").toFixed(1)}px,${(s("piso") - alto + baja).toFixed(1)}px,0)`;
  const dpr = Math.min(2, devicePixelRatio || 1), W = Math.ceil(LIENZO.w * e), H = Math.ceil(LIENZO.h * e), pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  if (lienzo.width !== pw || lienzo.height !== ph) { lienzo.width = pw; lienzo.height = ph; lienzo.style.cssText = `width:${W}px;height:${H}px;left:${(LIENZO.x - CAJA.x) * e}px;top:${(LIENZO.y - CAJA.y) * e}px`; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, pw, ph); ctx.save(); ctx.setTransform(e * dpr, 0, 0, e * dpr, -LIENZO.x * e * dpr, -LIENZO.y * e * dpr);
  const tras = !mano?.va && !vuelo && conBarra() ? 26 : 0;
  if (baja > 1) { ctx.beginPath(); ctx.rect(LIENZO.x, LIENZO.y, LIENZO.w, CAJA.y + CAJA.h - (baja - tras) / e - LIENZO.y); ctx.clip(); }   // se asoma: lo que queda bajo el borde no se ve
  if (s("gira")) { ctx.translate(EJE.x, EJE.y); ctx.rotate(s("gira") * Math.PI / 180); ctx.translate(-EJE.x, -EJE.y); }
  const ala = Bruki.toma(s("sx"), s("sy"), s("sr"), .82), suelta = brazo(1, poseD()), t = lim(s("toma"), 0, 1);
  Bruki.pintar(ctx, {
    sx: s("sx"), sy: s("sy"), sr: s("sr"), agarra: t > .85 ? (t - .85) / .15 : 0, brazoI: brazo(0, poseI()), brazoD: mez(suelta, ala.brazoD, t),
    ojoI: lim(s("ojoI"), 0, 1.3), ojoD: lim(s("ojoD"), 0, 1.3), miraX: lim(s("miraX"), -1, 1), miraY: lim(s("miraY"), -1, 1),
    ceno: lim(s("ceno"), 0, 1), botas, alto: Math.max(0, s("alto")), estira: lim(s("estira"), -.16, .12), destellos: lim(s("destellos"), 0, 1)
  }, s("galleta") > .05 ? enMano(sabor, lim(s("galleta"), 0, 1.15)) : null);
  ctx.restore();
}
/* ---- si lo sueltan con impulso, sale volando, rebota en los bordes y en el piso ---- */
let vuelo = null;
function volando(h) {
  vuelo.vy += 2100 * h; S.x.v += vuelo.vx * h; S.piso.v += vuelo.vy * h; S.x.d = S.piso.d = 0;
  const ancha = innerWidth - ancho, techo = ancho * 1.12 + 4, suelo = piso(S.x.v);
  if (S.x.v < 0 || S.x.v > ancha) { S.x.v = lim(S.x.v, 0, ancha); vuelo.vx *= -.62; vuelo.golpes++; S.gira.d += vuelo.vx * .25; }
  if (S.piso.v < techo && vuelo.vy < 0) { S.piso.v = techo; vuelo.vy *= -.35; }
  if (S.piso.v > suelo) {
    S.piso.v = suelo; const fuerte = Math.min(1, vuelo.vy / 1300); S.estira.d -= 3.4 * fuerte; S.sy.d += 900 * fuerte; vuelo.vx *= .68;
    if (vuelo.vy < 330) { const fue = vuelo; vuelo = null; S.x.a = S.x.v; S.piso.a = suelo; fue.fin(); return; }
    vuelo.vy *= -.48; vuelo.golpes++;
  }
  S.x.a = S.x.v; S.piso.a = S.piso.v; const lado = S.x.v + ancho / 2 < innerWidth / 2 ? "izq" : "der"; if (lado !== caja.dataset.lado) caja.dataset.lado = lado;
  S.sy.a = 520 - lim(vuelo.vy * .16, -25, 230); S.gira.a = lim(vuelo.vx * .016, -22, 22); S.miraX.a = lim(vuelo.vx / 600, -1, 1); S.miraY.a = lim(vuelo.vy / 700, -1, 1);   // el sombrero siempre llega después
}
function cuadro(t) {
  let h = lim((t - antes) / 1000, .002, .05), vivo = false; antes = t;
  const pasos = Math.ceil(h / .009), estaba = cuerpo(); h /= pasos;
  if (vuelo) { volando(h * pasos); vivo = true; }
  for (const k in S) { const r = S[k], fin = k === "viento" ? 2 : k === "x" || k === "piso" ? .3 : k === "alto" || k === "sx" || k === "sy" ? .6 : k === "sr" || k === "gira" ? .1 : .003;
    for (let i = 0; i < pasos; i++) { r.d += ((r.a - r.v) * r.fuerza - r.d * r.freno) * h; r.v += r.d * h; }
    if (Math.abs(r.a - r.v) < fin && Math.abs(r.d) < fin * 12) { r.v = r.a; r.d = 0; } else vivo = true; }
  if (mecer(estaba, h, pasos)) vivo = true;
  pintar(); corre = vivo ? requestAnimationFrame(cuadro) : 0;
}
function ir(pose, golpe) {
  for (const k in pose) S[k].a = pose[k];
  if (menos.matches) { for (const k in S) { S[k].v = S[k].a; S[k].d = 0; } pintar(); return; }
  for (const k in golpe) S[k].d += golpe[k];
  if (!corre) { antes = ahora(); corre = requestAnimationFrame(cuadro); }
}

/* ---- gestos: una lista de [cuánto esperar, pose, golpe]; uno nuevo reemplaza al anterior ---- */
let tGesto = 0, ocupado = false, dormido = false;
function detener() {                                                  // corta una caminata o una caída y sigue suave hasta su esquina
  clearTimeout(tGesto); vuelo = null; pesoNormal(); caminando = false; botas = 0; const x = lugar(caja.dataset.lado); ir({...PARADO, x, piso: piso(x)});
}
function gesto(pasos, alFinal) {
  if (mano?.va) return;
  if (caminando) detener();
  clearTimeout(tGesto); ocupado = true; dormido = false;
  let i = 0; const sigue = () => {
    if (i === pasos.length) { ocupado = false; botas = 0; ir(PARADO); alFinal?.(); ubicar(); return; }
    const [ms, pose, golpe, hacer] = pasos[i++]; hacer?.(); ir({...PARADO, ...pose}, golpe); tGesto = setTimeout(sigue, menos.matches ? Math.max(ms, 500) : ms);
  }; sigue();
}
const LEVANTA = {toma: 1, sx: 672, sy: 398, sr: 20, ojoI: 0};
const saludar = () => gesto([[240, {toma: 1}], [1100, LEVANTA], [260, {toma: 1, ojoI: 0}]]);
const saltar = () => gesto([[130, {estira: -.1}], [230, {alto: 210, alzaI: 1, alzaD: 1, sy: 470, miraY: -.5}], [260, {alzaI: 1, alzaD: 1}]]);
const sorpresa = () => gesto([[420, {sy: 455, alto: 40}]]);
const saborear = () => gesto([[420, {ojoI: 0, ojoD: 0, gira: 5}], [420, {ojoI: 0, ojoD: 0, gira: -5}], [300, {ojoI: 0, ojoD: 0}]]);
const pena = () => gesto([[1100, {miraY: .9, ojoI: .6, ojoD: .6, sy: 540}]]);
const FESTEJO = {alzaI: 1, alzaD: 1, miraY: -.9};
function lanzar() {                                                   // tira el sombrero, da una vuelta y le cae puesto
  if (menos.matches) return saludar();
  gesto([[230, {toma: 1}], [130, {toma: 1, estira: -.09}], [420, {...FESTEJO, sy: 20, sr: 190, alto: 60}], [430, {...FESTEJO, sr: 370}], [900, {alzaI: 1, alzaD: 1, sr: 370, destellos: 1}, {estira: -1.6}]],
    () => { S.sr.v -= 360; });
}
const mostrar = (id, ms) => [ms, {alzaI: 1, galleta: 1, miraX: -.8, miraY: -.3}, {estira: -1}, () => { sabor = id; }];
/* cada sabor le gusta a su manera, con la galleta todavía en la mano */
const CON = {alzaI: 1, galleta: 1}, GUSTO = {
  clasica: [[260, {...CON, toma: 1}], [800, {...CON, toma: 1, sx: 655, sy: 440, sr: 17, ojoI: 0}], [200, {...CON, toma: 1}]],        // le hace una reverencia con el sombrero
  oreo: [[750, {...CON, miraX: -1, miraY: -.2, ojoI: 1.28, ojoD: 1.28, gira: -7}], [350, {...CON, miraX: -1, gira: -3}]],              // se le van los ojos
  "red-velvet": [[300, {...CON, alzaD: 1, alto: 150, sy: 420, miraY: -.5, destellos: 1}], [650, {...CON, alzaD: 1, destellos: 1}, {estira: -1.4}]],   // salta de gusto
  "bon-o-bon": [[420, {...CON, ojoI: 0, ojoD: 0, gira: 6}], [420, {...CON, ojoI: 0, ojoD: 0, gira: -5}], [260, {...CON, ojoI: 0, ojoD: 0}]]   // la saborea con los ojos cerrados
};
function marear(fuerza, luego) {
  const M = {suelto: 1, sy: 545};
  gesto([[170, {...M, estira: -.15, ojoI: .25, ojoD: .25, alzaI: .6, alzaD: .6}, {estira: -2.5 * fuerza}], [240, {...M, sr: 19, gira: 5, miraX: .9, miraY: -.5, sy: 510}], [240, {...M, sr: 1, gira: -4, miraX: -.9, miraY: -.5, sy: 525}],
    ...(fuerza > 1 ? [[240, {...M, sr: 18, gira: 5, miraX: .8, miraY: .6, sy: 512}], [240, {...M, sr: 3, gira: -3, miraX: -.8, miraY: .5, sy: 525}]] : []), [200, {ojoI: 0, ojoD: 0}]], luego);
}
function dormir() { if (!listo) return; if (ocupado || caminando || mano || document.hidden || hablando()) { tSueno = setTimeout(dormir, 4000); return; } dormido = true; ir({ojoI: 0, ojoD: 0, sx: 620, sy: 556, sr: 6, miraX: 0, miraY: 0}); }

/* ---- si lo molestan mucho (agitarlo, tocarlo o tomarlo sin parar), frunce el ceño y mira para otro lado.
   Se le pasa solo en unos segundos, o al tiro si agregas una galleta ---- */
let molestia = 0, tMolestia = 0, tCalma = 0, enojado = false, vezToque = 0, vezTomado = 0;
function molestar(cuanto) {                                           // la molestia baja sola; en .6 se enoja
  const t = ahora(); molestia = Math.min(1, Math.max(0, molestia - (t - tMolestia) / 1000 * .07) + cuanto); tMolestia = t;
  if (!enojado && molestia < .6) return;
  if (!enojado) { enojado = true; ir({ceno: 1}); decir(FRASES.enojo, 2000); }
  clearTimeout(tCalma); tCalma = setTimeout(calmar, 2500 + (molestia - .6) * 5000);   // se le pasa entre 2,5 y 4,5 segundos después de dejarlo tranquilo
}
function calmar() { clearTimeout(tCalma); molestia = 0; enojado = false; ir({ceno: 0}); }
const taimarse = () => { const l = caja.dataset.lado === "der" ? 1 : -1; gesto([[1500, {miraX: l, miraY: -.15, gira: l * 3, sy: 536}]]); };   // mira hacia el borde, dando vuelta la cara

/* ---- globito ---- */
let tDice = 0;
const hablando = () => dice.classList.contains("va");
function decir(t, ms = 2800, toque = false) {
  texto.textContent = t; dice.classList.toggle("toque", toque); dice.classList.add("va"); if (!mano?.va && !vuelo) ir({hunde: toque || !cel.matches ? 0 : Math.min(mira(caja.dataset.lado).hunde, .42)});
  clearTimeout(tDice); tDice = setTimeout(terminar, ms);
}
function callar(mueve = true) { clearTimeout(tDice); dice.classList.remove("va"); if (mueve) ubicar(); }
function terminar() { if (dice.contains(document.activeElement)) tDice = setTimeout(terminar, 1500); else callar(); }   // con el teclado en “Esconder”, espera

/* ---- dónde se para: en la esquina, hundido justo lo que haga falta para no tapar textos ni botones ---- */
let listo = false, caminando = false, mano = null, puesto = false;      // puesto: lo dejaron ahí a mano; se respeta hasta que se mueva la página
const conBarra = () => !$("cartbar").classList.contains("fuera");
const lugar = lado => { const m = cel.matches && conBarra() ? 30 : 8; return lado === "izq" ? m : document.documentElement.clientWidth - ancho - m; };   // sobre la barra, más adentro: sus puntas son redondas
function piso(x) {                                                    // encima de la barra del pedido o del aviso, si están
  const fin = abajo(); let y = fin - 2;
  for (const id of ["cartbar", "deshacer"]) { const b = $(id); if (!b || b.hidden || b.classList.contains("fuera")) continue;
    const izq = b.offsetLeft, sube = id === "deshacer" && conBarra() ? 78 : 0, arriba = fin - (parseFloat(getComputedStyle(b).bottom) || 0) - b.offsetHeight;
    if (izq < x + ancho * .8 && izq + b.offsetWidth > x + ancho * .2) y = Math.min(y, arriba - sube + 2); }
  return y;
}
const TOCABLE = "a,button,input,select,textarea,summary,label,output,.pill,.mix-price,.total,.sub,.lines,.toast";
/* mapa de lo que no hay que tapar (líneas de texto, botones y logo), en medidas de la página. Se arma de a poco y de antes:
   buscarlo en la pantalla cada vez que la página paraba la dejaba pegada un momento, justo al aterrizar */
let mapa = [], tMapa = 0, vezMapa = 0;
function cartografiar() {
  const vez = ++vezMapa, nuevo = [], vistos = new Set(), busca = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {acceptNode: n =>
    n === caja || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(n.tagName) || n.hidden || n.matches("header,#cartbar,#deshacer,.bruki-vuela") || (n.parentNode.tagName === "DETAILS" && !n.parentNode.open && n.tagName !== "SUMMARY") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
  const pone = (q, boton) => { if (q.width > 1 && q.height > 1 && q.right > 0 && q.left < innerWidth) nuevo.push({l: q.left, r: q.right, t: q.top + scrollY, b: q.bottom + scrollY, boton}); };
  const tanda = () => {
    if (vez !== vezMapa) return;                                      // ya se pidió otro más nuevo
    const t = ahora(); let n;
    while (ahora() - t < 3) {
      if (!(n = busca.nextNode())) { mapa = nuevo; if (listo && !mano && !vuelo) ubicar(); return; }
      const boton = n.closest(TOCABLE);
      if (boton) { if (!vistos.has(boton)) { vistos.add(boton); pone(boton.getBoundingClientRect(), true); } continue; }
      if (n.className === "logo") { pone(n.getBoundingClientRect(), false); continue; }
      for (const k of n.childNodes) if (k.nodeType === 3 && k.data.trim()) { const g = document.createRange(); g.selectNodeContents(k); for (const q of g.getClientRects()) pone(q, false); }
    }
    setTimeout(tanda, 16);
  }; tanda();
}
const remapear = (ms = 350) => { clearTimeout(tMapa); tMapa = setTimeout(cartografiar, ms); };
function mira(lado) {                                                 // cuánto hundirse ahí, y si aun así queda sobre un botón
  const x = lugar(lado), y = piso(x), alto = ancho * 1.1, a = x + ancho * .06, b = x + ancho * .94, botones = []; let fondo = y - alto, letras = fondo;
  for (const q of mapa) {
    const top = q.t - scrollY, bottom = q.b - scrollY; if (q.r <= a || q.l >= b || bottom <= y - alto || top >= y) continue;
    const f = Math.min(bottom + 3, y); if (q.boton) { botones.push({bottom}); fondo = Math.max(fondo, f); } else if (!puesto && top < y - 34) letras = Math.max(letras, f);
  }
  let hunde = Math.max(lim(1 - (y - fondo) / alto, 0, .7), lim(1 - (y - letras) / alto, 0, cel.matches && !conBarra() && scrollY > 200 ? .7 : .42));   // por un texto se le ven siempre los ojos; solo el sombrero, en el celular y ya leyendo. Una línea que recién asoma abajo no cuenta
  if (hunde < .06) hunde = 0; else if (hunde > .46) hunde = Math.max(hunde, .62);   // o se le ven los ojos o solo el sombrero, nunca a la mitad
  const arriba = y - alto * (1 - hunde);
  return {hunde, boton: botones.some(r => r.bottom > arriba + 2)};
}
const escribiendo = () => { const f = document.activeElement; return !!f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && !/radio|checkbox/.test(f.type); };
function ubicar() {
  if (!listo || caminando) return;
  ancho = caja.offsetWidth || ancho; let lado = caja.dataset.lado, hunde = 0, sobre = mira(lado);
  if (!hablando()) {
    if (!ocupado && !puesto && (cel.matches ? sobre.boton : sobre.hunde > .3)) { const otro = lado === "der" ? "izq" : "der", alla = mira(otro); if (cel.matches ? !alla.boton : alla.hunde + .3 < sobre.hunde) { lado = otro; sobre = alla; } }
    hunde = escribiendo() || cel.matches && sobre.boton && !ocupado ? 1.3 : ocupado ? Math.min(sobre.hunde, .42) : sobre.hunde;
  } else if (cel.matches && !dice.classList.contains("toque")) hunde = Math.min(sobre.hunde, .42);
  /* en el celular, si ni con el puro sombrero deja libre un botón, se esconde: a la vista siempre responde */
  toca.style.pointerEvents = sobre.boton ? "none" : "";              // nunca le gana el toque a un botón de la página
  const x = lugar(lado);
  if (lado !== caja.dataset.lado) { caja.dataset.lado = lado; if (!menos.matches) return caminar(x, hunde); S.x.v = x; }
  if (Math.abs(S.x.a - x) > 1) S.x.v = x;
  ir({x, piso: piso(x), hunde});
}
function caminar(x1, hunde = 0, alLlegar) {                           // cruza a saltitos, con las botas hacia donde va
  const x0 = S.x.v, n = lim(Math.round(Math.abs(x1 - x0) / 110), 2, 9), dir = Math.sign(x1 - x0) || 1; let i = 0;
  clearTimeout(tGesto); vuelo = null; caminando = true; dormido = false; botas = dir; toca.style.pointerEvents = "none";   // al cruzar no le quita el toque a ningún botón
  ir({...PARADO, hunde: 0, piso: piso(x1)});
  const paso = () => {
    if (i === n) { caminando = false; botas = 0; ir({...PARADO, x: x1, hunde}, {estira: -1.4}); ocupado = false; toca.style.pointerEvents = mira(caja.dataset.lado).boton ? "none" : ""; if (alLlegar) alLlegar(); else ubicar(); return; }
    i++; ir({x: x0 + (x1 - x0) * i / n, miraX: dir * .9, alto: 70, sy: 500}); tGesto = setTimeout(() => { ir({alto: 0, sy: 520}); tGesto = setTimeout(paso, 110); }, 120);
  }; paso();
}

/* ---- acompaña al bajar: lento, flota tranquilo; rápido, se le abren los ojos, se le levanta el sombrero y los brazos se van con el viento.
   Al subir rápido es al revés: se encoge y el sombrero se le hunde. Al parar aterriza, y si venía muy rápido queda un momento aturdido ---- */
let yAntes = scrollY, tAntes = 0, rapidez = 0, maxima = 0, tQuieto = 0, tSueno = 0;   // rapidez, en px por segundo: más de 1100 ya es rápido
function actividad() { clearTimeout(tSueno); tSueno = setTimeout(dormir, 25000); if (dormido) { dormido = false; sorpresa(); } }
addEventListener("scroll", () => {
  const dy = scrollY - yAntes, t = ahora(); yAntes = scrollY; if (!listo || !dy) return;
  rapidez += (lim(dy / lim(t - tAntes, 16, 60) * 1000, -5000, 5000) - rapidez) * .25; tAntes = t;
  actividad(); puesto = false; if (!mano?.va) toca.style.pointerEvents = "none";
  if (!menos.matches && !ocupado && !caminando) {
    const f = Math.min(1, Math.abs(rapidez) / 700), v = lim((Math.abs(rapidez) - 1100) / 2200, 0, 1), vaiven = Math.sin(t / 70) * v; maxima = Math.max(maxima, v);
    ir(rapidez > 0
      ? {alto: 80 * f + 70 * v, estira: .04 * f + .08 * v, suelto: f, alzaI: f, alzaD: f, viento: -rapidez, sy: 520 - 70 * f - 150 * v, sr: 10 + vaiven * 9, gira: vaiven * 5, ojoI: 1 + .3 * v, ojoD: 1 + .3 * v, miraX: 0, miraY: .9 * f}
      : {alto: 60 * f, estira: -.1 * v, suelto: f, alzaI: .3 * f, alzaD: .3 * f, viento: -rapidez, sy: 520 + 34 * v, sr: 10 - vaiven * 4, gira: vaiven * 3, ojoI: 1 - .4 * v, ojoD: 1 - .4 * v, miraX: 0, miraY: -.9 * f});
    if (v) ir({hunde: 0});
  }
  clearTimeout(tQuieto); tQuieto = setTimeout(parar, 160);
}, {passive: true});
function parar() {
  const v = maxima, bajaba = rapidez > 0; rapidez = maxima = 0; if (!caminando) toca.style.pointerEvents = mira(caja.dataset.lado).boton ? "none" : "";
  if (ocupado || caminando) { ubicar(); return; }
  if (v < .5 || menos.matches) { ir({...PARADO, viento: 0}, {estira: -Math.min(1.6, S.alto.a / 50) - v * 2}); ubicar(); porSeccion(); return; }
  marear(v, () => { if (!hablando()) porSeccion(); });
  if (bajaba && !dichas.has("rapido") && !escribiendo()) { dichas.add("rapido"); decir(FRASES.rapido, 1900); }
}
let tAncho = 0; const acomodar = () => { clearTimeout(tAncho); tAncho = setTimeout(ubicar, 120); };   // las barras de Safari cambian el alto muchas veces seguidas
addEventListener("resize", acomodar); visualViewport?.addEventListener("resize", acomodar); new ResizeObserver(() => remapear()).observe(document.body); addEventListener("click", () => remapear(500)); document.fonts?.ready.then(() => remapear()); addEventListener("focusin", () => escribiendo() && hablando() ? callar() : ubicar()); addEventListener("focusout", () => setTimeout(ubicar, 60));

/* ---- se deja tomar: con el dedo o el mouse flota donde lo lleves y, al soltarlo, baja hasta la esquina más cercana.
   Responde a cualquier lado que lo lleven; en el celular va sobre el dedo, para que se vea. La página se baja desde cualquier otra parte. ---- */
let arrastro = false;
const FLOTA = {suelto: 1, alzaI: .45, alzaD: .45, sy: 450, alto: 0, estira: .05};
function peso(x, piso) { [S.x.fuerza, S.x.freno] = x; [S.piso.fuerza, S.piso.freno] = piso; }
const pesoNormal = () => { peso([60, 16], [150, 24]); caja.classList.remove("tomado"); };
function tomar() {
  clearTimeout(tGesto); vuelo = null; mano.va = arrastro = caminando = true; ocupado = dormido = false; botas = 0;
  mano.dx = mano.x - S.x.v; mano.dy = mano.y - S.piso.v; caja.classList.add("tomado"); peso([420, 36], [420, 36]); actividad();
  mano.sx = mano.sy = 0; mano.gx = mano.x; mano.gy = mano.y;
  ir({...PARADO, ...FLOTA, hunde: 0}, {estira: .8}); if (!enojado && !dichas.has("tomado")) { dichas.add("tomado"); decir(FRASES.tomado, 2400); }
}
const IMPULSO = 800;                                                  // px por segundo al soltarlo: con menos, baja flotando
function soltar() {
  const era = mano; clearTimeout(era?.espera); clearTimeout(era?.calma); mano = null; if (!era?.va) return;
  const t = ahora(), h = (era.huella ?? []).filter(p => t - p[0] < 110), a = h[0], b = h.at(-1), dt = Math.max(16, b ? b[0] - a[0] : 16) / 1000;
  let vx = a && t - b[0] < 60 ? (b[1] - a[1]) / dt : 0, vy = a && t - b[0] < 60 ? (b[2] - a[2]) / dt : 0; const v = Math.hypot(vx, vy), tope = Math.min(1, 1900 / (v || 1));
  const llegar = golpes => {                                          // ya en el piso: mareado si lo agitaron o chocó harto; taimado si está enojado
    pesoNormal(); caminando = false; ocupado = false; puesto = true; ir(PARADO, {estira: -1.2});
    const luego = () => { if (enojado) taimarse(); };
    if (era.vaivenes > 4 || golpes > 3) marear(1.3, luego); else if (enojado) taimarse(); else ubicar();
  };
  if (v > IMPULSO && !menos.matches) {
    vuelo = {vx: vx * tope, vy: vy * tope, golpes: 0, fin() {
      const n = this.golpes, lado = S.x.v + ancho / 2 < innerWidth / 2 ? "izq" : "der", x = lugar(lado); caja.dataset.lado = lado; pesoNormal();
      if (Math.abs(x - S.x.v) < 30) { ir({x}); llegar(n); } else caminar(x, 0, () => llegar(n));
    }};
    caja.classList.remove("tomado"); ir({...PARADO, suelto: 1, alzaI: .6, alzaD: .6}); if (!enojado && !dichas.has("lanzado")) { dichas.add("lanzado"); decir(FRASES.lanzado, 1800); }
    return;
  }
  const lado = S.x.a + ancho / 2 < innerWidth / 2 ? "izq" : "der", x = lugar(lado), y = piso(x); let n = 0;
  caja.dataset.lado = lado; peso([14, 7.5], [14, 7.5]); ir({...PARADO, ...FLOTA, alzaI: 1, alzaD: 1, x, piso: y, gira: 0, miraY: .8});
  const baja = () => {
    if (++n < 50 && !menos.matches && Math.abs(S.piso.v - y) > 4) { ir({gira: Math.sin(n / 5) * 7}); tGesto = setTimeout(baja, 60); return; }
    llegar(0);
  }; baja();
}
toca.addEventListener("pointerdown", e => {
  arrastro = false; if (!listo || mano || e.button) return;
  mano = {id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, tipo: e.pointerType};
  try { toca.setPointerCapture(e.pointerId); } catch {}               // así no se escapa si lo mueven muy rápido
  if (e.pointerType !== "mouse") mano.espera = setTimeout(() => { if (mano && !mano.va) tomar(); }, 130);
});
toca.addEventListener("pointermove", e => {
  if (e.pointerId !== mano?.id) return;
  const vx = e.clientX - mano.x; mano.x = e.clientX; mano.y = e.clientY; (mano.huella ??= []).push([ahora(), mano.x, mano.y]); if (mano.huella.length > 12) mano.huella.shift();
  if (!mano.movio && Math.hypot(mano.x - mano.x0, mano.y - mano.y0) > 8) mano.movio = true;
  if (!mano.va) {
    if (Math.hypot(mano.x - mano.x0, mano.y - mano.y0) < 5) return;
    clearTimeout(mano.espera); tomar();
  }
  if (mano.movio && !mano.cuenta) { mano.cuenta = true; if (mano.tipo !== "mouse") { mano.dx = ancho / 2; mano.dy = 10; } dichas.add("pista"); if (ahora() - vezTomado < 5000) molestar(.15); vezTomado = ahora(); }
  for (const [dir, desde, v] of [["sx", "gx", mano.x], ["sy", "gy", mano.y]]) {   // cada ida y vuelta al agitarlo lo molesta un poco
    const d = v - mano[desde]; if (Math.abs(d) < 40) continue;
    if (mano[dir] && Math.sign(d) !== mano[dir]) { molestar(.07); mano.vaivenes = (mano.vaivenes ?? 0) + 1; } mano[dir] = Math.sign(d); mano[desde] = v;
  }
  const x = lim(mano.x - mano.dx, 0, innerWidth - ancho), y = lim(mano.y - mano.dy, ancho * 1.12 + 4, abajo() - 2);
  caja.dataset.lado = x + ancho / 2 < innerWidth / 2 ? "izq" : "der";
  ir({x, piso: y, gira: lim(vx * 1.6, -18, 18), miraX: lim(vx / 8, -1, 1), miraY: -.3});
  clearTimeout(mano.calma); mano.calma = setTimeout(() => { if (mano?.va) ir({gira: 0, miraX: 0}); }, 90);
});
toca.addEventListener("touchmove", e => { if (mano?.va && e.cancelable) e.preventDefault(); }, {passive: false});
toca.addEventListener("contextmenu", e => { if (mano) e.preventDefault(); });
for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) toca.addEventListener(t, e => {
  if (e.pointerId !== mano?.id) return;
  if (t === "pointerup" && mano.va && !mano.movio) { clearTimeout(mano.espera); mano = null; detener(); tocar(); return; }   // un toque lento, sin moverlo, también es un toque
  soltar();
});

/* Mira lo que tocas */
let toque = null;
addEventListener("click", e => {
  if (!listo || caja.contains(e.target)) return;
  actividad(); const r = e.target.getBoundingClientRect?.(); if (!r) return;
  toque = {x: r.left + r.width / 2, y: r.top + r.height / 2, t: ahora()};
  if (ocupado || caminando) return;
  const x = toque.x - S.x.v - ancho / 2, y = toque.y - S.piso.v + ancho * .6, d = Math.hypot(x, y) || 1; ir({miraX: x / d, miraY: y / d});
}, true);
(function pestanear() { setTimeout(() => {
  if (listo && !document.hidden && !dormido && !ocupado && !caminando && !menos.matches && S.hunde.v < .6) { ir({ojoI: 0, ojoD: 0}); setTimeout(() => { if (!dormido && !ocupado) ir({ojoI: 1, ojoD: 1}); }, 110); }
  pestanear(); }, 3000 + Math.random() * 3500); })();

/* ---- una frase por sección, una sola vez ---- */
const dichas = new Set();
function porSeccion() {
  if (!listo || caminando || ocupado || hablando() || escribiendo()) return;
  if (innerHeight + scrollY > document.documentElement.scrollHeight - 80) { if (!total && !dichas.has("final")) { dichas.add("final"); saludar(); decir(FRASES.final, 3400); } return; }
  if (cel.matches) return;                                              // en el celular los globitos tapan los títulos
  const medio = innerHeight * .5;
  for (const id in FRASES.seccion) { const r = $(id)?.getBoundingClientRect(); if (!r || r.top > medio || r.bottom < medio || dichas.has(id)) continue;
    dichas.add(id); if (id === "carta" && total) return; (id === "nosotros" ? saludar : sorpresa)(); decir(FRASES.seccion[id]); return; }
}

/* ---- el pedido: atrapa la galleta que agregas ---- */
const numeros = [...document.querySelectorAll('#menu output[id^="q-"]')], leer = () => Object.fromEntries(numeros.map(o => [o.id.slice(2), Number(o.textContent) || 0])), sumar = o => Object.values(o).reduce((a, b) => a + b, 0);
let hay = leer(), total = sumar(hay), tPedido = 0, conocido = false;
function volar(id, i) {
  const a = toque && ahora() - toque.t < 1200 ? toque : {x: innerWidth / 2, y: innerHeight / 2}, e = ancho / CAJA.w, alto = ancho * CAJA.h / CAJA.w;
  const b = {x: S.x.a + (160 - CAJA.x) * e, y: S.piso.a - alto + (690 - CAJA.y) * e}, xm = (a.x + b.x) / 2, ym = Math.min(a.y, b.y) - 80, k1 = 208 * e / 40;
  const g = document.createElementNS("http://www.w3.org/2000/svg", "svg"); g.setAttribute("viewBox", "-104 -104 208 208"); g.setAttribute("class", "bruki-vuela"); g.setAttribute("aria-hidden", "true"); g.innerHTML = galleta(id); document.body.append(g);
  g.animate(Array.from({length: 13}, (_, j) => { const t = j / 12, u = 1 - t; return {transform: `translate(${u * u * a.x + 2 * u * t * xm + t * t * b.x}px,${u * u * a.y + 2 * u * t * ym + t * t * b.y}px) rotate(${t * 320 - 320}deg) scale(${1 + (k1 - 1) * t})`}; }), {duration: 560, delay: i * 130, easing: "cubic-bezier(.4,.1,.7,1)", fill: "both"}).finished.catch(() => {}).then(() => g.remove());
}
function cambio() {
  const q = leer(), n = sumar(q), nuevas = []; for (const k in q) for (let i = hay[k] || 0; i < q[k]; i++) nuevas.push(k);
  const era = total; hay = q; total = n;
  if (n === era || !listo) return;
  if (mano?.va) return;
  if (caminando) detener();
  if (!n && $("listo") && !$("listo").hidden) return;                  // el pedido se envió: no se vació, se agradece
  if (n < era) { callar(false); pena(); return; }
  const ultima = nuevas.at(-1), primera = !dichas.has(ultima), nuevo = nuevas.length === 1 && !dichas.has(ultima) && FRASES.sabor[ultima]; nuevas.forEach(k => dichas.add(k));
  const cruza = k => era < k && n >= k, MIN = TIENDA.MINIMO, DES = TIENDA.DESC_DESDE, premio = cruza(DES), frase = premio ? FRASES.descuento : cruza(MIN) ? FRASES.minimo(DES - n) : nuevo ? FRASES.sabor[ultima] : n < MIN && !cel.matches ? FRASES.faltan(MIN - n) : "";
  const perdona = enojado && !premio && !cruza(MIN); if (enojado) calmar();
  const pocas = nuevas.slice(0, 4), vuelo = menos.matches ? 0 : 500;
  callar(false); S.piso.a = piso(S.x.a); ir({hunde: cel.matches ? Math.min(mira(caja.dataset.lado).hunde, .42) : 0});
  if (vuelo) pocas.forEach(volar);
  gesto([[vuelo, {alzaI: 1, miraX: -.5, miraY: -1}], ...pocas.map((id, i) => mostrar(id, i < pocas.length - 1 ? 130 : premio ? 350 : 260)), ...(premio || !primera ? [] : GUSTO[pocas.at(-1)] ?? [])], premio ? () => { lanzar(); } : null);
  if (frase || perdona) setTimeout(() => { if (listo && total === n) decir(perdona ? FRASES.perdon : frase, premio || cruza(MIN) ? 3600 : 2200); }, vuelo + pocas.length * 130);
}
const ojea = new MutationObserver(() => { clearTimeout(tPedido); tPedido = setTimeout(cambio, 40); });
numeros.forEach(o => ojea.observe(o, {childList: true, characterData: true, subtree: true}));
for (const id of ["cartbar", "deshacer"]) new MutationObserver(ubicar).observe($(id), {attributes: true, attributeFilter: ["class"]});
$("copy")?.addEventListener("click", () => { if (listo && total >= TIENDA.MINIMO) { saludar(); decir(FRASES.copiado, 3600); } });
const recibido = $("listo"); if (recibido) new MutationObserver(() => { if (listo && !recibido.hidden) { lanzar(); decir(FRASES.recibido, 4200); } }).observe(recibido, {attributes: true, attributeFilter: ["hidden"]});

/* ---- entra caminando desde el borde. Si lo escondes, no vuelve hasta que lo llames desde el pie de página ---- */
function aparecer(saluda) {
  caja.hidden = false; document.documentElement.classList.add("con-bruki"); ancho = caja.offsetWidth; caja.dataset.lado = "der"; const x = lugar("der");
  S.hunde.v = S.hunde.a = 0; S.piso.v = S.piso.a = piso(x); S.x.v = S.x.a = menos.matches || !saluda ? x : innerWidth + 20; listo = true; actividad();
  if (menos.matches || !saluda) { pintar(); ubicar(); return; }
  caminar(x, 0, () => { saludar(); decir(FRASES.hola, 2600); });
}
function irse() {
  const conTeclado = document.activeElement === esconder; callar(false); guardar(true); if (conTeclado) llamar.focus({preventScroll: true}); clearTimeout(tGesto); pesoNormal(); clearTimeout(tSueno); listo = false;
  const fin = () => { caja.hidden = true; document.documentElement.classList.remove("con-bruki"); caminando = ocupado = false; };
  if (menos.matches) fin(); else caminar(caja.dataset.lado === "der" ? innerWidth + 20 : -ancho - 20, 0, fin);
}
const llamar = Object.assign(document.createElement("button"), {type: "button", className: "bruki-vuelve", textContent: "Llamar a Bruki", hidden: true});
document.querySelector("footer .pie")?.append(llamar);
function guardar(escondido) { llamar.hidden = !escondido; try { escondido ? localStorage.setItem("mrb-bruki", "0") : localStorage.removeItem("mrb-bruki"); } catch {} }
llamar.addEventListener("click", () => { guardar(false); aparecer(true); });
esconder.addEventListener("click", irse);
let iToque = 0, iFrase = 0;
toca.addEventListener("click", () => { if (arrastro) arrastro = false; else tocar(); });
function tocar() {
  if (!listo || caminando) return; actividad();
  if (ahora() - vezToque < 1500) molestar(.2); vezToque = ahora();
  if (enojado) { taimarse(); decir(FRASES.enojo, 3000, true); return; }
  const n = iToque++;
  if (n && !dichas.has("pista")) { dichas.add("pista"); gesto([[500, {alzaI: 1, alzaD: 1, miraY: -.6, alto: 60}], [500, {alzaI: 1, alzaD: 1, miraY: -.6}]]); decir(FRASES.pista, 4200, true); return; }   // al segundo toque, una sola vez
  const [dice, como] = FRASES.toque[iFrase++ % FRASES.toque.length]; ({saludar, lanzar, saltar, saborear, sorpresa})[como](); decir(dice, 4200, true);
}

let escondido = false; try { escondido = localStorage.getItem("mrb-bruki") === "0"; } catch {}
if (escondido) llamar.hidden = false; else setTimeout(() => aparecer(scrollY < 200), 900);
})();
