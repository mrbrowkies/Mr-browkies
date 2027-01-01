import TIENDA from "../../datos.js";

/* Stock por sabor. `producido` es todo lo que has preparado; los pedidos se descuentan solos:
   listas = lo que tienes en la mano, reservadas = pedidos por entregar,
   apartadas = las que andas trayendo para vender en otro lugar, disponible = lo que se puede vender.
   `disponible` es negativo si anotaste más pedidos que galletas: son las que faltan por preparar. */
export function resumirStock(producido, activas, entregadas, apartadas = {}, vendidas = {}) {
  return Object.fromEntries(TIENDA.PRODUCTS.map(({ id }) => {
    const listas = (producido[id] ?? 0) - (entregadas[id] ?? 0) - (vendidas[id] ?? 0), reservadas = activas[id] ?? 0, fuera = apartadas[id] ?? 0;
    return [id, { listas, reservadas, apartadas: fuera, disponible: listas - reservadas - fuera }];
  }));
}

/* Lo que ve la página: cuántas se pueden pedir de cada sabor */
export const aLaVenta = (stock, pausados) =>
  Object.fromEntries(Object.entries(stock).map(([id, s]) => [id, pausados.includes(id) ? 0 : Math.max(0, s.disponible)]));
