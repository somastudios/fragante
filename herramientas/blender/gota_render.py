"""La gota, parte 2: luz, cámara y render.

   python gota_render.py <mallas> <salida> <vertical|horizontal> <escala> <muestras> <cuadros: a-b o a,b,c>

   Necesita el módulo bpy (pip install bpy). Todo se renderiza en gris: la página lo tiñe con el color
   del perfume. El letrero no lo ve la cámara, solo los rayos que cruzan el líquido: por eso «Fragante»
   nada más se lee adentro de la gota. Una gota voltea lo que tiene detrás, así que el letrero está puesto de cabeza,
   como lo hacen los fotógrafos: adentro se lee derecho. """
import bpy, sys, os, math, time, json
import numpy as np
from mathutils import Vector

mallas, salida, forma, escala, muestras, cuales = sys.argv[-6:]
escala, muestras = float(escala), int(muestras)
AQUI = os.path.dirname(os.path.abspath(__file__))
os.makedirs(salida, exist_ok=True)
CAE = 48                                    # cuadros de la caída; luego toca
TOTAL = CAE + 30

bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
esc.render.engine = 'CYCLES'
esc.render.resolution_x, esc.render.resolution_y = (720, 1280) if forma == 'vertical' else (1280, 720)
esc.render.resolution_percentage = round(100 * escala)
esc.render.fps = 30
esc.render.threads_mode = 'FIXED'; esc.render.threads = int(os.environ.get('HILOS', '4'))
c = esc.cycles
c.device = 'CPU'; c.samples = muestras; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.use_adaptive_sampling = True; c.adaptive_threshold = .03
c.max_bounces = 18; c.transmission_bounces = 18; c.glossy_bounces = 6; c.diffuse_bounces = 1; c.volume_bounces = 0
c.caustics_refractive = False; c.caustics_reflective = False; c.sample_clamp_indirect = 6
esc.view_settings.view_transform = 'Standard'; esc.view_settings.look = 'None'
esc.render.image_settings.file_format = 'PNG'; esc.render.image_settings.color_mode = 'BW'; esc.render.image_settings.color_depth = '16'
esc.world = bpy.data.worlds.new('negro'); esc.world.use_nodes = True
esc.world.node_tree.nodes['Background'].inputs[1].default_value = 0

def nodo(mat, tipo, **k):
    n = mat.node_tree.nodes.new(tipo)
    for a, v in k.items(): n.inputs[a].default_value = v
    return n

# El líquido: transparente, con apenas de sombra para que se note su grueso
liq = bpy.data.materials.new('liquido'); liq.use_nodes = True
nt = liq.node_tree; nt.nodes.clear()
sal = nt.nodes.new('ShaderNodeOutputMaterial')
vid = nt.nodes.new('ShaderNodeBsdfGlass'); vid.inputs['Color'].default_value = (1, 1, 1, 1); vid.inputs['Roughness'].default_value = 0; vid.inputs['IOR'].default_value = 1.37
vol = nt.nodes.new('ShaderNodeVolumeAbsorption'); vol.inputs['Color'].default_value = (.55, .55, .55, 1); vol.inputs['Density'].default_value = .16
nt.links.new(vid.outputs[0], sal.inputs['Surface']); nt.links.new(vol.outputs[0], sal.inputs['Volume'])

def luz(nom, donde, hacia, tam, fuerza, camara=False):
    d = bpy.data.lights.new(nom, 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = tam; d.energy = fuerza
    o = bpy.data.objects.new(nom, d); esc.collection.objects.link(o); o.location = donde
    o.rotation_euler = (Vector(hacia) - Vector(donde)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = camara
    return o

def emite(nom, fuerza):
    m = bpy.data.materials.new(nom); m.use_nodes = True; m.node_tree.nodes.clear()
    s = m.node_tree.nodes.new('ShaderNodeOutputMaterial'); e = m.node_tree.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value = fuerza
    m.node_tree.links.new(e.outputs[0], s.inputs[0]); return m

vertical = forma == 'vertical'
cam = bpy.data.cameras.new('camara'); co = bpy.data.objects.new('camara', cam); esc.collection.objects.link(co); esc.camera = co
cam.sensor_fit = 'VERTICAL'; cam.lens = 62 if vertical else 70; cam.sensor_height = 36
cam.dof.use_dof = True; cam.dof.aperture_fstop = .55
foco = bpy.data.objects.new('foco', None); esc.collection.objects.link(foco); cam.dof.focus_object = foco

# Luz de macro sobre negro. Son tarjetas con la orilla difuminada, no focos: el reflejo entra y sale suave.
# La cámara no las ve; las ven los reflejos y los rayos que cruzan el líquido.
D = 21 if vertical else 16.5

def tarjeta(nom, donde, hacia, tam, fuerza, filo=1.6, refleja=True, cruza=True):
    """Un rectángulo que brilla más en medio. filo: qué tan rápido se apaga hacia la orilla."""
    m = bpy.data.materials.new(nom); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o_ = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission'); uv = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(uv.outputs['UV'], sp.inputs[0])
    def mate(op, a, b=None):
        n = t.nodes.new('ShaderNodeMath'); n.operation = op
        for i, x in enumerate((a, b)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: t.links.new(x, n.inputs[i])
        return n.outputs[0]
    lado = lambda c: mate('POWER', mate('SINE', mate('MULTIPLY', c, math.pi)), filo)
    t.links.new(mate('MULTIPLY', mate('MULTIPLY', lado(sp.outputs[0]), lado(sp.outputs[1])), fuerza), e.inputs[1]); t.links.new(e.outputs[0], o_.inputs[0])
    me = bpy.data.meshes.new(nom); w, h = tam[0] / 2, tam[1] / 2
    me.from_pydata([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], [], [(0, 1, 2, 3)]); l = me.uv_layers.new()
    for i, q in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): l.data[i].uv = q
    me.materials.append(m); ob = bpy.data.objects.new(nom, me); esc.collection.objects.link(ob); ob.location = donde
    ob.rotation_euler = (Vector(hacia) - Vector(donde)).to_track_quat('Z', 'Y').to_euler()
    ob.visible_camera = False; ob.visible_shadow = False; ob.visible_glossy = refleja; ob.visible_transmission = cruza; ob.visible_diffuse = False
    return ob

luces = [
    tarjeta('izq', (-10 if vertical else -17, 5, 5 if vertical else 7), (0, 0, 1.5), (5.5, 15) if vertical else (8, 17), 7.5 if vertical else 9, 1.1),
    tarjeta('der', (10.5 if vertical else 17.5, 4, 5 if vertical else 7), (0, 0, 1.5), (3.6, 14) if vertical else (6, 16), 6.0 if vertical else 7.5, 1.1),
    tarjeta('arriba', (1, 9, 15), (0, 0, 0), (15, 3.2), 4.5, 1.3, cruza=False),
    tarjeta('frente', (-8, -15, 11), (0, 0, 1), (5, 5), 2.2, 1.5, cruza=False),
]
# La tarjeta de atrás, como la que pone un fotógrafo detrás del frasco: solo la ve lo que cruza el líquido.
fondo = tarjeta('fondo', (0, 14, 2.5), (0, 0, 2.5), (22, 20), .36, 2.2, refleja=False)
piso = tarjeta('piso', (0, 1.5, -7), (0, 0, 0), (17, 17), .55, 2.4, refleja=False)

# El letrero, solo para los rayos que cruzan el líquido
bpy.ops.wm.append  # (el svg se importa como curvas a mano: el módulo no trae el importador)
sys.path.insert(0, AQUI)
from svg_curvas import curvas
letrero = curvas(os.path.join(AQUI, 'fragante.svg'), esc)
letrero.data.materials.append(emite('letrero', 1.6))
letrero.rotation_euler = (math.pi / 2, math.pi, 0)   # de cabeza: la gota lo endereza
letrero.visible_camera = False; letrero.visible_shadow = False; letrero.visible_diffuse = False; letrero.visible_glossy = False

liquido = None
def pone_malla(v, f, suave=True):
    global liquido
    if liquido:
        me = liquido.data; bpy.data.objects.remove(liquido); bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new('liquido'); me.from_pydata([], [], []) 
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel())
    me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, len(f) * 3, 3, dtype=np.int32))
    me.update(calc_edges=True); me.validate()
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    me.materials.append(liq); liquido = bpy.data.objects.new('liquido', me); esc.collection.objects.link(liquido)

sm = lambda x: max(0., min(1., x)) ** 2 * (3 - 2 * max(0., min(1., x)))
mix = lambda a, b, t: a + (b - a) * t

SOL = .34                                   # en este punto de la caída se rompe el hilo

def busca_radios(z, f):
    """El radio en cada altura: donde la función f(r, z) cambia de signo."""
    lo, hi = np.zeros_like(z), np.full_like(z, 1.6)
    for _ in range(24):
        m = (lo + hi) / 2; dentro = f(m, z) < 0
        lo = np.where(dentro, m, lo); hi = np.where(dentro, hi, m)
    return (lo + hi) / 2

def une(a, b, k=.55):
    """Dos formas pegadas con una curva, como se pega el agua."""
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6

def gira(rr, z, n=220):
    """Un perfil vuelto malla."""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); C, S = np.cos(a), np.sin(a)
    V = np.stack([np.outer(rr, C), np.outer(rr, S), np.repeat(z[:, None], n, 1)], -1).reshape(-1, 3)
    m = len(z); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); j2 = (j + 1) % n
    p, q_, r, s = i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j
    return V, np.concatenate([np.stack([p, q_, r], -1).reshape(-1, 3), np.stack([p, r, s], -1).reshape(-1, 3)])

def hilo(z, z0, R, k):
    """El grueso del cuello a cada altura; arriba se va ensanchando."""
    return mix(.46, .012, k ** 1.6) + .10 * np.maximum(0., z - z0 - R - .2) ** 1.5 * mix(1., .35, k)

def gota_que_cae(q):
    """q de 0 a 1. Cuelga, se adelgaza el cuello, se rompe el hilo y cae meneándose. Regresa malla y centro.
    Al romperse no hay salto: el hilo de arriba se recoge, la puntita de abajo se la traga la gota y eso la aplasta."""
    if q < SOL:
        k = q / SOL; R = mix(.80, 1.0, sm(k * 1.15)); z0 = 9.0 - 1.15 * sm(k) - .55 * k ** 5
        z = np.linspace(z0 - R, z0 + 4.2, 420)
        rr = busca_radios(z, lambda r, z: np.where(z > z0, une(np.hypot(r, z - z0) - R, r - hilo(z, z0, R, k)), np.hypot(r, z - z0) - R))
        rr[0] = 0
        return *gira(rr, z), z0
    k = (q - SOL) / (1 - SOL)
    tau = (q - SOL) * CAE                   # cuadros desde que se rompió
    z0 = mix(7.30, 1.02, k ** 1.72)         # cámara lenta: arranca despacio
    am = .20 * math.exp(-k * 2.3) * math.cos(k * 15.) + .03 - .23 * math.exp(-k * 14.)
    a_ = 1 + am; b_ = 1 / math.sqrt(a_)     # se estira y se aplasta sin perder volumen
    t = np.linspace(0, math.pi, 260); pico = .62 * math.exp(-k * 11.) * sm((q * CAE - 20) / 5)
    z = z0 - a_ * np.cos(t); rr = b_ * np.sin(t); up = np.clip(-np.cos(t), -1, 1)
    z = z + pico * np.exp((up - 1) / .16); rr = rr * (1 - .35 * pico * np.exp((up - 1) / .30))
    punta = .52 * max(0., 1 - tau / 3.4) ** 1.25   # lo que queda del hilo abajo
    if punta > .004:
        gr = mix(.13, .024, min(1, punta / .5) ** .7); zt = z0 + a_ + punta; esc_ = min(a_, b_)
        z = np.concatenate([np.linspace(z0 - a_, z0 + a_ * .6, 230), np.linspace(z0 + a_ * .6, zt, 240)[1:]])
        def forma_(r, z):
            e = (np.sqrt((r / b_) ** 2 + ((z - z0) / a_) ** 2) - 1) * esc_
            w = gr * np.sqrt(np.clip(1 - np.clip((z - (zt - gr)) / gr, 0, 1) ** 2, 0, 1))
            return np.where(z > z0, une(e, r - w), e)
        rr = busca_radios(z, forma_)
    rr[0] = rr[-1] = 0
    V, F = gira(rr, z)
    sube = 8.80 + .35 * tau + .42 * tau ** 1.7     # la punta del hilo de arriba, que se recoge
    if sube < 12:
        bola = .040 + .036 * tau; zz = np.concatenate([np.linspace(sube, sube + .5, 150), np.linspace(sube + .5, 13.2, 220)[1:]])
        r2 = busca_radios(zz, lambda r, z: une(np.hypot(r, z - (sube + bola)) - bola, np.where(z > sube + bola, r - hilo(z, 7.30, 1., 1.) * sm_(z, sube, bola), 9.), .10))
        r2[0] = 0; V2, F2 = gira(r2, zz, 120)
        F = np.concatenate([F, F2 + len(V)]); V = np.concatenate([V, V2])
    return V, F, z0

def sm_(z, sube, bola):
    x = np.clip((z - sube - bola) / .5, 0, 1); return .55 + .45 * x * x * (3 - 2 * x)

def charco_quieto():
    return np.load(os.path.join(mallas, 'quieto.npz'))

def camara(k):
    """Sigue a la gota y se queda abajo cuando va a tocar."""
    q = k / CAE
    if q < 1:
        _, _, z = gota_que_cae(q)
        baja = sm((q - .34) / .66)
        mira = mix(z + (.0 if vertical else .1), 1.25 if vertical else 1.35, sm((q - .55) / .45))
        alto = mix(z + .25, 2.35, baja); lejos = mix(9.0 if vertical else 8.2, D, sm((q - .50) / .50))
    else:
        t = (k - CAE) / 30; mira = mix(1.25 if vertical else 1.35, 1.75 if vertical else 1.55, sm(t)); alto = 2.35 + .25 * t; lejos = D - .9 * sm(t)
    co.location = (0, -lejos, alto); co.rotation_euler = (Vector((0, 0, mira)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    return mira

def pon(k):
    if k < CAE:
        V, F, z = gota_que_cae(k / CAE)
        ch = np.load(os.path.join(mallas, 'quieto.npz')); V = np.concatenate([V, ch['v']]); F = np.concatenate([F, ch['f'] + len(V) - len(ch['v'])])
        pone_malla(V, F); foco.location = (0, -.7, z)
        letrero.location = (0, 9.5, z - .05); letrero.hide_render = False; fondo.location.z = z
    else:
        m = np.load(os.path.join(mallas, f'{k - CAE:03d}.npz')); pone_malla(m['v'], m['f']); foco.location = (0, -2.2, 1); letrero.hide_render = True; fondo.location.z = 1.6
    camara(k)

# medio cuadro también se vale (16.5): donde se rompe el hilo todo pasa más rápido
lista = list(range(int(cuales.split('-')[0]), int(cuales.split('-')[1]) + 1)) if '-' in cuales else [float(x) if '.' in x else int(x) for x in cuales.split(',')]
for k in lista:
    dest = os.path.join(salida, f'{forma[0]}{int(k):03d}{".5" if k % 1 else ""}.png')
    if os.path.exists(dest) and not os.environ.get('OTRA'): continue
    t = time.time(); pon(k); esc.render.filepath = dest; bpy.ops.render.render(write_still=True); print(k, round(time.time() - t, 1), 's', flush=True)
