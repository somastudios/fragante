"""El frasquito · se arma solo al deslizar: cae la gota, sube el vidrio, entra la bomba, se pega la etiqueta y cae la tapa.

   python frasquito.py <carpeta> arma <alto> <muestras> <cuadros: a-b | a,b> [i/n]
   python frasquito.py <carpeta> piezas <alto> <muestras>     vidrio, bomba y tapa sueltas, para el que se sirve en la página

   Para que la sombra y la luz de color también viajen con transparencia, se renderiza contra una pared lisa de color conocido
   y luego se despeja: cada pixel queda con el alfa más chico que, puesto sobre esa pared, da lo mismo que el render."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mundo import *

carpeta, que = sys.argv[1], sys.argv[2]; os.makedirs(carpeta, exist_ok=True)
TEX = os.environ.get('TEX', os.path.join(os.path.dirname(carpeta.rstrip('/')), 'tex'))
H = int(sys.argv[3]); M = int(sys.argv[4]); TOTAL = 60
C0, C1, C2 = lineal('#ffb167'), lineal('#e0405a'), lineal('#2b0027')
R, RI, BASE, BOCA = .85, .73, .24, 3.93          # 1 = 10 mm; el de 5 ml
NIVEL = BASE + 2.985
sm = lambda x: (lambda t: t * t * (3 - 2 * t))(max(0., min(1., x)))
sale = lambda x: 1 - (1 - max(0., min(1., x))) ** 3
mix = lambda a, b, t: a + (b - a) * t
def rebota(x, k=1.9): x = max(0., min(1., x)) - 1; return x * x * ((k + 1) * x + k) + 1

def torno(perfil, n=128):
    """Una figura de revolución: lista de (radio, z)."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); v = [(r * np.cos(q), r * np.sin(q), z) for r, z in perfil for q in a]; f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(perfil) - 1) for j in range(n)]
    return v, f
def redondea(p, r=.03, n=5):
    """Le quita el filo a cada esquina del perfil: un bisel chico atrapa la luz."""
    s = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        a, b, c = map(np.array, (a, b, c)); u, w = a - b, c - b; lu, lw = np.linalg.norm(u), np.linalg.norm(w); q = min(r, lu * .45, lw * .45); A, B = b + u / max(lu, 1e-9) * q, b + w / max(lw, 1e-9) * q
        s += [tuple((1 - t) ** 2 * A + 2 * t * (1 - t) * b + t * t * B) for t in np.linspace(0, 1, n)]
    return s + [p[-1]]

def con_sombra(n, cuerpo, tinte):
    """Lo transparente deja pasar el sol pintado de su color: así el perfume mancha la pared."""
    lp = n('ShaderNodeLightPath'); lw = n('ShaderNodeLayerWeight', Blend=.35); r = n('ShaderNodeValToRGB'); q = r.color_ramp.elements; q[0].color = (*tinte, 1); q[1].color = (*[x * .30 for x in tinte], 1); q[1].position = .92; n.une(lw, 1, r, 0)
    t = n('ShaderNodeBsdfTransparent'); n.une(r, 0, t, 'Color'); m = n('ShaderNodeMixShader'); n.une(lp, 1, m, 0); n.une(cuerpo, 0, m, 1); n.une(t, 0, m, 2); return n.superficie(m)
def materiales():
    v = Nodos('vidrio'); g = v('ShaderNodeBsdfGlass', Roughness=0., IOR=1.46, Color=(.97, .985, .98, 1)); vidrio = con_sombra(v, g, (.90, .92, .92))
    p = Nodos('perfume'); co = p('ShaderNodeTexCoord'); s = p('ShaderNodeSeparateXYZ'); p.une(co, 'Generated', s, 0); r = p('ShaderNodeValToRGB'); q = r.color_ramp.elements; q[0].color = (.97, .13, .15, 1); q[1].color = (1., .74, .42, 1); q[0].position, q[1].position = .0, 1.; k_ = q.new(.45); k_.color = (1., .42, .24, 1); p.une(s, 2, r, 0)
    g = p('ShaderNodeBsdfGlass', Roughness=0., IOR=1.36); p.une(r, 0, g, 'Color'); em = p('ShaderNodeEmission', Strength=.10); p.une(r, 0, em, 'Color'); ad = p('ShaderNodeAddShader'); p.une(g, 0, ad, 0); p.une(em, 0, ad, 1); perfume = con_sombra(p, ad, (1., .40, .16))
    o = Nodos('oro'); b = o('ShaderNodeBsdfPrincipled', Metallic=1., Base_Color=(.92, .63, .27, 1), Roughness=.20); oro = o.superficie(b)
    k = Nodos('negro'); nn = k('ShaderNodeTexNoise', Scale=26., Detail=3.); mr = k('ShaderNodeMapRange', To_Min=.20, To_Max=.34); k.une(nn, 0, mr, 0); b = k('ShaderNodeBsdfPrincipled', Base_Color=(.010, .008, .012, 1)); k.une(mr, 0, b, 'Roughness'); b.inputs['Coat Weight'].default_value = .5; b.inputs['Coat Roughness'].default_value = .08; negro = k.superficie(b)
    l = Nodos('plastico'); b = l('ShaderNodeBsdfPrincipled', Base_Color=(.95, .93, .90, 1), Roughness=.25, IOR=1.2); b.inputs['Transmission Weight'].default_value = .85; plastico = l.superficie(b)
    e = Nodos('etiqueta'); u = e('ShaderNodeUVMap'); t = e('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TEX}/etiqueta.png'); e.une(u, 0, t, 'Vector'); d = e('ShaderNodeTexImage'); d.image = bpy.data.images.load(f'{TEX}/etiqueta-oro.png'); d.image.colorspace_settings.name = 'Non-Color'; e.une(u, 0, d, 'Vector')
    a = e('ShaderNodeBsdfPrincipled', Roughness=.75); e.une(t, 0, a, 'Base Color'); b = e('ShaderNodeBsdfPrincipled', Metallic=1., Base_Color=(.90, .60, .25, 1), Roughness=.24); m = e('ShaderNodeMixShader'); e.une(d, 0, m, 0); e.une(a, 0, m, 1); e.une(b, 0, m, 2); etiqueta = e.superficie(m)
    return dict(vidrio=vidrio, perfume=perfume, oro=oro, negro=negro, plastico=plastico, etiqueta=etiqueta)
VIDRIO = lambda boca: redondea([(0, 0), (R - .10, 0), (R, .10), (R, boca - .25), (R - .16, boca + .02), (R - .22, boca + .10), (R - .22, boca + .34), (R - .33, boca + .34), (R - .33, boca + .08), (RI - .10, boca - .02), (RI, boca - .27), (RI, BASE + .12), (RI - .12, BASE), (0, BASE + .05)], .045)
def bomba(m, boca, tubo=True):
    """El anillo de oro, el botón que se presiona y su tubito."""
    p = bpy.data.objects.new('bomba', None); bpy.context.scene.collection.objects.link(p)
    n = 144; a = np.linspace(0, 2 * np.pi, n * 2, endpoint=False); v, f = [], []; perfil = redondea([(R - .06, 0), (R + .015, .03), (R + .015, .44), (R - .10, .52), (.50, .54)], .03)
    for r, z in perfil: # el anillo va estriado
        rr = r + (.012 * np.cos(a * 60) if .05 < z < .42 and r > .8 else 0); v += list(zip(rr * np.cos(a), rr * np.sin(a), np.full(len(a), z)))
    k = len(a); f = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(len(perfil) - 1) for j in range(k)]
    hijos = [objeto('anillo', malla('anillo', v, f), m['oro']), objeto('boton', malla('boton', *torno(redondea([(.30, .5), (.30, .62), (.485, .64), (.50, .70), (.50, 1.36), (.44, 1.44), (.30, 1.40), (0, 1.37)], .04))), m['negro'])]
    b = primitiva('cylinder', vertices=48, radius=.135, depth=.06, rotation=(math.pi / 2, 0, 0), location=(0, -.49, 1.12)); b.data.materials.append(m['oro']); hijos.append(b)
    b = primitiva('cylinder', vertices=24, radius=.035, depth=.02, rotation=(math.pi / 2, 0, 0), location=(0, -.525, 1.12)); b.data.materials.append(m['negro']); hijos.append(b)
    if tubo: hijos.append(objeto('tubito', malla('tubito', *torno([(.055, .1), (.055, -(boca - BASE) - .12), (.035, -(boca - BASE) - .12), (.035, .1)], 32)), m['plastico']))
    for h in hijos: h.parent = p
    p.location = (0, 0, boca + .02); return p
def tapa(m, boca): return objeto('tapa', malla('tapa', *torno(redondea([(R - .09, 0), (R + .005, .02), (R + .005, 1.98), (R - .07, 2.06), (0, 2.08)], .05))), m['negro'], (0, 0, boca + .50))
def luces(e, contra=True):
    tarde(e, .012)
    # estas dos nada más se ven en el brillo: si tocaran la pared, el cuadro dejaría de ser de un solo color
    for l in (luz('ventana', 'AREA', (-6.5, -6., 5.5), (0, 0, 2.6), 520, (1, .93, .84), 1.5, 7.), luz('orilla', 'AREA', (6., -1.6, 4.), (0, 0, 2.6), 170, (.72, .80, 1), 1., 7.)): l.visible_diffuse = not contra

if que == 'piezas':
    # de frente y sin pared: van encima del perfume de la página
    def pieza(nombre, arma, alto_u, ancho_u, z0, transparente_vidrio=True):
        e = empieza(round(H * ancho_u / alto_u), H, M, True, vista='Khronos PBR Neutral', aspecto='None'); e.cycles.film_transparent_glass = transparente_vidrio; e.cycles.film_transparent_roughness = .3; m = materiales(); luces(e, False); cielo(e, (.80, .78, .80), .26); arma(m)
        c = camara(e, (0, -40, z0 + alto_u / 2), (0, 0, z0 + alto_u / 2)); c.data.type = 'ORTHO'; c.data.ortho_scale = alto_u; saca(e, f'{carpeta}/{nombre}.png'); print(nombre, e.render.resolution_x, e.render.resolution_y)
    if len(sys.argv) < 6 or 'vidrio' in sys.argv[5]: pieza('vidrio', lambda m: objeto('vidrio', malla('vidrio', *torno(VIDRIO(BOCA))), m['vidrio']), 4.6, 2.0, -.12)
    if len(sys.argv) < 6 or 'bomba' in sys.argv[5]: pieza('bomba', lambda m: bomba(m, BOCA, False), 1.8, 2.0, BOCA - .12, False)
    if len(sys.argv) < 6 or 'tapa' in sys.argv[5]: pieza('tapa', lambda m: tapa(m, BOCA), 2.3, 2.0, BOCA + .40, False)
    sys.exit()

# ── Se arma ────────────────────────────────────────────────────────────────────────────────────
W = round(H * .74); yo, todos = map(int, (sys.argv[6] if len(sys.argv) > 6 else '0/1').split('/')); q = sys.argv[5]
lista = list(range(int(q.split('-')[0]), int(q.split('-')[1]) + 1)) if '-' in q else [int(x) for x in q.split(',')]
lista = sorted(lista, key=lambda k: (0 if k % 8 == 0 or k == TOTAL - 1 else 1 if k % 4 == 0 else 2 if k % 2 == 0 else 3, k)); lista = [k for i, k in enumerate(lista) if i % todos == yo and not os.path.exists(f'{carpeta}/f{k:03d}.png')]
if not lista: sys.exit()
e = empieza(W, H, M, rebotes=14); e.cycles.adaptive_threshold = .04; m = materiales(); luces(e)
mu = primitiva('plane', size=60, rotation=(math.pi / 2, 0, 0), location=(0, 1.08, 0)); pm = Nodos('lisa'); mu.data.materials.append(pm.superficie(pm('ShaderNodeBsdfDiffuse', Color=(.855, .835, .815, 1))))
todo = bpy.data.objects.new('todo', None); e.collection.objects.link(todo)
vid = objeto('vidrio', malla('vidrio', *torno(VIDRIO(BOCA))), m['vidrio']); bo = bomba(m, BOCA); ta = tapa(m, BOCA); et = objeto('etiqueta', bpy.data.meshes.new('etiqueta'), m['etiqueta']); per = objeto('perfume', bpy.data.meshes.new('perfume'), m['perfume']); got = objeto('gota', bpy.data.meshes.new('gota'), m['perfume'])
for o in (vid, bo, ta, et, per): o.parent = todo
def cambia(o, v, f, mat, uv=None):
    viejo = o.data; me = malla(o.name, v, f); me.materials.append(mat)
    if uv is not None: c = me.uv_layers.new(); c.data.foreach_set('uv', np.asarray(uv, np.float32)[np.array(f).ravel()].ravel())
    o.data = me; bpy.data.meshes.remove(viejo)
VOL = math.pi * RI ** 2 * (NIVEL - BASE); RG = (VOL * .75 / math.pi) ** (1 / 3)
def pon(k):
    t = k / (TOTAL - 1)
    # la gota: cae, se aplasta tantito y se queda flotando
    a = max(0., min(1., k / 9)); zg = mix(9.2, 5.05, a * a); d = max(0, k - 9); s = 1 + .16 * a * (k < 9) - .30 * math.exp(-d * .42) * math.cos(d * .95) * (k >= 9)
    # el vidrio sube a recibirla, y se vacía adentro
    zv = mix(-7.2, 0, rebota((k - 7) / 12, 1.1)); lleno = sm((k - 17.5) / 10.5); vc = VOL * lleno; nivel = BASE + vc / (math.pi * RI ** 2); rg = max(.001, ((VOL - vc) * .75 / math.pi) ** (1 / 3))
    if lleno > 0: zg = mix(5.05, BOCA + .34 + rg * .70, sm((k - 17.5) / 3))
    todo.location = (0, 0, zv); got.hide_render = lleno > .985; per.hide_render = lleno < .01
    u = np.linspace(0, math.pi, 49); w = np.linspace(0, 2 * np.pi, 96, endpoint=False); v = []; cuello = sm(lleno * 5) * (1 - sm((lleno - .8) * 5))
    for x in u:
        r, z = rg * math.sin(x) / math.sqrt(s), -rg * math.cos(x) * s
        if cuello and z < -rg * .55: r = mix(r, min(r, .34), cuello); z = mix(z, z - .35, cuello * sm((-z / rg - .55) * 2.4))
        v += [(r * math.cos(q) * (1 + .02 * math.sin(3 * q + k * .5)), r * math.sin(q), z) for q in w]
    n = 96; cambia(got, v, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(48) for j in range(n)], m['perfume']); got.location = (0, 0, zg)
    # el perfume adentro: mientras cae se mece y hace menisco
    mece = .16 * math.exp(-max(0, k - 24) * .13) * sm(lleno * 4) * math.sin(k * .92) + (.05 * math.exp(-(k - 47) * .3) * math.sin((k - 47) * 1.1) if k > 47 else 0); rad = [0, .2, .4, .55, .66, .705, RI - .004]; v = [(r * math.cos(q), r * math.sin(q), BASE + .012 + .10 * (r / RI) ** 8) for r in rad for q in w] + [(r * math.cos(q), r * math.sin(q), nivel + mece * r * math.cos(q) + (.055 if r > .7 else 0)) for r in rad[::-1] for q in w]
    if lleno and lleno < .97: # el chorrito
        c = [(r * math.cos(q), r * math.sin(q), z) for r, z in ((.13, nivel - .05), (.085, mix(nivel, BOCA, .4)), (.10, BOCA + .1), (.20, BOCA + .42)) for q in w]; z0 = len(v); v += c
        extra = [(z0 + i * n + j, z0 + i * n + (j + 1) % n, z0 + (i + 1) * n + (j + 1) % n, z0 + (i + 1) * n + j) for i in range(3) for j in range(n)]
    else: extra = []
    cambia(per, v, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rad) * 2 - 1) for j in range(n)] + extra, m['perfume'])
    # la bomba baja girando y se enrosca
    b = sale((k - 24) / 11); bo.location = (0, 0, BOCA + .02 + 5.4 * (1 - b) + .16 * (1 - sm((k - 34) / 4))); bo.rotation_euler = (0, 0, -7.5 * (1 - sm((k - 24) / 14))); [setattr(h, 'hide_render', k < 24) for h in bo.children]
    # la etiqueta llega plana, toca el vidrio y se cierra hacia los lados
    et.hide_render = k < 35; L, AL, RE = 3.36, 2.06, R + .008; en = sm((k - 41) / 7); ap = sale((k - 35) / 7); N = 80; s_ = np.linspace(-L / 2, L / 2, N); lim = max(.02, en * L / 2 * 1.01); q = np.clip(s_, -lim, lim) / RE; libre = s_ - np.clip(s_, -lim, lim); x = RE * np.sin(q) + libre * np.cos(q); y = -RE * np.cos(q) + libre * np.sin(q)
    v = [(X, Y, zz) for zz in (.72, .72 + AL) for X, Y in zip(x, y)]; uv = [(.5 + S / 5.385, vv) for vv in (.0, 1.) for S in s_]; cambia(et, v, [(i, i + 1, N + i + 1, N + i) for i in range(N - 1)], m['etiqueta'], uv); et.location = (0, -5.2 * (1 - ap), -1.6 * (1 - ap)); et.rotation_euler = (.5 * (1 - ap), 0, -.5 * (1 - ap))
    # la tapa cae y rebota
    c = (k - 46) / 6; z = 6.2 * (1 - max(0, c) ** 2) if c < 1 else .42 * abs(math.sin((k - 52) * math.pi / 4)) * math.exp(-(k - 52) * .42) * (k < 60); ta.location = (0, 0, BOCA + .50 + max(0, z)); ta.rotation_euler = (.10 * (1 - min(1, max(0, c))), 0, 0); ta.hide_render = k < 46
    todo.rotation_euler = (0, .035 * math.sin(max(0, k - 52) * .8) * math.exp(-max(0, k - 52) * .35), mix(.55, -.16, sm(k / 59)))
    g = mix(-.20, .13, t); cam.location = (1.12 + 25 * math.sin(g), -25 * math.cos(g), 5.4); cam.rotation_euler = (Vector((1.12, 0, 2.62)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam = camara(e, (0, -25, 5), (0, 0, 2.7), 36 * 25 / 9.3)
def despeja(ruta, pared):
    im = bpy.data.images.load(ruta); w, h = im.size; p = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(h, w, 4); I = p[..., :3]; D = I - pared; a = np.max(np.where(D < 0, -D / pared, D / np.maximum(1 - pared, .02)), -1); a = np.clip((a - .018) / .982, 0, 1); a[a < .004] = 0
    c = np.where(a[..., None] > 0, (I - pared * (1 - a[..., None])) / np.maximum(a[..., None], 1e-4), 0); p[..., :3] = np.clip(c, 0, 1); p[..., 3] = a; s = bpy.data.images.new('s', w, h, alpha=True); s.alpha_mode = 'STRAIGHT'; s.pixels.foreach_set(p.ravel()); s.filepath_raw = ruta; s.file_format = 'PNG'; s.save(); bpy.data.images.remove(im); bpy.data.images.remove(s)
# el color de la pared sola, una vez
ref = f'{carpeta}/pared.npy'
if not os.path.exists(ref):
    pon(0); oc = [o for o in bpy.data.objects if o.type == 'MESH' and o != mu]; ve = [o.hide_render for o in oc]
    for o in oc: o.hide_render = True
    saca(e, f'{carpeta}/pared.png'); im = bpy.data.images.load(f'{carpeta}/pared.png'); p = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(p); np.save(ref, np.median(p.reshape(-1, 4)[:, :3], 0)); print('pared', np.load(ref))
    for o, x in zip(oc, ve): o.hide_render = x
pd = np.load(ref)
for k in lista:
    t0 = time.time(); pon(k); r = f'{carpeta}/f{k:03d}.png'; saca(e, r + '.tmp.png'); despeja(r + '.tmp.png', pd); os.rename(r + '.tmp.png', r); print(k, round(time.time() - t0, 1), 's', flush=True)
