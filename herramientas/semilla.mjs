/* Escribe supabase/semilla.sql: los 33 perfumes con su precio de verdad, su color y su foto. Los niveles
   entran sin confirmar y los costos en cero, porque eso nada más lo sabe el negocio.
     node herramientas/semilla.mjs */
import { writeFileSync } from 'node:fs'
import { enOrden } from './vitrina.mjs'
import { tonos } from '../compartido/color.js'

const t = (x) => (x === null || x === undefined ? 'null' : `'${String(x).replace(/'/g, "''")}'`)
const arr = (l) => (l.length ? `array[${l.map(t).join(', ')}]` : `'{}'`)
const p = enOrden()
const sql = `-- Fragante · el catálogo de arranque. Lo escribe herramientas/semilla.mjs con datos/perfumes.json.
-- Se puede correr dos veces: lo que ya existe se queda como lo tenga el negocio.
insert into public.perfumes (id, nombre, casa, concentracion, para, momento, familias, piramide, muestra, color, color_origen, vivo, foto, orden) values
${p.map((x, i) => `  (${[t(x.id), t(x.nombre), t(x.casa), t(x.concentracion || ''), t(x.para), t(x.momento), arr(x.familias), t(JSON.stringify(x.notas)), t(x.muestra), arr(tonos(x.muestra)), t(x.color_origen), t(x.vivo), t(JSON.stringify({ ...x.foto, local: x.id })), i + 1].join(', ')})`).join(',\n')}
on conflict (id) do nothing;
insert into public.precios (perfume_id, ml, centavos) values
  ${p.flatMap((x) => Object.entries(x.precios).map(([ml, c]) => `(${t(x.id)}, ${ml}, ${c * 100})`)).join(', ')}
on conflict do nothing;
insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos, nivel_confirmado)
select x.id, x.cap, x.quedan, 0, false from (values
  ${p.map((x) => `(${t(x.id)}, ${x.frasco_ml}, ${x.quedan_ml})`).join(', ')}
) as x (id, cap, quedan) where not exists (select 1 from public.frascos f where f.perfume_id = x.id);
`
writeFileSync(new URL('../supabase/semilla.sql', import.meta.url), sql)
console.log('semilla.sql:', p.length, 'perfumes,', (sql.length / 1024).toFixed(1), 'KB')
