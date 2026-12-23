# Progreso

La memoria del proyecto. Si la sesión se corta, se sigue desde aquí.

## Lo que hay que saber antes de tocar algo

- **Repositorio público.** Nada de nombres de personas del negocio, claves ni mensajes privados.
- **Supabase:** solo el proyecto `fragante` (`crvygcszsejlijwprhbb`), solo con el conector «DemosSomaFraganteySkullCat». Los demás no se tocan.
- **Instalar o probar en Supabase:** `git push` y luego `node herramientas/prueba_remota.mjs instala|prueba <archivo>`. Imprime el SQL que la base usa para bajar el archivo del repositorio y revisar su huella.
- **El concepto está aprobado:** la pantalla es el frasco. Se pule, no se cambia.
- Rama: `claude/great-brahmagupta-ydx164`.

## Fases

### 1. Base
- [x] `0001_fragante.sql` instalada en Supabase, con sus 46 pruebas en local y en el Postgres de verdad
- [ ] Demo portada al proyecto nuevo

### 2. Fotos, catálogo y colores
- [x] 33 fotos recortadas, nítidas y limpias (`publico/frascos`)
- [x] Color del líquido medido en la foto donde se ve (`compartido/color.js`)
- [x] Precios reales de las 33 fichas y notas investigadas (`datos/perfumes.json`)
- [ ] Sembrar en Supabase

### 3. Material de arte (Blender)
- [ ] Intro de la gota
- [ ] Cajita que se cierra
- [ ] Ingredientes de la nariz
- [ ] Fondo de vidrio

### 4. Motor del líquido
- [ ] Fluido, gotas, vapor, quiebre
- [ ] Frasquito con atomizador
- [ ] Fotos dentro del perfume

### 5. Página
- [ ] Portada, qué es un decant, nariz, sírvete, repisa, cajita, pedido, completos, vaquita, final
- [ ] Regalo por liga, raspadito, imagen para historias

### 6. Base ampliada
- [ ] Catálogo, dinámicas, cobros, panel, avisos

### 7. Edge Functions
- [ ] cobrar, aviso de Mercado Pago, cobros, comprobante, equipo, avisar

### 8. Panel
- [ ] Hoy, pedidos, mostrador, frascos, catálogo, clientes, dinámicas, cobros, ganancia, ajustes

### 9. Pulir
- [ ] Rondas con tiras de cuadros en `pulido/`

### 10. Entrega
- [ ] `ENTREGA.md`, vista previa
