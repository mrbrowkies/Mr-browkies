# Mr. Browkies

Galletas estilo New York rellenas, hechas a mano en Coquimbo, Chile, con chocolate belga.
Pedidos por interno en Instagram: [@mr_browkies](https://instagram.com/mr_browkies).
Idioma de todo el contenido: español de Chile.

Frase de marca: "Tus mejores momentos, ¡con el mejor sabor!"

## Galletas
Precio por unidad. No cambiar los nombres de las galletas.

| Galleta | Precio | Descripción |
|---|---|---|
| Red Velvet | $3.500 | Masa de cacao con chips de chocolate blanco Callebaut W2, rellena de cheesecake. |
| Oreo | $3.200 | Masa de Oreo con chips de chocolate semiamargo Callebaut 811, rellena de cheesecake. |
| Clásica | $3.200 | Masa de vainilla con chips de chocolate semiamargo Callebaut 811, rellena de ganache de chocolate. |
| Bon o Bon | $3.200 | Masa de vainilla con chips de chocolate de leche Callebaut 823, rellena de insert de Bon o Bon. |

Novedades en camino (por ahora sin fecha ni detalle): se anuncian primero en Instagram.

## Pedidos
- **Pedido mínimo:** 4 galletas.
- **Descuento:** 10% en las galletas desde 6 unidades.
- **Anticipación:** los pedidos se hacen con 24 horas de anticipación y se hornean la mañana siguiente.
- **Pago:** transferencia o efectivo.
- **Entregas:** en Coquimbo y La Serena. El envío es por pagar: se paga al recibir y el valor depende de la dirección.
- **Cómo se pide:** por interno en Instagram. La página arma el mensaje del pedido para copiarlo y enviarlo.

## Datos para clientes
- **Duración:** hasta 7 días desde el horneado, si se siguen las indicaciones de conservación. Esas indicaciones aún no están escritas en la página.
- **Cómo disfrutarlas:** a temperatura ambiente, o calentadas unos 15 segundos en el microondas o de 3 a 5 minutos en el horno, hasta que estén blanditas.
- **Alérgenos:** contienen gluten (trigo), huevo, leche y soya. Algunos sabores llevan frutos secos o maní. Todo se prepara en la misma cocina, así que cualquier galleta puede tener trazas. Ante alergias o dudas, escribir antes de pedir.

## Historia
Mr. Browkies empezó en 2026 con una pregunta: ¿por qué no hacer la galleta que siempre quisimos encontrar? Es un equipo pequeño que busca provocar las ganas de devorar una galleta y quedarse pensando en la siguiente.

## Marca
- **Colores:**

  | Rol | Nombre | Código |
  |---|---|---|
  | Fondo de página | Blanco, igual que el fondo del logo | `#FFFFFF` |
  | Botones y acciones importantes ("Pedir", "Ver la carta") | Marrón Cacao, el rojizo del recuadro "MR." | `#5A231C` |
  | Texto y títulos | Marrón Espresso | `#291612` |
  | Etiquetas de precio | Beige Galleta | `#F1E1B8` |
  | Fondo de las fotos de galletas | Beige claro | `#F4E9D8` |

  Los colores de la página mandan por sobre el manual de marca.
- **Tipografías web:** Jost para títulos, Poppins para texto y Arvo para etiquetas pequeñas. Son equivalentes cercanas a las del manual de marca.
- **Logo:**
  - `web/img/logo-w.png`: original sobre fondo blanco, el que usa la página.
  - `marca/logo-cafe.png` y `marca/logo-crema.png`: versiones con fondo transparente.
- **Isotipo:** `web/img/isotipo-64.png` y `web/img/isotipo-180.png`, para íconos.
- **Mascota:** Bruki, una galleta con sombrero. En la página saluda con "¡Hola! Soy Bruki." y "¿Ya pediste tus galletas?".
- **Tono:** cercano y directo, tuteando, antojable. Hablar de "galletas" o "cookies" y de pedir "por interno".

## Proyecto
- `web/index.html`: landing en un solo archivo, con carta, carrito, pedido por interno en Instagram, envíos, historia y preguntas frecuentes. La portada y la carta muestran primero la galleta partida (relleno); "Prueba las 4" agrega una de cada sabor sumando los precios de `PRODUCTS`; el formulario del pedido solo aparece cuando hay galletas.
- `web/img/`: fotos de las galletas (entera y partida), logo, isotipo y `og.jpg` (imagen que aparece al compartir el enlace).
- `web/robots.txt` y `web/sitemap.xml`: para Google.
- Dominio: https://www.mrbrowkies.com (comprado en HostGator; `mrbrowkies.com` redirige a `www`). Publicada en Vercel, proyecto `mrbrowkiesweb`, también en https://mrbrowkiesweb.vercel.app (se actualiza sola al subir cambios a `main`; carpeta raíz del proyecto: `web`). Si cambia la dirección, actualizar `canonical`, `og:url`, `og:image` y el JSON-LD en `web/index.html`, además de `robots.txt` y `sitemap.xml`.
- `.claude/skills/ig-*`: skills de Instagram, tomadas de github.com/Jakeschincariol/instagram-agent-skill. La licencia está incluida.

En `web/index.html`, los precios, el mínimo, el descuento y el usuario de Instagram se configuran al inicio del `<script>`: `PRODUCTS`, `MINIMO`, `DESC_DESDE`, `DESC` e `IG`. Si cambian, actualizar también este archivo.
