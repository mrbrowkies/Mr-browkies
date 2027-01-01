# Lanzamiento

Enero de 2027. Nada de esto se hace hasta que el equipo lo pida.

## Antes
- [ ] Autorización sanitaria.
- [ ] Términos y política de privacidad revisados por un abogado.
- [ ] Alérgenos confirmados con los envoltorios (relleno de la Bombón, Oreo y Callebaut).
- [ ] Panel → Más → Conexiones: todo en “✓ Listo”, menos el cobro real con tarjeta, que se cambia ese día.
- [ ] Panel → Más → Días de reparto: cerrar los días que no se reparte.
- [ ] En Netlify, revisar que una propuesta de cambios de alguien de afuera (pull request) no se publique sola ni vea las variables: el repositorio es público.
- [ ] Créditos de Netlify disponibles y producción activada.

## Ese día, en orden
1. Cancelar en el panel los pedidos hechos para probar, también los entregados: si no, quedan en las ventas y con el stock descontado. Borrar los datos de sus clientes.
2. Descargar un respaldo.
3. En Netlify, cambiar `SUMUP_API_KEY` y `SUMUP_COMERCIO` por los de la cuenta real.
4. En Neon, cambiar la contraseña de la base y poner la nueva `DATABASE_URL` en Netlify. Así dejan de funcionar todas las versiones antiguas: las que quedaron con el SumUp de pruebas dejarían pedidos como pagados sin cobrarlos.
5. La versión de `prueba` queda con su propia base, separada de la real, o se borra. Nunca con la base real y el SumUp de pruebas a la vez.
6. Unir la rama de trabajo con `main`. Vercel se actualiza solo y, como no tiene base de datos, sigue pidiendo por Instagram.
7. En Netlify, publicar desde `main` y dejar pública solo la versión principal: las demás siguen protegidas.
8. Revisar en Más → Conexiones que el cobro con tarjeta esté en “✓ Listo”.
9. Hacer una compra real pequeña con tarjeta: que se cobre en SumUp, llegue el correo y descuente el stock. Cancelarla y devolverla desde SumUp.
10. Conectar `www.mrbrowkies.com` a Netlify: primero agregarlo ahí y luego cambiar el DNS en HostGator. No tocar los registros del correo (`resend._domainkey`, `rsend`, `send` y `_dmarc`).
11. Contar las galletas y poner el stock real.
12. Abrir la página en un celular con datos móviles, hacer un pedido y recién ahí avisar en Instagram.

Si algo falla después del paso 10, volver el DNS a Vercel: la página sigue y los pedidos entran por Instagram.

## Después
- [ ] Actualizar `CLAUDE.md`: dónde está publicada, la cuenta de SumUp y la rama.
- [ ] Pasar Google Cloud a cuenta completa antes del 26 de marzo de 2027.
- [ ] Revisar la política de privacidad antes del 15 de octubre de 2027.
