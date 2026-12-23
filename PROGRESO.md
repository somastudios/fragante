# Progreso

La memoria del proyecto. Si la sesión se corta, se sigue desde aquí.

## Lo que hay que saber antes de tocar algo

- **Repositorio público.** Nada de nombres de personas del negocio, claves ni mensajes privados.
- **Supabase:** solo el proyecto `fragante` (`crvygcszsejlijwprhbb`), solo con el conector «DemosSomaFraganteySkullCat». Los demás no se tocan.
- **Cambiar la base:** siempre una migración nueva (la siguiente es la `0012`), con su prueba. `git push` y luego `node herramientas/prueba_remota.mjs ensaya|instala <archivo>`: imprime el SQL con el que la base baja el archivo del repositorio y revisa su huella.
- **Cambiar una función del servidor:** `git push` y volver a desplegarla con un `index.ts` que importe la suya de este repositorio en ese commit, `verify_jwt` apagado. También sirve `supabase functions deploy`.
- **El concepto está aprobado:** la pantalla es el frasco. Se pule, no se cambia.
- **Verla:** `npm install`, `npm run dev` y abrir `/?simulado` y `/panel/?simulado`: la base completa corre en el navegador con datos de ejemplo.

## Fases

- [x] **1. Base.** Migraciones 0001 a 0011 instaladas en Supabase. 229 pruebas en local; las 213 de 0001 a 0006 se corrieron también en el Postgres del proyecto.
- [x] **2. Fotos, catálogo y colores.** 33 fotos recortadas, color del líquido medido, precios reales de las 33 fichas, sembrado en Supabase.
- [x] **3. Material de arte.** Intro de la gota, cajita con moño y 12 ingredientes hechos en Blender.
- [x] **4. Motor del líquido.** Fluido, oleaje, gotas, vaho, vidrio quebrado, frasquito y fotos dentro del perfume, en WebGL2 sin librerías.
- [x] **5. Página.** Portada, recorrido del decant, nariz, sírvete, repisa, cajita, pedido, pago, seguimiento, raspadito, regalo, vaquita, completos, historia para Instagram.
- [x] **6. Dinámicas, cobros, panel y avisos** en la base.
- [x] **7. Siete funciones del servidor** desplegadas y probadas en vivo (`pruebas/en-vivo.sql`, 37 de 37, y `en-vivo-acceso.sql`, 13 de 13).
- [x] **8. Panel** en `/panel`, instalable.
- [x] **9. Pulir.** Cuatro rondas en `pulido/`. Siete de ocho criterios en 9; ligereza se queda en 8 hasta verla en un teléfono de verdad.
- [x] **10. Entrega.** `ENTREGA.md` y vista previa.

## Lo que sigue

Está en `ENTREGA.md`, con quién hace cada paso. Lo primero es probarla en teléfonos de verdad.

## Pruebas

| Qué | Cómo se corre |
|---|---|
| Base, dinámicas, cobros y panel | `npm run pruebas` |
| Funciones del servidor | `node --disable-warning=ExperimentalWarning pruebas/funciones.mjs` |
| Nadie sin permiso lee nada | `node pruebas/permisos.mjs` |
| Servirse, pedir, pagar y verlo en el panel | `npm run dev` y `node pruebas/punta.mjs pagar` (también `whatsapp` y `panel`) |
| Los finales en tira | `node pruebas/tira-finales.mjs` |
| Peso y rapidez | `npm run build`, `node pruebas/peso.mjs` y `node pruebas/ritmo.mjs` |
| Que conteste al dedo en menos de 100 ms | `node pruebas/respuesta.mjs` |
| La unión de la intro, cuadro por cuadro | `node pruebas/union.mjs celular` (también `computadora`) |
| Viudas, encimados y lo que se sale, en diez anchos | `node pruebas/letra.mjs pagina` (también `panel`) |
| Teclado, movimiento reducido, sin WebGL, Instagram | `node pruebas/acceso.mjs teclado` (también `calma`, `sin-webgl`, `instagram`) |
| La página y el panel contra el servidor de verdad, en un navegador | `pruebas/en-vivo-antes.sql`, `node pruebas/navegador-real.mjs entra` (también `cobros`, `compra`, `transfiere`, `catalogo` y `copia`) y `pruebas/en-vivo-despues.sql`, que borra todo. Nada más antes de que haya pedidos de verdad: si encuentra uno, se detiene |
| El servidor de verdad, desde la base | `pruebas/en-vivo-antes.sql`, `en-vivo.sql`, `en-vivo-dos.sql`, `en-vivo-despues.sql` y `en-vivo-acceso.sql`. Necesitan la extensión `http`, que se instala para eso y se quita al terminar |

Las de navegador piden `npm run dev` corriendo y Playwright. Corren mejor de una en una: con varias a la vez la máquina se atrasa y fallan por tiempo.
