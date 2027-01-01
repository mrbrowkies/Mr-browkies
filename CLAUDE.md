# Mr. Browkies

Galletas estilo New York rellenas, hechas a mano en Coquimbo, Chile, con chocolate belga.
Pedidos por interno en Instagram: [@mr_browkies](https://instagram.com/mr_browkies).
Idioma de todo el contenido: español de Chile.

Frase de marca: "Tus mejores momentos, ¡con el mejor sabor!"
Frase de portada: "Una mordida **Basta** / Para entenderlo **Todo**", con "Hecho a mano, con chocolate belga." debajo.

## Galletas
Precio por unidad. No cambiar los nombres de las galletas.

| Galleta | Precio | Relleno | Descripción |
|---|---|---|---|
| Clásica | $3.200 | Ganache de chocolate | Masa de vainilla con chips de chocolate semiamargo belga. La de siempre, con corazón de chocolate. |
| Oreo | $3.200 | Cheesecake | Masa de Oreo con chips de chocolate semiamargo belga. Para quienes van directo a la crema. |
| Red Velvet | $3.500 | Cheesecake | Masa de cacao con chips de chocolate blanco belga. Tan roja como cremosa. |
| Bon o Bon | $3.200 | Bon o Bon | Masa de vainilla con chips de chocolate de leche belga. El Bon o Bon de toda la vida, hecho galleta. |

Van en ese orden: la portada ya muestra la Red Velvet, así que la carta parte con la Clásica. No agregar los gramos.
Chocolates Callebaut: blanco W2 (Red Velvet), semiamargo 811 (Oreo y Clásica) y de leche 823 (Bon o Bon).

Novedades en camino (por ahora sin fecha ni detalle): se anuncian primero en Instagram.

## Pedidos
- **Pedido mínimo:** 4 galletas.
- **Descuento:** 10% en las galletas desde 6 unidades.
- **Anticipación:** los pedidos se hacen con 24 horas de anticipación y se hornean la mañana siguiente.
- **Pago:** transferencia o efectivo.
- **Entregas:** en Coquimbo y La Serena. El envío es por pagar: se paga al recibir y el valor depende de la dirección.
- **Cómo se pide:** por interno en Instagram. La página arma el mensaje del pedido para copiarlo y enviarlo, con nombre, dirección y día y hora si el cliente los escribe. Esos datos no se guardan.

## Datos para clientes
- **Conservación:** en el refrigerador apenas se reciben, en un envase bien sellado. También se pueden congelar y descongelar en el refrigerador. No prometer una cantidad de días: todavía no se sabe con certeza cuánto dura cada una.
- **Cómo calentarlas:** en el microondas, en tandas de 15 segundos. El detalle está en las preguntas frecuentes.
- **Alérgenos:** todas contienen gluten (trigo), huevo, leche y soya. La Bon o Bon además lleva maní y puede contener trazas de frutos secos. Los utensilios se limpian bien, pero todas se preparan en la misma cocina. Ante alergias, escribir antes de pedir. Pendiente: confirmar con los envoltorios de Bon o Bon, Oreo y Callebaut.

## Historia
Mr. Browkies empezó en 2026 con una pregunta: ¿por qué no hacer la galleta que siempre quisimos encontrar? Probaron, fallaron y volvieron a hornear hasta dar con ella. Es un equipo pequeño con una obsesión: que devores una galleta y ya estés pensando en la siguiente. Se habla de la marca sin limitarla a las galletas, porque más adelante podría haber brownies.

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
- **Tipografías web:** Jost para títulos y Poppins para texto y etiquetas pequeñas. Son equivalentes cercanas a las del manual de marca.
- **Logo:**
  - `web/img/logo-w.png`: original sobre fondo blanco, el que usa la página.
  - `marca/logo-cafe.png` y `marca/logo-crema.png`: versiones con fondo transparente.
- **Isotipo:** `web/img/isotipo-64.png` y `web/img/isotipo-180.png`, para íconos.
- **Mascota:** Bruki, una galleta con sombrero. Por ahora no aparece en la página; se espera un mejor diseño.
- **Estilo de la página:** limpia y blanca, sin amarillo, sin exceso de café y sin contornos en las galletas.
- **Tono:** cercano y directo, tuteando, antojable. Hablar de "galletas" o "cookies" y de pedir "por interno".

## Proyecto
- `web/index.html`: landing en un solo archivo, con carta, carrito, pedido por interno en Instagram, envíos, historia y preguntas frecuentes.
- `web/img/`: `portada.webp`, fotos en plato para la carta (`*-plato.webp` entera y `*-cut-plato.webp` partida), galletas recortadas sin fondo (las enteras se usan en la caja del pedido), logo, isotipo y `og.jpg` (imagen que aparece al compartir el enlace).
- `web/robots.txt` y `web/sitemap.xml`: para Google.
- Dominio: https://www.mrbrowkies.com (comprado en HostGator; `mrbrowkies.com` redirige a `www`). Publicada en Vercel, proyecto `mrbrowkiesweb`, también en https://mrbrowkiesweb.vercel.app (se actualiza sola al subir cambios a `main`; carpeta raíz del proyecto: `web`). Si cambia la dirección, actualizar `canonical`, `og:url`, `og:image` y el JSON-LD en `web/index.html`, además de `robots.txt` y `sitemap.xml`.
- Medición: Vercel Web Analytics (hay que activarlo en el proyecto de Vercel). Los pasos del pedido se cuentan como páginas: `/pedido-copiado` y `/abrir-instagram`. No se envían datos del cliente.
- `.claude/skills/ig-*`: skills de Instagram, tomadas de github.com/Jakeschincariol/instagram-agent-skill. La licencia está incluida.
- `.claude/skills/`: también hay skills de diseño (`refactoring-ui`, `ux-heuristics`, `microinteractions`, `web-typography`, `design-everyday-things` y `lean-ux`), tomadas de github.com/wondelai/skills. Cada una incluye su licencia.

En `web/index.html`, los precios, el mínimo, el descuento y el usuario de Instagram se configuran al inicio del `<script>`: `PRODUCTS`, `MINIMO`, `DESC_DESDE`, `DESC` e `IG`. Si cambian, actualizar también este archivo.
