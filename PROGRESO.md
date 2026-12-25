# Progreso

La memoria del proyecto. Si la sesión se corta, se sigue desde aquí.

## Lo que hay que saber antes de tocar algo

- **Repositorio público.** Nada de nombres de personas del negocio, claves ni mensajes privados.
- **Supabase:** solo el proyecto `fragante` (`crvygcszsejlijwprhbb`), solo con el conector «DemosSomaFraganteySkullCat». Los demás no se tocan.
- **Cambiar la base:** siempre una migración nueva (la siguiente es la `0014`), con su prueba. `git push` y luego `node herramientas/prueba_remota.mjs ensaya|instala <archivo>`: imprime el SQL con el que la base baja el archivo del repositorio y revisa su huella.
- **Cambiar una función del servidor:** `git push` y volver a desplegarla con un `index.ts` que importe la suya de este repositorio en ese commit, `verify_jwt` apagado. También sirve `supabase functions deploy`.
- **El concepto está aprobado:** la pantalla es el frasco. Se pule, no se cambia. Las seis cosas fijas están en `NOTAS.md`.
- **Verla:** `npm install`, `npm run dev` y abrir `/?simulado` y `/panel/?simulado`: la base completa corre en el navegador con datos de ejemplo.

## Dónde vamos

- [x] **Primera vuelta.** Base, fotos y colores, cobros, siete funciones del servidor, panel y página. Lo que se aprendió está en `DECISIONES.md` y sus rondas en `pulido/vuelta-1/`.
- [x] **Segunda vuelta.**
  - [x] El viaje por el atomizador, el frasquito que se arma, la pared al sol y las 33 gotas, en Blender. `docs/motor.md` dice cómo se rehace cada pieza.
  - [x] Página nueva: portada, viaje, decant, aromas y gotas, cuarto de cada perfume, votación, completos, dudas y final.
  - [x] De la portada a servirte sin corte, y los tamaños marcados en el vidrio.
  - [x] «¿Cuál traemos?» en lugar de la vaquita (`0012`) y las gracias a quien trae a alguien (`0013`). Las dos ya están instaladas en Supabase.
  - [x] Panel: Hoy dice qué sigue, vender tocando la foto o diciéndolo, y un perfume nuevo sale con su propia gota.
  - [x] Regalo, imagen para historias y pantalla de entrar en el estilo nuevo. El motor viejo ya no existe.
  - [x] Todo a menos de 17 ms por cuadro en un celular lento.
  - [x] Tres revisiones con ojos frescos (`NOTAS.md`), iconos e imagen para compartir nuevos, y un video de la página con su sonido.
- [x] **Sonido.** Todo sale de un frasco, cada perfume tiene su acorde y la firma es el atomizador diciendo el nombre. Cómo está hecho y cómo se rehace: `docs/sonido.md`. El video va al compás, con música de los mismos frascos.

## Lo que sigue

Está en `ENTREGA.md`, con quién hace cada paso. Lo primero es probarla en teléfonos de verdad.

## Pruebas

| Qué | Cómo se corre |
|---|---|
| Cuentas, ventas dichas con palabras, base, dinámicas, cobros, panel y permisos | `npm run pruebas` |
| Funciones del servidor | `node --disable-warning=ExperimentalWarning pruebas/funciones.mjs` |
| Nadie sin permiso lee nada | `node pruebas/permisos.mjs` |
| Servirse, pedir, pagar y verlo en el panel | `npm run dev` y `node pruebas/punta.mjs pagar` (también `whatsapp`, `panel`, `votar` y `regresar`) |
| Peso y rapidez | `npm run build` y `node pruebas/peso.mjs` |
| Que todo quepa en su cuadro | `npm run build` y `node pruebas/ritmo.mjs dist celular` (también `computadora`) |
| Que conteste al dedo en menos de 100 ms | `node pruebas/respuesta.mjs` |
| La unión de la intro, cuadro por cuadro | `node pruebas/union.mjs celular` (también `computadora`) |
| Viudas, encimados y lo que se sale, en diez anchos | `node pruebas/letra.mjs pagina` (también `panel`) |
| Que todo se lea sobre la pared, que cambia de color | `node pruebas/contraste.mjs` |
| Teclado, movimiento reducido, sin WebGL, Instagram | `node pruebas/acceso.mjs teclado` (también `calma`, `sin-webgl`, `instagram`) |
| El recorrido en una tira de cuadros | `SIMULADO=1 node pruebas/recorrido.mjs salida.jpg 390 844` |
| La página y el panel contra el servidor de verdad, en un navegador | `pruebas/en-vivo-antes.sql`, `node pruebas/navegador-real.mjs entra` (también `cobros`, `compra`, `transfiere`, `catalogo` y `copia`) y `pruebas/en-vivo-despues.sql`, que borra todo. Nada más antes de que haya pedidos de verdad: si encuentra uno, se detiene. Con `SIMULADO=1` ensaya los mismos pasos contra la base de práctica. **Contra el servidor pasó en la primera vuelta; en la segunda se puso al día y pasó el ensayo, falta repetirla en el servidor** |
| Que todo cargue desde una carpeta, como en Pages, y que vuelva a abrir sin internet | `npm run build` y `node pruebas/carpeta.mjs dist celular` (o `computadora`). Con la dirección en lugar de `dist` revisa la que ya está publicada |
| Que ningún botón quede tapado, en seis tamaños de pantalla | `node pruebas/tapados.mjs` (o con un solo tamaño: `dist 1440x900`) |
| Que la gota del principio se vea siempre: otra visita, red lenta, sin película, saltarla y pedirla otra vez | `npm run build` y `node pruebas/intro.mjs` |
| Que cada gesto suene, que nada truene y que no se baje antes de tiempo | `npm run dev` y `node pruebas/sonido.mjs` |
| Grabar el video de la página | `node herramientas/video.mjs herramientas/guiones/pagina.mjs video.mp4 60` |
| Ponerle su sonido y su música | `node herramientas/video-sonido.mjs video.mp4 efectos.wav`, y en `herramientas/sonido`: `python rola.py musica.wav`, `python junta.py efectos.wav musica.wav mezcla.wav` |
| El servidor de verdad, desde la base | `pruebas/en-vivo-antes.sql`, `en-vivo.sql`, `en-vivo-dos.sql`, `en-vivo-despues.sql` y `en-vivo-acceso.sql`. Necesitan la extensión `http`, que se instala para eso y se quita al terminar |

Las de navegador piden `npm run dev` corriendo y Playwright. Corren mejor de una en una: con varias a la vez la máquina se atrasa y fallan por tiempo.
