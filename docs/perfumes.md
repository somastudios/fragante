# Perfumes, fotos y color

## Agregar uno

Desde el panel: **Más, Catálogo, Agregar.** La foto se recorta en el teléfono, el color se propone solo y se ajusta viéndolo en el líquido. Se guarda y ya está en la página.

La mejor foto es del frasco solo, de frente, contra una pared lisa y con el perfume a contraluz.

## De dónde sale el color

1. Se mide el líquido en la foto y se compara con la pared de atrás, así se descuenta la luz del cuarto.
2. De ese color salen tres tonos: claro arriba, el suyo a la mitad y hondo abajo (`compartido/color.js`).
3. Si el frasco es opaco se usa un ámbar neutro y queda «por confirmar» hasta que alguien del negocio lo confirme.

`datos/fotos.csv` dice qué se ve en cada foto que mandó el negocio y para qué se usó. `datos/perfumes.json` trae las notas, de dónde salieron y las dudas. `herramientas/semilla.mjs` escribe con eso el catálogo de arranque, y `herramientas/vitrina.mjs` la copia que la página trae puesta para abrir completa aunque no haya red.
