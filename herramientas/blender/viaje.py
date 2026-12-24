"""El viaje · subes por el tubo del atomizador y sales hecho nube. Una sola toma, que en la página se mueve con el scroll.

   python viaje.py <carpeta> <v|h> <ancho> <alto> <muestras> <cuadros: a-b | a,b,c> [paso i/n]

   0 a 69 pasan adentro (la punta en V, el tubo, el balín, el resorte, la boquilla) y 70 a 103 afuera, al sol.
   i/n reparte la cola entre varios procesos. Se puede cortar y seguir: lo que ya está no se repite. """
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mundo import *

TEX = os.environ.get('TEX', os.path.join(os.path.dirname(sys.argv[1].rstrip('/')), 'tex'))
carpeta, forma, W, H, M, cuales = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
yo, todos = map(int, (sys.argv[7] if len(sys.argv) > 7 else '0/1').split('/'))
os.makedirs(carpeta, exist_ok=True)
V = forma == 'v'
ADENTRO, TOTAL = 70, 104
C0, C1, C2 = lineal('#ffb167'), lineal('#e0405a'), lineal('#2b0027')
sm = lambda x: (lambda t: t * t * (3 - 2 * t))(max(0., min(1., x)))
mix = lambda a, b, t: a + (b - a) * t
def tramos(l, t):
    """Interpola una lista de (cuadro, valor) con curvas suaves (Catmull-Rom)."""
    i = 0
    while i < len(l) - 2 and t > l[i + 1][0]: i += 1
    (a, x), (b, y) = l[i], l[i + 1]; p = l[max(0, i - 1)]; q = l[min(len(l) - 1, i + 2)]
    u = max(0., min(1., (t - a) / (b - a))); d0 = (y - p[1]) / max(1e-6, b - p[0]) * (b - a); d1 = (q[1] - x) / max(1e-6, q[0] - a) * (b - a)
    return (2 * u**3 - 3 * u**2 + 1) * x + (u**3 - 2 * u**2 + u) * d0 + (-2 * u**3 + 3 * u**2) * y + (u**3 - u**2) * d1

def textura_del_tubo(ruta):
    """La luz que se cuela por el perfume, pintada en la pared del tubo: vetas a lo largo, la red de brillos que hace el agua
    y tramos más oscuros. Hacia la bomba se apaga a vino, para que ahí mande el metal. Da la vuelta sin costura."""
    if os.path.exists(ruta): return ruta
    A, L = 2048, 6144; g = np.random.default_rng(3); fa = np.fft.fftfreq(A) * A; fl = np.fft.rfftfreq(L) * L
    def ruido(a, l, p=1.):  # nubes con a bultos por vuelta y l a lo largo
        F = np.fft.rfft2(g.standard_normal((A, L))); k = np.sqrt((fa[:, None] / a) ** 2 + (fl[None] / l) ** 2); x = np.fft.irfft2(F * np.exp(-k ** 2 * .5) * (k + .03) ** (-p) , s=(A, L)); return (x - x.mean()) / x.std()
    vetas = ruido(34, 26, .6) * .55 + ruido(90, 60, .5) * .45; n1, n2 = ruido(9, 46, .4), ruido(20, 110, .4)
    red = np.maximum(0, 1 - np.abs(n1 + .35 * vetas) * 1.9) ** 3.2 + .7 * np.maximum(0, 1 - np.abs(n2) * 2.0) ** 3.2; y = np.linspace(0, 52, L)[None]
    v = .30 + .13 * vetas + .10 * ruido(3, 14, .5) + .46 * red
    v *= .80 + .20 * np.sin(y * 1.15 + np.sin(y * .37) * 2)
    q = np.clip(v, 0, 1.25); puntos = np.array([0, .20, .40, .62, .85, 1.25]); col = np.array([[x * .22 for x in C2], [.10, .004, .022], [x * .52 for x in C1], [.98, .26, .13], [1., .62, .30], [1.25, 1.08, .82]])
    rgb = np.stack([np.interp(q, puntos, col[:, c]) for c in range(3)], -1); k = np.clip((y - 25.) / 6.5, 0, 1)[..., None]; k = k * k * (3 - 2 * k); vino = rgb * np.array([.55, .20, .30]); vino = vino * .62; rgb = rgb * (1 - k) + vino * k
    x = np.clip(rgb, 0, 1); x = np.where(x <= .0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - .055); im = bpy.data.images.new('t', A, L); p = np.ones((L, A, 4), np.float32); p[..., :3] = x.transpose(1, 0, 2); im.pixels.foreach_set(p.ravel()); im.filepath_raw = ruta; im.file_format = 'PNG'; im.save(); return ruta

# ── Adentro ────────────────────────────────────────────────────────────────────────────────────
Y = [(0, -13.), (9, -7.), (16, -2.2), (21, 1.6), (27, 9.), (34, 20.), (40, 27.4), (45, 31.2), (52, 36.6), (59, 42.4), (64, 46.8), (67, 49.0), (69, 49.98)]
def dobla(y):
    """Los tubos de verdad vienen doblados."""
    t = np.clip((np.asarray(y, float) - 2.) / 24., 0, 1); b = np.sin(t * np.pi) ** 2; return 1.9 * b, -1.1 * b * np.cos(t * 2.2)
def adentro():
    random.seed(11); e = empieza(W, H, M, rebotes=6, vista='Khronos PBR Neutral', aspecto='None'); e.view_settings.exposure = .06; e.cycles.adaptive_threshold = .05; e.cycles.glossy_bounces = 3
    # el perfume alrededor: hondo abajo, dorado arriba, con la luz entrando en rayos
    t = e.world.node_tree; bg = t.nodes['Background']; c = t.nodes.new('ShaderNodeTexCoord'); s = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(c.outputs['Generated'], s.inputs[0])
    r = t.nodes.new('ShaderNodeValToRGB'); q = r.color_ramp.elements; q[0].position, q[1].position = .12, .92; q[0].color = (*[x * .8 for x in C2], 1); q[1].color = (*C0, 1); k = q.new(.52); k.color = (*[x * .62 for x in C1], 1)
    no = t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 2.2; no.inputs['Detail'].default_value = 3; mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2.4, .5, .35); t.links.new(c.outputs['Generated'], mp.inputs[0]); t.links.new(mp.outputs[0], no.inputs['Vector'])
    a = t.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = .5; a.inputs[2].default_value = .25; t.links.new(s.outputs[2], a.inputs[0])
    b = t.nodes.new('ShaderNodeMath'); b.operation = 'MULTIPLY_ADD'; b.inputs[1].default_value = .5; t.links.new(no.outputs[0], b.inputs[0]); t.links.new(a.outputs[0], b.inputs[2]); t.links.new(b.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .85
    # el tubo: plástico que deja pasar la luz, cortado en V para que no se pegue al fondo del frasco
    n = Nodos('tubo'); im = bpy.data.images.load(textura_del_tubo(f'{carpeta}/../tubo.png')); ti = n('ShaderNodeTexImage'); ti.image = im; ti.interpolation = 'Cubic'
    em = n('ShaderNodeEmission', Strength=1.); n.une(ti, 0, em, 'Color'); gl = n('ShaderNodeBsdfGlossy', Roughness=.10); em.inputs['Strength'].default_value = 1.45; fr = n('ShaderNodeMixShader', Fac=.05); n.une(em, 0, fr, 1); n.une(gl, 0, fr, 2); n.superficie(fr)
    def torno(perfil, vueltas=160, punta=None):
        a = np.linspace(0, 2 * np.pi, vueltas, endpoint=False); vs, fs = [], []
        for i, (y, rad) in enumerate(perfil):
            yy = np.full(vueltas, y) + (punta(a) * max(0., 1 - i / 14.) if punta else 0); dx, dz = dobla(yy); vs.append(np.stack([rad * np.cos(a) + dx, yy, rad * np.sin(a) + dz], 1))
        for i in range(len(perfil) - 1):
            for j in range(vueltas): j2 = (j + 1) % vueltas; fs.append((i * vueltas + j, i * vueltas + j2, (i + 1) * vueltas + j2, (i + 1) * vueltas + j))
        return np.concatenate(vs), fs
    corte = lambda a: 1.5 * np.abs(np.cos(a))
    dentro = [(-.0 + .12 * i, 1.0) for i in range(15)] + [(y, 1.0 + .012 * math.sin(y * 2.2)) for y in np.linspace(1.9, 28, 120)] + [(29.0, .74), (29.6, .60), (30.2, .62), (30.9, 1.10), (31.6, 1.52), (45.4, 1.52), (46.2, 1.1), (46.8, .62), (50.2, .60)]
    fuera = [(-.0 + .12 * i, 1.24) for i in range(15)] + [(3.0, 1.24), (28., 1.24)]
    vd, fd = torno(dentro, punta=corte); md = malla('dentro', vd, fd); uv = md.uv_layers.new(); idx = np.array([v for q_ in fd for v in q_])
    iy = np.repeat([y for y, _ in dentro], 160); ia = np.tile(np.arange(160) / 160, len(dentro)); u_ = ia[idx].reshape(-1, 4); u_[(u_.max(1) - u_.min(1)) > .5] = np.where(u_[(u_.max(1) - u_.min(1)) > .5] < .5, u_[(u_.max(1) - u_.min(1)) > .5] + 1, u_[(u_.max(1) - u_.min(1)) > .5])
    uv.data.foreach_set('uv', np.stack([u_.ravel(), iy[idx] / 52.], 1).astype(np.float32).ravel()); objeto('dentro', md, n.m)
    p = Nodos('plastico'); pr = p('ShaderNodeBsdfPrincipled', Base_Color=(1., .86, .80, 1), Roughness=.16, IOR=1.18); pr.inputs['Transmission Weight'].default_value = .82; p.superficie(pr); afu = objeto('fuera', malla('fuera', *torno(fuera, punta=corte)), p.m)
    vs, fs = torno([(0, 1.0), (0, 1.24)], punta=corte); borde = Nodos('borde'); ee = borde('ShaderNodeEmission', Strength=.95); bn = borde('ShaderNodeTexNoise', Scale=2.4, Detail=4.); br = borde('ShaderNodeValToRGB'); br.color_ramp.elements[0].position, br.color_ramp.elements[1].position = .35, .68; br.color_ramp.elements[0].color = (*[v * .7 for v in C1], 1); br.color_ramp.elements[1].color = (1, .80, .60, 1); borde.une(bn, 0, br, 0); borde.une(br, 0, ee, 'Color'); borde.superficie(ee); objeto('borde', malla('borde', vs, fs), borde.m)
    # el metal
    def metal(nom, color, ru):
        a = Nodos(nom); pp = a('ShaderNodeBsdfPrincipled', Metallic=1., Base_Color=(*color, 1)); nn = a('ShaderNodeTexNoise', Scale=11., Detail=6.); mr = a('ShaderNodeMapRange', To_Min=ru * .5, To_Max=ru * 1.7); a.une(nn, 0, mr, 0); a.une(mr, 0, pp, 'Roughness'); return a.superficie(pp)
    acero, balin = metal('acero', (.99, .80, .58), .12), metal('balin', (.97, .95, .94), .045)
    esfera = primitiva('uv_sphere', segments=96, ring_count=64, radius=.56, location=(0, 29.9, 0)); esfera.data.materials.append(balin)
    res = objeto('resorte', bpy.data.meshes.new('resorte'), acero)
    def resorte(k):
        c = sm((k - 45) / 18); fin = 45.2; ini = mix(31.9, 36.6, c); VUELTAS, N, L = 10.5, 720, 18
        a = np.linspace(0, VUELTAS * 2 * np.pi, N) + c * 1.3; y = np.linspace(ini, fin, N); R = 1.16; g = .125
        P = np.stack([R * np.cos(a), y, R * np.sin(a)], 1); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; Q = np.stack([np.cos(a), np.zeros(N), np.sin(a)], 1); B = np.cross(T, Q); u = np.linspace(0, 2 * np.pi, L, endpoint=False)
        v = (P[:, None] + g * (np.cos(u)[None, :, None] * Q[:, None] + np.sin(u)[None, :, None] * B[:, None])).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(N - 1), np.arange(L), indexing='ij'); j2 = (j + 1) % L; ff = np.stack([i * L + j, i * L + j2, (i + 1) * L + j2, (i + 1) * L + j], -1).reshape(-1, 4)
        viejo = res.data; m = malla('resorte', v, ff); m.materials.append(acero); res.data = m; bpy.data.meshes.remove(viejo)
    # la boquilla: tres ranuras en espiral que hacen girar el perfume antes de salir
    n = Nodos('boquilla'); co = n('ShaderNodeTexCoord'); sp = n('ShaderNodeSeparateXYZ'); n.une(co, 'Object', sp, 0)
    ang = n.mate('ARCTAN2', (sp, 2), (sp, 0)); rad = n.mate('SQRT', n.mate('ADD', n.mate('MULTIPLY', (sp, 0), (sp, 0)), n.mate('MULTIPLY', (sp, 2), (sp, 2)))); fase = n('ShaderNodeValue'); fase.name = 'fase'
    esp = n.mate('SINE', n.mate('ADD', n.mate('ADD', n.mate('MULTIPLY', ang, 3.), n.mate('MULTIPLY', n.mate('LOGARITHM', n.mate('ADD', rad, .02), 2.718), 4.6)), (fase, 0)))
    v = n.mate('MULTIPLY', n.mate('MAXIMUM', n.mate('ADD', esp, .15), .0), n.mate('ADD', .25, n.mate('DIVIDE', .20, n.mate('ADD', rad, .06))))
    rr = n('ShaderNodeValToRGB'); q = rr.color_ramp.elements; q[0].position, q[1].position = .02, .95; q[0].color = (.018, .001, .012, 1); q[1].color = (1, .83, .55, 1); k = q.new(.40); k.color = (*C1, 1); n.t.links.new(v[0].outputs[0], rr.inputs[0]); em = n('ShaderNodeEmission', Strength=1.35); n.une(rr, 0, em, 'Color'); n.superficie(em)
    dis = primitiva('circle', vertices=128, radius=.62, fill_type='NGON', rotation=(math.pi / 2, 0, 0), location=(0, 50.2, 0)); 
    for vv in dis.data.vertices: vv.co = (vv.co.x, vv.co.z, vv.co.y)
    dis.rotation_euler = (0, 0, 0); dis.data.materials.append(n.m)
    hoyo = primitiva('circle', vertices=64, radius=.085, fill_type='NGON', location=(0, 50.17, 0)); hoyo.rotation_euler = (math.pi / 2, 0, 0); hh = Nodos('hoyo'); he = hh('ShaderNodeEmission', Color=(1, .93, .82, 1), Strength=16.); hoyo.data.materials.append(hh.superficie(he))
    # la luz que viene de la salida y dibuja la orilla del metal
    luz('fin', 'POINT', (0, 45.4, 0), (0, 0, 0), 62, (1, .70, .42), .22); luz('valvula', 'POINT', (-.75, 32.6, .8), (0, 0, 0), 14, (1, .50, .40), .2); frente = luz('frente', 'POINT', (0, 0, 0), (0, 0, 0), 2.2, (1, .62, .55), .3)
    # burbujas: aire adentro del perfume
    b = Nodos('burbuja'); b.superficie(b('ShaderNodeBsdfGlass', Roughness=0., IOR=.76)); burb = []
    for i in range(260):
        y = random.uniform(-13, 28); fueraDe = y < 0; R = random.uniform(1.5, 5.) if fueraDe else random.uniform(.12, .93); a = random.uniform(0, 6.283); g = random.choice([.018, .025, .04, .06, .09] + ([.16, .24] if fueraDe else [.13])); dx, dz = dobla(y); o = primitiva('uv_sphere', segments=28, ring_count=18, radius=g, location=(R * math.cos(a) + float(dx), y, R * math.sin(a) + float(dz))); o.data.materials.append(b.m); burb.append((o, Vector(o.location), g))
    cam = camara(e, (0, -15, 0), (0, 0, 0), 23 if V else 17, 2.0); foco = cam.data.dof
    def pon(k, dt=0.):
        y = tramos(Y, k); g = sm((k - 12) / 10)
        x = mix(-.55 if V else -1.3, 0, g) + (.16 * math.sin(k * .21) if k < 44 else .10 * math.sin(k * .3) * (1 - sm((k - 58) / 8))); z = mix(-1.5, 0, g) + (.12 * math.cos(k * .17) if k < 44 else .0)
        mx, mz = .10 * math.sin(k * .13), mix(.55, .0, g)
        dx, dz = map(float, dobla(y)); fx, fz_ = map(float, dobla(y + 4.2)); x += dx; z += dz
        cam.location = (x, y, z); cam.rotation_euler = (Vector((mx + fx, y + 5.2, mz + fz_)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.rotation_euler.rotate_axis('Z', math.radians(mix(-9, 20, k / 69)))
        cam.data.lens = tramos([(0, 25), (21, 21), (36, 16), (48, 17), (58, 21), (64, 25), (69, 30)], k) * (1 if V else .74)
        cam.data.dof.aperture_fstop = tramos([(0, 2.), (14, 3.), (22, 9.), (36, 9.), (44, 2.4), (69, 2.)], k); foco.focus_distance = tramos([(0, 12), (12, 6), (26, 5), (41, 1.9), (50, 3.6), (62, 3.), (69, .6)], k)
        afu.hide_render = k > 21
        s = sm((k - 40.) / 6); esfera.location = (.80 * s, 29.95 + 3.4 * s, -.66 * s); esfera.rotation_euler = (k * .3, 0, k * .2)
        resorte(k); frente.location = (x + .3, y - .2, z + .5); n.t.nodes['fase'].outputs[0].default_value = -k * .55
        for o, p0, gg in burb: o.location = (p0.x + .05 * math.sin(k * .3 + p0.y), p0.y + (.10 + .5 * gg) * k * (1 if p0.y > 0 else .25), p0.z + (0 if p0.y > 0 else k * .02))
    return e, cam, pon

# ── Afuera ─────────────────────────────────────────────────────────────────────────────────────
def afuera():
    random.seed(5); rng = np.random.default_rng(5); e = empieza(W, H, M, rebotes=7, vista='Khronos PBR Neutral', aspecto='None'); e.cycles.adaptive_threshold = .05; cielo(e, (.40, .47, .95), .34); e.view_settings.exposure = -.18
    sol = luz('sol', 'SUN', (-7, -4.4, 6.2), (0, 0, 0), 5.0, (1, .735, .42), .007)
    w = primitiva('plane', size=70, rotation=(math.pi / 2, 0, 0), location=(0, 14, 0)); w.data.materials.append(pared(TEX))
    # la sombra del frasco y del dedo que lo presiona: de ahí acabas de salir. Se ve la sombra, no el frasco
    v = Nodos('vidrio-sombra'); vi = v('ShaderNodeTexImage'); vi.image = bpy.data.images.load(f'{TEX}/vidriera.png'); vi.extension = 'EXTEND'; tr = v('ShaderNodeBsdfTransparent'); mas = v('ShaderNodeMixRGB', {'blend_type': 'MULTIPLY'}, Fac=1.); mas.inputs[2].default_value = (1.75, .86, .24, 1); v.une(vi, 0, mas, 1); v.une(mas, 0, tr, 'Color'); v.superficie(tr)
    ne = Nodos('tapa'); ne.superficie(ne('ShaderNodeBsdfDiffuse', Color=(0, 0, 0, 1)))
    d = (Vector((0, 0, 0)) - Vector((-7, -4.4, 6.2))).normalized(); L = 15.
    def sombra(x, z, w_, h_, mat, r1=.0, r2=None, gira=0.):
        """Una silueta plana, paralela a la pared: su sombra sale con la misma forma."""
        r2 = r1 if r2 is None else r2; p = []
        for cx, cz, rr_, a0 in ((w_ / 2, h_ / 2, r1, 0), (-w_ / 2, h_ / 2, r1, 90), (-w_ / 2, -h_ / 2, r2, 180), (w_ / 2, -h_ / 2, r2, 270)):
            for q_ in range(13): a = math.radians(a0 + 90 * q_ / 12); p.append((cx - math.copysign(rr_, cx) + rr_ * math.cos(a), 0, cz - math.copysign(rr_, cz) + rr_ * math.sin(a)))
        ms = malla('s', p, [list(range(len(p)))], False); uv = ms.uv_layers.new(); [setattr(uv.data[i_], 'uv', (p[i_][0] / w_ + .5, p[i_][2] / h_ + .5)) for i_ in range(len(p))]; o = objeto('s', ms, mat, Vector((x, 14, z)) - d * L); o.rotation_euler = (0, gira, 0)
        o.visible_camera = o.visible_glossy = o.visible_transmission = o.visible_diffuse = False
    def silueta(puntos, x, z, gira=0.):
        o = objeto('s', malla('s', [(a, 0, b) for a, b in puntos], [list(range(len(puntos)))], False), ne.m, Vector((x, 14, z)) - d * L); o.rotation_euler = (0, gira, 0); o.visible_camera = o.visible_glossy = o.visible_transmission = o.visible_diffuse = False
    ox, oz = (.55, -.85) if V else (3.8, -.6)
    sombra(ox, oz - 1.75, 3.0, 3.3, v.m, .55, .30); sombra(ox, oz + .07, 1.30, .36, ne.m, .05); sombra(ox, oz + .34, .62, .30, ne.m, .02); sombra(ox, oz + .78, 1.02, .70, ne.m, .16, .05)
    # la mano: el índice presiona y los otros dedos van doblados
    largo = np.array([0, .03, .10, .22, .40, .62, .86, 1.12, 1.45, 1.80, 2.08, 2.40, 3.0, 3.7, 4.6, 6.]); medio = np.array([.02, .15, .26, .325, .35, .345, .372, .345, .35, .385, .405, .385, .41, .47, .56, .62]); fino = np.linspace(0, 6., 90); mm = np.interp(fino, largo, medio); mm = np.convolve(np.pad(mm, 3, 'edge'), np.ones(7) / 7, 'valid'); mm[0] = .04
    silueta([(m_, y_) for y_, m_ in zip(fino, mm)] + [(-m_ * .98, y_) for y_, m_ in reversed(list(zip(fino, mm)))], ox + .02, oz + 1.09, .13)
    for dx, y0, an, gi in ((.80, 1.86, .40, .20), (1.50, 2.30, .40, .26), (-.95, 2.75, .44, -.30)):
        a_ = np.linspace(-np.pi, 0, 26); silueta([(an * math.cos(q_), an * 1.25 * math.sin(q_) + an * 1.2) for q_ in a_] + [(an * 1.05, 5.), (-an * 1.05, 5.)], ox + dx, oz + 1.09 + y0 - .5, gi)
    # las gotas: salen en cono y el aire las frena
    def viva(c, g): m = max(c); return tuple(max(.004, (x / m) ** g) for x in c)
    g1 = liquido('gota', tuple(.62 + .38 * a for a in viva(C0, 1.)), viva(C1, 1.1)); base = primitiva('ico_sphere', subdivisions=3, radius=1.); base.data.materials.append(g1); base.hide_render = True
    N = 2300; gotas = []
    for i in range(N):
        a, u = rng.uniform(0, 6.283), rng.uniform(0, 1) ** .6; ap = .50 * u * (1 if V else 1.6); r = float(np.clip(rng.lognormal(-3.75, .70), .010, .20)); al = rng.uniform(5.6, 12.6) * (1 - .22 * u); o = bpy.data.objects.new('g', base.data); e.collection.objects.link(o); o.scale = (r, r, r); gotas.append((o, Vector((math.sin(ap) * math.cos(a), math.cos(ap), math.sin(ap) * math.sin(a))), al, r, rng.uniform(.75, 1.3)))
    cam = camara(e, (0, 0, 0), (0, 10, 0), 28 if V else 24, 1.3)
    def pon(k, dt=0.):
        t = .05 + .95 * (k - ADENTRO) / (TOTAL - 1 - ADENTRO); av = 1 - math.exp(-3.4 * t)
        y = 5.4 * av / (1 - math.exp(-3.4)); cam.location = (0, y, 0); cam.rotation_euler = (math.pi / 2, math.radians(20 * math.exp(-4.5 * t)), 0)
        cam.data.lens = mix(16, 28, sm(t * 1.5)) * (1 if V else .82); cam.data.dof.focus_distance = mix(3.2, 6.2, sm(t))
        for o, di, al, r, vel in gotas:
            s = 1 - math.exp(-(3.1 * vel) * (t + .045)); p = di * al * s; ce = (p - cam.location).length; o.hide_render = ce < r + .16 or (t > .45 and r / ce > .055); p.z -= .30 * t * t * (.4 + r * 4); o.location = p; es = 1 + 2.4 * math.exp(-9 * t); o.scale = (r, r * es, r); o.rotation_euler = di.to_track_quat('Y', 'Z').to_euler()
    return e, cam, pon

lista = list(range(int(cuales.split('-')[0]), int(cuales.split('-')[1]) + 1)) if '-' in cuales else [int(x) for x in cuales.split(',')]
for escena, van in ((adentro, [k for k in lista if k < ADENTRO]), (afuera, [k for k in lista if k >= ADENTRO])):
    van = sorted(van, key=lambda k: (0 if k % 8 == 0 or k in (69, 103) else 1 if k % 4 == 0 else 2 if k % 2 == 0 else 3, k))
    van = [k for i, k in enumerate(van) if i % todos == yo and not os.path.exists(f'{carpeta}/{forma}{k:03d}.png')]
    if not van: continue
    e, cam, pon = escena()
    e.render.use_motion_blur = True; e.render.motion_blur_shutter = .24 if escena is adentro else .5
    for k in van:
        t = time.time()
        # la estela sale de mover la cámara de un cuadro al otro
        for d in (-.5, .5):
            e.frame_set(1 if d < 0 else 2); pon(k + d * .9); cam.keyframe_insert('location', frame=e.frame_current); cam.keyframe_insert('rotation_euler', frame=e.frame_current)
        e.frame_set(1, subframe=.5); saca(e, f'{carpeta}/{forma}{k:03d}.png'); cam.animation_data_clear(); print(k, round(time.time() - t, 1), 's', flush=True)
