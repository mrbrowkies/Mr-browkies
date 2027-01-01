/* La figura de Bruki, medida sobre el video "Les presentamos a Bruki".
   Bruki.dibujar(pose) devuelve el contenido de un <svg viewBox="10 0 180 220">: cuerpo en (100,138) con radio 52, suelo en y 214.
   Todo en la pose es un número, así que entre dos poses se puede animar con Bruki.entre(a, b, t). */
const Bruki = (() => {
const CAFE = "#5A231C", NEGRO = "#291612", n = v => +v.toFixed(2), mez = (a, b, t) => a + (b - a) * t;
const base = {
  gota: 1,                       // 0: el punto de la "s" · 1: gota
  punta: 0,                      // hacia dónde se inclina la punta: -1 izquierda · 0 derecha al centro · 1 derecha
  giro: 0,                       // hacia dónde mira la cara
  ojoI: 1, ojoD: 1,              // 1 abierto · 0 cerrado
  miraX: 0, miraY: 0,            // -1 a 1
  brazos: 1, manoIx: 34, manoIy: 170, curvaI: 0, manoDx: 166, manoDy: 170, curvaD: 0,
  piernas: 1, pies: 0,           // zapatitos: -1 van a la izquierda · 0 de frente · 1 a la derecha
  sombrero: 1, sx: 99, sy: 102.2, sr: -8,
  lado: 0, alto: 0, estira: 0,   // lado y alto: dónde va en el salto · estira: + alargado, - aplastado
  estrellas: 0
};
const mezcla = (A, B, t) => A.map((v, i) => n(mez(v, B[i], t)));
// contorno con los mismos 7 tramos para poder pasar de punto a gota
const FRENTE = [103, 62, 109.500, 71.500, 117.500, 84.500, 125.500, 95.500, 137, 109.500, 152, 120, 152, 138, 152, 167, 129, 190, 100, 190, 71, 190, 48, 167, 48, 138, 48, 120, 63, 109.500, 74.500, 95.500, 82.500, 84.500, 90.500, 71.500, 97, 62, 99, 60, 101, 60];
const CON_SOMBRERO = [103, 72.500, 110, 78, 118, 82.500, 126, 88, 144, 101, 152, 117, 152, 138, 152, 167, 129, 190, 100, 190, 71, 190, 48, 167, 48, 138, 48, 117, 56, 101, 74, 88, 82, 82.500, 90, 78, 97, 72.500, 99, 71, 101, 71];
const LADO = [85.800, 59.500, 97, 67, 107, 76, 119, 83.5, 140.500, 97, 152, 115, 152, 138, 152, 167, 129, 190, 100, 190, 71, 190, 48, 167, 48, 138, 48, 117, 56, 102.500, 65, 87.500, 70.500, 78, 74.500, 68.500, 79.200, 61, 80.800, 58, 83.400, 58];
const PUNTO = [100, 86, 109, 86, 118, 88.500, 126, 93, 142, 102, 152, 119, 152, 138, 152, 167, 129, 190, 100, 190, 71, 190, 48, 167, 48, 138, 48, 119, 58, 102, 74, 93, 82, 88.500, 91, 86, 100, 86, 100, 86, 100, 86];
const espejo = P => { const q = []; for (let i = P.length - 6; i >= 0; i -= 2) q.push(200 - P[i], P[i + 1]); q.push(200 - P[P.length - 2], P[P.length - 1], 200 - P[P.length - 4], P[P.length - 3]); return q; };
const LADO_D = espejo(LADO);
function cuerpo(p) {
  const g = mezcla(mezcla(FRENTE, CON_SOMBRERO, Math.min(1, p.sombrero)), p.punta < 0 ? LADO : LADO_D, Math.min(1, Math.abs(p.punta))), a = mezcla(PUNTO, g, p.gota);
  return `M${a[0]} ${a[1]}C${a.slice(2, 8)}C${a.slice(8, 14)}C${a.slice(14, 20)}C${a.slice(20, 26)}C${a.slice(26, 32)}C${a.slice(32, 38)}C${a.slice(38, 42)} ${a[0]} ${a[1]}Z`;
}
const ESTRELLA = "M0-11C1.500-3 3-1.500 11 0C3 1.500 1.500 3 0 11C-1.500 3-3 1.500-11 0C-3-1.500-1.500-3 0-11Z";
const blanco = `stroke="#fff" stroke-width="6.500" stroke-linejoin="round" paint-order="stroke"`;
function pierna(l, p) {                                               // pierna recta y corta, con su zapatito
  const c = 100 + l * 17, a = c - 7, b = c + 7, f = p.pies, i = a - (f < 0 ? 3 - 3.200 * f : 3 * (1 - f)), d = b + (f > 0 ? 3 + 3.200 * f : 3 * (1 + f)), y = 214 - 30 * (1 - p.piernas), r = 3.700, t = y - 2 * r, ri = Math.min(r, Math.max(.01, a - i)), rd = Math.min(r, Math.max(.01, d - b));
  return `<path d="M${n(a)} 176H${n(b)}V${n(t)}H${n(d - rd)}Q${n(d)} ${n(t)} ${n(d)} ${n(t + r)}T${n(d - r)} ${n(y)}H${n(i + r)}Q${n(i)} ${n(y)} ${n(i)} ${n(t + r)}T${n(i + ri)} ${n(t)}H${n(a)}Z" fill="${CAFE}" ${blanco}/>`;
}
function brazo(l, x, y, c, p) {
  const k = p.brazos, ox = 100 + l * 48, oy = y < 110 ? 133 : mez(147, 143, c), hx = mez(ox, x, k), hy = mez(oy, y, k), mx = (ox + hx) / 2 + l * 2 * c, my = (oy + hy) / 2 + 7 * c, d = Math.hypot(hx - mx, hy - my) || 1, bx = hx - (hx - mx) / d * 6, by = hy - (hy - my) / d * 6, D = `M${n(ox)} ${n(oy)}Q${n(mx)} ${n(my)} ${n(bx)} ${n(by)}`;
  return `<g fill="none"><path d="${D}" stroke="#fff" stroke-width="12"/><circle cx="${n(hx)}" cy="${n(hy)}" r="6.100" stroke="#fff" stroke-width="10.500"/><path d="${D}" stroke="${CAFE}" stroke-width="5.400"/><circle cx="${n(hx)}" cy="${n(hy)}" r="6.100" stroke="${CAFE}" stroke-width="4" fill="#fff"/></g>`;
}
function ojo(l, ab, p) {
  const x = 100 + l * 20.300 + p.giro * 3.500, y = 136;
  if (ab < .18) return `<rect x="${n(x - 12.400)}" y="${y - 2.200}" width="24.800" height="4.400" rx="2.200" fill="#fff"/>`;
  return `<ellipse cx="${n(x)}" cy="${y}" rx="12.400" ry="${n(12.400 * ab)}" fill="#fff"/><ellipse cx="${n(x + p.miraX * 5.300)}" cy="${n(y + p.miraY * 5.300 * ab)}" rx="6.200" ry="${n(6.200 * Math.min(1, ab * 1.100))}" fill="${NEGRO}"/>`;
}
const SOMBRERO = `<path d="M-36-3.400C-40-33-26-57-1-57C24-57 40-33 36-3.400Z" fill="${NEGRO}" ${blanco}/><path d="M-36.900-12.200H36.900L36-3.400H-36Z" fill="${CAFE}"/><path d="M-20-44C-14-50-7-52.500 5-51.500" fill="none" stroke="#fff" stroke-opacity=".56" stroke-width="4" stroke-linecap="round"/><path d="M-57-5.500C-50 1-41 2.500-29 0C-10 .5 10 .5 29 0C41 2.500 50 1 57-5.500C54 4 43 8.500 28 8C10 8.500-10 8.500-28 8C-43 8.500-54 4-57-5.500Z" fill="${NEGRO}" ${blanco}/>`;
let serie = 0;
function dibujar(pose) {
  const p = {...base, ...pose}, e = 1 + p.estira, a = p.estira < 0 ? 1 - p.estira * .5 : 1;
  const piernas = p.piernas > .02 ? pierna(-1, p) + pierna(1, p) : "", brazos = p.brazos > .02 ? brazo(-1, p.manoIx, p.manoIy, p.curvaI, p) + brazo(1, p.manoDx, p.manoDy, p.curvaD, p) : "";
  const som = p.sombrero > .01 ? `<g transform="translate(${n(p.sx)} ${n(p.sy)}) rotate(${n(p.sr)})" opacity="${n(Math.min(1, p.sombrero))}">${SOMBRERO}</g>` : "";
  // el cuerpo no se ve por encima del ala del sombrero
  const c = som && Math.abs(p.sr) < 50 && p.sy > 60 ? "bk" + (serie = (serie + 1) % 1e6) : "", tapa = c ? `<clipPath id="${c}"><path clip-rule="evenodd" transform="translate(${n(p.sx)} ${n(p.sy)}) rotate(${n(p.sr)})" d="M-400-400H400V400H-400ZM-56-70V1H56V-70Z"/></clipPath>` : "";
  const est = p.estrellas > .02 ? [[36, 66, .8, 0], [162, 30, 1.150, 20], [172, 92, .7, 45]].map(([x, y, s, r]) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${n(s * p.estrellas)})" d="${ESTRELLA}" fill="${CAFE}"/>`).join("") : "";
  return `<g transform="translate(${n(p.lado)} ${n(-p.alto)})">${piernas}<g transform="translate(100 190) scale(${n(a)} ${n(e)}) translate(-100 -190)">${brazos}${tapa}<g${c ? ` clip-path="url(#${c})"` : ""}><path d="${cuerpo(p)}" fill="${CAFE}" ${blanco}/></g>${ojo(-1, p.ojoI, p)}${ojo(1, p.ojoD, p)}${som}</g>${est}</g>`;
}
const entre = (A, B, t) => { const o = {}; for (const k in base) o[k] = mez(A[k] ?? base[k], B[k] ?? base[k], t); return o; };
const arriba = {manoIx: 32.500, manoIy: 120.500, curvaI: 1, manoDx: 167.500, manoDy: 120.500, curvaD: 1};
const poses = {
  punto: {gota: 0, brazos: 0, piernas: 0, sombrero: 0},
  gota: {punta: -1, giro: -1, miraX: .3, miraY: -.9, sombrero: 0, pies: -1},
  salto: {punta: -1, giro: -1, miraX: .55, miraY: -.4, sombrero: 0, pies: -1, estira: .08, ...arriba},
  mr: {},
  ajusta: {manoIx: 48, manoIy: 113, manoDx: 151, manoDy: 101},
  saluda: {ojoI: 0, manoDx: 159, manoDy: 77, curvaD: .9, sx: 108.5, sy: 66, sr: 11}
};
return {dibujar, entre, base, poses, arriba, CAFE, NEGRO, SOMBRERO};
})();
if (typeof module !== "undefined") module.exports = Bruki;
