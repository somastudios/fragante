/* Las funciones del servidor, de punta a punta: el mismo código que corre en Supabase, contra la base completa
   en memoria y un Mercado Pago de mentiras que contesta como el de verdad.
     node pruebas/funciones.mjs */
import assert from 'node:assert/strict'
import { createHmac, webcrypto } from 'node:crypto'
import { abreLab } from '../herramientas/lab.mjs'
import { mundo } from '../supabase/functions/_comun/base.ts'
import { atiende as cobrar } from '../supabase/functions/cobrar/atiende.ts'
import { atiende as aviso } from '../supabase/functions/aviso-mercadopago/atiende.ts'
import { atiende as simula } from '../supabase/functions/simulador-pago/atiende.ts'
import { atiende as cobros } from '../supabase/functions/cobros/atiende.ts'
import { atiende as comprobante } from '../supabase/functions/comprobante/atiende.ts'
import { atiende as equipo } from '../supabase/functions/equipo/atiende.ts'
import { atiende as avisar } from '../supabase/functions/avisar/atiende.ts'
import { cifra, de64, b64, nuevasLlaves, permiso } from '../supabase/functions/_comun/push.ts'
import { traduce } from '../supabase/functions/_comun/mercadopago.ts'

const db = await abreLab()
const DUENO = '11111111-1111-1111-1111-111111111111'
await db.exec(`
  insert into auth.users (id, email) values ('${DUENO}', 'dueno@ejemplo.mx');
  insert into public.equipo (id, nombre) values ('${DUENO}', 'Equipo');
  insert into public.perfumes (id, nombre, casa) values ('elixir', 'Le Male Elixir', 'JPG'), ('roma', 'Born in Roma', 'Valentino');
  insert into public.precios values ('elixir', 5, 15000), ('elixir', 10, 27000), ('roma', 5, 14000);
  insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos) values ('elixir', 125, 10, 250000), ('roma', 100, 80, 200000);
  update public.cobros set encendida = true;`)

// ── La base, como la ve PostgREST ──────────────────────────────────────────────────────────────
let cola = Promise.resolve()
async function rpc(nombre, datos, papel) {
  const va = async () => {
    const claves = Object.keys(datos)
    await db.exec('begin')
    try {
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(papel)])
      await db.exec(`set local role ${papel.role}`)
      const tipos = (await db.query(`select p.proretset, p.proargnames, p.proargtypes::regtype[]::text[] as t from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [nombre])).rows[0]
      const args = claves.map((k, i) => { const t = tipos.t[tipos.proargnames.indexOf(k)]; return `${k} => $${i + 1}::${t}` }).join(', ')
      const valores = claves.map((k) => { const t = tipos.t[tipos.proargnames.indexOf(k)]; return datos[k] === null ? null : t === 'jsonb' ? JSON.stringify(datos[k]) : datos[k] })
      const r = await db.query(tipos.proretset ? `select * from public.${nombre}(${args})` : `select public.${nombre}(${args}) as v`, valores)
      await db.exec('commit')
      return tipos.proretset ? r.rows : r.rows[0].v
    } catch (e) { await db.exec('rollback'); throw e } finally { await db.exec('reset role') }
  }
  const p = cola.then(va, va)
  cola = p.catch(() => {})
  return p
}
const SESIONES = { dueno: { role: 'authenticated', sub: DUENO }, vecino: { role: 'authenticated', sub: '22222222-2222-2222-2222-222222222222' } }

// ── La red de mentiras: PostgREST, Storage, Auth, el servicio de avisos y Mercado Pago ──────────
const mp = { ordenes: new Map(), pedidos: [], llaves: new Map(), clave: 'APP_USR-1234567890123456-de-verdad', pais: 'MLM', caido: false }
const red = { subidos: new Set(), usuarios: new Map(), empujados: [], claves: [] }
const j = (x, estado = 200) => new Response(JSON.stringify(x), { status: estado })
mundo.url = 'https://prueba.supabase.co'
mundo.secreta = 'sb_secret_prueba'
mundo.publica = 'sb_publishable_prueba'
mundo.pide = async (u, o = {}) => {
  const url = new URL(u)
  const h = new Headers(o.headers)
  if (url.host === 'prueba.supabase.co' && url.pathname.startsWith('/rest/v1/rpc/')) {
    const sesion = h.get('authorization')?.replace('Bearer ', '')
    const papel = sesion ? SESIONES[sesion] || { role: 'anon' } : h.get('apikey') === mundo.secreta ? { role: 'service_role' } : { role: 'anon' }
    try { return j(await rpc(url.pathname.split('/').pop(), JSON.parse(o.body || '{}'), papel)) } catch (e) { return j({ code: e.code, message: e.message }, e.code === '42501' ? 403 : 400) }
  }
  if (url.pathname.startsWith('/storage/v1/object/upload/sign/')) return h.get('apikey') === mundo.secreta ? j({ url: url.pathname.replace('/storage/v1', '') + '?token=t' }) : j({}, 403)
  if (o.method === 'DELETE' && url.pathname === '/storage/v1/object/comprobantes') { if (h.get('apikey') !== mundo.secreta) return j({}, 403); for (const r of JSON.parse(o.body).prefixes) red.subidos.delete(r); return j([]) }
  if (url.pathname.startsWith('/storage/v1/object/info/')) return red.subidos.has(url.pathname.split('/comprobantes/')[1]) ? j({}) : j({}, 404)
  if (url.pathname.startsWith('/auth/v1/admin/users/')) {
    if (h.get('apikey') !== mundo.secreta) return j({}, 403)
    if (o.method === 'PUT' && JSON.parse(o.body).password === '12345678') return j({ error_code: 'weak_password' }, 422)
    red.claves.push([url.pathname.split('/').pop(), o.method, o.body && JSON.parse(o.body)])
    return j({})
  }
  if (url.pathname === '/auth/v1/admin/users') {
    const b = JSON.parse(o.body)
    if (red.usuarios.has(b.email)) return j({ error_code: 'email_exists' }, 422)
    const id = webcrypto.randomUUID()
    red.usuarios.set(b.email, id)
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id, b.email])
    return j({ id })
  }
  if (url.host === 'fcm.googleapis.com') { red.empujados.push({ u, h, cuerpo: new Uint8Array(o.body) }); return new Response('', { status: url.pathname.includes('muerto') ? 410 : 201 }) }
  if (url.host === 'api.mercadopago.com') {
    mp.pedidos.push({ ruta: url.pathname, metodo: o.method, cuerpo: o.body && JSON.parse(o.body), llave: h.get('x-idempotency-key') })
    if (mp.caido) throw new Error('sin red')
    if (h.get('authorization') !== `Bearer ${mp.clave}`) return j({ message: 'invalid access token' }, 401)
    if (url.pathname === '/users/me') return j({ id: 1, nickname: 'FRAGANTE_PRUEBA', site_id: mp.pais, tags: [] })
    const [, , , id, que] = url.pathname.split('/')
    const llave = h.get('x-idempotency-key')
    if (llave && mp.llaves.has(llave)) return j(mp.llaves.get(llave), 201)
    if (!id) {
      const b = JSON.parse(o.body)
      const x = { id: 'ORD' + String(mp.ordenes.size + 1).padStart(3, '0') + 'ABCDEFXYZ', status: 'created', external_reference: b.external_reference, total_amount: b.total_amount, total_paid_amount: '0.00', currency: 'MXN', transactions: { payments: [] }, checkout_url: 'https://www.mercadopago.com.mx/checkout/x' }
      mp.ordenes.set(x.id, x)
      if (llave) mp.llaves.set(llave, x)
      return j(x, 201)
    }
    const x = mp.ordenes.get(id)
    if (!x) return j({ message: 'not found' }, 404)
    if (que === 'cancel') x.status = 'canceled'
    if (que === 'refund') {
      const b = JSON.parse(o.body)
      const cuanto = b.transactions ? b.transactions[0].amount : x.total_amount
      x.transactions.refunds = [...(x.transactions.refunds || []), { id: 'REF', amount: cuanto, status: 'processed' }]
      if (!b.transactions) x.status = 'refunded'
      if (llave) mp.llaves.set(llave, x)
    }
    return j(x)
  }
  throw new Error('nadie contesta en ' + u)
}
const paga = (id) => { const x = mp.ordenes.get(id); x.status = 'processed'; x.total_paid_amount = x.total_amount; x.transactions.payments = [{ id: 'PAY1', status: 'processed', amount: x.total_amount, paid_amount: x.total_amount }] }
const FIRMA = 'firma-secreta-de-los-avisos-1234'
function avisoDe(id, { firma = FIRMA, tipo = 'order', vivo = true, minusculas = true } = {}) {
  const ts = '1766500000'
  const pedido = 'req-1'
  const v1 = createHmac('sha256', firma).update(`id:${minusculas ? id.toLowerCase() : id};request-id:${pedido};ts:${ts};`).digest('hex')
  return new Request(`https://prueba.supabase.co/functions/v1/aviso-mercadopago?data.id=${id}&type=${tipo}`, { method: 'POST', headers: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': pedido }, body: JSON.stringify({ type: tipo, live_mode: vivo, data: { id } }) })
}
const manda = async (f, datos, sesion) => { const r = await f(new Request('https://x/', { method: 'POST', headers: sesion ? { authorization: 'Bearer ' + sesion } : {}, body: JSON.stringify(datos) })); return { estado: r.status, ...(await r.json()) } }
const llave = (n) => `60000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const pide = (n, cosas, pago = 'mercadopago', tel = 3410000000 + n) => rpc('pedir', { p_llave: llave(n), p_nombre: 'Persona ' + n, p_telefono: String(tel), p_partidas: cosas, p_extra: { pago } }, { role: 'anon' })
const estado = async (n) => (await db.query(`select estado, alerta, (select coalesce(sum(centavos), 0)::int from public.pagos g where g.pedido_id = p.id) as pagado from public.pedidos p where llave = $1`, [llave(n)])).rows[0]
const VUELTA = 'https://fragante.example/'

let bien = 0
let mal = 0
async function prueba(titulo, f) {
  try { await f(); bien++; if (process.argv.includes('--todas')) console.log('✓', titulo) } catch (e) { mal++; console.log('✗', titulo, '\n  ', e.message.split('\n').slice(0, 12).join('\n   ')) }
}

console.error = () => {}
await prueba('sin clave se cobra con el simulador, y la liga lleva a la página de práctica', async () => {
  await pide(1, [{ id: 'elixir', ml: 5 }])
  const r = await manda(cobrar, { llave: llave(1), regreso: VUELTA })
  assert.match(r.liga, /^https:\/\/fragante\.example\/\?pedido=.*&simula=[0-9a-f-]{36}&cuanto=15000$/)
  const u = new URL(r.liga)
  assert.equal((await manda(simula, { intento: u.searchParams.get('simula'), cuanto: 15000, que: 'pending' })).hecho, 'en espera')
  assert.equal((await manda(simula, { intento: u.searchParams.get('simula'), cuanto: 15000, que: 'approved' })).hecho, 'pagado')
  assert.equal((await manda(simula, { intento: u.searchParams.get('simula'), cuanto: 15000, que: 'approved' })).hecho, 'repetido')
  assert.deepEqual(await estado(1), { estado: 'apartado', alerta: null, pagado: 15000 })
})
await prueba('en el simulador, decir que se pagó menos no cuenta', async () => {
  await pide(2, [{ id: 'roma', ml: 5 }])
  const u = new URL((await manda(cobrar, { llave: llave(2), regreso: VUELTA })).liga)
  assert.match((await manda(simula, { intento: u.searchParams.get('simula'), cuanto: 100, que: 'approved' })).hecho, /no cuadra/)
  assert.equal((await estado(2)).pagado, 0)
})
await prueba('no se regresa a cualquier dirección', async () => {
  assert.equal((await manda(cobrar, { llave: llave(2), regreso: 'javascript:alert(1)' })).estado, 400)
  assert.equal((await manda(cobrar, { llave: llave(2), regreso: 'http://otro.sitio/' })).estado, 400)
})
await prueba('nadie que no sea el dueño toca la clave', async () => {
  assert.equal((await manda(cobros, { que: 'guardar', clave: mp.clave })).estado, 401)
  assert.equal((await manda(cobros, { que: 'guardar', clave: mp.clave }, 'vecino')).estado, 401)
  assert.equal((await manda(cobros, { que: 'devolver', pago: 1, centavos: 100 }, 'vecino')).estado, 401)
})
await prueba('una clave que no jala no se guarda', async () => {
  assert.equal((await manda(cobros, { que: 'guardar', clave: 'hola' }, 'dueno')).codigo, 'PT422')
  assert.match((await manda(cobros, { que: 'guardar', clave: 'APP_USR-99999999999999999999-mala' }, 'dueno')).error, /no reconoció la clave/)
  assert.equal(await rpc('lee_clave', { p_nombre: 'mp_clave' }, { role: 'service_role' }), null)
})
await prueba('la buena se prueba con un cobro que se cancela, y se guarda', async () => {
  const r = await manda(cobros, { que: 'guardar', clave: mp.clave }, 'dueno')
  assert.equal(r.dice, 'Tu clave jala y es de la cuenta FRAGANTE_PRUEBA.')
  assert.equal([...mp.ordenes.values()][0].status, 'canceled')
  assert.equal((await manda(cobros, { que: 'firma', firma: FIRMA }, 'dueno')).estado, 200)
  const c = await rpc('panel_cobros', {}, SESIONES.dueno)
  assert.equal(c.formas.mercadopago.datos.final, 'rdad')
  assert.ok(!JSON.stringify(c).includes(mp.clave) && !JSON.stringify(c).includes(FIRMA))
  await rpc('modo_cobro', { p_real: true }, SESIONES.dueno)
})
let orden
await prueba('con la clave puesta, el cobro va a Mercado Pago con el monto de la base', async () => {
  await pide(3, [{ id: 'elixir', ml: 5 }])
  const r = await manda(cobrar, { llave: llave(3), regreso: VUELTA })
  assert.equal(r.liga, 'https://www.mercadopago.com.mx/checkout/x')
  const p = mp.pedidos.filter((x) => x.ruta === '/v1/orders' && x.metodo === 'POST').at(-1)
  assert.equal(p.cuerpo.total_amount, '150.00')
  assert.equal(p.cuerpo.type, 'online')
  assert.equal(p.cuerpo.config.online.callback_url, 'https://prueba.supabase.co/functions/v1/aviso-mercadopago')
  assert.ok(p.llave)
  orden = [...mp.ordenes.keys()].at(-1)
  const antes = mp.ordenes.size
  await manda(cobrar, { llave: llave(3), regreso: VUELTA })
  assert.equal(mp.ordenes.size, antes, 'pedir la liga dos veces no abre dos cobros')
})
await prueba('un aviso sin firma, con otra firma o cambiado no entra', async () => {
  paga(orden)
  assert.equal((await aviso(new Request(`https://x/?data.id=${orden}&type=order`, { method: 'POST', body: '{}' }))).status, 401)
  assert.equal((await aviso(avisoDe(orden, { firma: 'otra' }))).status, 401)
  const bueno = avisoDe(orden)
  assert.equal((await aviso(new Request(bueno.url.replace(orden, 'ORD999ABCDEFXYZ'), { method: 'POST', headers: bueno.headers, body: '{}' }))).status, 401)
  assert.equal((await estado(3)).pagado, 0)
})
await prueba('el aviso bueno paga y aparta', async () => {
  const r = await aviso(avisoDe(orden))
  assert.equal(r.status, 200)
  assert.equal((await r.json()).hecho, 'pagado')
  assert.deepEqual(await estado(3), { estado: 'apartado', alerta: null, pagado: 15000 })
})
await prueba('si llega dos veces, o tres a la vez, el dinero se apunta una', async () => {
  const r = await Promise.all([1, 2, 3].map(async () => (await (await aviso(avisoDe(orden))).json()).hecho))
  assert.deepEqual(r, ['repetido', 'repetido', 'repetido'])
  assert.equal((await estado(3)).pagado, 15000)
})
await prueba('se acepta el id firmado en mayúsculas o en minúsculas', async () => assert.equal((await aviso(avisoDe(orden, { minusculas: false }))).status, 200))
await prueba('un aviso firmado de otro tema se contesta y no hace nada', async () => assert.equal((await (await aviso(avisoDe('123456789', { tipo: 'payment' }))).json()).hecho, 'nada'))
await prueba('lo que diga el aviso no importa: se le pregunta a Mercado Pago', async () => {
  await pide(4, [{ id: 'roma', ml: 5 }])
  await manda(cobrar, { llave: llave(4), regreso: VUELTA })
  const id = [...mp.ordenes.keys()].at(-1)
  assert.equal((await (await aviso(avisoDe(id))).json()).hecho, 'en espera', 'el aviso es de una orden que nadie ha pagado')
  assert.equal((await estado(4)).pagado, 0)
  mp.ordenes.get(id).status = 'processed'; mp.ordenes.get(id).total_paid_amount = '1.00'
  assert.match((await (await aviso(avisoDe(id))).json()).hecho, /menos dinero/)
  assert.equal((await estado(4)).pagado, 0)
})
await prueba('si Mercado Pago no contesta, se pide que reintenten', async () => {
  await pide(5, [{ id: 'roma', ml: 5 }])
  await manda(cobrar, { llave: llave(5), regreso: VUELTA })
  const id = [...mp.ordenes.keys()].at(-1)
  paga(id)
  mp.caido = true
  assert.equal((await aviso(avisoDe(id))).status, 500)
  mp.caido = false
  assert.equal((await (await aviso(avisoDe(id))).json()).hecho, 'pagado')
})
await prueba('si el aviso se perdió, el servidor pregunta por su cuenta', async () => {
  await pide(6, [{ id: 'roma', ml: 5 }])
  await manda(cobrar, { llave: llave(6), regreso: VUELTA })
  paga([...mp.ordenes.keys()].at(-1))
  await db.exec(`update public.intentos_cobro set creado_en = now() - interval '20 minutes'`)
  const secreto = await rpc('lee_clave', { p_nombre: 'funciones_firma' }, { role: 'service_role' })
  const rev = (s) => aviso(new Request('https://x/', { method: 'POST', headers: { 'x-fragante': s }, body: '{"revisa":true}' }))
  assert.equal((await rev('adivino')).status, 401)
  await rev(secreto)
  assert.equal((await estado(6)).pagado, 14000)
})
await prueba('devolver una parte y luego lo demás, sin repetir por un doble toque', async () => {
  const pago = (await db.query(`select g.id from public.pagos g join public.pedidos p on p.id = g.pedido_id where p.llave = $1`, [llave(6)])).rows[0].id
  assert.equal((await manda(cobros, { que: 'devolver', pago, centavos: 4000 }, 'dueno')).hecho, 'devuelto')
  assert.equal((await estado(6)).pagado, 10000)
  assert.equal((await manda(cobros, { que: 'devolver', pago, centavos: 20000 }, 'dueno')).codigo, 'PT422')
  await manda(cobros, { que: 'devolver', pago, centavos: 10000 }, 'dueno')
  assert.equal((await estado(6)).pagado, 0)
})
await prueba('devolver un pago del simulador', async () => {
  const pago = (await db.query(`select g.id from public.pagos g join public.pedidos p on p.id = g.pedido_id where p.llave = $1`, [llave(1)])).rows[0].id
  assert.equal((await manda(cobros, { que: 'devolver', pago, centavos: 5000 }, 'dueno')).hecho, 'devuelto')
  assert.equal((await estado(1)).pagado, 10000)
})
await prueba('una orden con meses sin intereses cuenta por lo que cuesta, y un contracargo se nota', async () => {
  assert.equal(traduce({ id: 'O', external_reference: 'x', status: 'processed', total_amount: '100.00', total_paid_amount: '118.40', transactions: { payments: [] } }).centavos, 10000)
  assert.equal(traduce({ id: 'O', external_reference: 'x', status: 'processed', total_amount: '100.00', transactions: { payments: [{ paid_amount: '100.00', refunded_amount: '30.00' }] } }).devuelto, 3000)
  assert.equal(traduce({ id: 'O', external_reference: 'x', status: 'processed', total_amount: '100.00', transactions: { payments: [], chargebacks: [{ id: 'C' }] } }).estado, 'charged_back')
})
await prueba('quitar la clave la borra de verdad', async () => {
  await manda(cobros, { que: 'quitar' }, 'dueno')
  assert.equal(await rpc('lee_clave', { p_nombre: 'mp_clave' }, { role: 'service_role' }), null)
  assert.equal((await rpc('panel_cobros', {}, SESIONES.dueno)).formas.mercadopago.real, false)
})

await prueba('el comprobante: liga firmada, y no cuenta hasta que de verdad subió', async () => {
  await rpc('guardar_cobro', { p_forma: 'transferencia', p_encendida: true, p_datos: { clabe: '032180000118359719', titular: 'Fragante' } }, SESIONES.dueno)
  await pide(8, [{ id: 'roma', ml: 5 }], 'transferencia')
  const r = await manda(comprobante, { llave: llave(8), tipo: 'image/jpeg', pesa: 90000 })
  assert.match(r.liga, /^https:\/\/prueba\.supabase\.co\/storage\/v1\/object\/upload\/sign\/comprobantes\/\d+\/[0-9a-f-]+\.jpg\?token=t$/)
  assert.equal((await manda(comprobante, { llave: llave(8), listo: r.id })).estado, 409)
  red.subidos.add(r.liga.split('/comprobantes/')[1].split('?')[0])
  assert.equal((await manda(comprobante, { llave: llave(8), listo: r.id })).estado, 'por_revisar')
  assert.equal((await manda(comprobante, { llave: llave(1), listo: r.id })).estado, 404)
  assert.equal((await manda(comprobante, { llave: llave(8), tipo: 'image/jpeg', pesa: 9e6 })).estado, 413)
})
await prueba('al año se borra un comprobante con todo y su archivo, y nada más lo puede pedir la base', async () => {
  assert.equal((await manda(comprobante, { limpia: true })).estado, 401)
  const ruta = [...red.subidos][0]
  await db.exec(`update public.comprobantes set creado_en = now() - interval '13 months' where ruta = '${ruta}'`)
  await db.exec(`select privado.guarda_secreto('funciones_url', 'https://prueba.supabase.co/functions/v1'); delete from net.llamadas; select privado.limpia()`)
  const [ll] = (await db.query(`select * from net.llamadas where url like '%/comprobante'`)).rows
  const r = await comprobante(new Request('https://x.co/f', { method: 'POST', headers: ll.headers, body: JSON.stringify(ll.body) }))
  assert.deepEqual(await r.json(), { quitados: 1 })
  assert.equal(red.subidos.has(ruta), false)
  assert.equal((await db.query('select count(*)::int n from public.comprobantes where ruta = $1', [ruta])).rows[0].n, 0)
})
await prueba('una invitación crea la cuenta una sola vez', async () => {
  const codigo = await rpc('invitar', { p_nombre: 'Nuevo', p_rol: 'ayudante' }, SESIONES.dueno)
  assert.deepEqual(await manda(equipo, { que: 'ver', codigo }), { estado: 200, nombre: 'Nuevo', rol: 'ayudante', renueva: false })
  assert.equal((await manda(equipo, { que: 'ver', codigo: 'AAAA-BBBB-CCCC' })).estado, 404)
  assert.equal((await manda(equipo, { que: 'entrar', codigo, correo: 'nuevo@ejemplo.mx', clave: 'corta' })).codigo, 'PT422')
  assert.equal((await manda(equipo, { que: 'entrar', codigo, correo: 'Nuevo@Ejemplo.mx', clave: 'una-larga-y-buena' })).listo, true)
  assert.equal((await manda(equipo, { que: 'entrar', codigo, correo: 'otro@ejemplo.mx', clave: 'una-larga-y-buena' })).estado, 404)
})

await prueba('la contraseña olvidada se cambia con una liga de un solo uso, y solo la de esa cuenta', async () => {
  const id = red.usuarios.get('nuevo@ejemplo.mx')
  const codigo = await rpc('renovar_acceso', { p_id: id }, SESIONES.dueno)
  assert.equal((await manda(equipo, { que: 'ver', codigo })).renueva, true)
  assert.equal((await manda(equipo, { que: 'entrar', codigo, clave: '12345678' })).error, 'Esa contraseña es muy fácil, escoge otra.')
  assert.equal((await manda(equipo, { que: 'ver', codigo })).estado, 200, 'la que no se pudo cambiar deja viva la liga')
  // aunque mande otro correo, la que cambia es la de la liga
  const r = await manda(equipo, { que: 'entrar', codigo, correo: 'dueno@ejemplo.mx', clave: 'otra-larga-y-buena' })
  assert.equal(r.correo, 'nuevo@ejemplo.mx')
  assert.deepEqual(red.claves.at(-1), [id, 'PUT', { password: 'otra-larga-y-buena' }])
  assert.equal((await manda(equipo, { que: 'entrar', codigo, clave: 'una-mas-larga-aun' })).estado, 404, 'no sirve dos veces')
})

await prueba('el cifrado de los avisos da exactamente lo del ejemplo de la norma (RFC 8291)', async () => {
  const c = await cifra('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg',
    { sal: 'DGv6ra1nlYgDCS1FRnbzlw', publica: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', privada: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' })
  assert.equal(b64(c), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
})
await prueba('el permiso VAPID se puede verificar con la llave pública', async () => {
  const k = await nuevasLlaves()
  const p = await permiso('https://fcm.googleapis.com/fcm/send/abc', k.publica, k.privada, 'https://prueba.supabase.co')
  const [, jwt] = p.match(/^vapid t=([^,]+), k=/)
  const [a, b, f] = jwt.split('.')
  assert.equal(JSON.parse(Buffer.from(de64(b))).aud, 'https://fcm.googleapis.com')
  const pub = await webcrypto.subtle.importKey('raw', de64(k.publica), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
  assert.ok(await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, de64(f), new TextEncoder().encode(`${a}.${b}`)))
})
await prueba('un pedido nuevo llega al celular del equipo, y un aparato muerto se da de baja', async () => {
  const { llave: publica } = await manda(equipo, { que: 'push' }, 'dueno')
  assert.equal((await manda(equipo, { que: 'push' }, 'dueno')).llave, publica, 'las llaves se hacen una vez')
  const cel = await nuevasLlaves()
  const auth = b64(webcrypto.getRandomValues(new Uint8Array(16)))
  for (const e of ['vivo', 'muerto']) await rpc('guardar_suscripcion', { p: { endpoint: 'https://fcm.googleapis.com/fcm/send/' + e, keys: { p256dh: cel.publica, auth } } }, SESIONES.dueno)
  await db.exec(`delete from privado.bandeja; delete from net.llamadas`)
  await pide(9, [{ id: 'roma', ml: 5 }, { id: 'roma', ml: 5 }], 'efectivo')
  const ll = (await db.query('select * from net.llamadas')).rows
  assert.equal(ll.length, 1, 'la base llamó a la función')
  assert.equal(ll[0].url, 'https://prueba.supabase.co/functions/v1/avisar')
  assert.equal((await avisar(new Request('https://x/', { method: 'POST', headers: { 'x-fragante': 'x'.repeat(64) }, body: '{}' }))).status, 401)
  const r = await (await avisar(new Request('https://x/', { method: 'POST', headers: ll[0].headers, body: '{}' }))).json()
  assert.deepEqual(r, { mandados: 1, bajas: 1 })
  assert.equal((await db.query('select count(*)::int n from public.suscripciones')).rows[0].n, 1)
  assert.equal((await db.query('select count(*)::int n from privado.bandeja where enviado_en is null')).rows[0].n, 0)
})
console.log(mal ? `✗ ${mal} de ${bien + mal} fallaron` : `${bien} de ${bien} pruebas de las funciones pasaron.`)
process.exit(mal ? 1 : 0)
