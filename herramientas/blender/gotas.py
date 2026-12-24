"""Gotas · tres gotas pegadas a la pared, sin color: la página (y el panel, con los perfumes nuevos) les pone el suyo.

   python gotas.py <carpeta> <tamaño> <muestras>

   De cada una salen dos imágenes: cuerpo-N.png con R qué tan gruesa es, G brillos y B su silueta; y pared-N.png con R la
   sombra que deja y G la luz que junta. Con eso compartido/gota.js arma cualquier color con cualquier frasco adentro. """
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mundo import *
carpeta, T, M = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); os.makedirs(carpeta, exist_ok=True)
SOL = np.array([-7, -4.4, 6.2]) / np.linalg.norm([-7, -4.4, 6.2]); AIRE = .26; LADO, CX, CZ = 3.3, .52, -.45      # lo que mide el cuadro y su centro: la sombra cae abajo a la derecha
def forma(cual, n=220):
    """Una gota sobre la pared: redonda, colgada tantito o ancha. y negativa sale de la pared."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); v, f = [(0, 0, 0)], []; alto = (.62, .58, .54)[cual]; m = 90
    orilla = {0: 1 + .018 * np.cos(2 * a + .6) + .012 * np.cos(3 * a + 2), 1: 1 + .05 * np.cos(a + np.pi / 2) - .045 * np.cos(2 * a) + .012 * np.cos(3 * a), 2: 1 + .06 * np.cos(2 * a) + .015 * np.cos(3 * a + 1)}[cual]
    v = []
    for i in range(1, m + 1):
        t = i / m; r = math.sin(t * math.pi * .5) ** .92; h = alto * max(0, 1 - r ** 2.6) ** .56
        baja = -.10 * (1 - r ** 2) * (cual == 1); v += [(r * o * math.cos(q), -h, r * o * math.sin(q) + baja) for q, o in zip(a, orilla)]
    v.append((0, -alto, -.10 * (cual == 1))); c = len(v) - 1
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)] + [(c, (j + 1) % n, j) for j in range(n)]
    return v, f, alto
def lee(r):
    im = bpy.data.images.load(r); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; p = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(p); bpy.data.images.remove(im); return p.reshape(h, w, 4)[::-1]
def escribe(r, a):
    h, w = a.shape[:2]; im = bpy.data.images.new('s', w, h, alpha=True); im.alpha_mode = 'CHANNEL_PACKED'; im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.clip(a, 0, 1)[::-1].astype(np.float32).ravel()); im.filepath_raw = r; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
def arma(cual, que):
    e = empieza(T, T, M, que != 'cruza', vista='Raw' if que == 'grosor' else 'Standard', aspecto='None'); e.view_settings.exposure = 0
    cielo(e, (.80, .84, .95), .55); s = luz('sol', 'SUN', tuple(SOL * 9), (0, 0, 0), 3.2, (1, .97, .92), .010); v, f, alto = forma(cual)
    # la ventana y el marco que se reflejan en la gota
    for x in (-1.15, 1.15):
        for z in (-1.3, 1.3): l = luz('v', 'AREA', (-5.2 + x * .8, -7 + x * .6, 6.4 + z), (0, 0, 0), 300 if que == 'brillo' else 60, (1, 1, 1), 1.9, 2.2); l.visible_diffuse = False
    if que == 'cruza':
        # un solo render de la luz que la cruza alcanza para revisarla; el color sale de los otros mapas
        w = primitiva('plane', size=30, rotation=(math.pi / 2, 0, 0), location=(0, .004, 0)); p = Nodos('p'); w.data.materials.append(p.superficie(p('ShaderNodeBsdfDiffuse', Color=(.80, .80, .80, 1)))); n = Nodos('g'); m = n.superficie(n('ShaderNodeBsdfGlass', Roughness=0., IOR=1.37)); e.cycles.caustics_refractive = True; e.cycles.sample_clamp_indirect = 6; s.data.angle = .12
    elif que == 'grosor':
        n = Nodos('g'); g = n('ShaderNodeNewGeometry'); sp = n('ShaderNodeSeparateXYZ'); n.une(g, 0, sp, 0); d = n.mate('DIVIDE', n.mate('MULTIPLY', (sp, 1), -1.), alto); em = n('ShaderNodeEmission'); n.une(d[0], 0, em, 'Color'); m = n.superficie(em); e.cycles.use_denoising = False; e.cycles.samples = 24
    else:
        n = Nodos('g'); m = n.superficie(n('ShaderNodeBsdfPrincipled', Base_Color=(0, 0, 0, 1), Roughness=.03, IOR=1.42))
    o = objeto('gota', malla('gota', v, f), m); c = camara(e, (CX, -20, CZ), (CX, 0, CZ)); c.data.type = 'ORTHO'; c.data.ortho_scale = LADO; r = f'{carpeta}/_{que}{cual}.png'; saca(e, r); return lee(r), (np.array(v), np.array(f[:-220] if False else f, dtype=object), alto)
def en_pared(cual, alto, rayos=9_000_000):
    """La sombra y la luz que se junta, rayo por rayo. La gota flota a AIRE de la pared: el sol entra, se dobla y sale teñido.
    Adentro de la silueta va la luz que pega en su propio fondo, y afuera la que llega a la pared."""
    v, _, _ = forma(cual); n = 220; m = 90; V = np.array(v[:-1]).reshape(m, n, 3); rad = np.hypot(V[..., 0], V[..., 2]); N = 640; g = np.linspace(-1.3, 1.3, N); X, Z = np.meshgrid(g, g); A = np.arctan2(Z, X) % (2 * np.pi); Rr = np.hypot(X, Z)
    w = A / (2 * np.pi) * n; j0 = np.floor(w).astype(int) % n; q = w - np.floor(w); borde = rad[-1][j0] * (1 - q) + rad[-1][(j0 + 1) % n] * q; t = np.clip(Rr / borde, 0, 1); alt = -V[:, 0, 1]; r0 = rad[:, 0] / rad[-1, 0]; h = np.interp(t, r0, alt) * (Rr < borde); B = T
    def suave(a, s): F = np.fft.rfft2(a); K = a.shape[0]; y = np.fft.fftfreq(K)[:, None]; x_ = np.fft.rfftfreq(K)[None]; return np.fft.irfft2(F * np.exp(-2 * (np.pi * s) ** 2 * (x_ ** 2 + y ** 2)), s=(K, K))
    h = np.where(h > 0, suave(h, 2.), 0); gz, gx = np.gradient(h, g, g); lisa = lambda M_, a, b: M_[b, a] * (1 - fa) * (1 - fb) + M_[b, a + 1] * fa * (1 - fb) + M_[b + 1, a] * (1 - fa) * fb + M_[b + 1, a + 1] * fa * fb
    rng = np.random.default_rng(4); px, pz = rng.uniform(-1.28, 1.28, rayos), rng.uniform(-1.28, 1.28, rayos); u, w = (px + 1.3) / 2.6 * (N - 1), (pz + 1.3) / 2.6 * (N - 1); i, k = u.astype(int), w.astype(int); fa, fb = u - i, w - k; hh = lisa(h, i, k); d = -SOL
    a_, b_ = lisa(gx, i, k), lisa(gz, i, k); L = np.sqrt(a_ ** 2 + b_ ** 2 + 1); nn = np.stack([-a_ / L, -1 / L, -b_ / L], 1); c = -(nn @ d); dentro = hh > .002; eta = 1 / 1.37; k2 = 1 - eta ** 2 * (1 - c ** 2); T1 = eta * d + (eta * c - np.sqrt(np.maximum(k2, 0)))[:, None] * nn; ok = dentro & (c > 0); peso = np.maximum(c, 0) * L; base = -SOL[1] * rayos / 2.56 ** 2 * (LADO / B) ** 2
    def junta(x, z, si): return np.histogram2d(z[si], x[si], bins=B, range=[[CZ - LADO / 2, CZ + LADO / 2], [CX - LADO / 2, CX + LADO / 2]], weights=peso[si])[0] / base
    q = hh / np.maximum(T1[:, 1], .05); x, z = px + T1[:, 0] * q, pz + T1[:, 2] * q; fondo = junta(x, z, ok)
    # sale por atrás y sigue hasta la pared
    s2 = 1.37 ** 2 * (1 - T1[:, 1] ** 2); si = ok & (s2 < .999); T2 = np.stack([1.37 * T1[:, 0], np.sqrt(np.maximum(1 - s2, 1e-4)), 1.37 * T1[:, 2]], 1); q = AIRE / np.maximum(T2[:, 1], .05); luzz = junta(x + T2[:, 0] * q, z + T2[:, 2] * q, si)
    q = (hh + AIRE) / d[1]; x, z = px + d[0] * q, pz + d[2] * q; I = np.clip(((z[dentro] - CZ + LADO / 2) / LADO * B).astype(int), 0, B - 1); J = np.clip(((x[dentro] - CX + LADO / 2) / LADO * B).astype(int), 0, B - 1); som = np.zeros((B, B)); som[I, J] = 1
    k_ = B / 600; return np.clip(suave(som, 5.5 * k_), 0, 1)[::-1], np.clip(suave(fondo, 3.5 * k_), 0, None)[::-1], np.clip(suave(luzz, 4.5 * k_), 0, None)[::-1]
for cual in range(3):
    b, (_, _, alto) = arma(cual, 'brillo'); g, _ = arma(cual, 'grosor'); al = g[..., 3]; som, fondo, luzz = en_pared(cual, alto); cau = np.where(al > .5, fondo, luzz)
    print(cual, 'fondo', np.percentile(fondo[al > .5], [5, 50, 95]).round(2), 'pared', np.percentile(luzz[(luzz > .05) & (al < .5)], [50, 90, 99]).round(2), flush=True); br = np.clip(b[..., :3].mean(-1), 0, 1)
    escribe(f'{carpeta}/cuerpo-{cual}.png', np.stack([g[..., 0] / np.maximum(al, .01), br, al, al * 0 + 1], -1)); escribe(f'{carpeta}/pared-{cual}.png', np.stack([som, np.clip(cau / 4, 0, 1), som * 0, som * 0 + 1], -1))
