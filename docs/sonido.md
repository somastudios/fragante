# Sonido

**Todo lo que suena sale de un frasco**: vidrio, líquido, aire, resorte y papel. No hay pitidos, ni sintetizadores, ni muestras de nadie. Cada cosa se calculó con la física de lo que la hace sonar: los modos en que vibra un vidrio, el tono de una burbuja según su tamaño, el aire que le va quedando a un tubo que se llena.

## Qué suena

| Cuándo | Qué |
|---|---|
| La gota, cuando la pides con «Volver a llenarlo» | El rocío dice el nombre mientras cuelga, se rompe el hilo, cae y truena |
| Entrar por el atomizador | El perfume corre más fuerte entre más rápido deslizas. **Cada vuelta del resorte es una nota**: al deslizar se toca como cajita de música, y el disparo la resuelve |
| Abrir una gota | Te hundes, y el perfume dice su nombre: tres notas que no se repiten en ningún otro |
| Servirte | Un hilo que llena el frasquito. Conforme sube, al aire le queda menos tubo y canta más agudo. En 3 ml suena una nota, en 5 dos y en 10 el acorde completo |
| Soltar | Las últimas gotas, la bomba, la rosca, la etiqueta y la tapa, a un tercio de segundo una de otra: *tum, tac, toc* |
| Oler | Polvo de vidrio que se junta en la figura, y las notas de ese nivel, cada una con su instrumento |
| «¿A qué quieres oler?» | Cada olor es un instrumento. Escoges tres y suenan juntos; las 220 mezclas posibles quedan bien |
| Guardar, cajita, regalo, raspadito, quiebre | Papel, cartón, corcho, vaho, moneda, vidrio roto |
| Tocar tu frasquito en la cajita | Rocía y dice su nombre |
| Pedido listo | La firma |
| Cae un pedido, con el panel abierto | La firma. Con la pestaña atrás también, en menos de un minuto. Se apaga en Ajustes |

Suena del lado donde está el dedo, y nada se repite igual dos veces: hay varias tomas de lo que más se oye y cada una sale con un poquito de variación.

## El acorde de cada perfume

En perfumería se dice «notas» y «acorde», como en la música. Septimus Piesse, un perfumista del siglo XIX, acomodó los olores en un pentagrama: los pesados abajo, los filosos arriba. Aquí se usa de verdad (`pagina/acorde.js`):

- Las notas de **salida** van arriba y se apagan rápido; las del **fondo**, abajo, y se quedan. Igual que en la piel.
- Cada familia tiene su instrumento: la vainilla es un tarro tocado con fieltro; el limón, dos esquirlas de vidrio; la lavanda, un arpa; la madera, el nudillo en una cajita de cedro; el cuero, un tambor, porque a los tambores se les dice «los cueros».
- Todas son teclas blancas y se acomodan solas para que ninguna choque. **Los perfumes que van mejor de noche llevan Mi y Si bemoles**: 9PM suena oscuro y 9AM Dive es un Do mayor.
- Si el negocio da de alta un perfume, su acorde sale solo de las notas que escriba. Si no las escribe, también tiene el suyo.

De la tabla de Piesse se confirmaron estas: sándalo, geranio, rosa y alcanfor en Do; almizcle, tuberosa y junquillo en Fa; acacia en Mi; azahar en Sol; haba tonka en La. **Las demás son de memoria o van con su pariente más cercano**, no son una cita de su libro.

## La firma

El atomizador **susurra «fra-GAN-te»**. Un susurro es aire que pasa por la boca y un rocío es aire que pasa por una boquilla: aquí es el mismo aire, con las vocales asomándose encima. Atrás se abre una nube de copas en Re, La y Mi.

## Dónde está

| Archivo | Qué hace |
|---|---|
| `motor/sonido.js` | Toca pedacitos de un archivo. No sabe nada de la tienda |
| `pagina/sonido.js` | La puerta: no baja nada hasta la primera seña de que hay alguien |
| `pagina/orquesta.js` | A qué suena cada gesto |
| `pagina/acorde.js` | De notas de perfume a notas de música |
| `pagina/sonidos.js` | En qué segundo empieza cada toma. Lo escribe `empaca.py` |
| `publico/sonido/` | Las tomas: 103 KB lo esencial y 166 KB el viaje y los instrumentos, en Opus. Para los iPhone que no lo entienden, en AAC |

## Rehacerlo

```
cd herramientas/sonido
pip install numpy scipy numba pillow ai-edge-litert
OIDO=yamnet.tflite python arma.py tomas/      # calcula todo y se queda con la mejor toma de cada cosa
python empaca.py tomas/                       # hace los archivos de la página
python hoja.py hoja.png tomas/*.wav           # los dibuja, para revisarlos con los ojos
python rola.py musica.wav                     # la música del video
```

`taller.py` son las piezas de física, `organo.py` los instrumentos, `paleta.py` lo que suena en la tienda y `oido.py` el que escucha.

`oido.py` usa YAMNet, un modelo de Google que reconoce 521 clases de sonido. Sirve para dos cosas: buscar parámetros y evitar vergüenzas. La rosca del frasquito salió sonando a cochinito, el papel a balazo y la primera firma a estornudo; ninguna llegó a la página.

## Lo que no se sabe

**Quien hizo esto no puede oír.** Se trabajó con física, espectrogramas y el clasificador, y eso dice que un vidrio parece vidrio, no que sea bonito. Quien lo oye tiene la última palabra. Para cambiar qué tan fuerte va algo: el `vol` de cada línea en `orquesta.js`, en decibeles.
