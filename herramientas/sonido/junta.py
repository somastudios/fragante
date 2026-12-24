"""Junta · la mezcla del video: lo que sonó en la página encima, la música abajo, y se hace a un lado cuando algo importante suena.

   python junta.py efectos.wav musica.wav salida.wav [cuánto bajan los efectos, en dB]

   Queda a −14 LUFS, que es a lo que suben Instagram y WhatsApp, con el pico en −1 dB. """
import sys
from taller import *
from scipy.io import wavfile
from scipy.signal import lfilter, resample_poly
def lee(f): sr, x = wavfile.read(f); return x.astype(float) / 32768
def K(y): return lfilter([1, -2, 1], [1, -1.99004745, .99007225], lfilter([1.53512486, -2.69169619, 1.19839281], [1, -1.69065929, .73248077], y, axis=0), axis=0)
def lufs(y): # con la compuerta de la norma: los silencios no cuentan
    z = K(y) ** 2; n = int(.4 * SR); h = int(.1 * SR); e = np.array([z[i:i + n].mean(0).sum() for i in range(0, len(z) - n, h)]); l = -.691 + 10 * np.log10(e + 1e-12); a = e[l > -70]; g = -.691 + 10 * np.log10(a.mean()) - 10; b = e[(l > -70) & (l > g)]; return -.691 + 10 * np.log10(b.mean())
def sobre(x, sube, baja): # qué tan fuerte va, con subida y bajada distintas
    y = np.abs(x).max(1) if x.ndim > 1 else np.abs(x); p = int(SR / 1000); m = y[:len(y) // p * p].reshape(-1, p).max(1); o = np.zeros_like(m); v = 0; a, b = np.exp(-1 / sube), np.exp(-1 / baja)
    for i, q in enumerate(m): v = q + (v - q) * (a if q > v else b); o[i] = v
    return np.interp(np.arange(len(y)) / p, np.arange(len(o)) + .5, o)
def limita(y, techo=.89, mira=.0025, baja=70):
    fino = np.abs(resample_poly(y, 4, 1, axis=0)).max(1); p = fino[:len(y) * 4].reshape(-1, 4).max(1); n = int(mira * SR); from scipy.ndimage import maximum_filter1d
    g = np.minimum(1, techo / (maximum_filter1d(p, 2 * n + 1) + 1e-9)); v = 1.; o = np.empty_like(g); a = np.exp(-1 / (baja / 1000 * SR))
    for i, q in enumerate(g): v = q if q < v else q + (v - q) * a; o[i] = v
    k = np.hanning(n + 2)[1:-1]; o = np.convolve(np.pad(o, (n, n), mode='edge'), k / k.sum(), 'same')[n:-n]; return y * np.minimum(o, g)[:, None]
def aprieta(y, umbral=-20, razon=2.2, sube=14, baja=160): e = 20 * np.log10(sobre(y, sube, baja) + 1e-9); return y * db(np.minimum(0, (umbral - e) * (1 - 1 / razon)))[:, None]
def camino(n, puntos): # el volumen a lo largo de la rola, en dB. Los segundos se cuentan como si la gota tronara en 1.333
    t = np.arange(n) / SR - 4 / 3; return db(np.interp(t, [p[0] for p in puntos], [p[1] for p in puntos]))[:, None]
if __name__ == '__main__':
    e, m = lee(sys.argv[1]), lee(sys.argv[2]); n = min(len(e), len(m)); e, m = e[:n], m[:n]; q = float(sys.argv[4]) if len(sys.argv) > 4 else 0.
    # antes del disparo va más bajito: el golpe se siente por lo que había antes, no por lo que truena
    m = m * db(-18.5 - lufs(m)) * camino(n, ((0, -3), (17, -3), (18, -2.5), (20, -5), (23.4, -2.5), (23.99, -2.5), (24, 0), (42.4, 0), (43, -1.5), (48.3, -1.5)))
    e = e * db(-25.5 - lufs(e) + q) * camino(n, ((0, -1), (4.4, -1), (4.6, -3), (6.3, -3), (6.4, 0), (8.4, 0), (8.5, -1), (17, -1), (17.2, 0), (23.40, 0), (23.46, -11), (23.985, -11), (24, 1.5), (26, 0)))
    s = sobre(np.stack([pasa(e[:, k], 180) for k in (0, 1)], 1), 4, 170); hueco = db(-np.clip((20 * np.log10(s + 1e-9) + 31) * .42, 0, 6)) # la música se hace a un lado, hasta 6 dB
    y = aprieta(m * hueco[:, None] + e, -17, 1.7); y = y - pasa(y.mean(1), a=30, orden=2)[:, None]; g = -14 - lufs(y)
    for _ in range(3): z = limita(calido(y * db(g) * .5, .6) * 2); g += -14 - lufs(z)
    z[-int(.6 * SR):] *= np.linspace(1, 0, int(.6 * SR))[:, None] ** 1.5; print('LUFS %.1f · pico %.1f dB · la música bajó hasta %.1f dB' % (lufs(z), 20 * np.log10(np.abs(z).max()), 20 * np.log10(hueco.min()))); wavfile.write(sys.argv[3], SR, (np.clip(z, -1, 1) * 32767).astype(np.int16))
