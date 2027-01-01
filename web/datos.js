/* ====== Datos del negocio: cambia aquí ======
   Los usan la página, el panel y el servidor, para que el precio sea siempre el mismo. */
const TIENDA = {
  IG: "mr_browkies",
  MINIMO: 4,          // pedido mínimo de galletas
  MAXIMO: 24,         // máximo por pedido en la página; los más grandes se ven por Instagram
  DESC_DESDE: 6,      // desde cuántas galletas hay descuento
  DESC: 0.10,         // 10% de descuento
  CODIGO_MAX: 10,     // lo más que descuenta un código personal, en %. No se suma con el de arriba
  SALIDA: 17,         // hora en que parte el recorrido de entregas (se puede cambiar en el panel)
  REPARTO: [5, 6, 0], // días de reparto: 0 domingo, 1 lunes… 6 sábado (se puede cambiar en el panel)
  /* Envío según los km por calle desde la cocina (se puede cambiar en el panel) */
  TRAMOS: [{hasta: 5, precio: 1500}, {hasta: 8, precio: 2000}, {hasta: 10, precio: 2500}, {hasta: 13, precio: 3000}, {hasta: 16, precio: 3500}, {hasta: 20, precio: 4500}],
  PRODUCTS: [
    {id:"clasica",name:"Clásica",fill:"Rellena de ganache de chocolate",desc:"Masa de vainilla con chips de chocolate semiamargo belga. La de siempre, con corazón de chocolate.",price:3200,img:"img/clasica.webp"},
    {id:"oreo",name:"Oreo",fill:"Rellena de cheesecake",desc:"Masa de Oreo con chips de chocolate semiamargo belga. Para quienes van directo a la crema.",price:3200,img:"img/oreo.webp"},
    {id:"red-velvet",name:"Red Velvet",fill:"Rellena de cheesecake",desc:"Masa de cacao con chips de chocolate blanco belga. Tan roja como cremosa.",price:3500,img:"img/red-velvet.webp"},
    {id:"bon-o-bon",name:"Bombón",fill:"Relleno cremoso sabor bombón",desc:"Masa de vainilla con chips de chocolate de leche belga. El sabor de toda la vida, hecho galleta. Contiene maní.",price:3200,img:"img/bon-o-bon.webp"}
  ]
};
/* ============================================ */

/* El descuento es solo para las galletas: el envío se suma al final */
/* `pct`: lo que descuenta un código personal. Vale el descuento que más convenga, no los dos */
TIENDA.calcular = function (cart, envio, pct) {
  const lines = TIENDA.PRODUCTS.filter(p => cart[p.id]).map(p => ({p, q: cart[p.id]}));
  const n = lines.reduce((a, l) => a + l.q, 0);
  const sub = lines.reduce((a, l) => a + l.q * l.p.price, 0);
  const porCantidad = n >= TIENDA.DESC_DESDE ? Math.round(sub * TIENDA.DESC) : 0, porCodigo = Math.round(sub * (pct || 0) / 100);
  const desc = Math.max(porCantidad, porCodigo);
  return {lines, n, sub, desc, conCodigo: porCodigo > porCantidad, total: sub - desc + (envio || 0)};
};
/* El tramo que corresponde a esa distancia, o undefined si queda fuera de la zona */
TIENDA.tramo = function (km, tramos) { return tramos.find(t => km <= t.hasta); };
/* [5, 6, 0] → "viernes, sábado y domingo" */
TIENDA.nombrarDias = function (dias) {
  const n = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const l = [1, 2, 3, 4, 5, 6, 0].filter(d => dias.includes(d)).map(d => n[d]);
  return l.length === 7 ? "todos los días" : l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " y " + l.at(-1);
};
if (typeof module !== "undefined") module.exports = TIENDA;
