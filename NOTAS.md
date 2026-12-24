# Notas de la segunda vuelta

Encargo: mejor en todo, a 60 cuadros siempre, Blender, video transparente, animaciones con el scroll. La vaquita no se entendió. El panel tiene que ser facilísimo.

## Las seis cosas fijas

- **Frase.** Es una tienda donde tú eres el perfume: bajar presiona el atomizador, subes por el tubo, sales hecho nube, y adentro de cada gota hay un frasco esperándote.
- **Mundo.** Un frasco de perfume en una repisa, contra una pared encalada, a las cinco de la tarde. Hay dos luces y nada más: **adentro** (líquido, tubo, resorte, a contraluz) y **afuera** (sol rasante, sombras frías, y la luz de color que cada perfume pinta en la pared).
- **Gesto.** Rociar: presionar, fsss, y la nube se abre. En chico en los botones, en mediano al abrir un perfume, en grande en el viaje.
- **Momento fuerte.** Salir disparado por la boquilla, de lo oscuro al sol, y que las gotas traigan los frascos adentro. El segundo: rociar un perfume y que la nube tome la forma de sus notas.
- **Mensaje.** «Mira esta página, te metes adentro del perfume y sales rociado.»
- **Cierre.** Escoges una gota, entras en ella, te sirves tu decant, se tapa y se va a tu cajita. Pedir es el final de la escena.

## La persona

Llega de una historia de Instagram, en el navegador de Instagram, en el camión o en clase, con un celular que ya anda en 20 %. Quiere que alguien le diga «¿qué traes?». La detiene no saber a qué huele y el miedo a que sea pirata. Se tiene que ir riéndose de que se lo sirvió sola, y con el pedido hecho.

## Detalles de quien lo ama

El tubo cortado en V para que no se pegue al fondo. El balín de acero que brinca. El resorte. Las ranuras en espiral de la boquilla. La burbuja que sube después de rociar. El número de lote. Salida, corazón y fondo. No tallarse las muñecas. La sudadera que huele al otro día. «¿Qué traes?».

## El recorrido

1. **Portada.** Adentro del frasco. El título en el líquido.
2. **El tubo.** Película en Blender que se mueve con el scroll: la punta en V, el tubo, el balín, el resorte, la boquilla.
3. **El disparo.** De lo oscuro al sol. Las gotas salen hacia ti.
4. **Esto es un decant.** Una gota cae y el frasquito se arma alrededor.
5. **La nube.** El catálogo: cada gota trae su frasco y pinta la pared de su color.
6. **El cuarto de cada perfume.** La gota se abre y te mete. Rociar enseña a qué huele, mantener sirve.
7. **¿Cuál traemos?** En lugar de la vaquita: votas por el siguiente frasco y se llena con votos.
8. **Se acabó el frasco.** Cierre.

## Para que corra a 60 siempre

- Nada de pantalla completa en WebGL todo el tiempo. Lo caro sale de Blender ya hecho.
- El scroll mueve cosas con CSS (`animation-timeline`), que corre aparte del hilo principal. Donde no hay, el mismo CSS lo empuja un poquito de JavaScript.
- El simulador con la base vive en un worker y arranca hasta que hace falta.
- Todo duerme cuando no se ve o no cambia.
- El ahorro de batería del iPhone baja a 30 lo que mueve JavaScript, pero no lo que mueve CSS.

## Lo que no funcionó

- La base de práctica corriendo en el hilo de las animaciones: 3.9 s de pantalla tiesa con el procesador a la cuarta parte.
