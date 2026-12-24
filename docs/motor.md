# Cómo se mueve

Lo caro se calcula antes en Blender y el celular nada más lo reproduce. En la página no hay librerías.

| Archivo | Qué resuelve |
|---|---|
| `motor/agua.js` | El perfume en vivo, en una sola pasada. Junta la luz de adentro, la película, el frasco y el título, les pone el color del perfume y los mueve con la ola y con el dedo. La superficie es una malla que se mueve en el procesador: así cada pixel ya sabe qué tan hondo está |
| `motor/cinta.js` | Una película que se mueve con el dedo. Los cuadros vienen en un solo archivo y en orden de prisa: con los primeros ya se recorre completa, y los demás la van llenando |
| `motor/transparente.js` | Cuadros con transparencia (el color arriba y la máscara abajo) encima de la página |
| `motor/nube.js` | La nube de «¿A qué huele?»: diez mil puntos que se vuelven limón, rosa o vainilla |
| `motor/imagen.js` | Abre fotos y cuadros en otro hilo, ya como los quiere la tarjeta de video |
| `motor/medidas.js` | El frasquito, en milímetros |

Hay **un solo lienzo** para la portada, el viaje, el cuarto de cada perfume, el regalo y el final: se muda de lugar (`va()` en `pagina/viaje.js`). Por eso de la portada al cuarto no hay corte.

## Las películas

| Archivo | Qué es | Cómo se hace |
|---|---|---|
| `publico/viaje/v.bin` y `v.2.bin` | El viaje, para celular: 104 cuadros | `herramientas/blender/viaje.py carpeta v 576 1024 …`, `herramientas/dora.py`, que pinta de ámbar lo de adentro, y `herramientas/cinta.py … --partes` |
| `publico/viaje/h.bin` y `h.2.bin` | El mismo, encuadrado para computadora | Igual, con `h 1024 576` |
| `publico/viaje/decant.bin` | El frasquito que se arma, con su sombra: 60 cuadros transparentes | `herramientas/blender/frasquito.py` y `cinta.py --doble` |
| `publico/gotas/*.webp` | Cada perfume en su gota | Los mapas salen de `herramientas/blender/gotas.py`; el frasco y el color los pone `compartido/gota.js` con `herramientas/gotas.mjs` |
| `publico/mundo/` | La pared encalada, el vidrio, la bomba, la tapa y la nubecita de los botones | `texturas.py`, `frasquito.py piezas` y `puf.py` |
| `publico/intro/` | La gota del principio, en VP9 y H.264 | `herramientas/blender/corona.py` |

Los programas de Blender corren con Python (`pip install bpy`), sin abrirlo, y se pueden detener y seguir. En cuatro núcleos sin tarjeta de video cada viaje tarda cerca de una hora.

Un perfume nuevo no necesita Blender: al guardarlo, el panel pinta su gota en el teléfono con los mismos mapas.

## Cómo se mantiene ligera

- **Lo que se mueve con el dedo es CSS** (`animation-timeline`) o `transform`: corre aparte y el ahorro de batería casi no lo toca.
- **Nunca se suben dos cuadros de película a la vez**, y van en el formato que la tarjeta espera. Convertirlos costaba 4 ms cada uno.
- **Las 33 gotas duermen** mientras están lejos (`content-visibility`). El navegador se aprende cuánto miden antes de dormirlas, para que las ligas caigan en su lugar.
- **Abrir un cuarto se reparte en tres cuadros**, y pasa mientras el color de la gota tapa la pantalla.
- Si el lienzo no alcanza, baja la resolución antes que los cuadros. Tapado o sin nada que mover, no pinta.
- La base de práctica vive en otro hilo.
- `pruebas/ritmo.mjs` mide todo esto y truena si algo se pasa.

## Cuando no se puede

- **«Reducir movimiento»**: el perfume se queda quieto, no hay viaje y todo se puede comprar igual.
- **Sin WebGL2**: la misma página con el color en CSS y el frasco en foto.
- **Datos limitados o red 2G**: no se baja la película.

## La intro

**La gota se ve siempre.** Mientras la película viene en camino hay un cartel (`publico/intro/cartel-*.webp`, 15 KB), que es su primer cuadro ya pintado. Aparece junto con la página, respira con puro CSS y, cuando el mismo cuadro ya está pintado atrás, se quita: el relevo no se nota.

- Sale **una vez por visita** (vive en `sessionStorage`). Recargar no la repite; quien llega con la liga de un perfume, un pedido o un regalo va derecho a lo suyo.
- Con mala red, ahorro de datos o un navegador que no abre la película, la gota cuelga, el perfume sube y se la traga.
- Se salta con un toque, deslizando o con cualquier tecla.
- **Se puede pedir otra:** «Volver a llenarlo», al final, o tocar el nombre estando arriba. Ahí sí suena, porque la persona ya tocó algo.
- `?intro` la fuerza y le tiene más paciencia a la red. Así abre la vista previa.

Si cambia la película, o los colores de la portada, `node herramientas/cartel.mjs` vuelve a sacarlo de su cuadro 0. `pruebas/intro.mjs` revisa todo lo de arriba.

La gota y la corona se abren cuadro por cuadro con WebCodecs, porque el ahorro de batería de un iPhone no deja que un video empiece solo. La pinta el mismo lienzo del perfume, así que el último cuadro y la página son el mismo líquido (`pruebas/union.mjs` lo mide). `?intro` la repite.

«Fragante» se lee adentro de la gota porque el letrero está atrás y de cabeza: una gota voltea lo que tiene detrás. Para rehacerla: `corona.py` simula el golpe, `gota_render.py <mallas> <salida> vertical 1 56 0-73` renderiza (medio cuadro también se vale: `16.5`) y `herramientas/pelicula.py` la empaca. Los cuadros 0 a 4 no van: con el cuello tan grueso el nombre sale cortado en rayas. Si cambia cuántos cuadros son, hay que ajustar `RITMO` en `pagina/intro.js`.

## El video

`herramientas/video.mjs` graba la página de verdad cuadro por cuadro. El navegador no avanza hasta que cada cuadro está listo, así que sale a 60 aunque la máquina sea lenta. El recorrido está en `herramientas/guiones/pagina.mjs`: qué se toca, cuánto se espera y cuándo se baja. Al terminar deja junto al video una lista de qué sonó y en qué segundo, y `herramientas/video-sonido.mjs` lo vuelve a tocar con el mismo código de la página.

Dos cosas que costaron: el reloj de las animaciones tiene que ir adelante del de verdad, porque cuando la página está quieta el navegador lo pone a la hora real y se queda esperando; y `scrollTo` regresa una promesa que se cumple hasta el cuadro que sigue, así que no se le espera.
