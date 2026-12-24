/* Lo que hace que la página y el panel abran sin internet, y que un pedido llegue al celular.
   Lo que trae su huella en el nombre no cambia nunca: se guarda y ya. Las fotos y letras se enseñan de lo
   guardado y se renuevan atrás. La página, las gotas y las películas se piden primero a la red, y si no hay salen de lo
   guardado. A la base no se le guarda nada. */
const CAJON = 'fragante-2'
const FIJO = /\/assets\/|\/fuentes\//
const RENUEVA = /\/(frascos|aromas|cajita|intro|marca|texturas|sonido)\//
const RESPALDO = /\/(gotas|mundo|viaje)\//

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const c of await caches.keys()) if (c !== CAJON) await caches.delete(c)
  await self.clients.claim()
})()))

// la copia se saca antes de soltar la original: una respuesta que ya se está leyendo no se puede copiar
const guarda = (e, pide, r) => { if (r.status === 200) { const copia = r.clone(); e.waitUntil(caches.open(CAJON).then((c) => c.put(pide, copia)).catch(() => {})) } return r }
self.addEventListener('fetch', (e) => {
  const { request: r } = e
  const u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return
  if (r.mode === 'navigate') {
    const limpia = new Request(u.origin + u.pathname) // lo que trae la liga no hace otra página
    const va = fetch(r).then((x) => guarda(e, limpia, x))
    const corta = new Promise((_, mal) => setTimeout(mal, 4500, new Error('lento')))
    e.waitUntil(va.catch(() => {}))
    return e.respondWith(Promise.race([va, corta]).catch(async () => (await caches.match(limpia)) || va))
  }
  if (FIJO.test(u.pathname)) return e.respondWith(caches.match(r).then((x) => x || fetch(r).then((y) => guarda(e, r, y))))
  if (RESPALDO.test(u.pathname)) return e.respondWith(fetch(r).then((y) => guarda(e, r, y)).catch(async () => (await caches.match(r)) || Response.error()))
  if (RENUEVA.test(u.pathname)) return e.respondWith(caches.match(r).then((x) => { const va = fetch(r).then((y) => guarda(e, r, y)); if (x) { e.waitUntil(va.catch(() => {})); return x } return va }))
})

// ── Avisos del panel ──────────────────────────────────────────────────────────────────────────
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data.json() } catch {}
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: 'window' })
    if ('setAppBadge' in navigator) navigator.setAppBadge().catch(() => {})
    await self.registration.showNotification(d.titulo || 'Fragante', {
      body: d.dice || 'Hay algo nuevo en tu panel.', icon: 'marca/panel-192.webp', badge: 'marca/aviso.png', tag: d.id ? `aviso-${d.id}` : undefined, data: { liga: d.liga || '' }, vibrate: [60, 80, 60],
      silent: abiertas.some((c) => c.focused && c.url.includes('/panel/')),
    })
  })())
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const u = new URL('panel/' + (e.notification.data?.liga || ''), self.registration.scope).href
  e.waitUntil((async () => {
    const c = (await self.clients.matchAll({ type: 'window' })).find((x) => x.url.includes('/panel/'))
    if (c) { await c.navigate(u).catch(() => {}); return c.focus() }
    return self.clients.openWindow(u)
  })())
})
