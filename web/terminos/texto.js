/* ====== Términos y condiciones: cambia aquí ======
   Los usan la página de términos y el correo de confirmación, que lleva una copia completa.
   Al cambiar algo, poner la fecha nueva en ACTUALIZADOS. */
const ACTUALIZADOS = "1 de enero de 2027";
/* `v`: datos de quien vende, que se escriben en el panel (Más, Datos legales). Solo salen los que estén puestos */
const VENDEDOR = v => [v?.razon && `Razón social: ${v.razon}`, v?.rut && `RUT: ${v.rut}`, v?.domicilio && `Domicilio legal: ${v.domicilio}`, v?.representante && `Representante legal: ${v.representante}`].filter(Boolean);
const TERMINOS = (T, v) => [
  {t: "Quiénes somos", p: [
    `Somos Mr. Browkies y hacemos galletas estilo New York rellenas en Coquimbo, Chile. Vendemos solo por internet, sin local a público.`,
    ...VENDEDOR(v),
    `Estos términos valen para los pedidos que haces en esta página. Nos puedes escribir por interno en Instagram (@${T.IG}) o respondiendo el correo de tu pedido. Nosotros te escribimos al correo o al contacto que dejaste.`]},
  {t: "Tu pedido", p: [
    `Puedes pedir entre ${T.MINIMO} y ${T.MAXIMO} galletas, como mínimo el día anterior a la entrega y hasta las 23:59. Desde ${T.DESC_DESDE} galletas tienes un ${Math.round(T.DESC * 100)}% de descuento, que no se aplica al envío.`,
    `Los códigos de descuento son personales: sirven una sola vez, en tu primer pedido y hasta la fecha que te avisamos. Tampoco se aplican al envío ni se suman a otro descuento: vale el que más te convenga. Si se cancela ese pedido, tu código vuelve a servir mientras no venza.`,
    `Puedes tener hasta 2 pedidos sin pagar a la vez. Para hacer otro, primero paga uno o escríbenos por Instagram. También hay un máximo de galletas sin pagar por conexión a internet, para que nadie se quede con todas.`,
    `Antes de confirmar ves el detalle, el envío y el total. Al terminar te mostramos el número de tu pedido y te enviamos la confirmación por correo, con una copia de estos términos.`]},
  {t: "Precio y pago", p: [
    `Los precios están en pesos chilenos. Vale el precio que viste al confirmar, aunque después cambie.`,
    `Pagas con los medios que aparecen al pedir. Si es con tarjeta, pagas en el sitio de SumUp y nosotros no vemos sus datos: tienes 15 minutos y, si no terminas, el pedido no se hace y no se cobra.`,
    `Si es por transferencia, escribe el número de tu pedido en el mensaje. Tienes un plazo para transferir: lo ves antes de confirmar y te decimos la hora exacta al terminar y en el correo. Si se pasa y no hemos recibido el pago, podemos cancelar el pedido para que esas galletas vuelvan a la venta. Si ya habías transferido, te devolvemos todo.`]},
  {t: "Entrega", p: [
    `Entregamos en Coquimbo y La Serena el día que elegiste, en un solo recorrido por la tarde. La hora de salida está en la página; no agendamos una hora exacta.`,
    `El envío depende de la distancia y se suma al total. Si no podemos calcularlo al momento, te escribimos con el valor antes de la entrega.`,
    `Revisa que tu dirección y tu contacto estén bien escritos. Si no hay nadie cuando llegamos, te escribimos. Si no respondes, coordinamos otra entrega y pagas de nuevo el envío.`,
    `Si nos atrasamos o tu pedido no llega, escríbenos por Instagram con tu número de pedido.`]},
  {t: "Cancelar o cambiar el día", id: "cancelar", p: [
    `Hasta el día anterior a la entrega puedes cancelar y te devolvemos todo, incluido el envío. También puedes cambiar el día, si queda cupo.`,
    `El mismo día de la entrega ya no hay devolución por cancelar, porque tus galletas ya están horneadas.`,
    `Para cancelar o cambiar, escríbenos por Instagram o responde el correo de tu pedido.`,
    `Si somos nosotros quienes no podemos entregar, eliges: otro día o la devolución completa.`]},
  {t: "Sin derecho a retracto", id: "retracto", p: [
    `En las compras por internet existe el derecho a retracto: arrepentirse dentro de 10 días desde que recibes el producto. No se aplica a nuestras galletas, porque son alimentos frescos que se deterioran con rapidez.`,
    `Eso no quita lo que dice el punto anterior ni tus derechos si algo llega mal.`]},
  {t: "Si algo llega mal", id: "reclamos", p: [
    `Si tu pedido llega en mal estado, equivocado o incompleto, escríbenos apenas lo notes, hasta 7 días después de recibirlo. Una foto nos ayuda a resolverlo más rápido.`,
    `Tú eliges: te reponemos las galletas o te devolvemos lo que pagaste por ellas. El envío de la reposición corre por nuestra cuenta.`]},
  {t: "Cómo devolvemos el dinero", p: [
    `Por el mismo medio con que pagaste: por transferencia, o a tu tarjeta a través de SumUp. Lo hacemos lo antes posible.`]},
  {t: "Alérgenos y conservación", p: [
    `Todas las galletas contienen gluten (trigo), huevo, leche y soya. La Bombón además lleva maní y puede contener trazas de frutos secos. Todas se preparan en la misma cocina. Si tienes alguna alergia, escríbenos antes de pedir.`,
    `Guárdalas en el refrigerador apenas las recibas, en un envase bien sellado. Se hacen a mano, así que pueden variar un poco en forma y tamaño.`]},
  {t: "Tus datos", p: [
    `Usamos tu nombre, correo, contacto y dirección para entregarte y para recordarlos la próxima vez. No los vendemos. Las promociones te llegan solo si marcas la casilla y lo confirmas desde tu correo. Para ver, corregir o borrar tus datos, escríbenos por Instagram. El detalle está en la política de privacidad, en www.mrbrowkies.com/privacidad.`]},
  {t: "Cambios y tus derechos", p: [
    `Si cambiamos estos términos, tu pedido sigue con los que estaban publicados cuando lo confirmaste.`,
    `Nada de lo que dice aquí limita los derechos que te da la ley del consumidor. Si no logramos resolver un problema, puedes reclamar en el SERNAC.`]}
];
if (typeof module !== "undefined") module.exports = {TERMINOS, ACTUALIZADOS};
