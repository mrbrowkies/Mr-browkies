/* Bruki en movimiento. Las piezas son las del dibujo oficial (bruki-oficial.svg, skill "bruki"): aquí solo se mueven.
   Bruki.pintar(ctx, pose) lo dibuja en un <canvas>, en las medidas del oficial (1200 x 1450). Sin cambios en la pose, sale el oficial.
   Va en canvas porque rehacer el SVG con sus máscaras en cada cuadro dejaba pegado al iPhone.
   Todo en la pose son números, así que se puede animar con Bruki.entre(a, b, t). */
const Bruki = (() => {
const CAFE = "#5A231C", NEGRO = "#291612", mez = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
const camino = d => typeof Path2D === "undefined" ? d : new Path2D(d), SILUETA = "M600 470 C640 470 668 520 730 572 C830 650 890 745 890 860 A290 290 0 0 1 310 860 C310 745 370 650 470 572 C532 520 560 470 600 470 Z", CUERPO = camino(SILUETA);
const COPA = camino("M-196 -20 C-208 -215 -140 -318 0 -318 C140 -318 208 -215 196 -20 C100 -6 -100 -6 -196 -20 Z");
const ALA = camino("M-334 -66 C-300 -28 -250 -18 -196 -3 C-100 12 100 12 196 -3 C250 -18 300 -28 334 -66 C350 -70 352 -54 346 -42 C316 22 250 44 190 52 C70 66 -70 66 -190 52 C-250 44 -316 22 -346 -42 C-352 -54 -350 -70 -334 -66 Z");
const BOTA = camino("M-46 1232 H46 C46 1262 60 1272 86 1279 C118 1288 136 1306 136 1332 C136 1354 122 1366 100 1366 H-26 C-44 1366 -54 1356 -53 1340 C-52 1326 -46 1316 -46 1300 Z"), CANA = camino("M-34 1080 H34 V1180 H-34 Z"), BRILLO_BOTA = camino("M76 1298 C94 1302 105 1309 110 1320");
const BRILLO = camino("M372 800 C384 742 410 700 446 664"), CINTA = camino("M-230 -98 C-100 -80 100 -80 230 -98 V10 H-230 Z"), BRILLO_COPA = camino("M-136 -196 C-120 -242 -84 -268 -32 -276");
const DESTELLOS = ["M1010 180 Q1020.66 251.34 1092 262 Q1020.66 272.66 1010 344 Q999.34 272.66 928 262 Q999.34 251.34 1010 180 Z", "M1088 384 Q1092.68 415.32 1124 420 Q1092.68 424.68 1088 456 Q1083.32 424.68 1052 420 Q1083.32 415.32 1088 384 Z", "M214 514 Q219.98 554.02 260 560 Q219.98 565.98 214 606 Q208.02 565.98 168 560 Q208.02 554.02 214 514 Z"].map(camino);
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
  destellos: 1
};
const VUELTA = Math.PI * 2;
function linea(c, color, ancho, que, alfa = 1) { c.strokeStyle = color; c.lineWidth = ancho; c.lineCap = "round"; c.globalAlpha = alfa; typeof que === "function" ? (c.beginPath(), que(), c.stroke()) : c.stroke(que); c.globalAlpha = 1; }
function disco(c, color, x, y, r) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, VUELTA); c.fill(); }
function salvo(c, x, y, r) { c.beginPath(); c.rect(-3000, -3000, 7200, 7200); c.arc(x, y, r, 0, VUELTA); c.clip("evenodd"); }   // dibuja todo menos ese círculo
function ojo(c, x, ab, p) {
  if (ab < .2) { linea(c, "#fff", 27, () => { c.moveTo(x - 60, 866); c.quadraticCurveTo(x, 812, x + 60, 866); }); return; }
  const mx = p.miraX * 24, my = p.miraY * 24;
  c.save(); c.translate(0, 850 * (1 - ab)); c.scale(1, ab);
  disco(c, "#fff", x, 850, 69); disco(c, NEGRO, x + 4 + mx, 852 + my, 37); disco(c, "#fff", x + 18 + mx, 837 + my, 11);
  if (p.ceno > .01) { const a = 774 + p.ceno * (x < 600 ? 6 : 48), b = 774 + p.ceno * (x < 600 ? 48 : 6); c.fillStyle = CAFE; c.beginPath(); c.moveTo(x - 82, 764); c.lineTo(x + 82, 764); c.lineTo(x + 82, b); c.lineTo(x - 82, a); c.fill(); }
  c.restore();
}
function brazo(c, b) { linea(c, CAFE, 34, () => { c.moveTo(b[0], b[1]); c.bezierCurveTo(b[2], b[3], b[4], b[5], b[6], b[7]); }); }
function bota(c, x, lado) {
  c.save(); c.translate(x, 0); c.scale(lado, 1); c.fillStyle = NEGRO; c.beginPath(); c.moveTo(-43, 1192); c.arcTo(56, 1192, 56, 1222, 13); c.arcTo(56, 1222, -56, 1222, 13); c.arcTo(-56, 1222, -56, 1192, 13); c.arcTo(-56, 1192, 56, 1192, 13); c.fill();
  c.fill(BOTA); c.fillStyle = CAFE; c.fill(CANA); c.globalCompositeOperation = "source-atop"; linea(c, "#fff", 10, BRILLO_BOTA, .45); c.restore();
}
/* brazos y piernas se pintan detrás del cuerpo, con un corte de 14 alrededor de su silueta: todo lo que está fuera de ella */
const FUERA = typeof document === "undefined" ? null : (() => {
  const d = document.createElementNS("http://www.w3.org/2000/svg", "path"), r = new Path2D(), N = 160; d.setAttribute("d", SILUETA);
  const largo = d.getTotalLength(), en = i => d.getPointAtLength((i + N) % N / N * largo), P = Array.from({length: N}, (_, i) => en(i));
  const giro = Math.sign(P.reduce((a, p, i) => { const q = P[(i + 1) % N]; return a + p.x * q.y - q.x * p.y; }, 0));
  r.rect(-3000, -3000, 7200, 7200);
  P.forEach((p, i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; r[i ? "lineTo" : "moveTo"](p.x + dy / l * 14 * giro, p.y - dx / l * 14 * giro); }); r.closePath();
  return r;
})();
function pintar(c, pose, objeto) {
  const p = {...base, ...pose}, son = p.sombrero > .01, [mi, md] = [p.brazoI, p.brazoD], ab = Math.abs(p.botas) > .5 ? 14 : 0;
  const sombrero = k => { k.translate(p.sx, p.sy); k.rotate(p.sr * Math.PI / 180); k.scale(p.talla, p.talla); };
  c.save(); c.translate(p.lado, -p.alto); c.translate(600, 1366); c.scale(1 - p.estira * .5, 1 + p.estira); c.translate(-600, -1366);
  c.fillStyle = CAFE; c.fill(CUERPO); linea(c, "#fff", 26, BRILLO, .16);
  if (son) { c.save(); sombrero(c); c.globalCompositeOperation = "destination-out"; c.fillStyle = c.strokeStyle = "#000"; c.lineWidth = 28 / p.talla; c.lineJoin = "round"; for (const d of [COPA, ALA]) { c.fill(d); c.stroke(d); } c.restore(); }
  c.save(); c.clip(FUERA, "evenodd"); c.globalCompositeOperation = "destination-over"; brazo(c, mi); brazo(c, md); bota(c, 512 - ab, p.botas > .5 ? 1 : -1); bota(c, 688 + ab, p.botas < -.5 ? -1 : 1); c.restore();
  ojo(c, 488, p.ojoI, p); ojo(c, 712, p.ojoD, p);
  if (son) {
    c.save(); if (p.agarra > .01) salvo(c, md[8], md[9], 64 * p.agarra); sombrero(c); c.fillStyle = NEGRO; c.fill(COPA);
    c.save(); c.clip(COPA); c.fillStyle = CAFE; c.fill(CINTA); c.restore(); linea(c, "#fff", 20, BRILLO_COPA, .45); c.fillStyle = NEGRO; c.fill(ALA); c.restore();
  }
  objeto?.(c);
  for (const m of [md, mi]) linea(c, CAFE, 28, () => c.arc(m[8], m[9], 36, 0, VUELTA));
  if (p.destellos > .02) { c.globalAlpha = Math.min(1, p.destellos); c.fillStyle = CAFE; for (const d of DESTELLOS) c.fill(d); c.globalAlpha = 1; }
  c.restore();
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
return {pintar, disco, salvo, entre, base, poses, toma, CAFE, NEGRO, brazos: {abajoI, abajoD, arribaI, arribaD, sombreroD}};
})();
if (typeof module !== "undefined") module.exports = Bruki;
