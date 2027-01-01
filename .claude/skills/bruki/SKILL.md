---
name: "bruki"
description: "Dibujar a Bruki, la mascota de Mr. Browkies, siempre igual. Usar cuando se pida a Bruki en cualquier pose, escena, historia, post, sticker, empaque o web."
---

# Bruki, la mascota de Mr. Browkies

Bruki es una gota de chocolate con sombrero bombín y botas oscuras. Es simpático y caballero: saluda levantando el sombrero y guiña un ojo. El sombrero es lo que lo hace "Mr.": es parte de su nombre, no un accesorio. El dibujo de abajo es el oficial, aprobado el 1 de enero de 2027, con el sombrero más chico.

**Regla principal:** parte siempre del SVG oficial y cambia solo lo que se pidió. No lo redibujes de memoria ni lo generes con IA de imágenes, porque cambia el personaje.

## Cómo es

| Parte | Cómo va |
|---|---|
| Cuerpo | Gota de chocolate lisa: redonda abajo, con los hombros a la vista y la punta escondida bajo el sombrero. Cacao `#5A231C`, con un brillo suave a la izquierda |
| Sombrero | Bombín espresso `#291612`, cinta cacao, ala curvada hacia arriba casi del ancho del cuerpo, inclinado 10 grados. Va puesto sobre la punta, sin tapar los hombros |
| Ojos | Blancos, grandes, pupila espresso con un puntito de brillo. El guiño es un arco blanco |
| Boca | No tiene. La expresión va en los ojos, los brazos y el sombrero |
| Brazos y manos | Brazos delgados color cacao, manos en forma de anillo |
| Botas | Espresso, igual que el sombrero. Borde arriba, punta y talón redondeados, base plana |
| Destellos | Estrellas de cuatro puntas color cacao. Son opcionales |

Entre las piezas hay un corte fino, sin contornos. Es parte del estilo.

## Lo que no va

- **Botas con suela gruesa o plataforma.** Ya se probó y no gustó.
- **Una línea que separe la suela de la bota, o un corte en el taco.** Tampoco gustó.
- **Botas que terminen en seco abajo.** Parecen cortadas: la punta y el talón tienen que cerrar redondeados.
- Cuerpo de bola perfecta. Era la versión antigua de la web.
- **Puntos, chips o textura en el cuerpo.** Bruki es liso y no es una galleta.
- **Sombrero más grande o más arriba que el oficial.** Así era antes y parecía en equilibrio. Tampoco más abajo: si tapa los hombros, la gota parece una bola.
- Contornos, degradados, amarillo fuerte o colores fuera de la marca.
- Boca, nariz, cejas o dedos, salvo que se pidan.

## Colores

- Cacao `#5A231C`: cuerpo, piernas, brazos, cinta y destellos.
- Espresso `#291612`: sombrero, botas y pupilas.
- Blanco `#FFFFFF`: ojos, y fondo preferido.
- Beige galleta `#F1E1B8` y beige claro `#F4E9D8`: accesorios, fondos y la sombra del piso.

Usa fondos claros: blanco o beige. Sobre cacao o espresso Bruki se pierde. Si piden un fondo oscuro, ponlo dentro de un círculo o tarjeta clara.

## Cómo trabajar

1. Copia el SVG oficial a un archivo.
2. Cambia solo lo necesario para la pose o escena.
3. Conviértelo a PNG con un navegador (Playwright, por ejemplo), porque usa máscaras que otros conversores pueden dibujar mal. Para fondo transparente, captura con `omitBackground: true`.
4. Mira el resultado y compáralo con el oficial antes de entregarlo: botas, sombrero, ojos y cortes entre piezas.
5. Entrega un PNG con fondo blanco, un PNG sin fondo y el SVG. Guarda con un nombre nuevo y no pises el oficial.

Responde en español de Chile, con tono cercano, y cuenta en una línea qué cambiaste.

### Cambios de pose

- **Ojos abiertos:** reemplaza `ojo-guino` por `<use href="#ojo-abierto" x="-224"/>`.
- **Mirada:** mueve la pupila y su brillo juntos, sin salirse del blanco.
- **Mover una mano:** cambia el final del brazo en `brazos` y el centro del círculo en `manos`. El brazo termina en el borde del anillo, no en su centro.
- **Mano derecha lejos del sombrero:** mueve también el círculo de la máscara `aire-mano`, o quítala. Si no, queda un hueco en el ala.
- **En reposo, con los dos brazos abajo:** brazo derecho `M870 965 C905 985 938 1015 960 1046`, mano en `cx="984" cy="1082"`, ojos abiertos, sin destellos y sin la máscara `aire-mano`. El sombrero no se mueve.
- **De lado, caminando:** las dos botas apuntan al mismo lado. Sepáralas 14 más cada una (498 y 702) para que no se junten en una mancha.
- **Sostener algo** (galleta, caja, cartel): dibuja el objeto justo antes de `manos`, para que la mano quede por delante. Ejemplo probado con la mano izquierda arriba: brazo `M330 930 C285 925 245 900 222 862`, mano en `cx="206" cy="826"`, galleta con centro en `160 690` y radio 104.
- **Mover o inclinar el sombrero:** usa el mismo `transform` en `sombrero` y en la máscara `aire-sombrero`, y conserva el `scale(.82)`.
- **Animarlo:** en el repositorio de Mr. Browkies, `marca/bruki/bruki.js` mueve estas mismas piezas.
- **Accesorios de temporada:** agrégalos como piezas nuevas, planas y con los colores de la marca. Mantén el bombín, salvo que pidan otro gorro.
- **Sombra de piso** (solo con fondo blanco): justo después de `</defs>`, `<ellipse cx="600" cy="1384" rx="270" ry="20" fill="#F4E9D8"/>`.

### Medidas

- Historia o reel: 1080 x 1920. Post vertical: 1080 x 1350. Deja aire alrededor y no lo cortes.
- En tamaños muy chicos, quita los destellos.
- No lo deformes: escala siempre en proporción.
- No lo metas dentro del logo ni cambies el logo para que calce.

## Frases que le gustan al dueño

- "¡Hola! Soy Bruki."
- "¿Ya pediste tus galletas?"

## SVG oficial

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1450">
<title>Bruki, la mascota de Mr. Browkies</title>
<defs>
  <path id="cuerpo" d="M600 470 C640 470 668 520 730 572 C830 650 890 745 890 860 A290 290 0 0 1 310 860 C310 745 370 650 470 572 C532 520 560 470 600 470 Z"/>
  <path id="copa" d="M-196 -20 C-208 -215 -140 -318 0 -318 C140 -318 208 -215 196 -20 C100 -6 -100 -6 -196 -20 Z"/>
  <path id="ala" d="M-334 -66 C-300 -28 -250 -18 -196 -3 C-100 12 100 12 196 -3 C250 -18 300 -28 334 -66 C350 -70 352 -54 346 -42 C316 22 250 44 190 52 C70 66 -70 66 -190 52 C-250 44 -316 22 -346 -42 C-352 -54 -350 -70 -334 -66 Z"/>
  <g id="bota">
    <path fill="#5A231C" d="M-34 1080 H34 V1180 H-34 Z"/>
    <rect x="-56" y="1192" width="112" height="30" rx="13" fill="#291612"/>
    <path fill="#291612" d="M-46 1232 H46 C46 1262 60 1272 86 1279 C118 1288 136 1306 136 1332 C136 1354 122 1366 100 1366 H-26 C-44 1366 -54 1356 -53 1340 C-52 1326 -46 1316 -46 1300 Z"/>
    <path d="M76 1298 C94 1302 105 1309 110 1320" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="10" stroke-linecap="round"/>
  </g>
  <clipPath id="recorte-copa"><use href="#copa"/></clipPath>
  <!-- Las máscaras hacen los cortes (aire) entre piezas, transparentes de verdad -->
  <mask id="aire-sombrero" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="1450"><rect width="1200" height="1450" fill="#fff"/><g transform="translate(628 520) rotate(10) scale(.82)" stroke="#000" stroke-width="34" stroke-linejoin="round"><use href="#copa"/><use href="#ala"/></g></mask>
  <mask id="aire-cuerpo" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="1450"><rect width="1200" height="1450" fill="#fff"/><use href="#cuerpo" stroke="#000" stroke-width="28"/></mask>
  <mask id="aire-mano" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="1450"><rect width="1200" height="1450" fill="#fff"/><circle cx="898" cy="564" r="64"/></mask>
</defs>
<g id="piernas-y-botas" mask="url(#aire-cuerpo)"><use href="#bota" transform="translate(512 0) scale(-1 1)"/><use href="#bota" transform="translate(688 0)"/></g>
<g id="brazos" mask="url(#aire-cuerpo)" fill="none" stroke="#5A231C" stroke-width="34" stroke-linecap="round"><path d="M872 800 C901 741 908 673 898 604"/><path d="M330 965 C295 985 262 1015 240 1046"/></g>
<g id="cuerpo-pintado" mask="url(#aire-sombrero)"><use href="#cuerpo" fill="#5A231C"/><path d="M372 800 C384 742 410 700 446 664" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="26" stroke-linecap="round"/></g>
<path id="ojo-guino" d="M428 866 Q488 812 548 866" fill="none" stroke="#fff" stroke-width="27" stroke-linecap="round"/>
<g id="ojo-abierto"><circle cx="712" cy="850" r="69" fill="#fff"/><circle cx="716" cy="852" r="37" fill="#291612"/><circle cx="730" cy="837" r="11" fill="#fff"/></g>
<g id="sombrero" mask="url(#aire-mano)"><g transform="translate(628 520) rotate(10) scale(.82)"><use href="#copa" fill="#291612"/><path clip-path="url(#recorte-copa)" d="M-230 -98 C-100 -80 100 -80 230 -98 V10 H-230 Z" fill="#5A231C"/><path d="M-136 -196 C-120 -242 -84 -268 -32 -276" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="20" stroke-linecap="round"/><use href="#ala" fill="#291612"/></g></g>
<g id="manos" fill="none" stroke="#5A231C" stroke-width="28"><circle cx="898" cy="564" r="36"/><circle cx="216" cy="1082" r="36"/></g>
<g id="destellos" fill="#5A231C"><path d="M1010 180 Q1020.66 251.34 1092 262 Q1020.66 272.66 1010 344 Q999.34 272.66 928 262 Q999.34 251.34 1010 180 Z"/><path d="M1088 384 Q1092.68 415.32 1124 420 Q1092.68 424.68 1088 456 Q1083.32 424.68 1052 420 Q1083.32 415.32 1088 384 Z"/><path d="M214 514 Q219.98 554.02 260 560 Q219.98 565.98 214 606 Q208.02 565.98 168 560 Q208.02 554.02 214 514 Z"/></g>
</svg>
```