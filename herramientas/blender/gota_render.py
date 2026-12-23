"""La gota, parte 2: luz, cámara y render.

   python gota_render.py <mallas> <salida> <vertical|horizontal> <escala> <muestras> <cuadros: a-b o a,b,c>

   Necesita el módulo bpy (pip install bpy). Todo se renderiza en gris: la página lo tiñe con el color
   del perfume. El letrero no lo ve la cámara, solo los rayos que cruzan el líquido: por eso «Fragante»
   nada más se lee adentro de la gota, y de cabeza, como en una de verdad. """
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

def gota_que_cae(q):
    """q de 0 a 1. Cuelga, se adelgaza el cuello, se suelta y cae meneándose. Regresa malla y centro."""
    sol = .34                               # aquí se suelta
    n = 220
    if q < sol:
        k = q / sol; R = mix(.80, 1.0, sm(k * 1.15)); z0 = 9.0 - 1.15 * sm(k) - .55 * k ** 5
        cuello = mix(.46, .012, k ** 1.6)
        z = np.linspace(z0 - R, z0 + 4.2, 420)
        # perfil: esfera pegada a un cuello con unión suave
        rr = np.zeros_like(z)
        for i, zi in enumerate(z):
            lo, hi = 0., 1.6
            for _ in range(22):
                m = (lo + hi) / 2; a = math.hypot(m, zi - z0) - R; w = cuello + .10 * max(0., (zi - z0 - R - .2)) ** 1.5 * mix(1., .35, k); b = m - w if zi > z0 else 9.
                h = max(.55 - abs(a - b), 0) / .55; d = min(a, b) - h * h * h * .55 / 6
                if d < 0: lo = m
                else: hi = m
            rr[i] = (lo + hi) / 2
        rr[0] = 0; centro = z0
    else:
        k = (q - sol) / (1 - sol)
        z0 = mix(7.30, 1.02, k ** 1.72)     # cámara lenta: arranca despacio
        am = .20 * math.exp(-k * 2.3) * math.cos(k * 15.) + .03
        a_ = 1 + am; b_ = 1 / math.sqrt(a_)  # se estira y se aplasta sin perder volumen
        t = np.linspace(0, math.pi, 260); pico = .62 * math.exp(-k * 11.)
        z = z0 - a_ * np.cos(t); rr = b_ * np.sin(t); up = np.clip(-np.cos(t), -1, 1)
        z = z + pico * np.exp((up - 1) / .16); rr = rr * (1 - .35 * pico * np.exp((up - 1) / .30))
        rr[0] = rr[-1] = 0; centro = z0
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); C, S = np.cos(a), np.sin(a)
    V = np.stack([np.outer(rr, C), np.outer(rr, S), np.repeat(z[:, None], n, 1)], -1).reshape(-1, 3)
    m = len(z); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); j2 = (j + 1) % n
    p, q_, r, s = i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j
    F = np.concatenate([np.stack([p, q_, r], -1).reshape(-1, 3), np.stack([p, r, s], -1).reshape(-1, 3)])
    return V, F, centro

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

lista = list(range(int(cuales.split('-')[0]), int(cuales.split('-')[1]) + 1)) if '-' in cuales else [int(x) for x in cuales.split(',')]
for k in lista:
    dest = os.path.join(salida, f'{forma[0]}{k:03d}.png')
    if os.path.exists(dest) and '-' in cuales: continue
    t = time.time(); pon(k); esc.render.filepath = dest; bpy.ops.render.render(write_still=True); print(k, round(time.time() - t, 1), 's', flush=True)
