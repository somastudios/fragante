/* Arranca el simulador en otro hilo y le pasa los recados. Donde no dejan abrir uno, corre aquí mismo. */
let puente = null
export function abre() {
  return (puente ||= (async () => {
    const METODOS = ['rpc', 'funcion', 'sube', 'archivo', 'reinicia']
    try {
      const w = new Worker(new URL('./base.js', import.meta.url), { type: 'module' })
      const espera = new Map()
      let n = 0
      const api = Object.fromEntries(METODOS.map((m) => [m, (...args) => new Promise((bien, mal) => { const id = ++n; espera.set(id, { bien, mal }); w.postMessage({ id, metodo: m, args }) })]))
      w.onmessage = ({ data: d }) => { const p = espera.get(d.id); espera.delete(d.id); d.error ? p.mal(Object.assign(new Error(d.error), { codigo: d.codigo })) : p.bien(d.v) }
      // si el hilo no pudo ni arrancar, se sabe aquí
      await Promise.race([api.archivo('nada'), new Promise((_, mal) => (w.onerror = (e) => mal(new Error(e.message || 'sin hilo'))))])
      return api
    } catch (e) {
      console.warn('El simulador corre en el hilo de la página.', e?.message)
      return (await import('./base.js')).abre()
    }
  })())
}
