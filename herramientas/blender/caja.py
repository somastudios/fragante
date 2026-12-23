"""La cajita de regalo, vista de arriba: la caja abierta con su papel, la tapa con el logo en oro, el listón y el moño.
Cada pieza sale aparte y con fondo transparente; la página las junta y las mueve.

    HILOS=4 python herramientas/blender/caja.py salida [ancho] [muestras] [piezas]"""
import math
import os
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from svg_curvas import curvas  # noqa: E402

SAL = Path(sys.argv[1]); ANCHO = int(sys.argv[2]) if len(sys.argv) > 2 else 1080
MUESTRAS = int(sys.argv[3]) if len(sys.argv) > 3 else 96
PIEZAS = (sys.argv[4] if len(sys.argv) > 4 else 'base,tapa,cinta,mono').split(',')
SAL.mkdir(parents=True, exist_ok=True)
L, A = 3.0, 2.1  # largo y ancho de la caja
rng = np.random.default_rng(4)


def escena():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    e = bpy.context.scene; e.render.engine = 'CYCLES'; c = e.cycles
    c.device = 'CPU'; c.samples = MUESTRAS; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.max_bounces = 7; c.sample_clamp_indirect = 4
    e.render.resolution_x = ANCHO; e.render.resolution_y = round(ANCHO * .76); e.render.film_transparent = True
    e.render.image_settings.file_format = 'PNG'; e.render.image_settings.color_mode = 'RGBA'
    e.view_settings.view_transform = 'AgX'; e.view_settings.look = 'AgX - Punchy'; e.view_settings.exposure = .45
    e.render.threads_mode = 'FIXED'; e.render.threads = int(os.environ.get('HILOS', '4'))
    w = bpy.data.worlds.new('w'); e.world = w; w.use_nodes = True; f = w.node_tree.nodes['Background']; f.inputs[0].default_value = (.22, .15, .10, 1); f.inputs[1].default_value = .5

    def luz(p, t, f, col, hacia=(0, 0, 0)):
        d = bpy.data.lights.new('l', 'AREA'); d.size = t; d.energy = f; d.color = col; o = bpy.data.objects.new('l', d); e.collection.objects.link(o)
        o.location = p; o.rotation_euler = (Vector(hacia) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    luz((-2.6, 3.4, 4.2), 2.0, 330, (1, .94, .84)); luz((3.8, 1.6, 2.6), 1.2, 130, (1, .80, .58)); luz((0, -4.2, 3.2), 3.0, 80, (1, .86, .70)); luz((.4, .8, 7.5), 1.1, 120, (1, .92, .78))
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = L * 1.24; o = bpy.data.objects.new('c', cam); e.collection.objects.link(o); e.camera = o; o.location = (0, 0, 9)
    return e


def mat(nom, color, rug, **k):
    m = bpy.data.materials.new(nom); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1); p.inputs['Roughness'].default_value = rug
    for a, v in k.items(): p.inputs[a.replace('_', ' ')].default_value = v
    return m


def grano(m, escala, fuerza, dist=.01, estira=(1, 1, 1)):
    t = m.node_tree; p = t.nodes['Principled BSDF']
    c, mp, r, b = (t.nodes.new('ShaderNode' + x) for x in ('TexCoord', 'Mapping', 'TexNoise', 'Bump'))
    mp.inputs['Scale'].default_value = estira; r.inputs['Scale'].default_value = escala; r.inputs['Detail'].default_value = 7; b.inputs['Strength'].default_value = fuerza; b.inputs['Distance'].default_value = dist
    t.links.new(c.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], r.inputs['Vector']); t.links.new(r.outputs[0], b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal']); return m


def malla(V, F, m, suave=True):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.update()
    if suave: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(m); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); return o


def caja(x, y, z, t, m, bisel=.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object; o.scale = t; bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bisel; b.segments = 5; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o


def reja(P, m):
    """P: arreglo n x k x 3 de puntos."""
    n, k = P.shape[:2]
    return malla(P.reshape(-1, 3), [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(n - 1) for j in range(k - 1)], m)


def liston(C, W, ancho, m, gordo=.012, k=9):
    """Un listón: C son los puntos del centro y W hacia dónde va su ancho en cada punto."""
    C, W = np.asarray(C, float), np.asarray(W, float); W /= np.linalg.norm(W, axis=1, keepdims=True)
    u = np.linspace(-.5, .5, k)
    a = np.asarray(ancho, float) if np.ndim(ancho) else np.full(len(C), ancho)
    P = C[:, None, :] + W[:, None, :] * (u[None, :] * a[:, None])[..., None]
    o = reja(P, m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = gordo; d = o.modifiers.new('d', 'SUBSURF'); d.levels = d.render_levels = 1
    return o


def negro(): return grano(mat('negro', (.012, .009, .007), .46, Specular_IOR_Level=.55), 90, .22, .004)
def oro(): return mat('oro', (1., .70, .30), .34, Metallic=1.)
def raso(): return grano(mat('raso', (.93, .60, .22), .27, Metallic=.62, Sheen_Weight=.5, Anisotropic=.7, Coat_Weight=.35, Coat_Roughness=.2), 260, .10, .002, (.06, 1, 1))


def base():
    n, g = negro(), .07
    caja(0, 0, -.45, (L, A, .06), n, .01)
    for s in (-1, 1):
        caja(s * (L / 2 - g / 2), 0, -.2, (g, A, .55), n, .02); caja(0, s * (A / 2 - g / 2), -.2, (L, g, .55), n, .02)
        caja(s * (L / 2 - g), 0, .068, (.014, A - 2 * g, .012), oro(), .004); caja(0, s * (A / 2 - g), .068, (L - 2 * g, .014, .012), oro(), .004)
    # papel de china arrugado: pliegues en varias direcciones y un poco levantado en las orillas
    q = 420
    x, y = np.meshgrid(np.linspace(-1, 1, q), np.linspace(-1, 1, q), indexing='ij')
    z = np.zeros_like(x)
    for f, a in ((1.6, .16), (3.1, .085), (6.4, .042), (12.5, .018)):
        for _ in range(4):
            t = rng.uniform(0, math.pi); d = x * math.cos(t) + y * math.sin(t) + .16 * np.sin(2.3 * f * (y * math.cos(t) - x * math.sin(t)) * .5 + rng.uniform(0, 6))
            z += a / 2.2 * (1 - np.abs(np.sin(d * f * 1.6 + rng.uniform(0, 6)))) ** 2.2
    orilla = np.maximum(np.abs(x) ** 7, np.abs(y) ** 7)
    z = -.36 + z * .72 + orilla * .26
    papel = mat('papel', (.93, .84, .66), .62, Transmission_Weight=.0, Subsurface_Weight=.25, Subsurface_Scale=.06)
    reja(np.stack([x * (L / 2 - g), y * (A / 2 - g), z], -1), grano(papel, 40, .12, .004))


def tapa():
    n = negro(); caja(0, 0, 0, (L + .03, A + .03, .3), n, .035)
    m = .11
    for s in (-1, 1):
        caja(s * (L / 2 - m), 0, .151, (.011, A - 2 * m - .2, .004), oro(), .001); caja(0, s * (A / 2 - m), .151, (L - 2 * m - .2, .011, .004), oro(), .001)
    for sx in (-1, 1):
        for sy in (-1, 1):  # las esquinas metidas, como en las etiquetas
            a = np.linspace(0, math.pi / 2, 24); cx, cy = sx * (L / 2 - m), sy * (A / 2 - m); r = .1
            C = np.stack([cx - sx * r * np.cos(a), cy - sy * r * np.sin(a), np.full_like(a, .153)], -1); W = np.stack([-sx * np.cos(a), -sy * np.sin(a), 0 * a], -1)
            liston(C, W, .011, oro(), .003, 3)
    o = curvas(str(Path(__file__).parent / 'fragante.svg'), bpy.context.scene, 1.18); o.rotation_euler = (0, 0, 0); o.location = (.62, -.42, .1535); o.data.extrude = .002; o.data.bevel_depth = .0015; o.data.materials.append(oro())


XC, YC = -.62, .16  # dónde se cruza el listón


def cinta():
    r = raso(); t = np.linspace(-1, 1, 60); onda = .004 * np.sin(t * 9)
    liston(np.stack([np.full_like(t, XC), t * (A / 2 + .02), .165 + onda], -1), np.tile((1, 0, .02), (60, 1)), .2, r)
    liston(np.stack([t * (L / 2 + .02), np.full_like(t, YC), .172 + onda], -1), np.tile((0, 1, .02), (60, 1)), .2, r)


def mono():
    r = raso(); c = np.array((XC, YC, .2))
    def lazo(ang, largo, gordo, alto, cae, tuerce=0.):
        t = np.linspace(0, 1, 90); s = np.sin(math.pi * t); u = largo * s ** .82; v = gordo * np.sin(2 * math.pi * t) * s ** .35; z = .03 + alto * s ** 1.3 + cae * s ** 4
        d, n = np.array((math.cos(ang), math.sin(ang), 0)), np.array((-math.sin(ang), math.cos(ang), 0))
        C = c + u[:, None] * d + v[:, None] * n + z[:, None] * np.array((0, 0, 1))
        W = np.array((0, 0, 1)) + (.55 * np.cos(2 * math.pi * t) * s + tuerce)[:, None] * n + (.35 * s)[:, None] * d
        liston(C, W, .13 + .20 * s ** .6, r, .01, 13)
    lazo(math.radians(156), .64, .24, .20, -.05, .25); lazo(math.radians(24), .64, .24, .20, -.05, -.25)
    lazo(math.radians(203), .47, .19, .12, 0, .15); lazo(math.radians(-23), .47, .19, .12, 0, -.15)
    def cola(ang, largo, curva):
        t = np.linspace(0, 1, 70); a = ang + curva * t ** 1.4; x = np.cumsum(np.cos(a)) / 70 * largo; y = np.cumsum(np.sin(a)) / 70 * largo
        z = .025 + .05 * np.sin(t * math.pi) + .018 * np.sin(t * 11); C = c + np.stack([x, y, z - .02], -1); W = np.stack([-np.sin(a), np.cos(a), .22 * np.sin(t * 7)], -1)
        o = liston(C, W, .165 + .02 * t, r, .01, 11)
        # la punta en pico: se corta con una cuña
        p, q = Vector(C[-1]), Vector((math.cos(a[-1]), math.sin(a[-1]), 0)); bpy.ops.mesh.primitive_cylinder_add(vertices=3, radius=.13, depth=.6, location=p + q * .035); k = bpy.context.object
        k.rotation_euler = (0, 0, math.atan2(q.y, q.x) + math.pi / 2 + math.pi); k.hide_render = True; b = o.modifiers.new('c', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = k
    cola(math.radians(-118), .78, .5); cola(math.radians(-66), .80, -.45)
    # el nudo
    t = np.linspace(0, 2 * math.pi, 60); C = c + np.stack([.085 * np.cos(t), 0 * t, .075 + .075 * np.sin(t)], -1); liston(C, np.tile((0, 1, 0), (60, 1)), .19, r, .014, 11)


e = escena()
for p in PIEZAS:
    e = escena(); globals()[p]()
    e.render.filepath = str(SAL / f'{p}.png'); bpy.ops.render.render(write_still=True); print('LISTA', p, flush=True)
