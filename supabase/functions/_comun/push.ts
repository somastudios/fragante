/* Avisos al celular (Web Push) con lo que ya trae la plataforma: el mensaje viaja cifrado para ese aparato
   (RFC 8291, aes128gcm) y firmado por nosotros (VAPID, RFC 8292). El servicio del navegador no lo puede leer. */
const enc = new TextEncoder()
export const b64 = (b: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const de64 = (t: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const junta = (...p: Uint8Array[]): Uint8Array<ArrayBuffer> => { const r = new Uint8Array(p.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length } return r }
const CURVA = { name: 'ECDH', namedCurve: 'P-256' }
const jwk = (publica: Uint8Array, d?: string) => ({ kty: 'EC', crv: 'P-256', x: b64(publica.slice(1, 33)), y: b64(publica.slice(33, 65)), ...(d ? { d } : {}) })

export async function nuevasLlaves(): Promise<{ publica: string; privada: string }> {
  const k = await crypto.subtle.generateKey(CURVA, true, ['deriveBits']) as CryptoKeyPair
  return { publica: b64(await crypto.subtle.exportKey('raw', k.publicKey)), privada: (await crypto.subtle.exportKey('jwk', k.privateKey)).d! }
}
async function deriva(sal: Uint8Array<ArrayBuffer>, llave: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, n: number) {
  const k = await crypto.subtle.importKey('raw', llave, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, k, n * 8))
}
/** El mensaje cifrado, listo para el cuerpo del envío. fijo: solo para comprobarlo contra el ejemplo de la norma. */
export async function cifra(texto: string, p256dh: string, auth: string, fijo?: { sal: string; publica: string; privada: string }): Promise<Uint8Array<ArrayBuffer>> {
  const suya = de64(p256dh)
  const mia = fijo || await nuevasLlaves()
  const publica = de64(mia.publica)
  const sal = fijo ? de64(fijo.sal) : crypto.getRandomValues(new Uint8Array(16))
  const priv = await crypto.subtle.importKey('jwk', jwk(publica, mia.privada), CURVA, false, ['deriveBits'])
  const pub = await crypto.subtle.importKey('raw', suya, CURVA, false, [])
  const secreto = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256))
  const ikm = await deriva(de64(auth), secreto, junta(enc.encode('WebPush: info\0'), suya, publica), 32)
  const cek = await deriva(sal, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await deriva(sal, ikm, enc.encode('Content-Encoding: nonce\0'), 12)
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, junta(enc.encode(texto), new Uint8Array([2]))))
  return junta(sal, new Uint8Array([0, 0, 16, 0, 65]), publica, c)
}
/** Quién manda: un permiso firmado que dura doce horas y solo sirve para ese servicio. */
export async function permiso(destino: string, publica: string, privada: string, contacto: string): Promise<string> {
  const parte = (o: unknown) => b64(enc.encode(JSON.stringify(o)))
  const t = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud: new URL(destino).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: contacto })}`
  const k = await crypto.subtle.importKey('jwk', jwk(de64(publica), privada), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(t)))}, k=${publica}`
}
