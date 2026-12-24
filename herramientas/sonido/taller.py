"""Taller · las piezas con las que se hace cada sonido. No hay ninguna grabación ni un oscilador pelón: cada cosa suena por lo
   que es. El vidrio son sus modos, que se apagan más rápido entre más agudos; el agua son burbujas (Minnaert y van den Doel);
   el aire es turbulencia; el papel son miles de tronidos chiquitos; y todo pasa en un cuarto con repisa de madera. """
import numpy as np
from math import pi, tau
from numba import njit
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve

SR = 48000
azar = np.random.default_rng(1857)
def semilla(n): global azar; azar = np.random.default_rng(n)
def T(dur): return np.arange(int(dur * SR)) / SR
def db(x): return 10 ** (x / 20)
def nota(m): return 440. * 2 ** ((m - 69) / 12)

# ── ruido y filtros ──
def blanco(n): return azar.standard_normal(n).astype(np.float64)
def rosa(n):
    X = np.fft.rfft(blanco(n)); f = np.arange(len(X)); f[0] = 1; x = np.fft.irfft(X / np.sqrt(f), n); return x / (x.std() + 1e-12)
def pasa(x, de=None, a=None, orden=2, fase0=False):
    """Deja pasar de «de» a «a» Hz."""
    if de and a: s = butter(orden, [de, min(a, SR * .49)], 'band', fs=SR, output='sos')
    elif de: s = butter(orden, de, 'high', fs=SR, output='sos')
    else: s = butter(orden, min(a, SR * .49), 'low', fs=SR, output='sos')
    return (sosfiltfilt if fase0 else sosfilt)(s, x, axis=0)
@njit(cache=True, fastmath=True)
def _svf(x, f, q, modo, sr):
    y = np.empty_like(x); a = b = 0.
    for i in range(len(x)):
        g = np.tan(np.pi * min(f[i], sr * .47) / sr); k = 1. / q[i]; a1 = 1. / (1. + g * (g + k)); a2 = g * a1; a3 = g * a2
        v3 = x[i] - b; v1 = a1 * a + a2 * v3; v2 = b + a2 * a + a3 * v3; a = 2 * v1 - a; b = 2 * v2 - b
        y[i] = v2 if modo == 0 else (v1 * k if modo == 1 else x[i] - k * v1 - v2)
    return y
def barre(x, f, q=.8, modo='banda'):
    """Un filtro que se mueve. f y q pueden ser curvas."""
    n = len(x); f = np.broadcast_to(np.asarray(f, float), (n,)).copy(); q = np.broadcast_to(np.asarray(q, float), (n,)).copy()
    return _svf(np.ascontiguousarray(x, np.float64), f, q, {'bajo': 0, 'banda': 1, 'alto': 2}[modo], float(SR))
def curva(n, *puntos, forma='lin'):
    """Una curva que pasa por (segundo, valor). forma 'exp' la hace geométrica, como oye uno los tonos."""
    t = np.arange(n) / SR; x, y = np.array([p[0] for p in puntos], float), np.array([p[1] for p in puntos], float)
    return np.exp(np.interp(t, x, np.log(np.maximum(y, 1e-6)))) if forma == 'exp' else np.interp(t, x, y)
def orillas(x, entra=.002, sale=.01):
    n = len(x); a, b = min(n, int(entra * SR)), min(n, int(sale * SR)); x = x.copy()
    w = .5 - .5 * np.cos(np.linspace(0, pi, a)) if a else None; v = .5 + .5 * np.cos(np.linspace(0, pi, b)) if b else None
    if a: x[:a] = (x[:a].T * w).T
    if b: x[-b:] = (x[-b:].T * v).T
    return x
def suma(*partes, dur=None):
    """Junta (segundo, sonido[, volumen]). Acepta mono y estéreo."""
    est = any(p[1].ndim > 1 for p in partes); n = int(max(p[0] * SR + len(p[1]) for p in partes)) + 1
    if dur: n = int(dur * SR)
    y = np.zeros((n, 2) if est else n)
    for p in partes:
        i = int(p[0] * SR); s = p[1] * (p[2] if len(p) > 2 else 1.); s = np.stack([s, s], 1) if est and s.ndim == 1 else s
        a = max(0, -i); m = min(len(s) - a, n - max(0, i))
        if m > 0: y[max(0, i):max(0, i) + m] += s[a:a + m]
    return y
def tope(x, a=1.): return x * a / (np.abs(x).max() + 1e-12)
def calido(x, k=1.5): return np.tanh(x * k) / np.tanh(k)
def pan(x, p):
    """p de −1 a 1, sin que cambie el volumen."""
    a = (p + 1) * pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1) * 2 ** .5

# ── lo que vibra ──
@njit(cache=True, fastmath=True)
def _modos(y, f, a, d, fase, sr):
    n = len(y)
    for k in range(len(f)):
        w = 2 * np.pi * f[k] / sr; r = np.exp(-d[k] / sr); c = 2 * r * np.cos(w); y1 = a[k] * np.sin(fase[k] - w) / r; y2 = a[k] * np.sin(fase[k] - 2 * w) / (r * r)
        for i in range(n):
            y0 = c * y1 - r * r * y2; y[i] += y0; y2 = y1; y1 = y0
            if abs(y0) < 1e-9 and abs(y2) < 1e-9 and i > 480: break
def modos(f, a, t60, dur, golpe=.0004, doble=.0022, fase=0.):
    """Un cuerpo que vibra después de un golpe. golpe: cuánto dura el contacto; entre más largo (dedo, fieltro) menos agudos.
       Cada modo son dos casi iguales, porque nada es perfectamente redondo: por eso el vidrio «ondea» al apagarse."""
    f, a, t60 = (np.atleast_1d(np.asarray(v, float)) for v in (f, a, t60)); a, t60 = np.broadcast_to(a, f.shape), np.broadcast_to(t60, f.shape)
    s = 2 * f * golpe; c = np.abs(np.where(np.abs(s - 1) < 1e-3, pi / 4, np.cos(pi * f * golpe) / np.where(np.abs(s - 1) < 1e-3, 1, 1 - s * s)))
    r = azar.uniform(.4, 1, (2, len(f))); F = np.concatenate([f * (1 - doble * r[0]), f * (1 + doble * r[1])]); A = np.concatenate([a * c * .62, a * c * .38]); D = 6.91 / np.concatenate([t60, t60 * azar.uniform(.85, 1.15, len(f))])
    ok = F < SR * .46; y = np.zeros(int(dur * SR)); _modos(y, F[ok], A[ok], D[ok], np.full(ok.sum(), fase), float(SR)); return y
def contacto(dur=.0012, de=2500, a=14000, orden=1):
    """El tic de cuando dos cosas se tocan."""
    n = int(.012 * SR); x = blanco(n) * np.exp(-T(.012)[:n] * 6.91 / (dur * 2.2)); return tope(pasa(x, de, a, orden))

# ── líquido ──
@njit(cache=True, fastmath=True)
def _burbujas(y, t0, r, amp, xi, sr):
    for k in range(len(t0)):
        f0 = 3. / r[k]; d = .13 / r[k] + .0072 * r[k] ** -1.5; s = xi[k] * d; i0 = int(t0[k] * sr); n = int(6.0 / d * sr); fa = 0.
        for i in range(n):
            j = i0 + i
            if j >= len(y): break
            t = i / sr; fa += 2 * np.pi * f0 * (1 + s * t) / sr
            y[j] += amp[k] * np.sin(fa) * np.exp(-d * t) * min(1., i / 24.)
def burbujas(dur, t0, r, amp, xi=.1):
    """Cada una es una bolita de aire que canta en 3/r y sube de tono mientras se acerca a la superficie."""
    y = np.zeros(int(dur * SR)); t0, r, amp = (np.asarray(v, float) for v in (t0, r, amp)); _burbujas(y, t0, r, amp, np.broadcast_to(np.asarray(xi, float), t0.shape).copy(), float(SR)); return y
def bloop(f0, f1, dur, k=1.6):
    """Una burbuja grande y lenta, con el tono que uno le pida: de f0 a f1 mientras se apaga."""
    t = T(dur * 1.7); f = f0 * (f1 / f0) ** np.clip(t / dur, 0, 1.25) ** k; return np.sin(tau * np.cumsum(f) / SR) * np.exp(-t * 6.91 / dur / 1.15) * np.minimum(1, t / .0016)

# ── fricción y papel ──
def tronidos(dur, ritmo, de, a, larga=.0012, disp=1.1):
    """Miles de tronidos al azar: papel, arena, gotitas. ritmo puede ser una curva (por segundo)."""
    n = int(dur * SR); r = np.broadcast_to(np.asarray(ritmo, float), (n,)); x = (azar.random(n) < r / SR) * np.exp(azar.normal(0, disp, n)) * azar.choice([-1., 1.], n)
    k = np.exp(-T(larga * 6) * 6.91 / (larga * 3)) * azar.standard_normal(len(T(larga * 6))); return pasa(fftconvolve(x, k)[:n], de, a, 1)

# ── el lugar ──
def cuarto(rt=.42, mezcla_t=.018, brillo=6500, dur=None, espalda=1., ancho=1.):
    """Respuesta de un cuarto encalado: rebotes sueltos y luego la cola, que pierde agudos. Regresa estéreo."""
    dur = dur or rt * 1.25; n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros((n, 2))
    for lado in range(2):
        c = np.zeros(n)
        for de, a, k in ((90, 350, .85), (350, 1400, 1.), (1400, 4200, .82), (4200, 12000, .52)):
            c += pasa(blanco(n), de, a, 2) * np.exp(-6.91 * t / (rt * k)) * (1. if a < brillo * 1.4 else .5)
        c *= np.clip((t - mezcla_t * .4) / mezcla_t, 0, 1) ** 1.5; y[:, lado] = c
    m = y.mean(1, keepdims=True); y = m + (y - m) * ancho; y /= np.sqrt((y ** 2).sum() / 2)
    for _ in range(14): # los primeros rebotes: paredes, repisa, techo
        i = int(azar.uniform(.0028, .026) * SR); g = .5 * (.0028 * SR / i) ** .45 * azar.choice([-1, 1]); y[i, :] += g * np.array([azar.uniform(.4, 1), azar.uniform(.4, 1)]) * espalda
    return y
def en(x, ir, moja=.2, seco=1.):
    """Pone un sonido en un lugar."""
    x2 = np.stack([x, x], 1) if x.ndim == 1 else x; w = np.stack([fftconvolve(x2[:, i], ir[:, i]) for i in range(2)], 1); w[:len(x2)] += x2 * (seco / max(moja, 1e-9)); return w * moja
def mono(x): return x.mean(1) if x.ndim > 1 else x
def corta(x, piso=-62):
    """Quita el silencio del final."""
    a = np.abs(mono(x)); v = np.maximum.accumulate(a[::-1])[::-1]; k = np.nonzero(v > a.max() * db(piso))[0]; return orillas(x[:k[-1] + 1], 0, min(.03, len(x) / SR * .2)) if len(k) else x
