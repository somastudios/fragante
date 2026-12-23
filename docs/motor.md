# El motor del líquido

WebGL2 sin librerías, 22 KB comprimido. Un solo lienzo pinta el perfume, los frasquitos, las fotos y lo que pasa en el vidrio.

| Archivo | Qué resuelve |
|---|---|
| `oleaje.js` | La superficie. Se calcula en el procesador para que las cosas floten y las letras se deformen con la altura real de la ola. Paso fijo de 1/120: con cuadros disparejos no truena (`pruebas/oleaje.mjs`) |
| `fluido.js` | Las corrientes de adentro: tinta que se revuelve al cambiar de perfume |
| `sombras.js` | Cómo se ve: el líquido, el frasquito rayo por rayo, las fotos con volumen, el vaho, la grieta y el contador |
| `liquido.js` | Junta todo y lo pinta. Aquí está el ajuste de calidad |
| `ruido.js` | Texturas de ruido y el volumen de un frasco a partir de su silueta |
| `medidas.js` | El frasquito, en milímetros |

## Cómo se mantiene ligero

- Si los cuadros tardan, baja la resolución antes que los cuadros por segundo, y la vuelve a subir si alcanza.
- En reposo pinta 30 veces por segundo. Tapado por la hoja negra o en otra pestaña no pinta nada, y despierta solo.
- Las fotos se abren en otro hilo. Solo viven en la tarjeta la que se ve, sus vecinas y unas cuantas más.
- Los colores de la página cambian cuando dejas de deslizar: animarlos recalculaba todo el documento en cada cuadro.
- Con «reducir movimiento» el líquido se queda quieto y todo se puede comprar igual.
- Sin WebGL2 se baja `pagina/llano.js`: la misma página con puro CSS.

## La intro

La gota y la corona se hicieron en Blender (`herramientas/blender/corona.py`) y se guardan como película en VP9 y H.264. Se abren cuadro por cuadro con WebCodecs y la sombra las pinta del color del perfume, por eso el último cuadro y la página son el mismo líquido: el perfume en vivo sube por la misma pantalla y se la traga. En cámara lenta se mezclan dos cuadros vecinos para que no dé tironcitos. El reloj es el del motor: si el teléfono se atrasa, los dos se atrasan juntos. `?intro` la repite y `pruebas/union.mjs` mide que no haya corte.
