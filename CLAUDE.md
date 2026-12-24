# Fragante

Decants de perfume original en Ciudad Guzmán. Este repositorio tiene la página pública, el panel del negocio, la base de datos y las funciones del servidor.

**Antes de tocar algo lee `PROGRESO.md`** (cómo está todo y cómo se prueba) y `DECISIONES.md` (por qué está así). El concepto ya está aprobado: **la pantalla es el frasco**. Se pule, no se cambia.

## Reglas

- El repositorio es público: nada de nombres de personas del negocio, claves, ni mensajes privados. Habla un equipo: «te escribimos».
- El precio lo calcula la base. La regla de promociones vive en dos lados que tienen que coincidir: `compartido/cuentas.js` y `pedir()`. `pruebas/cuentas.mjs` lo revisa.
- Todo cambio de la base es una migración nueva con su prueba. Las que ya están instaladas no se editan.
- La clave de Mercado Pago vive cifrada en Supabase y nunca regresa a una pantalla.
- La página no lleva librerías. Antes de usarse pesa menos de 400 KB (hoy 398) y así se queda: si algo entra, algo sale. `pruebas/peso.mjs` lo revisa.
- Todo corre a 60 cuadros. `pruebas/ritmo.mjs` debe pasar antes de subir un cambio que se mueva.
- Nada inventado: lo que sea de ejemplo lo dice en pantalla.
- Textos, nombres y comentarios en español.
- **Lo que llega a `main` se publica solo** en `somastudios.github.io/fragante/` y habla con la base de verdad (`.github/workflows/publicar.yml`). Se trabaja en una rama y a `main` se sube cuando lo piden. Las rutas siempre son relativas: la página vive en una carpeta.

## Dónde está cada cosa

| Carpeta | Qué hay |
|---|---|
| `pagina/` | La página pública. `app.js` arranca, `viaje.js` es la portada y el recorrido por el atomizador, `gotas.js` el catálogo, `cuarto.js` cada perfume por dentro (servirse, oler, guardar), `traemos.js` la votación, `cajita.js` y `pedido.js` la compra |
| `motor/` | El perfume, las películas y la nube: WebGL2 sin librerías. No sabe nada de la tienda |
| `panel/` | El panel del negocio, en React. Una pantalla por archivo en `pantallas/` |
| `compartido/` | Lo que usan los dos: cuentas, color, el pintor de gotas, lo que entiende una venta dicha con palabras, bancos, la dirección de la base |
| `supabase/` | Migraciones, catálogo de arranque y funciones del servidor |
| `simulador/` | La base completa corriendo en el navegador, para practicar sin internet ni cuentas |
| `herramientas/` | Laboratorio SQL, catálogo, iconos, películas y los programas de Blender |
| `pruebas/` | Todas las pruebas. La tabla de cómo correrlas está en `PROGRESO.md` |
| `docs/` | `base.md`, `motor.md` y `perfumes.md` |

## Verla

```
npm install
npm run dev
```

`http://127.0.0.1:5173/?simulado` y `http://127.0.0.1:5173/panel/?simulado`. Sin `?simulado` habla con la base de verdad.
