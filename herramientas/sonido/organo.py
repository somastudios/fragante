"""Órgano · el instrumento de los perfumistas, hecho de sonido. Cada familia de olores tiene su timbre, y todos salen de algo
   que cabe en un tocador: vidrio, madera, agua, papel, aire. Reciben la nota (MIDI) y regresan mono, listos para ponerse en un lugar.

   La idea no es nuestra: Septimus Piesse, perfumista, publicó en 1862 una «gama de olores» donde lo pesado va grave y lo filoso
   va agudo, y armaba perfumes como acordes. """
from taller import *
import taller as W

def _aire(n, f, q, k): return barre(blanco(n), f, q, 'banda') * k
def frasco(m, fuerza=.7, dur=1.6, agua=1.):
    """Un frasquito con perfume adentro, tocado con la uña. El vidrio canta en modos dobles que se empujan entre sí; el perfume se
       mece y le mueve tantito el tono; el aire que le queda arriba sopla la misma nota una octava abajo; y una gotita brinca."""
    f = nota(m); n = int(dur * 1.35 * SR); t = np.arange(n) / SR; y = np.zeros(n); G = W.azar; mece = 2 * np.pi * (5.4 * t + .55 * np.sin(2.1 * t)) + G.uniform(0, tau)
    for k, (r, a, t60, cae) in enumerate(((1, 1, 1.35, 15), (2.32, .36, .62, -9), (4.25, .20 * fuerza + .05, .30, 12), (6.63, .13 * fuerza, .17, 0), (9.38, .09 * fuerza, .10, 0))):
        t6 = t60 * (523 / f) ** .42 * dur / 1.6; e = np.exp(-6.91 * t / t6) * np.minimum(1, t / (.0005 + .0006 * (k == 0)))
        for d, b in ((-1, .62), (1, .38)): y += a * b * e * np.sin(tau * np.cumsum(f * r * 2 ** ((d * 2.6 + agua * cae * np.sin(mece + k) * np.exp(-t / .42)) / 1200)) / SR + G.uniform(0, .6))
    h = int(.20 * SR); th = np.arange(h) / SR; so = barre(blanco(h), np.full(h, f * .5), 9) * 1. + barre(blanco(h), np.full(h, f), 14) * .7; so *= np.clip(th / .008, 0, 1) * np.exp(-th / .055)
    u = suma((0, contacto(.0009, 2600, 12000), 1.), (0, tope(modos([1830, 3120, 4700], [1, .7, .5], [.020, .014, .009], .05, .0002)), .55)) # la uña
    return suma((0, y), (0, tope(so), .16 * agua), (0, u, .10 + .12 * fuerza), (.031, bloop(f * 2.02, f * 2.13, .05, .9), .13 * agua), (.066, bloop(f * 3.0, f * 3.2, .032, .9), .05 * agua))
def armonica(m, dur=3.2, sube=.35, baja=1.1, fuerza=.7, ola=1.1):
    """La armónica de vidrio: un dedo mojado que da vueltas en la orilla de una copa."""
    f = nota(m); n = int((dur + baja) * SR); t = np.arange(n) / SR; y = np.zeros(n)
    e = np.clip(t / sube, 0, 1) ** 1.6 * np.where(t > dur, np.exp(-(t - dur) * 5.2 / baja), 1); v = W.azar.uniform(.85, 1.2) * ola; fas = W.azar.uniform(0, tau)
    onda = 1 + .13 * np.sin(tau * v * t + fas) + .05 * np.sin(tau * v * 2.03 * t + 1.1); tem = pasa(blanco(n), a=5, orden=2); tem /= tem.std() + 1e-9
    base = f * 2 ** ((-9 * np.exp(-t / (sube * .55)) + .9 * tem) / 1200)
    for k, a, de in ((1, 1, 0), (1.0016, .55, 1), (2, .085, 2), (2.0021, .05, 0), (3, .034, 1), (4.01, .012, 2), (2.32, .010, 1)):
        y += a * np.sin(tau * np.cumsum(base * k) / SR + de) * (1 + (onda - 1) * (1 + .4 * k))
    roce = barre(blanco(n), np.full(n, f * 2.0), 5) * .05 + pasa(blanco(n), 1800, 7000) * .010; roce *= (.35 + .65 * np.clip(np.sin(tau * v * t + fas), 0, 1)) * (1 + 2.2 * np.exp(-t / .16))
    return (y * .62 + roce * fuerza) * e
def soplada(m, dur=.6, fuerza=.8, sube=.018, baja=.12, sucio=1.7):
    """Soplarle a la boca de una botella: el bajo. Se ensucia tantito para que una bocina de celular también lo oiga."""
    f = nota(m); n = int((dur + baja) * SR); t = np.arange(n) / SR; e = np.clip(t / sube, 0, 1) ** .8 * np.where(t > dur, np.exp(-(t - dur) * 6.9 / baja), 1); b = f * 2 ** ((26 * np.exp(-t / .016) - 5 * np.exp(-t / .09)) / 1200)
    p = tau * np.cumsum(b) / SR; x = np.sin(p) + .16 * np.sin(2 * p + .4) + .10 * np.sin(3 * p + .2); x = calido(x * (.86 + .14 * np.exp(-t / .12)), sucio)
    s = barre(blanco(n), b * 2.0, 3) * .5 + barre(blanco(n), b * 5.1, 2.2) * .35; return (x * .8 + s * (.05 + .22 * np.exp(-t / .03)) * fuerza) * e

# ── las doce familias ──
def vainilla(m): # un tarro de miel tocado con fieltro: redondo, sin filo, con un temblor lento
    f = nota(m); x = modos(f * np.array([1, 2.0, 3.01, 6.2]), [1, .22, .05, .05], [1.7, .75, .35, .09], 2.2, .0026, .0014); t = T(2.2)[:len(x)]
    return suma((0, x * (1 + .16 * np.sin(tau * 4.6 * t - 1.2) * np.clip(t * 3, 0, 1))), (0, armonica(m, .7, .10, .9, .4), .16), (0, modos([180, 420], [1, .5], [.05, .03], .1, .003), .10))
def limon(m): # dos esquirlas de vidrio finito, casi juntas
    f = nota(m); u = lambda k: modos(f * np.array([1, 2.76, 5.4, 8.9]) * k, [1, .42, .24, .12], [.62, .26, .12, .06], .9, .00016, .0016)
    return suma((0, u(1), .85), (.052, u(1.0008), .5), (0, contacto(.0007, 5000, 16000), .10), (.004, tronidos(.09, 900, 5000, 15000, .0004) * np.exp(-T(.09) * 34), .05))
def lavanda(m): # una cuerda de arpa jalada con la yema
    f = nota(m); k = np.arange(1, 22); a = np.abs(np.sin(k * pi * .21)) / k ** 1.05 * np.exp(-k * f / 5200); t = 2.1 / (1 + .42 * (k - 1)) * (330 / f) ** .3
    return suma((0, modos(f * k * np.sqrt(1 + .00009 * k ** 2), a, t, 2.0, .0005, .0004)), (0, modos([196, 392, 640], [1, .6, .3], [.09, .06, .03], .16, .002), .10), (0, contacto(.0016, 900, 5200), .05), (.004, frasco(m + 12, .2, .7), .10))
def madera(m): # el nudillo en una cajita de cedro: hueca, seca, con su aire adentro
    f = nota(m); x = modos(f * np.array([1, 2.76, 3.93, 5.2, 9.1]), [1, .34, .30, .16, .10], np.array([.46, .15, .12, .07, .04]) * (131 / f) ** .3, .8, .0007, .0012); h = int(.16 * SR); t = np.arange(h) / SR
    a = barre(blanco(h), np.full(h, f), 10) * np.clip(t / .010, 0, 1) * np.exp(-t / .045); v = tronidos(.05, 2600 * np.exp(-T(.05) * 90), 700, 5200, .0013, .7)
    return suma((0, x), (0, tope(a), .22), (0, tope(modos([236, 517, 893, 1490, 2380], [1, .85, .6, .4, .22], [.040, .030, .022, .014, .009], .08, .0008, .003)), .42), (0, contacto(.0012, 900, 6500), .10), (0, tope(v), .07))
def rosa_(m): # vidrio frotado, con vibrato de voz
    f = nota(m); x = armonica(m, 1.15, .16, .8, .5, 2.6); n = len(x); t = np.arange(n) / SR; y = np.sin(tau * np.cumsum(f * 2 ** (13 * np.sin(tau * 5.1 * t) * np.clip(t - .15, 0, .5) * 2 / 1200)) / SR) * np.clip(t / .2, 0, 1) * np.where(t > 1.15, np.exp(-(t - 1.15) * 6), 1)
    return x * .7 + y * .38 + frasco(m, .35, 1.2)[:n] * .35 if len(frasco(m, .1, 1.2)) >= n else suma((0, x, .7), (0, y, .38), (0, frasco(m, .35, 1.2), .35))
def manzana(m): # una gota afinada: cae, canta y rebota
    f = nota(m); return suma((0, contacto(.0010, 1800, 10000), .07), (.012, bloop(f * .975, f * 1.012, .34, .6), .9), (.012, modos([f], [1], [.7], 1., .001), .42), (.115, bloop(f * 1.92, f * 2.06, .13, .8), .30), (.19, bloop(f * 2.9, f * 3.05, .08, .8), .12))
def coco(m): # un coquito hueco
    f = nota(m); x = modos(f * np.array([1, 1.53, 2.74, 4.1]), [1, .40, .22, .12], [.24, .13, .06, .03], .5, .0009, .002); return suma((0, x), (0, x, .001), (.085, x, .34), (0, contacto(.0012, 900, 5200), .10))
def canela(m): # especia molida: un rasguito de semillas y una lengüeta seca
    f = nota(m); n = int(.34 * SR); t = np.arange(n) / SR; s = tronidos(.34, 5200 * np.exp(-((t - .05) / .045) ** 2) + 2600 * np.exp(-((t - .17) / .05) ** 2), 3200, 13000, .0007)
    return suma((0, tope(s), .30), (.045, modos(f * np.array([1, 2.0, 5.95, 9.4]), [1, .5, .30, .15], [.55, .30, .10, .05], .8, .0005, .0009), .9))
def menta(m): # aire frío y una campanita que llega tarde
    f = nota(m); n = int(1.6 * SR); t = np.arange(n) / SR; a = barre(blanco(n), curva(n, (0, 7800), (.5, 4200), (1.6, 3000), forma='exp'), 1.3) * np.clip(t / .05, 0, 1) * np.exp(-t * 5.2)
    return suma((0, tope(a), .15), (.035, modos(f * np.array([1, 2.0, 2.76, 5.4, 8.1]), [.9, .32, .30, .14, .07], [1.5, .7, .6, .24, .12], 1.7, .0004, .0024), .8))
def mar(m): # una ola chiquita y abajo un vidrio grande
    f = nota(m); n = int(2.0 * SR); t = np.arange(n) / SR; o = barre(blanco(n), curva(n, (0, 420), (.45, 2600), (1.2, 900), (2, 300), forma='exp'), .55) * (np.sin(pi * np.clip(t / 1.75, 0, 1) ** .62) ** 2)
    k = 60; t0 = .35 + W.azar.exponential(.32, k); b = burbujas(2.0, t0[t0 < 1.7], np.exp(W.azar.normal(np.log(.0009), .45, int((t0 < 1.7).sum()))), W.azar.random(int((t0 < 1.7).sum())) ** 2.2 * np.exp(-t0[t0 < 1.7]), .1)
    return suma((0, tope(o), .62), (.35, tope(b)[int(.35 * SR):], .20), (.02, armonica(m, .9, .24, .9, .5, .9), .46), (0, frasco(m, .5, 1.3), .55))
def caramelo(m): # la capa que truena y lo que se estira
    f = nota(m); n = int(1.3 * SR); t = np.arange(n) / SR; b = f * 2 ** ((-70 * np.exp(-t / .07) - 10 * np.clip(t - .5, 0, 1)) / 1200); x = np.sin(tau * np.cumsum(b) / SR + .8 * np.sin(tau * np.cumsum(b) / SR * 2) * np.exp(-t * 6)) * np.exp(-t * 4.4) * np.minimum(1, t / .006)
    return suma((0, tope(tronidos(.06, 1500, 2600, 12000, .0008) * np.exp(-T(.06) * 40)), .20), (.012, x, .85), (.012, modos(f * np.array([1, 3.0]), [.5, .12], [.9, .2], 1.2, .0014), .5))
def cuero(m): # a los tambores se les dice «los cueros»: una palma en un cuero flojo
    f = nota(m); n = int(1.1 * SR); t = np.arange(n) / SR; y = np.zeros(n); b = 1 + .055 * np.exp(-t / .022)
    for r, a, t6 in ((1, 1, .62), (1.51, .42, .26), (1.99, .34, .20), (2.44, .20, .13), (2.89, .14, .10), (3.48, .09, .07)): y += a * np.sin(tau * np.cumsum(f * r * b) / SR + r) * np.exp(-6.91 * t / t6) * np.minimum(1, t / .0016)
    k = int(.06 * SR); p = pasa(blanco(k), 300, 2600) * np.exp(-np.arange(k) / SR / .009); r = tronidos(.16, 420 * np.exp(-T(.16) * 18), 900, 4200, .0022, .8); return suma((0, calido(y * .8, 1.3)), (0, tope(p), .30), (0, tope(modos([92, 184], [1, .4], [.09, .05], .16, .003)), .28), (.012, tope(r), .06))
FAMILIAS = dict(vainilla=vainilla, limon=limon, lavanda=lavanda, madera=madera, rosa=rosa_, manzana=manzana, coco=coco, canela=canela, menta=menta, mar=mar, caramelo=caramelo, cuero=cuero)
