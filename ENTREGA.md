# Entrega

**La idea en una frase:** es una tienda donde tú eres el perfume. Entras por el frasco, te sirves tú y sales rociado.

La página, el panel, la base y los cobros funcionan de punta a punta. Ya está en vivo en [somastudios.github.io/fragante](https://somastudios.github.io/fragante/) y se publica sola con cada cambio que llega a `main`. Para abrir al público faltan unos minutos en teléfonos de verdad, que el negocio entre a su panel y que cuente sus frascos.

## Verlo en 30 segundos

```
npm install
npm run dev
```

1. Abre `http://127.0.0.1:5173/?simulado&intro` en una ventana y `http://127.0.0.1:5173/panel/?simulado` en otra. Es la base completa corriendo en el navegador, con datos de ejemplo.
2. En la página **deja el dedo en «Sírvete uno» y no lo sueltes**. Guarda el decant, pide y paga en línea.
3. En el panel, «Hoy» te dice qué sigue. El frasco ya bajó los mililitros que serviste.

También hay una vista previa privada con los dos teléfonos juntos y un video vertical de 50 segundos, al compás de una música hecha con los mismos frascos; la liga y el archivo están en el chat.

## El momento fuerte

Dejas presionado «Sírvete uno» y, sin un corte, se hace de día, el frasco se hace a un lado y el perfume brinca de él a tu frasquito mientras se encienden los tamaños con su precio. Es la tienda entera en un gesto: escoges, te sirves y ya sabes cuánto es.

El segundo es el viaje: bajar te mete por el tubo del atomizador, pasas el resorte y la boquilla, y sales disparado de lo oscuro a una pared encalada al sol.

## Lo que pediste y lo que hay

| Pediste | Quedó |
|---|---|
| «Va un poco lag» | Se rehízo el motor. Lo pesado sale de Blender ya hecho y la base de práctica corre aparte: era lo que detenía la vista previa casi cuatro segundos. En un celular simulado cuatro veces más lento, cada cuadro usa entre 4 y 10 ms de los 16.7 que tiene |
| Blender, video transparente y animaciones con el scroll | El viaje por el atomizador, el frasquito que se arma pieza por pieza, la gota de la entrada, la pared, las 33 gotas y los ingredientes. Todo se mueve con el dedo |
| Diseño de sonido, «que no tenga sonidos genéricos» | Todo lo que suena sale de un frasco: vidrio, líquido, aire, resorte y papel, calculado con física. Cada uno de los 33 perfumes tiene su acorde, el resorte del viaje se toca al deslizar, y la firma es el atomizador susurrando «fra-GAN-te». Con el panel abierto, un pedido nuevo suena. Cómo está hecho: `docs/sonido.md` |
| «Lo de la vaquita no le entendí» | Se fue. Ahora es «¿Cuál traemos?»: votas por el siguiente perfume, el frasquito se llena y dice «Falta 1». El panel guarda a quién avisarle cuando llegue |
| «Haz que el CRM sea súper fácil» | Abre en «Hoy»: una cosa a la vez, con un botón. Se vende tocando la foto o diciéndolo («dos yara de 5 y hawas 10, transferencia»), y lo dicho se corrige con el dedo |
| Ideas para que venda | Servirse a un toque de la portada, regalo con vaho, imagen para historias que lleva a tu decant, votación, avisar antes de que se le acabe, códigos y raspadito |

## Lo que decidí por mi cuenta

Está todo en `DECISIONES.md`, con su porqué. Lo que más se nota:

- La cajita vacía no se enseña y las notas de cada perfume no se dicen al entrar: se descubren al rociarlo.
- La portada dice desde cuánto, con lo más barato que hoy se puede servir. Sale de la base.
- Mientras sirves se enciende el tamaño que te llevas si sueltas ahí. Nunca un precio que no existe.
- Al mandar la liga por WhatsApp sale la escena de servirse, y el panel tiene su propio icono para no confundirlo con la tienda.
- Darle algo a quien trae a un amigo ya funciona y está apagado. Cuánto, lo decide el negocio.
- Los perfumes que van mejor de noche suenan más oscuros que los de día. En iPhone el sonido respeta el botón de silencio y no corta la música que la persona ya traiga.
- «El más pedido» sale solo cuando hay cinco entregas o más en 30 días. Mientras, no se presume nada.

## Lo que falta, y quién lo hace

| Paso | Quién | Cuánto |
|---|---|---|
| **Probarla en un iPhone y en un Android de gama media:** que corra fluida, que vibre, que suene y que los avisos lleguen | SOMA | 10 min |
| **Oír el sonido** con audífonos y en la bocina del teléfono. Quien lo hizo no puede oír: se revisó con física y con un clasificador. Si algo cansa o no convence, se le baja en una línea de `pagina/orquesta.js` | SOMA | 10 min |
| **Ponerle dominio propio,** cuando lo haya: Settings → Pages → Custom domain, y volver a correr «Publicar» para que las ligas tomen la dirección nueva | SOMA | 15 min |
| **Entrar al panel y darle su acceso al dueño,** antes de enseñar la página a clientes: los pedidos ya caen en la base de verdad y hoy nadie los vería. SOMA entra primero con `https://somastudios.github.io/fragante/panel/?invitacion=CÓDIGO` (ya hay un código hecho, está en el chat, vence el 30 de diciembre y saluda como «SOMA»). Luego, en Ajustes → Equipo → «Invitar a alguien», se pone el nombre del dueño, se escoge «Dueño» y se le manda la liga que sale. Si el código se vence, otro se hace en el SQL de Supabase con `select privado.nueva_invitacion('Nombre', 'dueno');` | SOMA | 5 min |
| **Pasar Supabase al plan Pro** cuando empiecen las ventas de verdad. El gratis se puede pausar si pasa una semana con poco uso y no trae respaldos. Mientras tanto, el panel baja una copia en Excel | SOMA y el negocio | 5 min |
| **Cerrar el registro abierto** en Supabase: Authentication, Sign In / Providers, apagar «Allow new users to sign up». Quien se registre por su cuenta no ve nada, pero así ni entra | SOMA | 1 min |
| **Contar los frascos.** El panel los pone uno por uno: se arrastra el nivel y se apunta lo que costó. Hasta entonces la página dice que los mililitros son de ejemplo | El negocio | 10 min |
| **Confirmar el color** de los 17 que vienen en frasco opaco (abajo) | El negocio | 10 min |
| **Poner tres o cuatro perfumes a votación.** Mientras no haya, esa parte de la página no sale | El negocio | 2 min |
| **Cobros.** Banco, CLABE y titular para transferencias. Para tarjeta, OXXO y SPEI, dos cosas que se copian de Mercado Pago; el panel dice dónde está cada una | El negocio | 10 min |
| **Leer el aviso de privacidad** y los mensajes de WhatsApp, y cambiar lo que no suene a ellos | El negocio | 5 min |

Si el dueño olvida su contraseña, SOMA le hace una liga nueva con la consulta que viene en `docs/base.md`. A los ayudantes se la hace el dueño desde el panel.

## Qué se probó, con números

Todo es del 24 de diciembre, con la página como quedó. «Celular» es uno de gama media imitado con el procesador cuatro veces más lento.

| Qué | Resultado | Cómo repetirlo |
|---|---|---|
| Trabajo por cuadro en celular. Para ir a 60 no puede pasar de 16.7 ms | Ya con sonido: el viaje de 5.7 a 6.7, el frasquito de 7.6 a 9.2, las gotas de 8.1 a 12.1, entrar a un perfume de 4.9 a 6.9, servir de 8.1 a 9.0, oler de 3.5 a 4.4. El tirón suelto más largo fue de 40 a 118 ms según la corrida, casi siempre en el viaje: son de dos a siete cuadros. La versión sin sonido, medida el mismo rato, dio de 43 a 77. En la traza el sonido no aparece: el tirón es subir la primera imagen del frasquito | `node pruebas/ritmo.mjs dist celular` |
| Lo mismo en computadora | De 1.0 a 2.8 ms, y el tirón más largo 16 | `node pruebas/ritmo.mjs dist computadora` |
| Del toque a la respuesta, en celular | En la mañana, lo más lento fue 80 ms, y el tope es 100. En la tarde la máquina de pruebas anduvo más lenta y el primer toque recién abierta se pasa: 140 ms de mediana. La versión sin sonido, alternada con la nueva, dio 149, así que no es del sonido | `node pruebas/respuesta.mjs` |
| Peso antes de poder usarla | 398 KB en celular y 381 en computadora, ya contando lo que pasa por el que guarda para abrir sin internet, y también cuando el negocio cambió un precio. El sonido no cuenta: baja hasta el primer toque. El tope es 400. La gota de la entrada son otros 512, y si la red no alcanza se la salta | `node pruebas/peso.mjs` |
| Lo principal a la vista en un celular con 4G lenta | 0.93 s, y nada brinca de lugar | El mismo |
| La unión de la gota con la página | De 115 cuadros, ninguno cambia más de 1.32 veces lo que sus vecinos en celular y 1.48 en computadora: no hay corte | `node pruebas/union.mjs celular` |
| Servirse con el dedo, pedir, pagar en el simulador, verlo en el panel y que baje el nivel | Pasa: 5 ml servidos, el frasco bajó de 61 a 56 | `node pruebas/punta.mjs pagar` |
| Ya publicada, en vivo | 89 archivos pedidos en celular y 95 en computadora, ninguno falta y sin errores. Abre con la gota, se huele, se sirve, suena y vuelve a abrir sin internet | `node pruebas/carpeta.mjs https://somastudios.github.io/fragante` |
| Que ningún botón quede tapado | Más de 210 cosas que se tocan en cada uno de seis tamaños, de 360 × 640 a 1920 × 1080: ninguna tapada | `node pruebas/tapados.mjs` |
| La gota del principio | Se ve a los 0.2 s de abrir y a los 0.8 con 4G lenta, donde antes había 2 s de negro. Sale en cada visita, sin película, con red pésima, y se puede pedir otra vez | `node pruebas/intro.mjs` |
| Los 40 gestos con sonido | Todos suenan, ninguno truena (lo más fuerte queda en −1.3 dB) y ningún acorde choca. Antes del primer toque no se baja nada. Suena en Opus y en AAC, y si un archivo llega roto usa el otro | `node pruebas/sonido.mjs` |
| Mandarlo por WhatsApp sin que salga nada | Pasa: el pedido se guarda antes de abrir WhatsApp | `node pruebas/punta.mjs whatsapp` |
| Votar, llenar el frasquito y que el panel sepa a quién avisarle | Pasa, y nadie vota dos veces por el mismo | `node pruebas/punta.mjs votar` |
| Vender en el panel tocando, y otra dicha con una frase | La primera en cuatro toques y 1.3 s. Las dos se pudieron deshacer | `node pruebas/punta.mjs panel` |
| Que se lea sobre la pared, que cambia de color | 112 textos en celular y 127 en computadora, todos pasan la norma | `node pruebas/contraste.mjs` |
| Letra y espacio, de 320 a 2560 px | Nada se sale, nada se encima, ninguna viuda, en la página y en el panel | `node pruebas/letra.mjs pagina` |
| Con puro teclado, con movimiento reducido, sin WebGL y dentro de Instagram | Se compra en los cuatro | `node pruebas/acceso.mjs teclado` |
| Reglas de la base, cuentas y ventas dichas con palabras | 247 de 247 en la base, más las cuentas y las frases | `npm run pruebas` |
| Funciones del servidor | 26 de 26 | `node pruebas/funciones.mjs` |
| Alguien sin permiso intenta leer o cambiar algo | 344 intentos, ninguna puerta abierta | `node pruebas/permisos.mjs` |
| El servidor de verdad | Las 13 migraciones están instaladas. La página compilada leyó los 33 perfumes de ahí. En la primera vuelta pasaron 37 de 37 en compra, cobro y panel, y 13 de 13 en invitación y contraseña | `pruebas/en-vivo.sql` |

## Lo que no se pudo probar aquí

- **La tarjeta de video de un teléfono.** Esta máquina no tiene, así que los cuadros por segundo reales no están medidos: se midió lo que trabaja el procesador en cada cuadro. Si un teléfono no alcanza, la página baja la resolución sola antes que los cuadros.
- **La compra completa de la página nueva contra el servidor de verdad.** Pasó en la primera vuelta. En esta se revisó que lea bien del servidor y los mismos pasos se ensayaron con la base de práctica, que corre el mismo SQL. Repetirla escribe y borra datos de prueba en la base, y eso se deja para cuando ustedes digan.
- **Un cobro real con Mercado Pago.** Hace falta la cuenta del negocio. Su servidor sí contestó, y rechazó como debe una clave inventada.
- **Los avisos en un teléfono real.** El cifrado da exactamente lo del ejemplo de la norma y Google contestó al aviso de prueba.
- **Cómo suena para una persona.** Un clasificador de sonidos oye agua donde se sirve, vidrio donde hay vidrio y rocío donde se rocía. Eso no dice si es bonito.
- **Safari y el Instagram de verdad.** Se probó con Chromium y con el navegador de Instagram imitado.

## Por confirmar con el negocio

- **Precio:** los 33 lo tienen, sale de sus fichas.
- **Mililitros:** los 33 son de ejemplo. En 8 se calcularon viendo la foto: Hawas Ice, Boss Bottled Tonic, Club de Nuit Woman, 9PM, 9AM Dive, 9AM Pour Femme, 9PM Pour Femme y Yellow Diamond.
- **Costo:** ninguno lo tiene. Sin él no hay ganancia por frasco.
- **Color por confirmar (17):** Odyssey Mega, Odyssey Mandarin Sky, Club de Nuit Urban Man Elixir, Fakhar Black, Hawas Malibu, Legend Red, 212 VIP Black, The One Gold, Yara, Yara Moi, 9PM Night Out, 212 Men, Bad Boy Cobalt, Cloud, Invictus Parfum, The Most Wanted EDP Intense y Le Male Elixir. En Le Beau Le Parfum, Eros Flame y Good Girl Blush el color sale de reseñas y no de la foto.
- **Notas que no coinciden entre fuentes:** The Most Wanted EDP Intense (también hay que confirmar que sea esa versión), Yara, Yara Moi, Odyssey Mandarin Sky, 212 NYC, The One Gold, Light Blue, Acqua di Giò Profondo Parfum y Hawas Malibu. El detalle está en `datos/perfumes.json`.
- **Cuatro tapas de espejo** se retocaron porque reflejaban a una persona.

## Cómo se pulió

Tres veces se le enseñaron las capturas a otra IA que no había visto el trabajo, y cada vez se corrigió lo que encontró. Falta lo que de verdad cuenta: enseñársela a cinco clientes y ver dónde se atoran. Está contado en `NOTAS.md`, y las tiras de esta vuelta en `pulido/`.

## La siguiente gran idea

**Que lo que pagaste por el decant se descuente del frasco completo, si lo pides en 30 días.** Quita el miedo a gastar en probar y lleva a la venta más grande. La página ya sabe qué decant compró cada quien y cuándo se le acaba, así que el mensaje se escribiría solo: «ya casi se te acaba tu Yara, y lo que diste te lo tomamos a cuenta». Antes hay que hacer la cuenta con lo que gana el negocio en cada frasco, y por eso no se construyó. Se puede probar esta semana sin programar nada: con un código a mano para los próximos diez que pregunten por un completo.
