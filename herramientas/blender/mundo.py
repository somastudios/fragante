"""El mundo de Fragante para Blender: un frasco junto a una pared encalada, a las cinco de la tarde.
Lo que comparten todas las escenas: cómo se renderiza, el sol, la pared y los materiales. Se usa con el módulo bpy."""
import bpy, json, math, os, random
import numpy as np
from mathutils import Vector, Matrix

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
VITRINA = {p['id']: p for p in json.load(open(os.path.join(RAIZ, 'datos', 'vitrina.json')))['perfumes']}

def lineal(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def empieza(ancho, alto, muestras=48, transparente=False, vista='AgX', aspecto='AgX - Medium High Contrast', hilos=4, rebotes=12):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    e = bpy.context.scene
    e.render.engine = 'CYCLES'; r = e.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = ancho, alto, 100
    r.film_transparent = transparente; r.threads_mode = 'FIXED'; r.threads = hilos
    c = e.cycles
    c.device = 'CPU'; c.samples = muestras; c.use_adaptive_sampling = True; c.adaptive_threshold = .025
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = rebotes; c.transmission_bounces = rebotes; c.transparent_max_bounces = 24; c.glossy_bounces = 6; c.diffuse_bounces = 2
    c.caustics_refractive = False; c.caustics_reflective = False; c.sample_clamp_indirect = 8
    e.view_settings.view_transform = vista; e.view_settings.look = aspecto
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if transparente else 'RGB'; r.image_settings.color_depth = '8'
    e.world = bpy.data.worlds.new('cielo'); e.world.use_nodes = True
    return e

def cielo(e, color, fuerza):
    n = e.world.node_tree.nodes['Background']; n.inputs[0].default_value = (*color, 1); n.inputs[1].default_value = fuerza

def objeto(nombre, malla, material=None, lugar=(0, 0, 0)):
    o = bpy.data.objects.new(nombre, malla); bpy.context.scene.collection.objects.link(o); o.location = lugar
    if material: malla.materials.append(material)
    return o

def malla(nombre, v, f, suave=True):
    m = bpy.data.meshes.new(nombre); m.from_pydata([tuple(map(float, x)) for x in v], [], [tuple(map(int, x)) for x in f]); m.update()
    if suave: m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool))
    return m

def primitiva(tipo, **k):
    getattr(bpy.ops.mesh, f'primitive_{tipo}_add')(**k); o = bpy.context.object
    o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool)); return o

def camara(e, donde, hacia, lente=60, diafragma=None, foco=None):
    c = bpy.data.cameras.new('camara'); o = bpy.data.objects.new('camara', c); e.collection.objects.link(o); e.camera = o
    c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = lente; c.clip_start = .002; c.clip_end = 500
    o.location = donde; o.rotation_euler = (Vector(hacia) - Vector(donde)).to_track_quat('-Z', 'Y').to_euler()
    if diafragma: c.dof.use_dof = True; c.dof.aperture_fstop = diafragma; c.dof.focus_distance = foco or (Vector(hacia) - Vector(donde)).length
    return o

def luz(nombre, tipo, donde, hacia, fuerza, color=(1, 1, 1), tam=1., alto=None, camara=False):
    d = bpy.data.lights.new(nombre, tipo); d.energy = fuerza; d.color = color
    if tipo == 'SUN': d.angle = tam
    elif tipo == 'AREA': d.shape = 'RECTANGLE'; d.size = tam; d.size_y = alto or tam
    else: d.shadow_soft_size = tam
    o = bpy.data.objects.new(nombre, d); bpy.context.scene.collection.objects.link(o); o.location = donde
    o.rotation_euler = (Vector(hacia) - Vector(donde)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = camara
    return o

def tarde(e, angulo=.007):
    """Las cinco de la tarde: sol amarillo y rasante, y un cielo añil que nada más se nota en las sombras.
    Con esto la cal queda en #f3e6d6 y su sombra en #5862a5: son los dos colores de la página."""
    e.view_settings.view_transform = 'Khronos PBR Neutral'; e.view_settings.look = 'None'; e.view_settings.exposure = -.18
    cielo(e, (.26, .326, 1.), .50); return luz('sol', 'SUN', (-7, -4.4, 6.2), (0, 0, 0), 7.9, (1, .84, .37), angulo)

class Nodos:
    """Un material con menos ceremonia: n('ShaderNodeX', Entrada=valor) y une(a, 0, b, 'Entrada')."""
    def __init__(s, nombre):
        s.m = bpy.data.materials.new(nombre); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.sal = s.t.nodes.new('ShaderNodeOutputMaterial')
    def __call__(s, tipo, _p=None, **k):
        n = s.t.nodes.new(tipo)
        for a, v in (_p or {}).items(): setattr(n, a, v)
        for a, v in k.items():
            a = a.replace('_', ' ')
            if isinstance(v, tuple) and len(v) == 2 and hasattr(v[0], 'outputs'): s.t.links.new(v[0].outputs[v[1]], n.inputs[a])
            else: n.inputs[a].default_value = v
        return n
    def une(s, a, sale, b, entra): s.t.links.new(a.outputs[sale], b.inputs[entra]); return b
    def superficie(s, n, sale=0): s.une(n, sale, s.sal, 'Surface'); return s.m
    def volumen(s, n): s.une(n, 0, s.sal, 'Volume'); return s.m
    def mate(s, op, *x):
        n = s.t.nodes.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate(x):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: s.t.links.new(v[0].outputs[v[1]], n.inputs[i])
        return (n, 0)

def liquido(nombre, claro, hondo, ior=1.33, orilla=.42):
    """Perfume en gota: claro en medio para que se vea lo que trae, y bien cargado de color en la orilla. El color va en la
    superficie y no en el volumen, porque así el sol lo cruza y pinta la pared (cáusticas de sombra de Cycles)."""
    n = Nodos(nombre); w = n('ShaderNodeLayerWeight', Blend=orilla)
    r = n('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'EASE'
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .05, .92
    r.color_ramp.elements[0].color = (*claro, 1); r.color_ramp.elements[1].color = (*hondo, 1); n.une(w, 1, r, 0)
    g = n('ShaderNodeBsdfGlass', Roughness=0., IOR=ior); n.une(r, 0, g, 'Color'); return n.superficie(g)

def pared(tex, lado=9., fuerza=.24, claro=(.87, .855, .84), oscuro=(.785, .75, .725)):
    """El encalado de texturas.py, repetido cada `lado` unidades. La altura manda la luz y ensucia tantito el color."""
    n = Nodos('pared'); c = n('ShaderNodeTexCoord'); m = n('ShaderNodeMapping', Scale=(1 / lado, 1 / lado, 1)); n.une(c, 'Object', m, 'Vector')
    t = n('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(tex, 'encalado.png')); t.image.colorspace_settings.name = 'Non-Color'; n.une(m, 0, t, 'Vector')
    b = n('ShaderNodeBump', Strength=fuerza, Distance=.14); n.une(t, 0, b, 'Height')
    r = n('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .30, .62; r.color_ramp.elements[0].color = (*oscuro, 1); r.color_ramp.elements[1].color = (*claro, 1); n.une(t, 0, r, 0)
    p = n('ShaderNodeBsdfPrincipled', Roughness=.95); p.inputs['Specular IOR Level'].default_value = .1; n.une(r, 0, p, 'Base Color'); n.une(b, 0, p, 'Normal'); return n.superficie(p)

def foto(nombre, ruta, alto, brillo=1.):
    """La foto recortada de un frasco, como si estuviera ahí parada: se ve tal cual y no agarra luz."""
    im = bpy.data.images.load(ruta); w, h = im.size; a = alto * w / h
    n = Nodos(nombre); t = n('ShaderNodeTexImage'); t.image = im; t.extension = 'CLIP'
    e = n('ShaderNodeEmission', Strength=brillo); n.une(t, 0, e, 'Color')
    x = n('ShaderNodeMixShader'); n.une(t, 1, x, 0); n.une(n('ShaderNodeBsdfTransparent'), 0, x, 1); n.une(e, 0, x, 2); n.superficie(x)
    m = bpy.data.meshes.new(nombre); m.from_pydata([(-a / 2, 0, -alto / 2), (a / 2, 0, -alto / 2), (a / 2, 0, alto / 2), (-a / 2, 0, alto / 2)], [], [(0, 1, 2, 3)])
    u = m.uv_layers.new()
    for i, q in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): u.data[i].uv = q
    return objeto(nombre, m, n.m)

def saca(e, ruta):
    e.render.filepath = ruta; bpy.ops.render.render(write_still=True)
