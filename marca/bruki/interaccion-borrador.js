/* BORRADOR ANTIGUO: sirve por las reacciones en la página. El dibujo no es el oficial: usar bruki.js. */
/* Bruki, la mascota. Es el punto de la "s" del logo: despierta, se vuelve una gota de chocolate,
   salta a la página y le cae el sombrero, que es el "Mr.". Dibujado igual que en el video "Les presentamos a Bruki".
   Este archivo trae todo (dibujo, estilos y reacciones). Para quitarlo, basta sacar su <script> de index.html. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const quieto = matchMedia("(prefers-reduced-motion: reduce)");
const MIN = typeof MINIMO === "number" ? MINIMO : 4;
const DCTO = typeof DESC_DESDE === "number" ? DESC_DESDE : 6;
const PCT = typeof DESC === "number" ? Math.round(DESC * 100) : 10;

/* ====== Lo que dice Bruki: cambia aquí ====== */
const FRASES = {
  hola: "¡Hola! Soy Bruki.",
  toque: ["¿Ya pediste tus galletas?", "Soy el punto de la “s” del logo.", "El sombrero es por lo de Mr."],
  seccion: {
    carta: "¿Cuál te llevas primero?",
    envios: "Llegamos a Coquimbo y La Serena.",
    nosotros: "Ante esta historia me saco el sombrero.",
    faq: "¿Te quedó alguna duda?"
  },
  final: "¿Ya pediste tus galletas?",
  primera: "¡Al sombrero!",
  faltan: k => k === 1 ? "Falta 1 para el mínimo." : `Faltan ${k} para el mínimo.`,
  minimo: k => `¡Ya puedes pedir! Con ${k} más, ${PCT}% menos.`,
  descuento: `¡${PCT}% menos! Me saco el sombrero.`,
  vacio: "Quedó vacío el sombrero.",
  copiado: "¡Listo! Ahora pégalo en Instagram.",
  recibido: "¡Gracias! Me saco el sombrero."
};
const LOGO = {ancho: 1106, x: 985, y: 295.5, r: 19};                // dónde está el punto de la "s" en img/logo-w.png
/* ============================================ */

const CAFE = "#5A221C", NEGRO = "#291612";
const css = document.createElement("style");
css.textContent = `
.bruki{position:fixed;left:0;top:0;z-index:19;--bw:116px;width:var(--bw);height:calc(var(--bw)*1.3143);pointer-events:none;will-change:transform;transform-origin:0 0;user-select:none;-webkit-user-select:none}
.bruki.sale{z-index:25}
@media (max-width:760px){.bruki{--bw:80px}}
@media print{.bruki{display:none}}
.bruki-bola{position:absolute;left:8%;right:8%;top:8%;bottom:0;padding:0;border:0;border-radius:46%;background:none;cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.bruki-bola:focus-visible{outline:3px solid ${CAFE};outline-offset:3px;box-shadow:0 0 0 3px #fff}
.bruki svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;display:block}
.bruki-dice{position:absolute;margin:0;bottom:34%;width:max-content;max-width:min(240px,calc(100vw - var(--bw) - 30px));background:${NEGRO};color:#fff;font:600 1rem/1.3 var(--f-head,Jost,Futura,sans-serif);padding:10px 15px;border-radius:18px;opacity:0;transform:translateY(8px) scale(.94);transition:opacity .2s ease,transform .28s cubic-bezier(.2,.9,.3,1.2),visibility 0s .2s;visibility:hidden}
.bruki[data-lado=der] .bruki-dice{right:calc(100% + 6px);border-bottom-right-radius:5px;transform-origin:100% 90%}
.bruki[data-lado=izq] .bruki-dice{left:calc(100% + 6px);border-bottom-left-radius:5px;transform-origin:0 90%}
.bruki-dice.va{opacity:1;transform:none;visibility:visible;transition-delay:0s}
.bruki-dice button{display:none;margin-top:4px;padding:10px 0 4px;min-height:36px;border:0;background:none;color:#F4E9D8;font:500 .86rem/1.2 var(--f-body,Poppins,sans-serif);text-decoration:underline;text-underline-offset:3px;cursor:pointer;pointer-events:auto}
.bruki-dice.toque button{display:block}
.bruki-dice button:focus-visible{outline:2px solid #F4E9D8;outline-offset:2px;border-radius:4px}
.bruki-vuela{position:fixed;left:0;top:0;z-index:22;width:64px;height:auto;pointer-events:none}
.bruki-hueco{position:absolute;border-radius:50%;background:var(--bg,#fff);pointer-events:none}
.bruki-vuelve{border:0;background:none;padding:12px 0;min-height:44px;color:${CAFE};font:500 .9rem/1.3 var(--f-body,Poppins,sans-serif);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
@media (prefers-reduced-motion:reduce){.bruki-dice{transition:none}}`;
document.head.append(css);

const caja = document.createElement("div");
caja.className = "bruki"; caja.dataset.lado = "der"; caja.style.visibility = "hidden";
const pierna = l => `<path d="M${100 + l * 9.5} 186V204Q${100 + l * 9.5} 210 ${100 + l * 15} 210H${100 + l * 26}Q${100 + l * 30} 210 ${100 + l * 30} 206Q${100 + l * 30} 201 ${100 + l * 23} 201V186Z"/>`;
const estrella = "M0-11C1.500-3 3-1.500 11 0C3 1.500 1.500 3 0 11C-1.500 3-3 1.500-11 0C-3-1.500-1.500-3 0-11Z";
caja.innerHTML = `
<button type="button" class="bruki-bola" aria-label="Bruki, la mascota de Mr Browkies. Tócalo para que te salude."></button>
<svg viewBox="30 30 140 184" aria-hidden="true">
  <defs><clipPath id="bkl"><ellipse data-p="cl"/></clipPath><clipPath id="bkr"><ellipse data-p="cr"/></clipPath></defs>
  <g data-p="todo">
    <g data-p="piernas" fill="${CAFE}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${pierna(-1)}${pierna(1)}</g>
    <g data-p="brazos" fill="none" stroke-linecap="butt">
      ${["l", "r"].map(k => `<path data-p="bb${k}" stroke="#fff" stroke-width="10"/><circle data-p="mb${k}" r="6" stroke="#fff" stroke-width="9"/><path data-p="b${k}" stroke="${CAFE}" stroke-width="5.500"/><circle data-p="m${k}" r="6" fill="#fff" stroke="${CAFE}" stroke-width="4.200"/>`).join("")}
    </g>
    <path data-p="gota" fill="${CAFE}" stroke="#fff" stroke-width="5.500" stroke-linejoin="round" paint-order="stroke"/>
    ${["l", "r"].map(k => `<g data-p="o${k}"><ellipse data-p="e${k}" fill="#fff"/><g clip-path="url(#bk${k})"><circle data-p="p${k}" r="6.300" fill="${NEGRO}"/></g></g>`).join("")}
    <g data-p="sombrero" stroke-linejoin="round" paint-order="stroke">
      <path d="M-36-3C-42-34-27-59 0-59C27-59 42-34 36-3Z" fill="${NEGRO}" stroke="#fff" stroke-width="5"/>
      <path d="M-37.600-14Q0-10 37.600-14L36-3Q0 1-36-3Z" fill="${CAFE}"/>
      <path d="M-24-38C-20-46-13-50.500-4-51.500" fill="none" stroke="#fff" stroke-opacity=".56" stroke-width="5" stroke-linecap="round"/>
      <path d="M-58-9C-51 0-39 1-28 0C-10-2.500 10-2.500 28 0C39 1 51 0 58-9C57 5 43 10 30 8.500C12 6-12 6-30 8.500C-43 10-57 5-58-9Z" fill="${NEGRO}" stroke="#fff" stroke-width="5"/>
    </g>
    <g fill="${CAFE}">${[[42, 62, .8], [160, 50, 1.25], [172, 96, .7], [30, 104, .6]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path data-p="estrella" d="${estrella}" opacity="0"/></g>`).join("")}</g>
  </g>
</svg>
<p class="bruki-dice" aria-live="off"><span></span><button type="button">Que vuelva al logo</button></p>`;
document.body.append(caja);
const P = {}; caja.querySelectorAll("[data-p]").forEach(e => P[e.dataset.p] = e);
const estrellas = [...caja.querySelectorAll('[data-p="estrella"]')];
const bola = caja.querySelector(".bruki-bola"), dice = caja.querySelector(".bruki-dice"), texto = dice.firstChild, aCasa = dice.lastChild;
const pon = (k, o) => { for (const n in o) P[k].setAttribute(n, typeof o[n] === "number" ? o[n].toFixed(2) : o[n]); };

/* ---------- movimiento: resortes que se duermen cuando no pasa nada ---------- */
const R = (v, k = 170, c = 18) => ({v, a: v, k, c, d: 0});          // v: valor, a: adónde va
const S = {
  suelo: R(innerHeight, 150, 22), hunde: R(0, 90, 15), salto: R(0, 190, 15), aplasta: R(0, 260, 12),
  aire: R(0, 120, 15), punta: R(0, 130, 9), brota: R(1, 200, 14),
  sy: R(0, 200, 13), sr: R(-8, 170, 12), mano: R(0, 220, 21),       // sombrero, y la mano que lo toma
  px: R(0, 150, 20), py: R(0, 150, 20), ol: R(1, 380, 34), or: R(1, 380, 34)
};
let cuadro = 0, antesT = 0, ancho = 116, X = 0, dormido = false, viaje = null, tam = 1, centro = null, conSombrero = false;
const despierta = () => { if (!cuadro) { antesT = performance.now(); cuadro = requestAnimationFrame(paso); } };
function paso(t) {
  const dt = Math.min(.05, Math.max(0, (t - antesT) / 1000)); antesT = t;
  let vivo = false;
  if (viaje) { const v = viaje; v.t = Math.min(1, v.t + dt / v.dura); v.fn(v.t); if (v.t >= 1) { if (viaje === v) viaje = null; if (v.fin) v.fin(); } vivo = true; }
  const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
  for (const k in S) {
    const s = S[k];
    if (quieto.matches) { s.v = s.a; s.d = 0; continue; }
    for (let i = 0; i < n; i++) { s.d += ((s.a - s.v) * s.k - s.d * s.c) * h; s.v += s.d * h; }
    if (Math.abs(s.a - s.v) < .002 && Math.abs(s.d) < .01) { s.v = s.a; s.d = 0; } else vivo = true;
  }
  if (S.sy.v > 2) { S.sy.v = 2; S.sy.d *= -.3; }                    // el sombrero no atraviesa la cabeza
  pintar();
  cuadro = vivo ? requestAnimationFrame(paso) : 0;
}
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
function gota(punta, brota) {                                       // brota 0: el punto del logo · 1: la gota
  const b = lim(brota, 0, 1.25), tx = 94 + punta, ty = 86 - 27 * b, m = (p, q) => (p + (q - p) * Math.min(1, b)).toFixed(1);
  return `M${(tx + 4).toFixed(1)} ${(ty + 1).toFixed(1)}C${m(124, tx + 16)} ${m(86, 72)} ${m(152, 130)} ${m(108, 92)} ${m(152, 142)} ${m(138, 107)}C${m(152, 149)} ${m(138, 116)} 152 ${m(138, 127)} 152 138C152 167 129 190 100 190C71 190 48 167 48 138C48 ${m(138, 124)} ${m(48, 52)} ${m(138, 113)} ${m(48, 60)} ${m(138, 101)}C${m(48, 70)} ${m(108, 88)} ${m(76, tx - 9)} ${m(86, 74)} ${(tx - 3).toFixed(1)} ${(ty + 1).toFixed(1)}Q${tx.toFixed(1)} ${(ty - 2).toFixed(1)} ${(tx + 4).toFixed(1)} ${(ty + 1).toFixed(1)}Z`;
}
function pintar() {
  const e = ancho / 140, alto = ancho * 184 / 140;
  let x = X, y = S.suelo.v - alto + S.hunde.v * alto * .46;
  if (centro) { x = centro.x - 70 * e * tam; y = centro.y - 108 * e * tam; }
  caja.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${tam.toFixed(4)})`;
  const aire = S.aire.v, q = lim(S.aplasta.v - aire * .1, -.2, .3), br = lim(S.brota.v, 0, 1.2);
  const eje = 192;
  pon("todo", {transform: `translate(0 ${(Math.min(0, S.salto.v) - aire * 9).toFixed(2)})`});
  const cuerpo = `translate(100 ${eje}) scale(${(1 + q * .8).toFixed(3)} ${(1 - q).toFixed(3)}) translate(-100 ${-eje})`;
  pon("gota", {d: gota(S.punta.v, S.brota.v), transform: cuerpo});
  pon("piernas", {transform: `translate(100 188) scale(${Math.min(1, br).toFixed(3)} ${(br * (1 + aire * .18)).toFixed(3)}) translate(-100 -188)`});
  // sombrero: va apoyado donde termina la cabeza
  const cab = eje - (eje - 101) * (1 - q), sy = cab + S.sy.v, sx = 99, g = S.sr.v;
  pon("sombrero", {transform: `translate(${sx} ${sy.toFixed(2)}) rotate(${g.toFixed(2)})`, visibility: conSombrero ? "visible" : "hidden"});
  // brazos: abajo en reposo, arriba en el aire; la derecha toma el ala del sombrero
  const rad = g * Math.PI / 180, ala = {x: sx + 53 * Math.cos(rad) - 3 * Math.sin(rad), y: sy + 53 * Math.sin(rad) + 3 * Math.cos(rad)};
  for (const [k, l] of [["l", -1], ["r", 1]]) {
    const hx = 100 + l * (54 * (1 + q * .8)), hy = eje - (eje - 149) * (1 - q);
    let mx = hx + l * (11 + 3 * aire), my = hy + 15 - 32 * lim(aire, 0, 1.2);
    if (k === "r" && conSombrero) { const m = lim(S.mano.v, 0, 1); mx += (ala.x - mx) * m; my += (ala.y - my) * m; }
    mx = hx + (mx - hx) * br; my = hy + (my - hy) * br;
    const dx = mx - hx, dy = my - hy, D = Math.hypot(dx, dy) || 1, fx = mx - dx / D * 5.5, fy = my - dy / D * 5.5;
    const d = `M${hx.toFixed(1)} ${hy.toFixed(1)}L${fx.toFixed(1)} ${fy.toFixed(1)}`;
    pon("b" + k, {d}); pon("bb" + k, {d}); pon("m" + k, {cx: mx, cy: my}); pon("mb" + k, {cx: mx, cy: my});
    // ojos: blancos y redondos; cerrados son una raya
    const ab = S["o" + k].v, ry = lim(12.3 * ab, 2.1, 15), ex = 100 + l * 20 * (1 + q * .5) + S.px.v * 2, ey = eje - (eje - 136) * (1 - q) + S.py.v * 2;
    pon("e" + k, {cx: ex, cy: ey, rx: 12.3, ry}); pon("c" + k, {cx: ex, cy: ey, rx: 12.3, ry});
    pon("p" + k, {cx: ex + S.px.v * 5, cy: ey + S.py.v * 5 * Math.min(1, ab), opacity: ab < .22 ? 0 : 1});
  }
  P.brazos.setAttribute("visibility", br < .12 ? "hidden" : "visible"); P.piernas.setAttribute("visibility", br < .12 ? "hidden" : "visible");
}
const a = (o, imp) => { for (const k in o) S[k].a = o[k]; if (imp && !quieto.matches) for (const k in imp) S[k].d += imp[k]; despierta(); };
function brillar() {
  if (quieto.matches) return;
  estrellas.forEach((s, i) => s.animate([{opacity: 0, transform: "scale(0) rotate(0)"}, {opacity: 1, transform: "scale(1.15) rotate(50deg)", offset: .35}, {opacity: 1, transform: "scale(.9) rotate(80deg)", offset: .65}, {opacity: 0, transform: "scale(0) rotate(130deg)"}], {duration: 850, delay: i * 90}));
}

/* ---------- gestos ---------- */
let tGesto, ocupado = 0;
const CALMA = {ol: 1, or: 1, sy: 0, sr: -8, mano: 0, aire: 0, punta: 0};
function gesto(ms, pose, imp, luego) {
  clearTimeout(tGesto); dormido = false; ocupado = performance.now() + ms;
  a({...CALMA, ...pose}, imp);
  tGesto = setTimeout(() => { a(CALMA, {aplasta: 1.6}); if (luego) luego(); ubicar(); }, ms);
}
const saludar = () => { brillar(); gesto(1250, {sy: -17, sr: 13, mano: 1, ol: 0, px: 0, py: 0}, {aplasta: 1.5}); };   // guiña y levanta el sombrero
const contento = () => { brillar(); gesto(620, {aire: 1}, {salto: -520, aplasta: -2}); };
const sorpresa = () => gesto(600, {ol: 1.2, or: 1.2, sy: -9}, {aplasta: -2});
const pena = () => gesto(1300, {ol: .5, or: .5, sr: -15, punta: -6, py: .9}, {aplasta: 2});
function lanzar() {                                                  // se saca el sombrero y lo tira al aire
  if (quieto.matches) return saludar();
  clearTimeout(tGesto); dormido = false; ocupado = performance.now() + 1700;
  a({...CALMA, py: -1, aire: 1, sy: -92, sr: 352}, {salto: -460});
  tGesto = setTimeout(() => {
    S.sr.v -= 360; a({sy: 0, sr: -8, aire: 0});
    tGesto = setTimeout(() => { a({...CALMA, py: 0}, {aplasta: 3.2}); brillar(); ubicar(); }, 520);
  }, 860);
}
function dormir() {
  if (ocupado > performance.now() || document.hidden || enCasa) return;
  dormido = true; a({ol: 0, or: 0, sr: -13, sy: 2, px: 0, py: .4});
}

/* ---------- globito ---------- */
let tDice;
function decir(t, ms = 2800, toque) {
  texto.textContent = t; dice.setAttribute("aria-live", toque ? "polite" : "off");
  dice.classList.toggle("toque", !!toque); dice.classList.add("va");
  a({hunde: 0});
  clearTimeout(tDice); tDice = setTimeout(callar, ms);
}
function callar() { clearTimeout(tDice); dice.classList.remove("va"); ubicar(); }

/* ---------- dónde se para: la esquina que menos estorbe; si tapa algo, solo se asoma ---------- */
let enCasa = true, listo = false;                                    // enCasa: es el punto del logo
const lugar = lado => lado === "izq" ? 10 : document.documentElement.clientWidth - ancho - 10;
function suelo(x) {
  const b = $("cartbar");
  if (b && !b.hidden && !b.classList.contains("fuera")) {
    const r = b.getBoundingClientRect();
    if (r.width && r.left < x + ancho * .8 && r.right > x + ancho * .2) return innerHeight - b.offsetHeight - (parseFloat(getComputedStyle(b).bottom) || 0) + 3;
  }
  return innerHeight - 2;
}
const TOCABLE = "a,button,input,select,textarea,summary,label,output,.qty,.pill,.mix-price,.total,.sub,.lines";
function estorbo(lado) {
  const x = lugar(lado), s = suelo(x), alto = ancho * 1.31; let c = 0, toca = false;
  for (const fx of [.12, .5, .88]) for (const fy of [.15, .55, .92]) {
    const el = document.elementsFromPoint(x + ancho * fx, s - alto * (1 - fy)).find(n => !caja.contains(n) && !n.closest("#cartbar,.bruki-vuela"));
    if (!el) continue;
    if (el.closest(TOCABLE)) { c += 5; toca = true; }
    else if ([...el.childNodes].some(n => n.nodeType === 3 && n.data.trim())) c += 2;
    else if (el.tagName === "IMG") c += 1;
  }
  return {c, toca};
}
function escribiendo() { const f = document.activeElement; return f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && !/radio|checkbox/.test(f.type); }
function ubicar() {
  ancho = caja.offsetWidth || ancho;
  if (!listo || viaje) return;
  let lado = caja.dataset.lado;
  if (!dice.classList.contains("va")) {
    const aqui = estorbo(lado), otro = lado === "der" ? "izq" : "der", alla = estorbo(otro), cambia = alla.c + 4 < aqui.c, e = cambia ? alla : aqui;
    if (cambia) lado = otro;
    a({hunde: escribiendo() ? 2.3 : e.toca || e.c > (innerWidth < 761 ? 2 : 5) ? .86 : 0});
  }
  const x = lugar(lado);
  if (lado !== caja.dataset.lado) { caja.dataset.lado = lado; if (!quieto.matches) return brincar(x); }
  X = x; a({suelo: suelo(x)});
}
function brincar(x1) {                                               // cruza la pantalla a saltitos, como sobre las letras
  const x0 = X, n = lim(Math.round(Math.abs(x1 - x0) / 170), 2, 6), dir = Math.sign(x1 - x0), h = S.hunde.a; let piso = 0;
  a({hunde: 0, px: dir * .9, suelo: suelo(x1)});
  viaje = {t: 0, dura: n * .27, fn(t) {
    const f = t * n, i = Math.min(n - 1, Math.floor(f)), u = Math.min(1, f - i), v = 4 * u * (1 - u);
    X = x0 + (x1 - x0) * (i + u) / n; S.salto.v = -48 * v; S.salto.d = 0; S.aire.a = v > .3 ? 1 : 0; S.punta.a = -dir * 9 * v;
    if (i !== piso) { piso = i; S.aplasta.d += 2.6; S.sy.d -= 90; }
  }, fin() { a({...CALMA, px: 0, hunde: h}, {aplasta: 3}); ubicar(); }};
  despierta();
}

/* ---------- acompaña al bajar ---------- */
let yAntes = scrollY, tQuieto, tSueno;
function actividad() { clearTimeout(tSueno); tSueno = setTimeout(dormir, 25000); if (dormido) { dormido = false; a({...CALMA, py: 0}, {aplasta: 2}); } }
addEventListener("scroll", () => {
  const dy = scrollY - yAntes; yAntes = scrollY; if (!listo || !dy) return;
  actividad();
  if (!quieto.matches && ocupado < performance.now() && !viaje) {    // al bajar flota: brazos arriba y el sombrero se le levanta
    const f = Math.min(1, Math.abs(dy) / 22);
    a({aire: f, sy: dy > 0 ? -20 * f : 0, sr: -8 + lim(dy * .25, -7, 9), py: Math.sign(dy) * .8, px: 0, punta: lim(-dy * .3, -7, 7)});
  }
  clearTimeout(tQuieto); tQuieto = setTimeout(parar, 150);
}, {passive: true});
function parar() {
  if (ocupado < performance.now() && !viaje) { const cae = S.aire.a; a({...CALMA, py: 0}, {aplasta: 3.4 * cae}); }
  ubicar(); pasarPorSeccion();
}
addEventListener("resize", () => { hueco(); ubicar(); });
addEventListener("focusin", () => ubicar()); addEventListener("focusout", () => setTimeout(ubicar, 60));

/* ---------- mira lo que haces ---------- */
let toqueEn = null;
function mirar(x, y) {
  const cx = X + ancho / 2, cy = S.suelo.v - ancho * .55, d = Math.hypot(x - cx, y - cy) || 1, f = Math.min(1, d / 160);
  a({px: (x - cx) / d * f, py: (y - cy) / d * f});
}
addEventListener("pointermove", e => { if (e.pointerType === "mouse" && listo) { actividad(); if (ocupado < performance.now() && !viaje) mirar(e.clientX, e.clientY); } }, {passive: true});
addEventListener("click", e => {
  if (!listo) return;
  actividad();
  if (!caja.contains(e.target) && e.target.getBoundingClientRect) { const r = e.target.getBoundingClientRect(); toqueEn = {x: r.left + r.width / 2, y: r.top + r.height / 2, t: performance.now()}; if (!viaje) mirar(toqueEn.x, toqueEn.y); }
}, true);
(function pestanear() {
  setTimeout(() => {
    if (listo && !document.hidden && !dormido && ocupado < performance.now() && !quieto.matches) { a({ol: 0, or: 0}); setTimeout(() => { if (!dormido && ocupado < performance.now()) a({ol: 1, or: 1}); }, 120); }
    pestanear();
  }, 2600 + Math.random() * 3200);
})();

/* ---------- una frase por sección, una sola vez ---------- */
const dichas = new Set(), ORDEN = ["carta", "envios", "nosotros", "faq"];
function pasarPorSeccion() {
  if (!listo || viaje || dice.classList.contains("va") || ocupado > performance.now()) return;
  const medio = innerHeight * .55;
  if (innerHeight + scrollY > document.documentElement.scrollHeight - 80) {
    if (!total && !dichas.has("final")) { dichas.add("final"); saludar(); decir(FRASES.final); }
    return;
  }
  let id = null;
  for (const k of ORDEN) { const e = $(k); if (!e) continue; const r = e.getBoundingClientRect(); if (r.top < medio && r.bottom > medio * .5) id = k; }
  if (!id || dichas.has(id) || (id === "carta" && total)) return;
  dichas.add(id);
  if (id === "nosotros") saludar(); else sorpresa();
  decir(FRASES.seccion[id]);
}

/* ---------- el pedido va bajo el sombrero ---------- */
const nums = [...document.querySelectorAll('output[id^="q-"]')];
const leer = () => Object.fromEntries(nums.map(o => [o.id.slice(2), Number(o.textContent) || 0]));
const suma = o => Object.values(o).reduce((s, n) => s + n, 0);
let hay = leer(), total = suma(hay), tCuenta;
function volar(id, i) {
  const desde = toqueEn && performance.now() - toqueEn.t < 1200 ? toqueEn : {x: innerWidth / 2, y: innerHeight / 2};
  const im = new Image(); im.src = `img/${id}.webp`; im.alt = ""; im.className = "bruki-vuela"; document.body.append(im);
  const e = ancho * .36 / 64, x0 = desde.x - 32, y0 = desde.y - 24, x1 = X + ancho / 2 - 32, y1 = S.suelo.a - ancho * 1.02 - 24, xm = (x0 + x1) / 2, ym = Math.min(y0, y1) - 90;
  const f = []; for (let k = 0; k <= 12; k++) { const t = k / 12, u = 1 - t; f.push({transform: `translate(${u * u * x0 + 2 * u * t * xm + t * t * x1}px,${u * u * y0 + 2 * u * t * ym + t * t * y1}px) rotate(${t * 300}deg) scale(${1 + (e - 1) * t})`, opacity: 1, offset: t * .94}); }
  f.push({...f[12], opacity: 0, offset: 1});
  im.animate(f, {duration: 640, delay: i * 130, easing: "cubic-bezier(.45,.1,.7,1)", fill: "both"}).finished.catch(() => {}).then(() => { im.remove(); a({}, {aplasta: 2.2}); });
}
function cambioPedido() {
  const ahora = leer(), n = suma(ahora), nuevas = [];
  for (const k in ahora) for (let i = hay[k] || 0; i < ahora[k]; i++) nuevas.push(k);
  const antes = total; hay = ahora; total = n;
  if (n === antes || !listo) return;
  if (n < antes) { pena(); if (!n) decir(FRASES.vacio, 2200); else ubicar(); return; }
  const cruza = k => antes < k && n >= k;
  const frase = cruza(DCTO) ? FRASES.descuento : cruza(MIN) ? FRASES.minimo(DCTO - n) : n < MIN ? (antes ? FRASES.faltan(MIN - n) : FRASES.primera) : "";
  const pocas = nuevas.slice(0, 4), espera = quieto.matches ? 0 : 580 + (pocas.length - 1) * 130;
  a({hunde: 0, suelo: suelo(X)});
  if (!quieto.matches) pocas.forEach(volar);
  gesto(espera + 60, {ol: 1.12, or: 1.12, sy: -44, sr: 10, mano: 1, py: -1}, null, () => { if (cruza(DCTO)) lanzar(); else contento(); });
  if (frase) setTimeout(() => { if (listo) decir(frase, cruza(DCTO) || cruza(MIN) ? 3600 : 2200); }, espera); else setTimeout(ubicar, espera + 1000);
}
const obs = new MutationObserver(() => { clearTimeout(tCuenta); tCuenta = setTimeout(cambioPedido, 40); });
nums.forEach(o => obs.observe(o, {childList: true, characterData: true, subtree: true}));
const barra = $("cartbar"); if (barra) new MutationObserver(() => ubicar()).observe(barra, {attributes: true, attributeFilter: ["hidden", "class"]});
const copiar = $("copy"); if (copiar) copiar.addEventListener("click", () => { if (total >= MIN && listo) { saludar(); decir(FRASES.copiado, 3600); } });
const recibido = $("listo"); if (recibido) new MutationObserver(() => { if (!recibido.hidden && listo) { lanzar(); decir(FRASES.recibido, 4200); } }).observe(recibido, {attributes: true, attributeFilter: ["hidden"]});
const carta = $("menu"); if (carta) carta.addEventListener("click", e => { if (e.target.closest(".flip,[data-go]") && listo && !viaje) sorpresa(); });

/* ---------- el punto de la "s": de ahí sale y ahí vuelve ---------- */
const logo = document.querySelector("header .logo"), tapa = document.createElement("span");
tapa.className = "bruki-hueco"; tapa.hidden = true;
if (logo) { const p = logo.parentElement; if (getComputedStyle(p).position === "static") p.style.position = "relative"; p.append(tapa); }
function punto() { const r = logo.getBoundingClientRect(), k = r.width / LOGO.ancho; return {x: r.left + LOGO.x * k, y: r.top + LOGO.y * k, r: LOGO.r * k}; }
function hueco() {
  if (!logo) return;
  const k = logo.offsetWidth / LOGO.ancho, r = (LOGO.r + 2) * k;
  tapa.style.cssText = `left:${logo.offsetLeft + LOGO.x * k - r}px;top:${logo.offsetTop + LOGO.y * k - r}px;width:${2 * r}px;height:${2 * r}px`;
}
const suave = t => t * t * (3 - 2 * t), espera = ms => new Promise(r => setTimeout(r, ms));
function viajar(dura, fn) { return new Promise(r => { viaje = {t: 0, dura, fn, fin: r}; despierta(); }); }
const esquina = () => { const x = lugar(caja.dataset.lado), e = ancho / 140; return {x: x + 70 * e, y: suelo(x) - ancho * 184 / 140 + 108 * e}; };
function aparecer() {                                                // sin animación: ya está en su esquina
  ancho = caja.offsetWidth; hueco(); tapa.hidden = false; conSombrero = true; centro = null; tam = 1;
  X = lugar(caja.dataset.lado); S.suelo.v = S.suelo.a = suelo(X); caja.style.visibility = ""; enCasa = false; listo = true; pintar(); ubicar(); actividad();
}
async function salir() {
  if (!logo || quieto.matches) { aparecer(); decir(FRASES.hola); return; }
  ancho = caja.offsetWidth; const e = ancho / 140, chico = punto().r / (52 * e), medio = innerWidth < 761 ? .36 : .3;
  hueco(); enCasa = false; conSombrero = false; caja.classList.add("sale");
  S.brota.v = S.brota.a = 0; S.ol.v = S.ol.a = S.or.v = S.or.a = 0; S.hunde.v = S.hunde.a = 0; a({...CALMA, ol: 0, or: 0, px: 0, py: 0});
  tam = chico; centro = punto(); pintar(); caja.style.visibility = ""; tapa.hidden = false;
  // se infla, abre los ojos y mira a los lados
  await viajar(.5, t => { const p = punto(); tam = chico + (medio - chico) * suave(t); centro = {x: p.x, y: p.y}; });
  a({ol: 1, or: 1, px: -1}); await espera(380); a({px: 1}); await espera(380); a({ol: 0, or: 0}); await espera(130);
  a({ol: 1, or: 1, px: 0, py: -.9, brota: 1}, {aplasta: -2}); await espera(430);
  a({py: .6}, {aplasta: 3}); await espera(190);
  // salta hasta su esquina
  const p0 = {...centro}; a({aire: 1, px: .7, py: .5});
  await viajar(.95, t => {
    const p1 = esquina(), u = 1 - t, xm = p0.x + (p1.x - p0.x) * .5, ym = Math.max(-30, p0.y - 60);
    centro = {x: u * u * p0.x + 2 * u * t * xm + t * t * p1.x, y: u * u * p0.y + 2 * u * t * ym + t * t * p1.y}; tam = medio + (1 - medio) * suave(t);
  });
  centro = null; tam = 1; X = lugar(caja.dataset.lado); S.suelo.v = S.suelo.a = suelo(X); caja.classList.remove("sale");
  a({aire: 0, px: 0, py: -1}, {aplasta: 4}); await espera(260);
  // le cae el sombrero del cielo
  conSombrero = true; S.sy.v = -Math.min(330, innerHeight * .4); S.sy.d = 0; S.sr.v = -368; a({sy: 0, sr: -8}); await espera(330);
  a({py: 0}, {aplasta: 3.4}); brillar(); await espera(420);
  listo = true; actividad();
  if (total) ubicar(); else { saludar(); decir(FRASES.hola); }
}
async function volverAlLogo() {
  listo = false; enCasa = true; callar(); clearTimeout(tGesto); clearTimeout(tSueno); guardar(true);
  if (quieto.matches || !logo) { caja.style.visibility = "hidden"; tapa.hidden = true; return; }
  const p0 = esquina(), chico = punto().r / (52 * ancho / 140); a({...CALMA, hunde: 0, aire: 1, px: -.7, py: -.6}); caja.classList.add("sale");
  await viajar(.85, t => { const p1 = punto(), u = 1 - t, ym = Math.min(p0.y, p1.y) - 40; centro = {x: u * u * p0.x + u * t * (p0.x + p1.x) + t * t * p1.x, y: u * u * p0.y + 2 * u * t * ym + t * t * p1.y}; tam = 1 + (chico - 1) * suave(t); });
  caja.style.visibility = "hidden"; caja.classList.remove("sale"); tapa.hidden = true;
}
/* si alguien lo manda al logo, se queda ahí; abajo en la página queda un botón para llamarlo */
const llamar = document.createElement("button"); llamar.type = "button"; llamar.className = "bruki-vuelve"; llamar.textContent = "Llamar a Bruki"; llamar.hidden = true;
const pie = document.querySelector("footer .wrap"); if (pie) pie.append(llamar);
function guardar(casa) { llamar.hidden = !casa; try { casa ? localStorage.setItem("mrb-bruki", "0") : localStorage.removeItem("mrb-bruki"); } catch (e) {} }
llamar.addEventListener("click", () => { guardar(false); salir(); });
aCasa.addEventListener("click", () => { volverAlLogo(); });
let iToque = 0;
bola.addEventListener("click", () => {
  if (!listo || viaje) return;
  const i = iToque++ % FRASES.toque.length; (i === 1 ? contento : saludar)();
  decir(FRASES.toque[i], 4200, true);
});

let casa = false; try { casa = localStorage.getItem("mrb-bruki") === "0"; } catch (e) {}
pintar();
if (casa) llamar.hidden = false;
else if (scrollY > 200) aparecer();
else if (logo && !logo.complete) logo.addEventListener("load", () => setTimeout(salir, 700), {once: true});
else setTimeout(salir, 700);
})();
