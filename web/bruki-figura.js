/* Bruki en movimiento. Las piezas son las del dibujo oficial (bruki-oficial.svg, skill "bruki"): aquí solo se mueven.
   Bruki.dibujar(pose) devuelve el contenido de un <svg viewBox="0 0 1200 1450">. Sin cambios en la pose, sale el oficial.
   Todo en la pose son números, así que se puede animar con Bruki.entre(a, b, t). */
const Bruki = (() => {
const CAFE = "#5A231C", NEGRO = "#291612", n = v => +v.toFixed(2), mez = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
const CUERPO = "M600 470 C640 470 668 520 730 572 C830 650 890 745 890 860 A290 290 0 0 1 310 860 C310 745 370 650 470 572 C532 520 560 470 600 470 Z";
const COPA = "M-196 -20 C-208 -215 -140 -318 0 -318 C140 -318 208 -215 196 -20 C100 -6 -100 -6 -196 -20 Z";
const ALA = "M-334 -66 C-300 -28 -250 -18 -196 -3 C-100 12 100 12 196 -3 C250 -18 300 -28 334 -66 C350 -70 352 -54 346 -42 C316 22 250 44 190 52 C70 66 -70 66 -190 52 C-250 44 -316 22 -346 -42 C-352 -54 -350 -70 -334 -66 Z";
const BOTA = `<path fill="${CAFE}" d="M-34 1080 H34 V1180 H-34 Z"/><rect x="-56" y="1192" width="112" height="30" rx="13" fill="${NEGRO}"/><path fill="${NEGRO}" d="M-46 1232 H46 C46 1262 60 1272 86 1279 C118 1288 136 1306 136 1332 C136 1354 122 1366 100 1366 H-26 C-44 1366 -54 1356 -53 1340 C-52 1326 -46 1316 -46 1300 Z"/><path d="M76 1298 C94 1302 105 1309 110 1320" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="10" stroke-linecap="round"/>`;
const DESTELLOS = ["M1010 180 Q1020.66 251.34 1092 262 Q1020.66 272.66 1010 344 Q999.34 272.66 928 262 Q999.34 251.34 1010 180 Z", "M1088 384 Q1092.68 415.32 1124 420 Q1092.68 424.68 1088 456 Q1083.32 424.68 1052 420 Q1083.32 415.32 1088 384 Z", "M214 514 Q219.98 554.02 260 560 Q219.98 565.98 214 606 Q208.02 565.98 168 560 Q208.02 554.02 214 514 Z"];
// un brazo: los 8 números de su curva y los 2 del centro de la mano
const espejo = b => b.map((v, i) => i % 2 ? v : 1200 - v);
const abajoI = [330, 965, 295, 985, 262, 1015, 240, 1046, 216, 1082], arribaI = [330, 930, 285, 925, 245, 900, 222, 862, 206, 826];
const abajoD = espejo(abajoI), arribaD = espejo(arribaI), sombreroD = [872, 800, 915, 740, 940, 670, 944, 600, 944, 560];
// el sombrero del oficial: inclinado 10 grados, sobre la punta y sin tapar los hombros de la gota
const TALLA = .82, puesto = {sx: 628, sy: 520, sr: 10, talla: TALLA};
// la mano derecha sujeta siempre la punta del ala, esté donde esté el sombrero
const toma = (sx, sy, sr, talla = 1) => { const a = sr * Math.PI / 180, u = 334 * talla, v = -4 * talla, x = sx + u * Math.cos(a) - v * Math.sin(a) - 944, y = sy + u * Math.sin(a) + v * Math.cos(a) - 560; return {sx, sy, sr, talla, agarra: 1, brazoD: sombreroD.map((w, i) => i < 2 ? w : w + (i % 2 ? y : x) * (i < 4 ? .3 : i < 6 ? .7 : 1))}; };
const base = {                   // la pose oficial: se toma el sombrero y guiña
  ojoI: 0, ojoD: 1,              // 1 abierto, 0 guiño
  miraX: 0, miraY: 0,            // -1 a 1
  ceno: 0,                       // 1 frunce el ceño: dos párpados color chocolate, más bajos hacia el centro
  brazoI: abajoI,
  ...toma(puesto.sx, puesto.sy, puesto.sr, TALLA),   // agarra 1: la mano derecha sujeta el ala y se abre el corte
  sombrero: 1,
  botas: 0,                      // -1 caminan a la izquierda, 0 de frente, 1 a la derecha
  lado: 0, alto: 0, estira: 0,
  destellos: 1, sombra: 0
};
function ojo(x, ab, p) {
  if (ab < .2) return `<path d="M${x - 60} 866 Q${x} 812 ${x + 60} 866" fill="none" stroke="#fff" stroke-width="27" stroke-linecap="round"/>`;
  const mx = p.miraX * 24, my = p.miraY * 24;
  return `<g transform="translate(0 ${n(850 * (1 - ab))}) scale(1 ${n(ab)})"><circle cx="${x}" cy="850" r="69" fill="#fff"/><circle cx="${n(x + 4 + mx)}" cy="${n(852 + my)}" r="37" fill="${NEGRO}"/><circle cx="${n(x + 18 + mx)}" cy="${n(837 + my)}" r="11" fill="#fff"/>${p.ceno > .01 ? `<path fill="${CAFE}" d="M${x - 82} 764 H${x + 82} V${n(774 + p.ceno * (x < 600 ? 48 : 6))} L${x - 82} ${n(774 + p.ceno * (x < 600 ? 6 : 48))} Z"/>` : ""}</g>`;
}
const brazo = b => `<path d="M${n(b[0])} ${n(b[1])} C${b.slice(2, 8).map(n).join(" ")}"/>`;
let serie = 0;
function dibujar(pose, objeto = "") {
  const p = {...base, ...pose}, k = "b" + (serie = (serie + 1) % 1e6), son = p.sombrero > .01, zona = `maskUnits="userSpaceOnUse" x="-60" y="-420" width="1320" height="1880"`, todo = `<rect x="-60" y="-420" width="1320" height="1880" fill="#fff"/>`;
  const lugar = `translate(${n(p.sx)} ${n(p.sy)}) rotate(${n(p.sr)}) scale(${n(p.talla)})`, bi = p.botas > .5 ? 1 : -1, bd = p.botas < -.5 ? -1 : 1, ab = Math.abs(p.botas) > .5 ? 14 : 0, ey = 1 + p.estira, ex = 1 - p.estira * .5;
  return `<defs>${son ? `<mask id="${k}s" ${zona}>${todo}<g transform="${lugar}" stroke="#000" stroke-width="${n(28 / p.talla)}" stroke-linejoin="round"><path d="${COPA}"/><path d="${ALA}"/></g></mask><mask id="${k}m" ${zona}>${todo}<circle cx="${n(p.brazoD[8])}" cy="${n(p.brazoD[9])}" r="${n(64 * p.agarra)}"/></mask><clipPath id="${k}c"><path d="${COPA}"/></clipPath>` : ""}<mask id="${k}b" ${zona}>${todo}<path d="${CUERPO}" stroke="#000" stroke-width="28"/></mask></defs>`
  + (p.sombra > .01 ? `<ellipse cx="${n(600 + p.lado)}" cy="1384" rx="${n(270 * p.sombra * (1 - Math.min(.5, p.alto / 700)))}" ry="20" fill="#F4E9D8"/>` : "")
  + `<g transform="translate(${n(p.lado)} ${n(-p.alto)})"><g transform="translate(600 1366) scale(${n(ex)} ${n(ey)}) translate(-600 -1366)">`
  + `<g mask="url(#${k}b)"><g transform="translate(${512 - ab} 0) scale(${bi} 1)">${BOTA}</g><g transform="translate(${688 + ab} 0) scale(${bd} 1)">${BOTA}</g></g>`
  + `<g mask="url(#${k}b)" fill="none" stroke="${CAFE}" stroke-width="34" stroke-linecap="round">${brazo(p.brazoD)}${brazo(p.brazoI)}</g>`
  + `<g${son ? ` mask="url(#${k}s)"` : ""}><path d="${CUERPO}" fill="${CAFE}"/><path d="M372 800 C384 742 410 700 446 664" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="26" stroke-linecap="round"/></g>`
  + ojo(488, p.ojoI, p) + ojo(712, p.ojoD, p)
  + (son ? `<g mask="url(#${k}m)"><g transform="${lugar}"><path d="${COPA}" fill="${NEGRO}"/><path clip-path="url(#${k}c)" d="M-230 -98 C-100 -80 100 -80 230 -98 V10 H-230 Z" fill="${CAFE}"/><path d="M-136 -196 C-120 -242 -84 -268 -32 -276" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="20" stroke-linecap="round"/><path d="${ALA}" fill="${NEGRO}"/></g></g>` : "")
  + objeto + `<g fill="none" stroke="${CAFE}" stroke-width="28"><circle cx="${n(p.brazoD[8])}" cy="${n(p.brazoD[9])}" r="36"/><circle cx="${n(p.brazoI[8])}" cy="${n(p.brazoI[9])}" r="36"/></g>`
  + (p.destellos > .02 ? `<g fill="${CAFE}" opacity="${n(Math.min(1, p.destellos))}">${DESTELLOS.map(d => `<path d="${d}"/>`).join("")}</g>` : "") + `</g></g>`;
}
const entre = (A, B, t) => { const o = {}; for (const k in base) o[k] = mez(A[k] ?? base[k], B[k] ?? base[k], t); return o; };
const reposo = {ojoI: 1, ojoD: 1, brazoD: abajoD, agarra: 0, ...puesto, destellos: 0};
const poses = {
  oficial: {}, reposo,
  toma: {...reposo, ...toma(628, 520, 10, TALLA)},
  saluda: {...toma(672, 398, 20, TALLA), ojoI: 0, ojoD: 1, destellos: 0},
  salta: {...reposo, brazoI: arribaI, brazoD: arribaD, sy: 474},
  duerme: {...reposo, ojoI: 0, ojoD: 0, sx: 620, sy: 556, sr: 6},
  galleta: {...reposo, brazoI: arribaI, miraX: -.8, miraY: -.4}
};
return {dibujar, entre, base, poses, toma, CAFE, NEGRO, brazos: {abajoI, abajoD, arribaI, arribaD, sombreroD}};
})();
if (typeof module !== "undefined") module.exports = Bruki;
