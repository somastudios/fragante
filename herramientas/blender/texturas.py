"""Texturas hechas a mano con números: el encalado de la pared, la luz que cruza el frasco y el adentro del perfume. Todas las
que se repiten dan la vuelta sin costura.

   python texturas.py <carpeta> [publico/mundo]   la segunda es para las que usa la página"""
import os, sys
import numpy as np
from PIL import Image

def ruido(g, alto, ancho, fy, fx, caida=1., giro=0.):
    """Nubes que se repiten sin costura, con fy y fx bultos por lado. giro las inclina, en grados."""
    F = np.fft.rfft2(g.standard_normal((alto, ancho))); y = np.fft.fftfreq(alto)[:, None] * alto; x = np.fft.rfftfreq(ancho)[None] * ancho
    a = np.radians(giro); u, v = x * np.cos(a) + y * np.sin(a), -x * np.sin(a) + y * np.cos(a)
    k = np.sqrt((v / fy) ** 2 + (u / fx) ** 2); r = np.fft.irfft2(F * np.exp(-k ** 2 * .5) * (k + .03) ** -caida, s=(alto, ancho)); return (r - r.mean()) / r.std()
def guarda(ruta, a, **k):
    a = np.clip(a, 0, 1); Image.fromarray((a * 255 + .5).astype('uint8')).save(ruta, **k)
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - .055)
def red(n, ancho, filo): return np.maximum(0, 1 - np.abs(n) * ancho) ** filo

def encalado(g, N=2048):
    """Brocha gorda: pasadas cortas en varias direcciones, unas encima de otras, granos de cal y una que otra ampolla."""
    h = ruido(g, N, N, 3, 3, .8) * .55
    for giro in (-28, 12, 58, 97):
        cerdas = ruido(g, N, N, 210, 9, .35, giro) * .5 + ruido(g, N, N, 90, 6, .5, giro) * .6; donde = np.clip(ruido(g, N, N, 5, 5, .4) * .9 + .1, 0, 1); h = h * (1 - donde * .35) + cerdas * donde * .34
        orilla = np.abs(ruido(g, N, N, 5, 5, .4)); h += np.maximum(0, 1 - orilla * 16) * .22 * donde
    h += np.maximum(0, ruido(g, N, N, 260, 260, .2) - 2.2) * .5 - np.maximum(0, ruido(g, N, N, 120, 120, .2) - 2.6) * .7 + ruido(g, N, N, 420, 420, .1) * .035
    return (h - h.min()) / (h.max() - h.min())

def vidriera(g, w=768, h=864):
    """La luz del sol después de cruzar el frasco: orilla oscura del vidrio grueso, perfume encendido y la red de brillos."""
    y, x = np.mgrid[0:h, 0:w]; u, v = x / w, y / h; d = np.minimum(np.minimum(u, 1 - u) * w, np.minimum(v, 1 - v) * h) / w
    n = ruido(g, h, w, 5, 5, .6); m = ruido(g, h, w, 9, 9, .5); r = red(n + .4 * m, 2.1, 3.) + .6 * red(m, 2.4, 3.)
    base = np.stack([np.full_like(u, 1.), .30 + .30 * (1 - v) + .05 * n, .10 + .16 * (1 - v)], -1); luz = base + r[..., None] * np.array([.9, .85, .62])
    vidrio = np.clip((d - .012) / .03, 0, 1) * (1 - .75 * np.exp(-((d - .075) / .010) ** 2)); fondo = np.clip((1 - v) * h / w / .10, 0, 1) ** .7
    luz *= (.10 + .90 * vidrio * (.25 + .75 * fondo))[..., None]; aire = v < .16; luz[aire] = (np.array([.95, .88, .80]) * (.30 + .55 * vidrio)[..., None])[aire]
    linea = np.exp(-((v - .165 - .006 * np.sin(u * 5)) / .006) ** 2); return luz * (1 - .7 * linea)[..., None]

def adentro(g, N=1024):
    """R: la luz que baja en rayos y se pierde en lo hondo. G: la red de brillos que hace el agua. B: polvo y burbujas fuera de foco."""
    y = np.linspace(0, 1, N)[:, None]; rayos = ruido(g, N, N, 1.2, 9, .7, -9); rayos = np.clip(rayos * .16 + .5, 0, 1)
    R = np.clip((1 - y) ** .8 * .62 + rayos * (1 - y) ** 1.1 * .42 + ruido(g, N, N, 2, 2, .8) * .03, 0, 1)
    n, m = ruido(g, N, N, 3.4, 3.4, .5), ruido(g, N, N, 5.5, 5.5, .5); G = red(n + .35 * m, 1.25, 2.4) * .8 + red(m, 1.5, 2.6) * .32; F = np.fft.rfft2(G); y_, x_ = np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N)[None]; G = np.clip(np.fft.irfft2(F * np.exp(-2 * (np.pi * 2.6) ** 2 * (x_ ** 2 + y_ ** 2)), s=(N, N)), 0, 1)
    B = np.zeros((N, N)); yy, xx = np.mgrid[0:N, 0:N]
    for _ in range(90):
        r = g.choice([3, 4, 6, 9, 14, 20], p=[.3, .25, .2, .12, .08, .05]); a, b = g.integers(0, N, 2); dx = (xx - a + N / 2) % N - N / 2; dy = (yy - b + N / 2) % N - N / 2; q = np.hypot(dx, dy) / r; B += np.clip((1.05 - q) * 5, 0, 1) * (.35 + .65 * np.clip(q, 0, 1) ** 4) * g.uniform(.15, .8) * (4 / r) ** .6
    return np.stack([R, G, np.clip(B, 0, 1)], -1)

if __name__ == '__main__':
    sale = sys.argv[1]; os.makedirs(sale, exist_ok=True); g = np.random.default_rng(8)
    h = encalado(g); Image.fromarray((h * 65535).astype('uint16')).save(f'{sale}/encalado.png'); guarda(f'{sale}/vidriera.png', srgb(vidriera(g)))
    if len(sys.argv) > 2:
        w = sys.argv[2]; os.makedirs(w, exist_ok=True); guarda(f'{w}/adentro.webp', adentro(g), quality=78, method=6)
    print({f: os.path.getsize(os.path.join(sale, f)) // 1024 for f in os.listdir(sale)})
