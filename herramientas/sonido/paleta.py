"""Paleta · todo lo que suena en la tienda, una cosa por función. Regresan mono y sin cuarto; el lugar lo pone quien las arma. """
from organo import *
import taller as W

R_FRASCO = np.array([1, 1.47, 1.83, 2.41, 2.98, 3.71, 4.6, 5.9])
def vidrio(f=3100, t60=.30, fuerza=.6, mesa=.16, abre=.84, semi=5):
    """La uña contra el frasco."""
    G = np.random.default_rng(semi); r = R_FRASCO ** abre * (1 + G.normal(0, .02, 8)); fr = f * r; a = np.exp(-np.arange(8) * .26) * G.uniform(.55, 1.2, 8)
    x = modos(fr, a, t60 / (1 + (fr / 6000) ** 1.5), t60 * 1.4 + .1, .00010 + .0004 * (1 - fuerza), .0034)
    return suma((0, tope(x)), (0, contacto(.0008, 3000, 15000), .12 + .16 * fuerza), (0, tope(modos([210, 470, 890], [1, .6, .3], [.05, .035, .02], .12, .0015)), mesa))
def choque(f=3100, t60=.42, aparte=.086): # dos frascos que se rozan
    return suma((0, vidrio(f, t60, .8, .10, semi=5)), (aparte, vidrio(f * 1.06, t60 * .8, .6, .05, semi=8), .46))
def rocio(dur=.30, fuerza=1., clic=.10):
    """El atomizador. La presión tarda 26 milésimas en llegar, sale un cono de gotitas finísimas, muy revuelto, y se queda sin aire."""
    n = int((dur * 2.1 + .05) * SR); t = np.arange(n) / SR; e = (1 - np.exp(-(t / (.026 * min(1, dur / .24))) ** 1.14)) * np.exp(-(t / dur) ** 1.11 * 1.9); x = blanco(n)
    c = barre(x, curva(n, (0, 10120), (dur * 1.4, 5340), forma='exp'), 1.4) + pasa(x, 5400, None, 1) * .10 + barre(x, curva(n, (0, 3640), (dur * 1.3, 1920), forma='exp'), 1.7) * .38
    z = pasa(np.abs(blanco(n)), a=207, orden=1); z = np.clip(1 + (z / z.mean() - 1) * 1.02, .03, 4); g = tronidos(n / SR + .001, 3600, 4200, 14000, .0005, .8)[:n] * np.exp(-((t / dur - 1.0) / .45) ** 2)
    b = suma((0, tope(modos([310, 820, 1560, 2740], [1, .8, .55, .32], [.026, .019, .013, .009], .07, .0013)), 1.), (0, contacto(.0012, 1100, 7000), .2))
    return suma((0, b, clic), (.012, tope(c * e * z), fuerza), (.012, tope(g), .12 * fuerza), (.012 + dur * 1.45, b, clic * .55))

def gota(f=890, dur=.094, sube=1.23, tarde=.030, chicas=12, fuerza=1.):
    k = chicas; r = 3 / np.exp(W.azar.uniform(np.log(f * 1.5), np.log(9000), k)); ch = burbujas(.4, W.azar.uniform(0, .12, k), r, W.azar.random(k) ** 2, .12) if k else np.zeros(9)
    return suma((0, contacto(.0011, 1800, 13000), .05 * fuerza), (tarde, bloop(f, f * sube, dur, 1.7)), (tarde + .030, bloop(f * 1.95, f * 1.95 * sube, dur * .55, 1.8), .22), (tarde, ch, .12))
def llena(t, por_s=3.1, ml=10): # cuánto lleva a cada segundo, igual que en la página: arranca despacito
    v = por_s * np.clip((t + .04) / .3, .25, 1); return np.clip(np.cumsum(v) * (t[1] - t[0]) / ml, 0, 1)
def sirve(dur=3.52):
    """Un hilo de perfume que llena un frasquito: cinco mil burbujitas por segundo. Conforme sube, al aire de adentro le queda menos
       tubo y canta más agudo (c / 4L). Primero pega en vidrio seco. Es una sola toma de 0 a 10 ml: donde sueltes, ahí se corta."""
    n = int(dur * SR); t = np.arange(n) / SR; niv = llena(t); k = W.azar.poisson(5089 * dur); t0 = np.sort(W.azar.uniform(0, dur, k)); r = np.clip(np.exp(W.azar.normal(np.log(.33e-3), .30, k)), .00018, .0050)
    b = burbujas(dur + .3, t0, r, W.azar.random(k) ** 2.52 * (r / .001) ** .36, .12)[:n]; b = b / b.std() + pasa(blanco(n), 1500, 9000) * .45; f1 = 343 / (4 * (.0755 * (1 - niv) + .0139)); y = b * .59
    for m, g, q in ((1, 1.25, 5.6), (3, .80, 5.6), (5, .60, 5.6)): y += barre(b, f1 * m, q, 'banda') * g
    y = tope(pasa(y, a=11000, orden=1)) * np.clip(t / .05, 0, 1); seco = np.zeros(n)
    for t1 in np.sort(W.azar.exponential(.11, 40)):
        if t1 < dur - .3: v = vidrio(4200 * W.azar.uniform(.9, 1.25), .10, .5, 0, semi=int(t1 * 1e5) % 97); i = int(t1 * SR); m = min(len(v), n - i); seco[i:i + m] += v[:m] * W.azar.random() ** 2 * np.exp(-t1 * 3)
    return y + tope(seco) * .28
def escurre(): # las últimas tres gotas
    return suma((0, gota(1250, .06, 1.25, .0, 8), .7), (.13, gota(1480, .05, 1.2, .0, 5), .42), (.31, gota(1390, .055, 1.25, .0, 4), .22))
def bomba(): # el tubito entra rozando el vidrio y la bomba asienta
    n = int(.20 * SR); t = np.arange(n) / SR; z = pasa(np.abs(blanco(n)), a=60, orden=1); r = pasa(blanco(n), 2600, 9500) * np.sin(pi * np.clip(t / .20, 0, 1)) ** 1.4 * z / z.mean()
    return suma((0, tope(r), .15), (.03, vidrio(4700, .07, .5, 0, semi=3), .16), (.11, vidrio(5200, .06, .5, 0, semi=9), .14), (.205, _golpe(410, .4, .25, .020, .8, .0012, .0008, 6000, .5), .85), (.214, _golpe(1650, .5, .1, .010, .9, .0006, .0008, 13000, .3), .30), (.224, gota(1500, .035, 1.12, 0, 3), .10))
def rosca(): # el collar de metal: los dientes de media vuelta, el último par, y topa
    G = W.azar; l = []; a = 0.
    for k, v in ((6, 1.), (2, .85)):
        for i in range(k):
            f = 3462 * (1 - .03 * i / k) * G.uniform(.93, 1.07); g = v * G.uniform(.45, 1.); n = int(.036 * SR); l += [(a, modos(f * np.array([1, 1.71, 2.66, 3.9]), [1, .8, .55, .3], np.array([1, .8, .6, .45]) * .027, .05, .00014, .004), g), (a, contacto(.00095, 2200, 13000), .5 * v), (a, tope(pasa(blanco(n), 3000, 12000) * np.sin(pi * np.arange(n) / n)), .45 * v)]; a += .0405 * G.uniform(.78, 1.24)
        a += .072
    return suma(*l, (a, tope(modos([760, 1890, 3150, 5200], [.6, 1, .6, .3], [.036, .032, .024, .016], .12, .0004)), .9), (a, contacto(.001, 2500, 11000), .3), (a, tope(modos([205, 410], [1, .5], [.045, .03], .10, .0018)), .30))
def _roce(dur, pico, lomo, vaiven, ola, f0, fa, q, ritmo, de, larga, disp, granos):
    n = int(dur * SR); t = np.arange(n) / SR; e = np.sin(pi * np.clip(t / dur, 0, 1) ** pico) ** lomo; z = pasa(np.abs(blanco(n)), a=vaiven, orden=1); z = np.clip(1 + (z / z.mean() - 1) * ola, .03, 4)
    return suma((0, tope(barre(blanco(n), curva(n, (0, f0), (dur * .5, f0 * fa), (dur, f0 * .95)), q) * e * z)), (0, tope(tronidos(dur, ritmo * e * z, de, 11000, larga, disp)), granos))
def etiqueta(dur=.40): # el pulgar alisa la etiqueta contra el vidrio
    return _roce(dur, .64, .89, 12.4, 1.19, 3812, 1.86, .81, 3000, 2055, .004, .97, 1.2)
def _golpe(f, raro, cae, t, seca, duro, tic, bri, ac, dur=.2):
    f = f * np.array([1, 1.63, 2.71, 4.05, 6.2, 9.1]) * (1 + raro * np.array([0, .21, -.17, .26, -.12, .19])); k = np.arange(6); return suma((0, tope(modos(f, np.exp(-k * cae), t / (1 + k * seca), dur, duro, .004))), (0, contacto(tic, 900, bri), ac))
def tapa(fuerza=1.): # la tapa pesada: empuja el aire, asienta, y clac
    n = int(.085 * SR); t = np.arange(n) / SR; s = pasa(blanco(n), 500, 3200) * np.sin(pi * np.clip(t / .085, 0, 1)) ** 2
    return suma((0, tope(s), .09), (.070, _golpe(252, .525, .2745, .024, .92, .0018, .0006, 3600, .74), fuerza), (.070 + .017, _golpe(905, .584, -.2, .011, 1.05, .0022, .0032, 14000, .12), .36 * fuerza), (.070, tope(modos([118], [1], [.055], .12, .003)), .34 * fuerza))
def destapa(): # jalas la tapa y truena el aire
    n = int(.11 * SR); t = np.arange(n) / SR; r = pasa(blanco(n), 1400, 6500) * (t / .11) ** 2.2; p = suma((0, bloop(330, 640, .05, .6)), (0, tope(modos([410, 980, 1710, 2900], [1, .7, .4, .2], [.05, .03, .02, .012], .12, .0007)), .6), (0, contacto(.0015, 700, 8000), .3)); return suma((0, tope(r), .16), (.108, p, .9), (.13, vidrio(3500, .20, .4, 0, semi=4), .10))
def papel(dur=.42, grueso=.5, abre=1): # una hoja gruesa que se levanta o se dobla
    n = int(dur * SR); t = np.arange(n) / SR; a = barre(blanco(n), curva(n, (0, 260), (dur * .45, 620), (dur, 300)), .9) * np.sin(pi * t / dur) ** 2.4
    return suma((0, _roce(dur, 1.264 if not abre else .80, 1.8, 46.8, 1.28, 5157 - 1500 * grueso, 1.34, .51, 5425, 2561 - 900 * grueso, .002, 1.7, 2.7)), (0, tope(a), .10 + .22 * grueso))
def doblez(): return suma((0, papel(.22, .8, 0), .8), (.15, tope(modos([190, 430, 880], [1, .6, .25], [.05, .03, .016], .1, .002)), .32), (.15, tope(tronidos(.05, 2400, 1500, 8000, .0009) * np.exp(-T(.05) * 60)), .18))
def cae_en_caja(): # el frasquito cae entre papel picado
    return suma((0, tope(modos([128, 236, 410, 760], [1, .8, .45, .2], [.10, .075, .045, .022], .26, .0022)), .85), (0, papel(.30, .3, 1), .42), (.012, vidrio(3600, .10, .3, 0, semi=2), .16), (.085, tope(modos([150, 300, 610], [1, .6, .3], [.06, .04, .02], .14, .002)), .22), (.10, papel(.16, .2, 1), .18))
def raspa(dur=.17): # la moneda contra el raspadito
    n = int(dur * SR); t = np.arange(n) / SR; e = np.sin(pi * np.clip(t / dur, 0, 1) ** .7) ** .8; s = tronidos(dur, 5200 * e, 1700, 10500, .0008, .8); r = barre(blanco(n), curva(n, (0, 3000), (dur, 4300)), 1.1) * e; return suma((0, tope(s), .6), (0, tope(r), .32), (0, tope(modos([2700, 4350], [1, .6], [.05, .03], dur, .0004) * e[:int(dur * SR)]), .05))
def vaho(dur=.34, f=760): # la yema en el vidrio empañado: rechina tantito
    n = int(dur * SR); t = np.arange(n) / SR; e = np.sin(pi * np.clip(t / dur, 0, 1) ** .8) ** .9; j = pasa(blanco(n), a=24); j /= j.std() + 1e-9; fr = f * (1 + .22 * np.sin(pi * t / dur) + .035 * j); p = np.cumsum(fr) / SR; s = (np.sin(tau * p) + .5 * np.sin(2 * tau * p + .7) + .3 * np.sin(3 * tau * p) + .16 * np.sin(4.1 * tau * p)) * np.clip(pasa(np.abs(blanco(n)), a=38, orden=1) * 2.2 - .55, 0, 1.4)
    a = pasa(blanco(n), 1200, 6500) * e; g = burbujas(dur, W.azar.uniform(0, dur, 26), np.exp(W.azar.normal(np.log(.0008), .4, 26)), W.azar.random(26) ** 2, .12); return suma((0, tope(s * e), .17), (0, tope(a), .30), (0, tope(g), .16))
def salpica(f=1.): # algo cae en el perfume
    d = .92; n = int(d * SR); t = np.arange(n) / SR; k = 131; t0 = W.azar.exponential(.30, k) + .004; r = np.clip(np.exp(W.azar.normal(np.log(1.474e-3), .697, k)), .0002, .006); b = burbujas(d + .2, t0, r, W.azar.random(k) ** 2 * (r / .001) ** .5 * np.exp(-t0 / d * 1.5), .13)[:n]
    s = barre(blanco(n), curva(n, (0, 1500), (d * .5, 675), forma='exp'), .6, 'banda') * np.exp(-t / .33) * np.minimum(1, t / .004); g = pasa(tronidos(d, 3500 * np.exp(-t / .6), 1800, 11000, .0009), 1500)
    return suma((0, tope(b)), (0, tope(s), .85 * f), (.01, tope(g), .55 * f), (.012, bloop(215, 322, .16, 1.2), .27 * f)) * 1.
def quiebra(): # el frasquito contra el piso
    G = W.azar; l = [(0, contacto(.003, 700, 12000), 1.), (0, tope(modos([140, 260, 520], [1, .7, .4], [.07, .05, .03], .16, .002)), .5)]
    for i in range(58):
        f0 = np.exp(G.uniform(np.log(1800), np.log(8500))); t = G.exponential(.074); l.append((t, modos(f0 * np.array([1, 1.5, 2.2, 2.9]) * G.uniform(.95, 1.05, 4), [1, .7, .5, .3], .48 * G.uniform(.4, 1.4) * (3000 / f0) ** .5, .7, .0001, .003), .35 * G.random() ** 1.5 * np.exp(-t * 2) + .03))
    n = int(.9 * SR); t = np.arange(n) / SR; r = pasa(blanco(n), 2500, 15000) * np.exp(-t / .021); g = tronidos(.9, 2600 * np.exp(-t / .09), 3000, 15000, .0008); return suma(*l, (0, tope(r), .4), (.02, tope(g), .6))
def aire(dur=.46, de=500, a=2600): # algo que pasa volando
    n = int(dur * SR); t = np.arange(n) / SR; u = np.clip(t / dur, 0, 1); return tope(barre(rosa(n), curva(n, (0, de), (dur * .55, a), (dur, de * 1.3), forma='exp'), 1.1) * np.sin(pi * u ** .8) ** 2.2)
def espira(f=1194): # pasar junto a una vuelta del resorte: el alambre reparte los tonos, y llega primero lo agudo
    from scipy.signal import lfilter
    n = int(.42 * SR); x = np.zeros(n); x[0] = 1
    for _ in range(22): x = lfilter([-.655, 1.], [1., -.655], x)
    x = pasa(x, 2354, 11000); m = modos(f * np.array([1, 1.19, 1.63, 2.31, 3.07, 4.4]), [1, .85, .7, .5, .35, .2], np.array([1, .9, .7, .5, .35, .2]) * .40, .55, .0002, .006); k = int(.16 * SR); v = barre(rosa(k), curva(k, (0, 600), (.07, 2600), (.16, 700), forma='exp'), 1.2) * np.sin(pi * np.arange(k) / k) ** 2
    return suma((0, tope(suma((0, x), (.0374, x, .6), (.0748, x, .36), (.1122, x, .2)))), (0, tope(m), .70), (0, tope(v), .26))
def corriente(dur=4.2): # adentro del tubo: el perfume que corre. Se puede repetir sin que se note
    n = int((dur + .6) * SR); a = barre(rosa(n), 300 + 90 * tope(pasa(blanco(n), a=1.2)), .9) + barre(rosa(n), 720 + 260 * tope(pasa(blanco(n), a=2.)), 1.6) * .7 + pasa(rosa(n), 1800, 6000) * .20
    k = W.azar.poisson(190 * dur); r = np.clip(np.exp(W.azar.normal(np.log(2.0e-3), .55, k)), .0004, .008); b = burbujas(dur + .6, W.azar.uniform(0, dur + .5, k), r, W.azar.random(k) ** 2.4, .06)[:n]; o = pasa(np.abs(blanco(n)), a=3.4, orden=1); y = (a / a.std() + b / b.std() * .50) * (1 + (o / o.mean() - 1) * .6)
    m = int(.6 * SR); w = np.sqrt(np.linspace(0, 1, m)); z = y[:int(dur * SR)].copy(); z[:m] = z[:m] * w + y[int(dur * SR):int(dur * SR) + m] * np.sqrt(1 - w ** 2); return tope(z)
def enjambre(dur=1.15): # diez mil gotitas que se juntan en una figura: polvo de vidrio, cada vez más junto y más agudo
    n = int(dur * SR); t = np.arange(n) / SR; u = np.clip(t / dur, 0, 1); y = np.zeros(n + SR); G = W.azar; k = 210
    for x in np.sort(G.random(k) ** .55) * dur * .97:
        f = np.exp(G.normal(np.log(2600 + 3200 * x / dur), .28)); v = modos(f * np.array([1, 2.32, 4.25]), [1, .5, .25], np.array([1, .6, .35]) * (.05 + .13 * G.random()), .2, .0002, .003); i = int(x * SR); y[i:i + len(v)] += v * G.random() ** 2.2 * (.25 + x / dur)
    a = barre(blanco(n), curva(n, (0, 900), (dur * .8, 5200), (dur, 6400), forma='exp'), 1.1) * u ** 2.2 * np.where(u > .9, np.exp(-(u - .9) * 30), 1) * np.clip(t / .08, 0, 1); b = barre(rosa(n), curva(n, (0, 240), (dur, 900), forma='exp'), .8) * np.sin(pi * u) ** 1.5
    return suma((0, tope(y[:int((dur + .35) * SR)]), .62), (0, tope(a), .30), (0, tope(b), .22))
def dispara(): # sales disparado por la boquilla: la presión truena, el cono se abre y las gotas pasan junto a ti
    d = 2.5; n = int(d * SR); t = np.arange(n) / SR; g = suma((0, _golpe(96, .3, .35, .11, .7, .0024, .003, 2600, .5, .5)), (0, tope(np.sin(tau * np.cumsum(46 + 78 * np.exp(-t[:int(.5 * SR)] / .045)) / SR) * np.exp(-t[:int(.5 * SR)] * 11)), .9))
    r = rocio(.78, 1., 0); v = barre(rosa(n), curva(n, (0, 260), (.10, 5200), (.7, 2300), (d, 900), forma='exp'), .7) * (1 - np.exp(-t / .012)) * np.exp(-t * 2.6); k = 120; t0 = .10 + W.azar.exponential(.42, k); b = burbujas(d, t0[t0 < d - .2], np.clip(np.exp(W.azar.normal(np.log(.85e-3), .5, (t0 < d - .2).sum())), .0003, .003), W.azar.random((t0 < d - .2).sum()) ** 2.2 * np.exp(-t0[t0 < d - .2] * .9), .1)
    f = tronidos(d, 2400 * np.exp(-t * 1.5), 3500, 14000, .0006, .9) * np.exp(-t * .8); return suma((0, calido(g, 1.4), .95), (.006, r, .85), (0, tope(v), .60), (0, tope(b), .30), (.03, tope(f), .16))

# ── la firma: el atomizador susurra «fra-GAN-te» ──
# Un susurro es ruido de aire que pasa por la boca; un rocío es ruido de aire. Aquí es el mismo aire: a cada instante se le ponen
# los tamaños de la boca (las formantes) de cada letra. (segundo, F1, F2, F3, F4, qué tanto pasa por la boca, qué tan fuerte)
LETRAS = ((0, 900, 1400, 2700, 3900, .10, 0), (.030, 900, 1400, 2700, 3900, .15, .62), (.095, 700, 1420, 2300, 3700, .6, .55), (.118, 560, 1420, 2100, 3600, .9, .16), (.145, 860, 1430, 2600, 3900, 1, .70), (.235, 900, 1480, 2650, 3900, 1, .62), (.275, 520, 1780, 2250, 3700, 1, .17),
          (.330, 880, 1560, 2600, 3900, 1, 1.), (.430, 960, 1470, 2700, 3950, 1, .98), (.490, 700, 1600, 2700, 3900, .9, .40), (.535, 330, 1650, 2700, 3800, .8, .09), (.565, 330, 1800, 2800, 3900, .8, .0), (.612, 400, 1900, 2900, 4100, .5, .0), (.620, 470, 2000, 2900, 4200, .4, 1.),
          (.640, 500, 2080, 2850, 4150, .8, .74), (.760, 540, 2200, 2900, 4150, .9, .62), (.950, 540, 2180, 2900, 4100, .55, .30), (1.25, 540, 2100, 2900, 4100, .2, .07), (1.6, 540, 2100, 2900, 4100, .1, 0))
def susurro(lento=.9):
    """El rocío nunca se corta y las letras se asoman encima. Con pausa antes de la «t» sonaba a estornudo."""
    n = int(1.75 * SR); t = np.arange(n) / SR; seg = np.array([l[0] for l in LETRAS]); f = [pasa(np.interp(t, seg * lento, [l[k] for l in LETRAS]), a=26, orden=1) * 1.129 for k in (1, 2, 3, 4)]
    amp = np.array([l[6] for l in LETRAS]); amp = np.where((seg > .02) & (seg < 1.2), np.maximum(amp, .26), amp); e = np.clip(pasa(np.interp(t, seg * lento, amp), a=14.4, orden=1), 0, None)
    x = blanco(n); z = pasa(np.abs(blanco(n)), a=180, orden=1); x *= np.clip(1 + (z / z.mean() - 1) * .12, .1, 3); v = np.zeros(n)
    for k, (g, q) in enumerate(((1., 7.6), (.965, 13.2), (.495, 17.6), (.347, 17.6))): b = barre(x, f[k], q); v += b / (b.std() + 1e-9) * g
    r = pasa(x, 5200, None, 1) * .55 + barre(x, 7800, .7) * .55; r /= r.std(); er = (1 - np.exp(-(t / .026) ** 1.14)) * np.exp(-(t / 1.3) ** 1.6) * (1 - .27 * (1 - e / (e.max() + 1e-9))) * np.clip((1.75 - t) / .95, 0, 1) ** 1.6
    k = int(.012 * SR); tt = np.zeros(n); i = int(.616 * lento * SR); tt[i:i + k] = pasa(blanco(k), 3000, 9500) * np.exp(-np.arange(k) / SR / .0032); return pasa(v * e * .62, 126, None, 1) + r * er * .53 + tope(tt) * .41
def firma(nube=.42, canta=.30): # el susurro, el vidrio que resuena con ese mismo aire (Re, La, Mi) y la nube que se queda
    s = tope(susurro()); n = len(s); t = np.arange(n) / SR; y = np.zeros(n)
    for m, de, a, g in ((74, .08, .28, .8), (81, .28, .56, 1.), (76, .56, 1.5, .95), (86, .08, .28, .35), (93, .28, .56, .4), (88, .56, 1.5, .4)):
        e = np.clip((t - de) / .03, 0, 1) * np.clip((a - t) / .12, 0, 1); r = barre(barre(s * e, nota(m), 46.), nota(m), 30.); y += r / (np.abs(r).max() + 1e-9) * g
    c = suma((.10, armonica(62, .85, .22, 1.1, .5, .8), .60), (.29, armonica(69, .9, .16, 1.2, .5, 1.), .85), (.56, armonica(76, .8, .14, 1.4, .5, 1.2), .72), (.70, armonica(88, .5, .3, 1.3, .3, 1.6), .14))
    return suma((0, s), (0, tope(y), canta), (0, tope(c), nube), (1.02, gota(1900, .04, 1.1, 0, 4), .05))
