"""Arma · hace todas las tomas, se queda con la mejor de cada una, las pone en el mismo cuarto y las nivela entre sí.

   python arma.py salida/ [nombre nombre…]      deja salida/<nombre>.npy: mono, 48 kHz, ya parejo

   Con OIDO=yamnet.tflite escoge la toma que más suena a lo que es; sin él, usa la primera. """
import sys, os, warnings; warnings.filterwarnings('ignore')
from paleta import *
import organo, taller as W

# nombre: (cómo se hace, qué tan fuerte va en dB, cuánto cuarto, cuántas tomas, a qué debe sonar)
AGUA, FEO = ('Pour', 'Trickle, dribble', 'Fill (with liquid)', 'Liquid', 'Water'), ('Gunshot, gunfire', 'Cap gun', 'Slap, smack', 'Fart', 'Oink', 'Toilet flush', 'Beep, bleep', 'Synthesizer', 'Whip', 'Sneeze', 'Ringtone', 'Marimba, xylophone', 'Squeal', 'Squeak', 'Crack', 'Drum machine')
UNO = {
    'rocio': (rocio, 0, .14, 14, ('Spray', 'Hiss', 'Steam')), 'rocio2': (lambda: rocio(.36, 1, .055), 0, .14, 14, ('Spray', 'Hiss', 'Steam')), 'fss': (lambda: rocio(.24, 1, .045), -3, .13, 14, ('Spray', 'Hiss')), 'fss2': (lambda: rocio(.21, 1, .040), -3, .13, 14, ('Spray', 'Hiss')),
    'vidrio': (vidrio, -13, .16, 1, ()), 'vidrio2': (lambda: vidrio(3420, .26, .5, semi=8), -13, .16, 1, ()), 'vidrio3': (lambda: vidrio(2790, .32, .65, semi=12), -13, .16, 1, ()), 'choque': (choque, -11, .18, 1, ()),
    'gota': (gota, -4, .26, 10, ('Drip', 'Water', 'Plop')), 'gota2': (lambda: gota(1040, .08, 1.2), -4, .26, 10, ('Drip', 'Water', 'Plop')), 'gota3': (lambda: gota(700, .11, 1.25), -4, .26, 10, ('Drip', 'Water', 'Plop')), 'hondo': (lambda: suma((0, gota(330, .20, 1.5, .02, 10)), (.05, gota(520, .12, 1.4, .02, 6), .5)), -2, .26, 6, ('Water', 'Plop', 'Liquid')),
    'sirve': (sirve, -5, .11, 14, AGUA), 'escurre': (escurre, -9, .20, 6, ('Drip', 'Water', 'Liquid')), 'bomba': (bomba, -7, .14, 4, ()), 'rosca': (rosca, -9, .13, 10, ('Ratchet, pawl', 'Gears', 'Mechanisms', 'Clicking')), 'etiqueta': (etiqueta, -13, .10, 10, ('Rub', 'Rustle', 'Sanding', 'Tearing')), 'tapa': (tapa, -1, .15, 4, ('Knock', 'Tap', 'Door')), 'destapa': (destapa, -4, .16, 4, ()),
    'papel': (papel, -13, .10, 14, ('Crumpling, crinkling', 'Rustle', 'Tearing')), 'papel2': (lambda: papel(.50, .3, 0), -13, .10, 14, ('Crumpling, crinkling', 'Rustle', 'Tearing')), 'doblez': (doblez, -9, .12, 6, ('Crumpling, crinkling', 'Tap')), 'caja': (cae_en_caja, -5, .14, 6, ('Thump, thud', 'Crumpling, crinkling', 'Tap')), 'raspa': (raspa, -11, .08, 6, ('Scratch', 'Scrape', 'Rub', 'Sanding')), 'raspa2': (lambda: raspa(.15), -11, .08, 6, ('Scratch', 'Scrape', 'Rub', 'Sanding')),
    'vaho': (vaho, -15, .14, 8, ('Squeak', 'Rub')), 'vaho2': (lambda: vaho(.28, 850), -15, .14, 8, ('Squeak', 'Rub')), 'salpica': (salpica, -4, .22, 12, ('Splash, splatter', 'Water', 'Liquid', 'Slosh')), 'quiebra': (quiebra, -4, .20, 6, ('Shatter', 'Glass', 'Breaking')), 'aire': (aire, -14, .10, 6, ('Whoosh, swoosh, swish',)), 'enjambre': (enjambre, -13, .16, 6, ('Glass', 'Chink, clink', 'Jingle, tinkle')),
}
REG = dict(cuero=48, madera=48, mar=50, caramelo=57, vainilla=60, coco=64, canela=67, rosa=69, manzana=72, lavanda=72, menta=79, limon=81) # la nota en la que se graba cada familia: lo pesado grave, lo filoso agudo
DOS = {'corriente': (corriente, -12, 0, 6, ('Stream', 'Water', 'Gurgling')), 'espira': (espira, -13, .20, 1, ()), 'dispara': (dispara, 3, .18, 10, ('Spray', 'Whoosh, swoosh, swish', 'Splash, splatter', 'Steam')),
    'firma': (firma, 0, .16, 14, ('Spray', 'Whispering', 'Speech', 'Singing bowl')),
    'frasco': (lambda: organo.frasco(74), -8, .20, 6, ('Glass', 'Chink, clink')), 'frascob': (lambda: organo.frasco(74, .62), -8, .20, 6, ('Glass', 'Chink, clink')), 'copa': (lambda: organo.armonica(50, 2.2, .40, 1.3), -12, .22, 1, ()), 'copa2': (lambda: organo.armonica(69, 2.0, .32, 1.2), -13, .22, 1, ()),
    **{'o_' + k: ((lambda k=k, m=m: organo.FAMILIAS[k](m)), dict(cuero=-7, mar=-10, menta=-11, limon=-10).get(k, -8), .20, 1, ()) for k, m in REG.items()}}

def fuerte(x):
    """Qué tan fuerte lo oye uno: con la curva K, en la ventanita más fuerte de 80 ms."""
    from scipy.signal import lfilter
    y = lfilter([1.53512486, -2.69169619, 1.19839281], [1, -1.69065929, .73248077], x); y = lfilter([1, -2, 1], [1, -1.99004745, .99007225], y); n = int(.08 * SR); e = np.convolve(np.pad(y, (n, n)) ** 2, np.ones(n) / n, 'same'); return 10 * np.log10(e.max() + 1e-12)
def hace(nom, q):
    f, nivel, moja, tomas, busca = q; mejor = None; oye = None
    if busca and tomas > 1 and os.environ.get('OIDO'): from oido import oye
    for i in range(tomas if oye else 1):
        W.semilla(1862 + i * 17 + sum(map(ord, nom))); x = np.asarray(f(), float); ir = cuarto(.36 if moja < .19 else .62, brillo=5600); y = mono(en(tope(x), ir, moja)) if moja else x; y = y if nom == 'corriente' else corta(y, -58); s = 0
        if oye: # lo cortito se oye tres veces seguidas: una sola vez casi todo parece un golpe
            malo = tuple(k for k in FEO if k not in busca); L = len(y) / SR; _, b = oye(suma((0, y), (L * .8, y, .85), (L * 1.7, y, .95)) if L < 1.1 else y, SR, 1, tuple(busca) + malo, .3); s = sum(b[k] * (1 if j == 0 else .6) for j, k in enumerate(busca)) - 1.2 * max(b[k] for k in malo)
        if mejor is None or s > mejor[0]: mejor = (s, i, y)
    s, i, y = mejor; y = pasa(y, 38, orden=2) if nom != 'corriente' else y; g = db(nivel - 14 - fuerte(y)); y = y * g; p = np.abs(y).max(); y = y if p < .98 else calido(y / p * 1.15, 1.2) * .97
    return orillas(y, 0 if nom == 'corriente' else .0005, 0 if nom == 'corriente' else .02), s, i, p
if __name__ == '__main__':
    d = sys.argv[1]; os.makedirs(d, exist_ok=True); T_ = {**UNO, **DOS}; sel = sys.argv[2:] or list(T_)
    if sel[0].startswith('parte'): a, b = map(int, sel[0][5:].split('/')); sel = [k for i, k in enumerate(T_) if i % b == a]
    for k in sel: y, s, i, p = hace(k, T_[k]); np.save(f'{d}/{k}.npy', y.astype(np.float32)); print(f'{k:12s} {len(y) / SR:5.2f} s  toma {i:2d}  oído {s:5.2f}  pico {p:.2f}', flush=True)
