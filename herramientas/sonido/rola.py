"""Rola · la música del video: un dembow tocado con frascos de perfume. No hay sintetizadores ni muestras.

   python rola.py musica.wav            la música sola, 48 kHz estéreo

   El bombo es un frasco pesado que se asienta en la repisa; la tarola, la tapa y un rocío; los platillos, rocíos cortitos; el que
   marca, un frasco que se agita; el bajo, soplarle a la boca de una botella; el colchón, copas frotadas; y la melodía, el frasquito.
   El gancho son tres notas, Re La Mi, en tres-tres-dos: fra-GAN-te. Va con la cuenta de herramientas/guiones/pagina.mjs. """
import sys
from paleta import *
from paleta import _golpe
import organo as O, taller as W
from scipy.io import wavfile

PULSO = 60 / 90; D16 = PULSO / 4; LARGO = 49.75
def en(c, t=1): return 8 / 3 + ((c - 1) * 4 + t - 1 - (2 if c > 9 else 0)) * PULSO
def paso(c, s): return en(c) + s * D16

class Pista:
    def __init__(s): s.y = np.zeros((int(LARGO * SR) + SR * 4, 2))
    def pon(s, t, x, vol=0., lado=0.):
        x = np.asarray(x, float); x = pan(x, lado) if x.ndim == 1 else x; i = int(round(t * SR))
        if i < 0: x = x[-i:]; i = 0
        n = min(len(x), len(s.y) - i); s.y[i:i + n] += x[:n] * db(vol)

# ── los instrumentos ──
def bombo(v=1.):
    n = int(.42 * SR); t = np.arange(n) / SR; f = 49 + 86 * np.exp(-t / .021) + 40 * np.exp(-t / .006); y = np.sin(tau * np.cumsum(f) / SR) * np.exp(-t / .115) * np.minimum(1, t / .0012)
    g = suma((0, y), (0, tope(modos([168, 292, 446, 730], [1, .7, .45, .25], [.07, .05, .032, .02], .2, .0011, .004)), .42), (0, contacto(.0016, 700, 5200), .16), (.004, vidrio(2300, .10, .5, 0, semi=6), .07)); return calido(g * 1.25, 1.6) * v
def tarola(cual=0, v=1.):
    a = _golpe(330 if cual else 262, .5, .15, .034, .85, .0010, .0009, 5200, .6); n = int(.20 * SR); t = np.arange(n) / SR; x = blanco(n)
    r = (barre(x, curva(n, (0, 7600), (.12, 4200), forma='exp'), .7) + barre(x, 2100, 1.1) * .7) * np.exp(-t / (.050 if cual else .036)) * (1 - np.exp(-t / .0016)); return suma((0, tope(a), .9), (.001, tope(r), .55 if cual else .40), (0, vidrio(3900, .06, .6, 0, semi=9), .12)) * v
def platillo(v=1., largo=.022): n = int((largo * 5 + .01) * SR); t = np.arange(n) / SR; return pasa(blanco(n), 7200, 16000) * np.exp(-t / largo) * (1 - np.exp(-t / .0011)) * v * .5
def agita(v=1.): # un frasco a la mitad que se agita: el perfume pega de un lado
    n = int(.12 * SR); t = np.arange(n) / SR; e = np.sin(pi * np.clip(t / .11, 0, 1) ** .7) ** 2; k = 40; b = burbujas(.12, W.azar.normal(.045, .016, k).clip(.001, .1), np.exp(W.azar.normal(np.log(.0011), .35, k)), W.azar.random(k) ** 1.6, .1)[:n]; return (tope(pasa(blanco(n), 3200, 9500) * e) * .30 + tope(b) * .34) * v
def bajo(m, dur, v=1.): # tres botellas: la grande, la mediana y una chica, para que también se oiga en un celular
    x = O.soplada(m, dur, .8, .012, .09, 2.4); y = O.soplada(m + 12, dur, 1., .012, .08, 2.0); z = O.soplada(m + 24, dur, 1.2, .014, .08, 1.6); return suma((0, x, .80), (0, y, .46), (0, z, .17)) * v
def frasquito(m, v=1., dur=1.5): return suma((0, tope(O.frasco(m, .75, dur))), (0, tope(O.frasco(m + 12, .5, dur * .7)), .16), (.012, tope(O.frasco(m - 12, .4, dur * .8)), .20)) * v
def copas(l, dur, sube=.5, baja=1.2):
    n = int((dur + baja) * SR); y = np.zeros((n, 2))
    for i, m in enumerate(l): x = O.armonica(m, dur, sube, baja, 1.5, .9 + .35 * i); x = calido(x * 1.2, 1.15) + .10 * pasa(x, nota(m) * 1.8, 9000); y[:len(x)] += pan(x * (.9 if m < 60 else .7), (i / max(1, len(l) - 1) - .5) * 1.1)[:n]
    return y / max(1, len(l)) ** .5
def alreves(x): return x[::-1]
def sube(dur, de=240, a=3400): # servir es la subida perfecta: el tubo se llena y el tono trepa solo
    n = int(dur * SR); u = np.arange(n) / n; f = de * (a / de) ** (u ** 1.5); x = blanco(n) + rosa(n) * .5; y = barre(x, f, 11) + barre(x, f * 3, 9) * .45 + barre(x, f * .5, 6) * .4; k = W.azar.poisson(700 * dur); t0 = np.sort(W.azar.random(k) ** .6 * dur); b = burbujas(dur + .2, t0, .003 / (f[np.minimum((t0 * SR).astype(int), n - 1)] / 1000) * W.azar.uniform(.6, 1.2, k), W.azar.random(k) ** 2, .08)[:n]
    return (tope(y) * .7 + tope(b) * .4) * u ** 1.7

# ── lo que se toca ──
COPAS = {'Dm9': [53, 57, 60, 64], 'Am11': [52, 55, 60, 62], 'F9': [52, 57, 60, 67], 'G13': [53, 57, 60, 64], 'C9': [52, 55, 59, 62], 'G6': [50, 55, 59, 64], 'D5': [50, 57, 64, 69]}
CAMINO = {10: ('Dm9', 38), 11: ('Am11', 33), 12: ('F9', 41), 13: ('G13', 43), 14: ('Dm9', 38), 15: ('C9', 36), 16: ('F9', 41), 17: ('G6', 43)}
PREGUNTA, CONTESTA = ((0, 74, 1.), (3, 81, 1.05), (6, 76, .95), (12, 79, .55)), ((0, 76, .95), (3, 81, 1.), (6, 74, .95), (10, 76, .5), (12, 72, .6), (14, 74, .5))

def toca():
    W.semilla(1862); P = {k: Pista() for k in ('golpes', 'aire', 'bajo', 'copas', 'frasquito', 'efectos', 'voz')}; g, a, b, c, f, x, voz = P.values(); BOM = []
    def pega(t, v=1.): g.pon(t, bombo(v), 0); BOM.append((t, v))
    def dembow(k, fuerza=1., platos=1., tar=1., corte=16):
        for s, v in ((0, 1.), (4, .55), (8, .95), (12, .55)):
            if s < corte and fuerza: pega(paso(k, s), v * fuerza)
        for s, q, v in ((3, 0, .62), (6, 1, 1.), (11, 0, .62), (14, 1, 1.)):
            if s < corte and tar: g.pon(paso(k, s) + .004, tarola(q, v * tar), -.5, .12 if q else -.18)
        if platos:
            for s in range(16):
                if s < corte: a.pon(paso(k, s) + .006, platillo((.9 if s % 4 == 2 else .34 + .16 * (s % 2 == 0)) * platos * W.azar.uniform(.85, 1.1), .045 if s % 8 == 6 else .019), -5.5, .35)
            for s in (2, 5, 10, 13):
                if s < corte: a.pon(paso(k, s), agita(platos), -7, -.4)
    def linea(k, r, corte=16, v=1.):
        for s, d, o, q in ((0, 2.7, 0, 1.), (6, 1.7, 0, .85), (8, 2.6, 0, .95), (14, 1.6, 12 if r == 38 else 7, .7)):
            if s < corte: b.pon(paso(k, s), bajo(r + o, d * D16, q * v), -7.5)
    def gancho(k, celda, oct=0, v=1., corte=16):
        for s, m, q in celda:
            if s < corte: f.pon(paso(k, s), frasquito(m + oct, q * v), -2.5, (m - 77) / 16)
    # antes del golpe, un compás: el rocío dice el nombre mientras se lee en la gota, el corazón cuenta, se rompe el hilo y cae
    b0 = en(1) - 4 / 3; W.semilla(1862 + 7); x.pon(.09, en_cuarto(tope(firma(.44, .30)), .7, .20), 0)
    for t, v in ((0, .55), (PULSO, .34), (2 * PULSO, .62)): g.pon(t, pasa(bombo(v), a=900), -3)
    q = int(1.30 * SR); x.pon(b0, alreves(tope(copas([50, 57, 64], .5, .05, .85)[:, 0]))[-q:] * np.linspace(.12, 1, q) ** 1.3, -8); x.pon(b0 + .02, en_cuarto(vaho(.30, 470), .9, .35), -15); x.pon(b0 + .29, en_cuarto(gota(980, .07, 1.3, .0, 10), .9, .35), -7)
    n = int(.86 * SR); u = np.arange(n) / n; x.pon(b0 + .47, (barre(rosa(n), 3400 * (300 / 3400) ** (u ** .8), 3.2) + barre(blanco(n), 6800 * (900 / 6800) ** u, 1.2) * .16) * u ** 1.8 * np.clip((1 - u) / .03, 0, 1), -4)
    # 1 · el golpe
    pega(en(1), 1.25); x.pon(en(1), tope(modos([36.7, 73.4, 110], [1, .8, .3], [2.4, 1.6, .9], 2.6, .004)), -9); c.pon(en(1) + .05, copas([50, 57, 64, 69], 2.3, .5, 1.4), -7)
    for s in (4, 6, 8, 10, 12, 14): x.pon(paso(1, s), gota(nota(86) if s % 4 else nota(81), .06, 1.06, 0, 3), -14 + s * .35, .5 if s % 4 else -.5)
    # 2 y 3 · se sirve: el pulso apenas se asoma, para que se oiga el chorro
    for k in (2, 3):
        pega(paso(k, 0), .8)
        if k == 2: pega(paso(k, 8), .6)
        for s in ((3, 6, 11, 14) if k == 2 else (6, 11, 14)): g.pon(paso(k, s), vidrio(2900 if s % 4 == 3 else 3500, .12, .5, .1, semi=s), -9, .4 if s % 4 == 3 else -.4)
        for s in (0, 6, 8) if k == 2 else (0, 14): b.pon(paso(k, s), bajo(43, 2.2 * D16, .7), -10)
    c.pon(en(2), copas([55, 62, 69], 2.4, .4, 1.0), -9.5); c.pon(en(3), copas([55, 62, 64, 71], 2.3, .4, 1.0), -10)
    # 4 a 6 · oler: sin golpes. Las notas las pone el perfume; aquí nada más respira
    c.pon(en(4) - .1, copas([50, 57, 65, 69], 1.8, .5, 1.0), -7.5); c.pon(en(4, 4) - .1, copas([52, 57, 60, 64], 1.8, .5, 1.0), -7.5); c.pon(en(5, 3) - .1, copas([50, 55, 62, 69], 2.0, .4, 1.0), -7); c.pon(en(6, 2) - .06, copas([55, 57, 62, 69, 74], 1.5, .25, 1.0), -7.5); b.pon(en(5, 3), bajo(31, 2.4 * PULSO, .8), -8); b.pon(en(6, 2), bajo(43, 1.6 * PULSO, .7), -10)
    for i in range(22): t = en(4) + i * PULSO / 2; x.pon(t, gota(nota([86, 81, 88, 79][i % 4]), .05, 1.05, 0, 2), -18 + 3 * (i % 2 == 0), .6 * np.sin(i * 1.7))
    for t in (en(4), en(4, 4), en(5, 3), en(6, 2)): pega(t, .5)
    # 7 · aterriza: vuelve el pulso
    dembow(7, .8, .5, .5); linea(7, 38, 16, .8); c.pon(en(7), copas(COPAS['Dm9'], 2.3, .3, .8), -8.5)
    # 8 y 9 · adentro del tubo: todo se oye debajo del perfume y va subiendo
    sub = Pista(); h = Pista()
    for k, cor in ((8, 16), (9, 7)):
        for s in (0, 3, 6, 8, 11, 14):
            if s < cor: h.pon(paso(k, s), bombo(.95 if s in (0, 8) else .6), 0); h.pon(paso(k, s), bajo(33, 1.4 * D16, .9), -4)
        for s in range(0, cor, 2): h.pon(paso(k, s), tarola(1, .35 + .03 * s), -8)
    q = np.arange(len(h.y)) / SR; u = np.clip((q - en(8)) / (en(10) - en(8)), 0, 1)
    for k in (0, 1): sub.y[:, k] = barre(h.y[:, k], 130 * (2400 / 130) ** (u ** 2.4), .9, 'bajo') * (.34 + .30 * u)
    s = sube(en(10) - en(8) - .17); x.pon(en(8), s, -10, -.15); x.pon(en(8) + .011, s, -15, .5)
    for i in range(24): t = en(9) - PULSO + (1 - (1 - i / 24) ** 1.6) * (PULSO * 3 - .20); f.pon(t, frasquito([69, 74, 76, 79, 81][i % 5] + (12 if i > 11 else 0), .25 + .4 * i / 24, .5), -11, np.sin(i * 1.9) * .7)
    # en el silencio el rocío dice «fra-GAN-», y el disparo es el «-te»
    W.semilla(1862 + 3); d = tope(susurro()); d = d[:int(.535 * SR)] * np.clip((.535 - np.arange(int(.535 * SR)) / SR) / .02, 0, 1); voz.pon(en(10) - .554, en_cuarto(d, .45, .16), -2)
    # 10 a 16 · sale: el dembow completo
    for k in range(10, 17):
        aco, r = CAMINO[k]; dentro = k == 15; c.pon(en(k), copas(COPAS[aco], 4 * PULSO - .35, .16, .55), -7); dembow(k, 1., 1., 1., 14 if k in (13, 16) else 16); linea(k, r, 14 if k == 13 else 16)
        if k in (10, 11, 12): gancho(k, PREGUNTA if k % 2 == 0 else CONTESTA)
        if k == 14: gancho(k, ((10, 81, .7), (12, 76, .8), (14, 79, .6)))
        if k == 16: gancho(k, PREGUNTA, 0); gancho(k, ((3, 81, .5), (6, 76, .5), (11, 83, .6), (14, 88, .6)), 12, .5)
    # la sílaba fuerte, picada: contesta en los huecos
    gan = d[int(.27 * SR):int(.27 * SR) + int(.17 * SR)] * np.sin(pi * np.arange(int(.17 * SR)) / int(.17 * SR)) ** .5
    for k in (10, 11, 12, 14, 16):
        for q, v in ((9, -11), (15, -15)) if k % 2 == 0 else ((9, -12),): a.pon(paso(k, q), gan, v, -.5 if q == 9 else .5)
    for k, l in ((12, ((13, 91), (14, 86), (15, 93))), (13, ((12, 81), (13, 86), (14, 88), (15, 93))), (16, ((14, 86), (15, 81)))):
        for s, m in l: x.pon(paso(k, s), gota(nota(m), .07, 1.10, 0, 5), -7, np.sin(s * 2.) * .6)
    # 17 · se mete el sol: se van los golpes
    c.pon(en(17), copas(COPAS['G6'], 4 * PULSO - .2, .3, .9), -10); pega(paso(17, 0), .7); pega(paso(17, 8), .45); b.pon(paso(17, 0), bajo(43, 1.7 * PULSO, .8), -10); b.pon(paso(17, 8), bajo(43, 1.5 * PULSO, .6), -11)
    for s, m, d in ((0, 76, 3.6), (4, 81, 3.6), (8, 74, 3.6), (12, 71, 3.2)): f.pon(paso(17, s), O.soplada(m, d * D16, 1.3, .05, .30, 1.1), -15, (m - 76) / 14) # las mismas tres notas, ya sopladas
    for s in (3, 6, 11, 14): g.pon(paso(17, s), vidrio(3200, .12, .5, .1, semi=s), -11, .4 if s % 4 == 3 else -.4)
    # 18 · la firma: el susurro, la nube y la tapa que cierra
    pega(en(18), .9); b.pon(en(18), bajo(38, 2.6 * PULSO, .9), -10); c.pon(en(18), copas(COPAS['D5'], 1.9, .35, 1.4), -12); W.semilla(1862 + 3); x.pon(en(18) + .02, en_cuarto(tope(firma(.28, .22)), .62, .20), 3.5)
    x.pon(en(18, 4) - .07, en_cuarto(tope(tapa()), .7, .22), 1)
    return P, sub, BOM
def en_cuarto(x, rt, moja): return en_(x, cuarto(rt, brillo=6000), moja)
from taller import en as en_

def mezcla(P, sub, BOM):
    """Cada cosa en su lugar: el bombo empuja a las copas y al bajo, el cuarto las junta, y adentro de una gota se oye todo tapado."""
    N = len(P['golpes'].y); t = np.arange(N) / SR; baja_ = np.ones(N)
    for t0, v in BOM: i = int(t0 * SR); m = int(.30 * SR); m = min(m, N - i); q = np.arange(m) / SR; baja_[i:i + m] = np.minimum(baja_[i:i + m], 1 - .62 * min(1, v) * np.exp(-q / .085))
    s = {k: p.y.copy() for k, p in P.items()}; s['frasquito'] = np.stack([s['frasquito'][:, k] + .75 * pasa(s['frasquito'][:, k], 1200, 7000, 1) for k in (0, 1)], 1); s['golpes'] = np.stack([s['golpes'][:, k] + .45 * pasa(s['golpes'][:, k], 1500, 6000, 1) for k in (0, 1)], 1)
    ir = cuarto(1.25, .03, 5200); corto = cuarto(.5, .015, 7000); W.semilla(9)
    s['copas'] *= baja_[:, None]; s['bajo'] *= (.35 + .65 * baja_)[:, None]; e = np.zeros((N + int(1.5 * SR), 2)); f = s['frasquito']; d = int(3 * D16 * SR)
    for i, (g, l) in enumerate(((.34, 1), (.20, 0), (.12, 1))): r = np.zeros_like(e); r[d * (i + 1):d * (i + 1) + N] = f[:len(e) - d * (i + 1)][:N]; r = np.stack([pasa(r[:, k], 380, 5200 - 900 * i) for k in (0, 1)], 1); e += np.stack([r[:, 0] * (.35 if l else 1), r[:, 1] * (1 if l else .35)], 1) * g
    seco = s['golpes'] * 1. + s['aire'] + s['bajo'] + s['copas'] * .92 + f + s['efectos'] + e[:N] * baja_[:, None]
    m1 = en_(s['copas'] * .30 + f * .42 + s['efectos'] * .34 + e[:N] * .4, ir, 1., 0.)[:N]; m2 = en_(s['golpes'] * .5 + s['aire'] * .3, corto, 1., 0.)[:N]; m1 = np.stack([pasa(m1[:, k], 240) for k in (0, 1)], 1); m2 = np.stack([pasa(m2[:, k], 300) for k in (0, 1)], 1)
    y = seco + m1 * .30 * (.4 + .6 * baja_)[:, None] + m2 * .10
    # adentro de 9AM Dive (y al entrar al cuarto) el agua tapa los agudos
    co = np.full(N, 19000.); dentro = (t >= en(15)) & (t < en(15, 4)); u = np.clip((t - en(15)) / (en(15, 4) - en(15)), 0, 1); co = np.where(dentro, 420 + 1500 * u ** 3, co); z = np.stack([barre(y[:, k], pasa(co, a=22, orden=1).clip(200, 19000), .8, 'bajo') for k in (0, 1)], 1); w = pasa(dentro.astype(float), a=30, orden=1).clip(0, 1)[:, None]
    y = y * (1 - w) + z * w + sub.y * 1.0
    # antes del disparo todo se calla y nada más queda el susurro
    c = np.ones(N); i, j = int((en(10) - .58) * SR), int(en(10) * SR); q = int(.06 * SR); c[i:i + q] = np.linspace(1, 0, q) ** 1.5; c[i + q:j] = 0; k = int(.0015 * SR); c[j:j + k] = np.linspace(0, 1, k); return y * c[:, None] + s['voz']
def grave_al_centro(y): m = y.mean(1); b = pasa(m, a=140, orden=2); return np.stack([pasa(y[:, k], 140, orden=2) + b for k in (0, 1)], 1)
if __name__ == '__main__':
    y = grave_al_centro(mezcla(*toca()))[:int(LARGO * SR)]; y = np.stack([y[:, k] - .32 * pasa(y[:, k], a=95, orden=1) + .55 * pasa(y[:, k], 2600, orden=1) for k in (0, 1)], 1); y = y / np.abs(y).max() * .8; wavfile.write(sys.argv[1], SR, (y * 32767).astype(np.int16)); print(sys.argv[1], len(y) / SR, 's')
