# Notas de la segunda vuelta

Encargo: mejor en todo, a 60 cuadros siempre, Blender, video transparente, animaciones con el scroll. La vaquita no se entendió. El panel tiene que ser facilísimo.

## Las seis cosas fijas

- **Frase.** Es una tienda donde tú eres el perfume: bajar presiona el atomizador, subes por el tubo, sales hecho nube, y adentro de cada gota hay un frasco esperándote.
- **Mundo.** Un frasco de perfume en una repisa, contra una pared encalada, a las cinco de la tarde. Hay dos luces y nada más: **adentro** (líquido, tubo, resorte, a contraluz) y **afuera** (sol rasante, sombras frías, y la luz de color que cada perfume pinta en la pared).
- **Gesto.** Rociar: presionar, fsss, y la nube se abre. En chico en los botones, en mediano al abrir un perfume, en grande en el viaje.
- **Momento fuerte.** Dejas presionado «Sírvete uno» y, sin un corte, se hace de día, el frasco se hace a un lado y el perfume brinca de él a tu frasquito. El segundo: salir disparado por la boquilla, de lo oscuro al sol.
- **Mensaje.** «Mira esta página, te metes adentro del perfume y te lo sirves tú.»
- **Cierre.** Escoges una gota, entras en ella, te sirves tu decant, se tapa y se va a tu cajita. Pedir es el final de la escena.

## La persona

Llega de una historia de Instagram, en el navegador de Instagram, en el camión o en clase, con un celular que ya anda en 20 %. Quiere que alguien le diga «¿qué traes?». La detiene no saber a qué huele y el miedo a que sea pirata. Se tiene que ir riéndose de que se lo sirvió sola, y con el pedido hecho.

## Detalles de quien lo ama

El tubo cortado en V para que no se pegue al fondo. El resorte. Las ranuras en espiral de la boquilla. La burbuja que sube después de rociar. El número de lote. Salida, corazón y fondo. No tallarse las muñecas. La sudadera que huele al otro día. «¿Qué traes?».

## El recorrido

1. **La gota.** Cuelga, se rompe el hilo, cae y truena. Trae el nombre adentro, y el perfume en vivo se la traga.
2. **Portada.** Adentro del frasco. El título sale del líquido mientras te hundes.
3. **El tubo.** Película en Blender que se mueve con el dedo: la punta en V, el tubo, el resorte, la boquilla.
4. **El disparo.** De lo oscuro al sol. Este sale solo.
5. **Esto es un decant.** Una gota cae y el frasquito se arma alrededor. Cada letrero sale cuando se ve lo que señala.
6. **Las gotas.** El catálogo: cada gota trae su frasco y pinta la pared de su color.
7. **El cuarto de cada perfume.** La gota se abre y el frasco vuela a su lugar. Rociar enseña a qué huele, mantener sirve.
8. **¿Cuál traemos?** Votas por el siguiente frasco y se llena con votos. Empieza a meterse el sol.
9. **Te acabaste el frasco.** Ya es de noche.

## Para que corra a 60 siempre

- Nada de calcular el líquido completo en el teléfono: lo caro sale de Blender ya hecho.
- Un solo lienzo para toda la página, que se muda de sección y se duerme cuando no se ve o no cambia.
- La base de práctica vive en un hilo aparte y arranca hasta que hace falta.
- Las gotas que no se ven no se dibujan.
- El ahorro de batería del iPhone baja a 30 lo que mueve JavaScript, pero no lo que mueve CSS: por eso las entradas son de CSS.

## Lo que dijeron los ojos frescos

Tres veces se le enseñaron las capturas a otra IA que no había visto el trabajo, sin contarle la idea. La tercera sí traía a la mano la descripción del proyecto. Sirve para encontrar huecos, no para saber si le gusta a la gente: eso falta probarlo con clientes.

| | Primera | Segunda | Tercera |
|---|---|---|---|
| Qué tan memorable | 7 de 10 | 8 de 10 | 8 de 10 |
| Lo que más pesó | «Tu mejor idea está en la última captura» | «Que el perfume salga de ese frasco» | «¿Desde $50? Eso dímelo al principio» |
| Lo que cambió | Servirse quedó a un toque de la portada, el frasco sin velo, la cajita vacía se fue, los tamaños al vidrio | El chorro brinca del frasco, el precio es siempre el que se paga, el encabezado ya no se encima | La portada dice desde cuánto, al servir se enciende el tamaño, el tubo se pintó de ámbar, la liga compartida enseña la escena de servirse |
| Del panel | No se enseñó | La primera pantalla se entendió en menos de tres segundos. Faltaba un solo número de pendientes, corregir lo dictado sin repetirlo y que cada pedido diga qué le falta. Ya están | 8 de 10 en facilidad. No se veía que tocar la forma de pago ya cobra: ahora lo dice |

Lo que se pidió y no se hizo: quitar el viaje por el tubo. Es de lo que más se pidió en el encargo, y quien no lo quiera tiene «Sírvete uno» y la lupa a un toque.

## Lo que no funcionó

- La base de práctica corriendo en el hilo de las animaciones: 3.9 s de pantalla tiesa con el procesador a la cuarta parte. Era el lag de la vista previa.
- Calcular el líquido completo en el teléfono: 70 ms por cuadro sin tarjeta de video.
- Subir dos cuadros de película en el mismo instante, y en un formato que hay que convertir: tirones de 100 ms.
- Bajarle la resolución al lienzo después de pintar: se borraba y salía un cuadro negro, justo en los teléfonos lentos.
- Encimar la portada con la película mientras una se va y la otra llega: parecía error de carga. Ahora las cosas se mueven.
- Un chorro que caía del cielo: nadie entendía de dónde salía.
- El tubo del color del perfume rosa: por dentro parecía endoscopia. En ámbar parece perfume a contraluz.
- Un letrerito con el precio y los mililitros corriendo: «$150, 0.1 ml» se leía como 150 pesos por una gota.
- El nombre de cabeza adentro de la gota, como en una de verdad: parecía error de imprenta. Ahora el letrero está volteado atrás, como lo hacen los fotógrafos, y se lee derecho.
- Hacer los sonidos a ciegas y ya: la rosca del frasquito salió como cochinito, el papel como balazo, el cuero como sirena de barco y la primera firma como estornudo. Cada uno se le enseñó a un clasificador de sonidos antes de entrar.
- Sacar la copia de una respuesta después de soltarla: lo que abre sin internet nunca guardó la página, y nada avisaba.
- Medir el peso con el que guarda para abrir sin internet prendido: todo lo que pasa por él cuenta como cero. Escondía el sonido, que en computadora bajaba solo porque Chrome avisa de un mouse que no se ha movido.
- Ponerle a una foto la dirección antes que `loading="lazy"`: el navegador se adelanta y la baja aunque esté a diez pantallas. Eran 1.1 MB de gotas. Ya lo cuida `el()` en `pagina/estado.js`.
- Comparar lo que manda la base con `JSON.stringify` a secas: manda las llaves en otro orden, así que siempre parecía distinto y en cada visita se rehacía la página entera al segundo de abrir.
- Un recuadro de foto más grande que su frasco: en computadora tapaba «¿A qué huele?». Lo que no se toca lleva `pointer-events: none`.
- Guardar para siempre que ya vieron la intro, y guardarlo aunque no hubiera salido: con red lenta nadie la vio nunca.
- Sacar el cartel de la gota de un cuadro que no era el primero: al relevarlo el nombre se veía doble.
- Crear el audio al primer desliz: 60 ms de tirón en un celular lento. Se espera a que el dedo descanse.
- Medir el contraste con la hoja de estilos: la pared cambia de color. Se mide contra los pixeles.
