import { cambiarDia, cambiarPedido, cambiarStock, crearPedido, estado, guardarAjustes, listarPedidos } from "../_lib/db.mjs";
import { esFecha } from "../_lib/fechas.mjs";
import { exigirSesion, json, leer, ruta } from "../_lib/http.mjs";
import { Aviso, validarAjustes, validarPedido, validarStock } from "../_lib/validar.mjs";

const todo = async () => ({ ...(await estado()), pedidos: await listarPedidos() });

const ACCIONES = {
  async crear(b) { await crearPedido(validarPedido(b.pedido, true), { manual: true }); },
  async pedido({ id, pagado, estado }) {
    if (!Number.isInteger(id) || (pagado !== undefined && typeof pagado !== "boolean") ||
        (estado !== undefined && !["activo", "entregado", "cancelado"].includes(estado))) throw new Aviso("Cambio no válido.");
    if (!await cambiarPedido(id, { pagado, estado })) throw new Aviso("Ese pedido no existe.", 404);
  },
  async dia({ fecha, cupo }) {
    if (!esFecha(fecha) || !(cupo === null || (Number.isInteger(cupo) && cupo >= 0 && cupo <= 1000))) throw new Aviso("Revisa el máximo de ese día.");
    await cambiarDia(fecha, cupo);
  },
  async stock({ modo, cantidades }) {
    if (!["sumar", "contar"].includes(modo)) throw new Aviso("Acción no válida.");
    await cambiarStock(modo, validarStock(cantidades));
  },
  async ajustes({ cambios }) { await guardarAjustes(validarAjustes(cambios ?? {})); },
};

export const GET = ruta(async request => {
  exigirSesion(request);
  return json(await todo());
});

export const POST = ruta(async request => {
  exigirSesion(request);
  const b = await leer(request);
  if (!Object.hasOwn(ACCIONES, b?.accion ?? "")) throw new Aviso("Acción no válida.");
  await ACCIONES[b.accion](b);
  return json(await todo());
});
