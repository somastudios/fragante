"""Los ingredientes de «¿a qué quieres oler?», modelados con código.

   python aromas.py <salida> <tamaño> <muestras> [nombres separados por coma]
"""
import bpy, sys, os, math, random, time
import numpy as np
from mathutils import Vector, Matrix, Euler, noise

args = sys.argv[1:]
salida, tam, muestras = args[0], int(args[1]), int(args[2])
solo = args[3].split(',') if len(args) > 3 else None
os.makedirs(salida, exist_ok=True)
pi, tau = math.pi, math.tau
R = random.Random(5)

def escena():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    e = bpy.context.scene; e.render.engine = 'CYCLES'; c = e.cycles
    c.device = 'CPU'; c.samples = muestras; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.max_bounces = 8; c.transmission_bounces = 6; c.sample_clamp_indirect = 5
    e.render.resolution_x = e.render.resolution_y = tam; e.render.film_transparent = True
    e.render.image_settings.file_format = 'PNG'; e.render.image_settings.color_mode = 'RGBA'
    e.view_settings.view_transform = 'AgX'; e.view_settings.look = 'AgX - Punchy'; e.view_settings.exposure = .55
    e.render.threads_mode = 'FIXED'; e.render.threads = int(os.environ.get('HILOS', '4'))
    w = bpy.data.worlds.new('w'); e.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.20, .13, .09, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    def luz(p, t, f, col, tx=3.):
        d = bpy.data.lights.new('l', 'AREA'); d.size = t; d.energy = f; d.color = col; o = bpy.data.objects.new('l', d); e.collection.objects.link(o); o.location = p; o.rotation_euler = (-Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    luz((-3.2, -3.0, 4.6), 2.6, 420, (1, .93, .82)); luz((4.2, -1.2, 1.2), 2.2, 110, (1, .78, .55)); luz((1.5, 4.2, 3.2), 2.2, 330, (1, .90, .74)); luz((0, -4.5, -2.4), 3, 40, (1, .8, .6))
    cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); e.collection.objects.link(o); e.camera = o; cam.lens = 85; o.location = (0, -7.4, 2.7); o.rotation_euler = (Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return e

# ── materiales ──
class Mat:
    def __init__(s, nom, color=(.8, .8, .8), rug=.5, **k):
        s.m = bpy.data.materials.new(nom); s.m.use_nodes = True; s.t = s.m.node_tree; s.p = s.t.nodes['Principled BSDF']
        s.set('Base Color', (*color, 1)); s.set('Roughness', rug)
        for a, v in k.items(): s.set(a.replace('_', ' '), v)
    def set(s, n, v): s.p.inputs[n].default_value = v
    def n(s, tipo, **k):
        q = s.t.nodes.new('ShaderNode' + tipo)
        for a, v in k.items():
            if a.startswith('i_'): q.inputs[a[2:].replace('_', ' ')].default_value = v
            else: setattr(q, a, v)
        return q
    def une(s, a, sa, b, sb): s.t.links.new(a.outputs[sa], b.inputs[sb])
    def coord(s, esc=(1, 1, 1), sal='Object'):
        c, m = s.n('TexCoord'), s.n('Mapping'); m.inputs['Scale'].default_value = esc; s.une(c, sal, m, 'Vector'); return m
    def rampa(s, *paradas):
        r = s.n('ValToRGB'); e = r.color_ramp.elements
        while len(e) < len(paradas): e.new(.5)
        for q, (p, c) in zip(e, paradas): q.position = p; q.color = (*c, 1)
        return r
    def color_ruido(s, esc, paradas, det=5, dist=0., rug=.55, escala=1.):
        m = s.coord(esc); r = s.n('TexNoise'); r.inputs['Scale'].default_value = escala; r.inputs['Detail'].default_value = det; r.inputs['Distortion'].default_value = dist; r.inputs['Roughness'].default_value = rug
        s.une(m, 0, r, 'Vector'); q = s.rampa(*paradas); s.une(r, 0, q, 0); s.une(q, 0, s.p, 'Base Color'); return r
    def relieve(s, esc, fuerza, dist=.05, tipo='TexNoise', escala=1., det=6):
        m = s.coord(esc); r = s.n(tipo); r.inputs['Scale'].default_value = escala
        if 'Detail' in r.inputs: r.inputs['Detail'].default_value = det
        s.une(m, 0, r, 'Vector'); b = s.n('Bump'); b.inputs['Strength'].default_value = fuerza; b.inputs['Distance'].default_value = dist; s.une(r, 0, b, 'Height'); s.une(b, 0, s.p, 'Normal'); return r

def malla(nom, V, F, mat, suave=True, uv=None):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F]); me.update()
    if suave: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if uv is not None:
        l = me.uv_layers.new()
        for p in me.polygons:
            for li in p.loop_indices: l.data[li].uv = uv[me.loops[li].vertex_index]
    if mat: me.materials.append(mat.m)
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o
def reja(f, nu, nv, cu=False, cv=False):
    """Una superficie f(u, v) → punto. cu y cv: si se cierra sobre sí misma."""
    U, W = nu + (0 if cu else 1), nv + (0 if cv else 1); V = [f(i / nu, j / nv) for i in range(U) for j in range(W)]; uv = [(i / nu, j / nv) for i in range(U) for j in range(W)]; F = []
    for i in range(nu):
        for j in range(nv): F.append((i * W + j, ((i + 1) % U) * W + j, ((i + 1) % U) * W + (j + 1) % W, i * W + (j + 1) % W))
    return V, F, uv
def tubo(ps, r, mat, lados=14, nom='tubo'):
    """Un tubo por una lista de puntos; r puede ser función de t."""
    n = len(ps); ps = [Vector(p) for p in ps]; V, F = [], []; N = None
    for i, p in enumerate(ps):
        t = (ps[min(i + 1, n - 1)] - ps[max(i - 1, 0)]).normalized(); N = (N - t * N.dot(t)).normalized() if N else t.orthogonal().normalized(); B = t.cross(N); q = r(i / (n - 1)) if callable(r) else r
        for k in range(lados): a = tau * k / lados; V.append(p + (N * math.cos(a) + B * math.sin(a)) * q)
    for i in range(n - 1):
        for k in range(lados): F.append((i * lados + k, i * lados + (k + 1) % lados, (i + 1) * lados + (k + 1) % lados, (i + 1) * lados + k))
    F += [tuple(range(lados))[::-1], tuple((n - 1) * lados + k for k in range(lados))]
    return malla(nom, V, F, mat)
def curva(ps, n=40):
    """Catmull-Rom por unos puntos."""
    P = [Vector(p) for p in ps]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; o = []; m = len(P) - 3
    for i in range(n):
        x = i / (n - 1) * m; k = min(int(x), m - 1); t = x - k; a, b, c, d = P[k:k + 4]
        o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o
def pone(o, loc=(0, 0, 0), rot=(0, 0, 0), esc=1.):
    o.location = loc; o.rotation_euler = rot; o.scale = (esc,) * 3 if isinstance(esc, (int, float)) else esc; return o
def grupo(obs, loc=(0, 0, 0), rot=(0, 0, 0), esc=1.):
    p = bpy.data.objects.new('g', None); bpy.context.scene.collection.objects.link(p)
    for o in obs: o.parent = p
    return pone(p, loc, rot, esc)
def subdivide(o, n=2): m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n; return o
def bisela(o, a, s=4): m = o.modifiers.new('b', 'BEVEL'); m.width = a; m.segments = s; return o

# ── los ingredientes ──
def vainilla():
    v = Mat('vaina', (.045, .017, .008), .34, Specular_IOR_Level=.7, Coat_Weight=.35, Coat_Roughness=.25); v.color_ruido((6, 6, 1.2), [(.3, (.018, .007, .004)), (.7, (.085, .032, .013))]); v.relieve((26, 26, 2.2), .7, .05)
    ob = []
    for k, (ps, r) in enumerate([([(-1.35, .25, -.75), (-.6, .1, -.2), (.35, .12, .32), (1.30, .2, 1.05), (1.46, .2, 1.32)], .098), ([(-1.45, -.1, .05), (-.6, -.18, .0), (.3, -.15, -.22), (1.15, -.05, -.62), (1.50, -.05, -.60)], .092), ([(-1.0, .3, .92), (-.4, .22, .45), (.25, .2, -.10), (.75, .3, -.85), (.80, .3, -1.15)], .086)]):
        ob.append(tubo(curva(ps, 60), lambda t, r=r: r * (.30 + .70 * min(1, math.sin(pi * min(1, t * 1.02 + .02)) * 3.2)) * (1 + .06 * math.sin(t * 40)), v, 18))
    pe = Mat('petalo', (.93, .82, .50), .5, Subsurface_Weight=.35, Subsurface_Radius=(.3, .2, .08)); pe.relieve((3, 14, 3), .25, .03)
    def petalo(l, a):
        def f(u, w):
            x = (w - .5) * 2; an = a * math.sin(pi * min(1, u * .96 + .02)) ** .7; z = .34 * u * u - .12 * u + .10 * x * x * math.sin(pi * u) + .035 * math.sin(x * 7 + u * 5) * u
            return Vector((x * an, u * l, z))
        return f
    fl = []
    for i in range(5): V, F, uv = reja(petalo(.80, .20), 18, 12); o = malla('p', V, F, pe); fl.append(pone(o, (0, 0, 0), (0, 0, tau * i / 5)))
    ce = Mat('labio', (.96, .70, .20), .45, Subsurface_Weight=.3)
    def labio(u, w): a = w * tau; q = .10 + .17 * u ** 1.6 + .025 * math.sin(a * 7) * u; return Vector((q * math.cos(a), q * math.sin(a), .42 * u + .02))
    V, F, uv = reja(labio, 14, 40, cv=True); fl.append(malla('l', V, F, ce))
    for o in fl: m = o.modifiers.new('g', 'SOLIDIFY'); m.thickness = .018
    grupo(fl, (-.32, -.55, .10), (math.radians(62), math.radians(-14), .3), 1.18)

def citrico(nom, cas, cla, pul, pulc, gajos=10):
    c = Mat('cascara', cas, .38, Coat_Weight=.25, Coat_Roughness=.3); c.relieve((26, 26, 26), .35, .03, 'TexVoronoi'); c.color_ruido((2, 2, 2), [(.3, tuple(x * .82 for x in cas)), (.7, cla)])
    def perfil(u): # limón: con sus dos puntas
        z = math.cos(u * pi); r = math.sin(u * pi) ** .92; z = z * 1.12 + .20 * math.copysign(abs(math.cos(u * pi)) ** 16, z); return r, z
    V, F, uv = reja(lambda u, w: Vector((perfil(u)[0] * math.cos(w * tau), perfil(u)[0] * math.sin(w * tau), perfil(u)[1])), 60, 64, cv=True)
    pone(malla('entero', V, F, c), (-.50, .62, .16), (.5, math.radians(66), .35), .74)
    # la mitad cortada
    V, F, uv = reja(lambda u, w: Vector((perfil(.5 + u / 2)[0] * math.cos(w * tau), perfil(.5 + u / 2)[0] * math.sin(w * tau), perfil(.5 + u / 2)[1])), 34, 72, cv=True); m1 = malla('media', V, F, c)
    p = Mat('pulpa', pul, .16, Subsurface_Weight=.55, Subsurface_Radius=(.25, .2, .05), Coat_Weight=.6, Coat_Roughness=.08); t = p
    co = t.n('TexCoord'); se = t.n('SeparateXYZ'); t.une(co, 'Object', se, 0)
    def mate(op, a, b=None, c_=None):
        q = t.n('Math', operation=op)
        for i, x in enumerate((a, b, c_)):
            if x is None: continue
            if isinstance(x, (int, float)): q.inputs[i].default_value = x
            else: t.t.links.new(x, q.inputs[i])
        return q.outputs[0]
    X, Y = se.outputs[0], se.outputs[1]; r = mate('SQRT', mate('ADD', mate('MULTIPLY', X, X), mate('MULTIPLY', Y, Y))); an = mate('ARCTAN2', Y, X)
    g = mate('ABSOLUTE', mate('SINE', mate('MULTIPLY', an, gajos / 2))); memb = mate('MULTIPLY', g, r) # 0 en la membrana
    es = mate('LESS_THAN', memb, .052); bo = mate('GREATER_THAN', r, .855); ce = mate('LESS_THAN', r, .07); bl = mate('MAXIMUM', mate('MAXIMUM', es, bo), ce)
    no = t.n('TexNoise'); no.inputs['Scale'].default_value = 1; no.inputs['Detail'].default_value = 3; cb = t.n('CombineXYZ'); t.t.links.new(mate('MULTIPLY', an, 16), cb.inputs[0]); t.t.links.new(mate('MULTIPLY', r, 5), cb.inputs[1]); t.t.links.new(cb.outputs[0], no.inputs['Vector'])
    ra = t.rampa((.35, pul), (.65, pulc)); t.une(no, 0, ra, 0); mx = t.n('MixRGB'); t.t.links.new(bl, mx.inputs[0]); t.une(ra, 0, mx, 1); mx.inputs[2].default_value = (.97, .93, .74, 1)
    mc = t.n('MixRGB'); t.t.links.new(mate('GREATER_THAN', r, .945), mc.inputs[0]); t.une(mx, 0, mc, 1); mc.inputs[2].default_value = (*cla, 1); t.une(mc, 0, t.p, 'Base Color')
    bu = t.n('Bump'); bu.inputs['Strength'].default_value = .55; bu.inputs['Distance'].default_value = .05; t.t.links.new(mate('SUBTRACT', no.outputs[0], mate('MULTIPLY', bl, -.5)), bu.inputs['Height']); t.une(bu, 0, t.p, 'Normal')
    V, F, uv = reja(lambda u, w: Vector((u * math.cos(w * tau), u * math.sin(w * tau), .03 * (1 - u ** 6))), 30, 72, cv=True); m2 = malla('cara', V, F, p)
    grupo([m1, m2], (.40, -.28, -.18), (math.radians(68), math.radians(16), 0), .96)
def limon(): citrico('limon', (.88, .62, .02), (.98, .80, .07), (.93, .74, .12), (.99, .90, .38))

def lavanda():
    ta = Mat('tallo', (.16, .24, .09), .6); fl = Mat('flor', (.24, .13, .50), .55, Subsurface_Weight=.3, Subsurface_Radius=(.2, .1, .3)); fl.color_ruido((3, 3, 3), [(.3, (.15, .07, .36)), (.7, (.42, .27, .74))]); f2 = Mat('flor2', (.50, .36, .84), .5, Subsurface_Weight=.3)
    def grano(rad): V, F, uv = reja(lambda u, w: Vector((rad * .52 * math.sin(u * pi) ** .8 * math.cos(w * tau), rad * .52 * math.sin(u * pi) ** .8 * math.sin(w * tau), rad * (u * 2 - .2))), 8, 8, cv=True); return V, F
    for k, (x, y, inc, gi, l) in enumerate([(-.42, .15, -.34, 0, 1.), (.02, -.12, .02, 1.3, 1.12), (.46, .12, .36, 2.2, .96)]):
        obs = []; ps = curva([(0, 0, -1.55), (.03, .02, -.6), (-.02, 0, .3), (0, 0, 1.28 * l)], 30); obs.append(tubo(ps, .026, ta, 8))
        for a in range(9):
            z = .08 + a * .135 * l; q = .215 * math.sin(pi * (.28 + .70 * a / 9)) + .03; n = 8 if a < 7 else 6
            for b in range(n):
                an = tau * b / n + a * .55 + R.uniform(-.15, .15); V, F = grano(.108 * R.uniform(.85, 1.15)); o = malla('g', V, F, fl if R.random() < .72 else f2); obs.append(pone(o, (q * math.cos(an) * .62, q * math.sin(an) * .62, z + R.uniform(-.03, .03)), Euler((0, math.radians(R.uniform(38, 60)), an))))
        V, F = grano(.10); obs.append(pone(malla('g', V, F, fl), (0, 0, 1.30 * l)))
        grupo(obs, (x * .5, y, -.05), (0, inc, gi), 1.02)
    cu = Mat('hilo', (.75, .60, .36), .7); ps = [(.17 * math.cos(t), .13 * math.sin(t), -.62 + .022 * t / tau) for t in np.linspace(0, tau * 4, 120)]; tubo(ps, .020, cu, 8)

def madera():
    co = Mat('corteza', (.10, .055, .03), .9); co.color_ruido((4, 4, 2), [(.3, (.045, .024, .014)), (.7, (.20, .115, .065))]); co.relieve((8, 8, 1.5), 1., .16)
    ve = Mat('veta', (.62, .34, .17), .62); m = ve.coord((1, 1, .0)); w = ve.n('TexWave', wave_type='RINGS', rings_direction='Z'); w.inputs['Scale'].default_value = 1.75; w.inputs['Distortion'].default_value = 1.5; w.inputs['Detail'].default_value = 3; w.inputs['Detail Scale'].default_value = 1.2; ve.une(m, 0, w, 'Vector')
    # pocos anillos, bien marcados, y el corazón oscuro: hecha de gotitas, con anillos finos parecía galleta
    q = ve.rampa((.10, (.115, .040, .018)), (.42, (.50, .235, .095)), (.80, (.78, .47, .24))); ve.une(w, 0, q, 0)
    gr, mx = ve.n('TexGradient', gradient_type='SPHERICAL'), ve.n('MixRGB', blend_type='MULTIPLY'); ve.une(ve.coord((.92, .92, .0)), 0, gr, 'Vector'); mx.inputs[2].default_value = (.36, .17, .12, 1); ve.une(gr, 1, mx, 0); ve.une(q, 0, mx, 1); ve.une(mx, 0, ve.p, 'Base Color'); b = ve.n('Bump'); b.inputs['Strength'].default_value = .22; b.inputs['Distance'].default_value = .03; ve.une(w, 0, b, 'Height'); ve.une(b, 0, ve.p, 'Normal')
    def tronco(rad, alto, s):
        g = lambda a: rad * (1 + .045 * math.sin(3 * a + s) + .03 * math.sin(7 * a + 2 * s) + .018 * math.sin(17 * a))
        V, F, uv = reja(lambda u, w_: Vector((g(w_ * tau) * math.cos(w_ * tau), g(w_ * tau) * math.sin(w_ * tau), alto * (u - .5))), 8, 90, cv=True); a = malla('c', V, F, co)
        V, F, uv = reja(lambda u, w_: Vector((u * .90 * g(w_ * tau) * math.cos(w_ * tau), u * .90 * g(w_ * tau) * math.sin(w_ * tau), alto / 2 + .012)), 20, 90, cv=True); b_ = malla('t', V, F, ve)
        V, F, uv = reja(lambda u, w_: Vector(((.90 + .10 * u) * g(w_ * tau) * math.cos(w_ * tau), (.90 + .10 * u) * g(w_ * tau) * math.sin(w_ * tau), alto / 2 + .012 * (1 - u))), 2, 90, cv=True); d = malla('o', V, F, co); return [a, b_, d]
    grupo(tronco(1.02, .52, 1.), (.22, -.28, -.08), (math.radians(56), math.radians(-13), .1)); grupo(tronco(.56, 1.75, 2.4), (-.50, 1.30, .52), (math.radians(78), math.radians(4), math.radians(52)))
    vi = Mat('astilla', (.66, .37, .19), .6); vi.color_ruido((14, 14, 1.4), [(.3, (.45, .22, .10)), (.7, (.80, .50, .28))])
    for x, y, z, r in [(.95, -.55, -.82, .5), (-.75, -.75, -.86, -.7)]:
        V, F, uv = reja(lambda u, w_: Vector(((w_ - .5) * .20 * (1 - .4 * abs(u - .5)), .02 * math.sin(w_ * 9), (u - .5) * .95 + .02 * math.sin(w_ * 20))), 12, 8); o = malla('as', V, F, vi); mo = o.modifiers.new('g', 'SOLIDIFY'); mo.thickness = .06; pone(o, (x, y, z), (1.4, r, r))

def rosa():
    p = Mat('petalo', (.80, .22, .32), .48, Subsurface_Weight=.35, Subsurface_Radius=(.35, .1, .1), Sheen_Weight=.35); la = p.n('LayerWeight'); la.inputs[0].default_value = .35; q = p.rampa((.0, (.62, .085, .17)), (1., (.96, .56, .60))); p.une(la, 'Facing', q, 0); p.une(q, 0, p.p, 'Base Color')
    ve = Mat('hoja', (.10, .22, .07), .45); ve.relieve((9, 9, 9), .3, .03); obs = []; n = 34; g = pi * (3 - math.sqrt(5))
    for i in range(n):
        k = i / (n - 1); rad = .07 + .80 * k ** 1.12; alto = .98 - .42 * k ** 1.4; ancho = .34 + .52 * k; abre = .10 + 1.02 * k ** 1.7
        def f(u, w, rad=rad, alto=alto, ancho=ancho, abre=abre, k=k, s=i):
            x = (w - .5) * 2; an = x * ancho * (.55 + .75 * math.sin(pi * min(1, .15 + u * .72))) / (rad + .28) * .80
            r = rad * (.34 + .66 * u ** .8) + abre * .34 * u ** 3.4 + .05 * abs(x) ** 2 * (1 - k); z = alto * (u ** .86) * (1 - .17 * abs(x) ** 2.6) - .46 * abre * u ** 4 * (.5 + .5 * k) + .022 * math.sin(x * 6 + s) * u ** 3
            return Vector((r * math.cos(an), r * math.sin(an), z - .30))
        V, F, uv = reja(f, 16, 16); o = malla('p', V, F, p); m = o.modifiers.new('g', 'SOLIDIFY'); m.thickness = .014; subdivide(o, 1); obs.append(pone(o, (0, 0, 0), (0, 0, g * i)))
    for i in range(3):
        def h(u, w): x = (w - .5) * 2; a = .27 * math.sin(pi * u ** .85) ** .8; return Vector((x * a, u * 1.05, .10 * u - .26 * u * u + .10 * x * x))
        V, F, uv = reja(h, 18, 10); o = malla('h', V, F, ve); m = o.modifiers.new('g', 'SOLIDIFY'); m.thickness = .016; obs.append(pone(o, (0, 0, -.32), (0, 0, [2.5, 4.4, .9][i]), 1.))
    grupo(obs, (0, 0, -.10), (math.radians(30), math.radians(-8), .5), 1.18)

def manzana():
    m = Mat('piel', (.62, .035, .03), .20, Coat_Weight=.7, Coat_Roughness=.07, Specular_IOR_Level=.6); co = m.coord((5.5, 5.5, .55)); n = m.n('TexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 7; m.une(co, 0, n, 'Vector'); r = m.rampa((.28, (.36, .010, .014)), (.52, (.68, .045, .03)), (.80, (.90, .42, .10))); m.une(n, 0, r, 0); m.une(r, 0, m.p, 'Base Color')
    def f(u, w):
        a = u * tau * .5; b = w * tau; q = 1 - .0 * a; r_ = math.sin(a) * (1.03 + .10 * math.cos(a)) * (1 + .018 * math.sin(5 * b) * (1 - math.cos(a)) * .5); z = math.cos(a) * .88 - .30 * math.exp(-((math.sin(a)) / .26) ** 2) * (1 if a < pi / 2 else -.62); return Vector((r_ * math.cos(b), r_ * math.sin(b), z))
    V, F, uv = reja(f, 90, 96, cv=True); a = malla('m', V, F, m); ta = Mat('t', (.13, .07, .035), .7); ta.relieve((20, 20, 4), .5, .03); t = tubo(curva([(0, 0, .52), (.02, 0, .80), (.10, .02, 1.05), (.20, .02, 1.22)], 20), lambda q: .036 + .02 * q ** 3, ta, 10)
    ho = Mat('h', (.13, .30, .055), .38, Subsurface_Weight=.2); ho.relieve((4, 18, 4), .4, .03)
    def h(u, w): x = (w - .5) * 2; an = .25 * math.sin(pi * u ** .8) ** .85; return Vector((u * .95, x * an, .26 * u - .34 * u * u + .11 * x * x))
    V, F, uv = reja(h, 22, 12); o = malla('h', V, F, ho); mo = o.modifiers.new('g', 'SOLIDIFY'); mo.thickness = .014; pone(o, (.07, .02, .98), (0, 0, -.35)); grupo([a, t, o], (-.04, 0, -.16), (math.radians(-6), math.radians(10), .2), 1.04)

def coco():
    c = Mat('cascara', (.13, .065, .03), .85); c.color_ruido((7, 7, 2), [(.3, (.055, .026, .013)), (.7, (.25, .135, .07))]); c.relieve((30, 30, 3), .9, .09); b = Mat('pulpa', (.95, .93, .87), .38, Subsurface_Weight=.4, Subsurface_Radius=(.3, .3, .25), Coat_Weight=.25)
    def esf(rad, u0, u1): return lambda u, w: Vector((rad * math.sin((u0 + (u1 - u0) * u) * pi) * math.cos(w * tau), rad * math.sin((u0 + (u1 - u0) * u) * pi) * math.sin(w * tau), -rad * math.cos((u0 + (u1 - u0) * u) * pi)))
    ob = []; V, F, uv = reja(esf(1.10, 0, .5), 40, 80, cv=True); o = malla('c', V, F, c); d = o.modifiers.new('d', 'DISPLACE'); te = bpy.data.textures.new('t', 'CLOUDS'); te.noise_scale = .12; d.texture = te; d.strength = .035; ob.append(o)
    V, F, uv = reja(esf(.80, 0, .5), 40, 80, cv=True); ob.append(malla('i', V, [f[::-1] for f in F], b))
    V, F, uv = reja(lambda u, w: Vector(((.80 + .25 * u) * math.cos(w * tau), (.80 + .25 * u) * math.sin(w * tau), .012 * math.sin(pi * u) + .006 * math.sin(w * 60))), 5, 90, cv=True); ob.append(malla('b', V, F, b)); V, F, uv = reja(lambda u, w: Vector(((1.05 + .06 * u) * math.cos(w * tau), (1.05 + .06 * u) * math.sin(w * tau), .004 * math.sin(w * 90))), 2, 90, cv=True); ob.append(malla('b2', V, F, c))
    grupo(ob, (.10, -.05, .02), (math.radians(50), math.radians(-14), 0), .98)
    V, F, uv = reja(lambda u, w: Vector((1.02 * math.sin(.5 * pi * (.30 + .5 * u)) * math.cos((w - .5) * .85), 1.02 * math.sin(.5 * pi * (.30 + .5 * u)) * math.sin((w - .5) * .85), 1.02 * math.cos(.5 * pi * (.30 + .5 * u)))), 14, 14); o = malla('tr', V, F, b); m = o.modifiers.new('g', 'SOLIDIFY'); m.thickness = .22; bisela(o, .03); pone(o, (-1.42, -.70, -.62), (.3, .4, -.7), .74)

def canela():
    m = Mat('canela', (.36, .145, .055), .72); m.color_ruido((9, 9, 1.0), [(.28, (.20, .070, .026)), (.55, (.42, .175, .068)), (.8, (.62, .30, .13))]); m.relieve((24, 24, 1.6), .7, .05)
    def raja(l, rad, s):
        def f(u, w):
            t = (w - .5) * 2; a = t * tau * 1.55; q = rad * (1 - .60 * abs(t) ** 1.0); cx = math.copysign(rad * .72, -t); cx *= min(1, abs(t) * 4)
            x, y = cx + q * math.cos(a + (0 if t < 0 else pi)), q * math.sin(a + (0 if t < 0 else pi)); k = 1 + .03 * math.sin(u * 13 + s) + .02 * math.sin(a * 5 + u * 8); return Vector((x * k, y * k, (u - .5) * l + .02 * math.sin(a * 3 + s)))
        V, F, uv = reja(f, 26, 110); o = malla('r', V, F, m); q = o.modifiers.new('g', 'SOLIDIFY'); q.thickness = .038; return o
    pone(raja(2.75, .235, 0), (-.18, .22, .10), (0, math.radians(58), math.radians(8))); pone(raja(2.60, .225, 2), (.12, -.20, .02), (0, math.radians(-52), math.radians(-6))); pone(raja(2.3, .215, 4), (.05, .55, -.35), (.2, math.radians(84), .2))
    an = Mat('anis', (.30, .115, .04), .55); an.relieve((12, 12, 12), .5, .03); obs = []
    for i in range(8):
        V, F, uv = reja(lambda u, w: Vector((.46 * u, .095 * math.sin(pi * min(1, u * .9 + .08)) * math.cos(w * tau), .085 * math.sin(pi * min(1, u * .9 + .08)) * math.sin(w * tau) + .06 * u * u)), 14, 14, cv=True); obs.append(pone(malla('a', V, F, an), (0, 0, 0), (0, 0, tau * i / 8)))
        se = Mat('s', (.20, .055, .02), .12, Coat_Weight=.8); V, F, uv = reja(lambda u, w: Vector((.075 * math.cos(u * pi), .038 * math.sin(u * pi) * math.cos(w * tau), .038 * math.sin(u * pi) * math.sin(w * tau))), 10, 12, cv=True); obs.append(pone(malla('s', V, F, se), (.27 * math.cos(tau * i / 8), .27 * math.sin(tau * i / 8), .10), (0, 0, tau * i / 8)))
    grupo(obs, (.35, -.78, -.52), (math.radians(48), math.radians(18), .2), 1.12)

def menta():
    h = Mat('hoja', (.10, .33, .10), .46, Subsurface_Weight=.28, Subsurface_Radius=(.1, .3, .08)); h.color_ruido((2.4, 2.4, 2.4), [(.3, (.055, .21, .065)), (.75, (.20, .47, .15))]); ta = Mat('t', (.20, .32, .11), .5)
    def hoja(l, a, cu, s):
        def f(u, w):
            x = (w - .5) * 2; an = a * math.sin(pi * u ** .80) ** .72 * (1 + .045 * abs(math.sin(u * 34)) * abs(x) ** 4); ve = -.020 * abs(math.sin((u * 7.5 - abs(x) * 1.25) * pi)) ** .5 * (1 - abs(x) ** 3) * math.sin(pi * u)
            return Vector((x * an, u * l, cu * (u - u * u * 1.5) + .16 * x * x * math.sin(pi * u) - .05 * math.exp(-(x / .10) ** 2) * math.sin(pi * u) + ve + .02 * math.sin(x * 5 + s)))
        V, F, uv = reja(f, 46, 34); o = malla('h', V, F, h); m = o.modifiers.new('g', 'SOLIDIFY'); m.thickness = .014; return o
    obs = [tubo(curva([(0, 0, -1.5), (.04, 0, -.7), (-.02, 0, .1), (0, 0, .75)], 24), lambda t: .045 - .02 * t, ta, 10)]
    for z, l, a, inc, gi in [(-.55, 1.20, .46, 22, 0), (-.52, 1.18, .45, 24, 180), (.05, 1.02, .40, 34, 88), (.07, 1.02, .40, 32, 268), (.48, .74, .29, 48, 20), (.50, .72, .28, 50, 200), (.74, .42, .16, 66, 100), (.75, .40, .16, 66, 290)]: obs.append(pone(hoja(l, a, .32, z * 9), (0, 0, z), Euler((math.radians(inc), 0, math.radians(gi)), 'XYZ')))
    grupo(obs, (0, .1, -.05), (math.radians(26), math.radians(12), math.radians(30)), 1.04)

def mar():
    c = Mat('concha', (.90, .66, .55), .30, Subsurface_Weight=.25, Subsurface_Radius=(.35, .15, .1), Coat_Weight=.45, Coat_Roughness=.18)
    # color por bandas: más rosa hacia afuera, como crecen las de verdad
    co = c.n('TexCoord'); se = c.n('SeparateXYZ'); c.une(co, 'UV', se, 0); no = c.n('TexNoise'); no.inputs['Scale'].default_value = 2.2; no.inputs['Detail'].default_value = 4; c.une(co, 'Object', no, 'Vector')
    m = c.n('Math', operation='MULTIPLY_ADD'); c.une(no, 0, m, 0); m.inputs[1].default_value = .22; c.t.links.new(se.outputs[0], m.inputs[2]); q = c.rampa((.12, (.97, .90, .82)), (.40, (.93, .66, .52)), (.58, (.97, .86, .76)), (.74, (.86, .47, .36)), (.90, (.96, .78, .66)), (1.05, (.90, .55, .44))); c.une(m, 0, q, 0); c.une(q, 0, c.p, 'Base Color')
    cost = 15
    def valva(u, w):
        t = (w - .5) * 2; an = t * 1.22; r = u * (1.58 - .30 * abs(t) ** 2.4); on = math.cos(t * cost * pi / 1.0 * .5 * 2)
        z = .62 * math.sin(pi * min(1, .10 + .86 * u) ** .9) * (1 - .55 * t * t) + .052 * on * u ** .8 + .014 * math.sin(u * 46) * u; r *= 1 + .022 * on * u ** 6
        return Vector((r * math.sin(an), r * math.cos(an) - .72, z * .82))
    V, F, uv = reja(valva, 110, 210); o = malla('v', V, F, c, uv=uv); g = o.modifiers.new('g', 'SOLIDIFY'); g.thickness = .035; obs = [o]
    for l in (-1, 1): # las orejitas de la bisagra
        V, F, uv = reja(lambda u, w: Vector((l * (.03 + .46 * u), -.72 + .20 * (1 - u) * w + .19 * w * (1 - .4 * u) - .03, .16 - .06 * u + .02 * math.sin(w * 22))), 14, 14); q_ = malla('e', V, F, c, uv=[(x * .4, y) for x, y in uv]); g = q_.modifiers.new('g', 'SOLIDIFY'); g.thickness = .04; obs.append(q_)
    grupo(obs, (0, 0, .05), (math.radians(66), math.radians(-13), math.radians(6)), 1.02)
    g = Mat('perla', (.94, .90, .86), .10, Coat_Weight=1., Coat_Roughness=.03, Metallic=.12)
    for x, y, z, r in [(-.98, -.72, -.92, .19), (-.60, -.92, -1.08, .12), (1.02, -.66, -.94, .14)]: V, F, uv = reja(lambda u, v: Vector((math.sin(u * pi) * math.cos(v * tau), math.sin(u * pi) * math.sin(v * tau), math.cos(u * pi))), 24, 32, cv=True); pone(malla('p', V, F, g), (x, y, z), (0, 0, 0), r)

def caramelo():
    m = Mat('caramelo', (.70, .27, .045), .16, Subsurface_Weight=.75, Subsurface_Radius=(.55, .22, .05), Subsurface_Scale=.5, Coat_Weight=.8, Coat_Roughness=.06, Specular_IOR_Level=.6); m.relieve((3, 3, 3), .12, .06); sa = Mat('sal', (.96, .95, .93), .22, Transmission_Weight=.35)
    def cubo(l, r):
        bpy.ops.mesh.primitive_cube_add(size=l); o = bpy.context.object; bisela(o, r, 6); o.data.polygons.foreach_set('use_smooth', [True] * 6); o.data.materials.append(m.m); return o
    A = pone(cubo(1.14, .13), (-.46, .10, -.34), (.05, -.05, .52)); B = pone(cubo(1.06, .13), (.68, -.16, -.40), (0, .06, -.30)); C = pone(cubo(1.02, .13), (.10, .06, .70), (.10, .10, .95))
    for i in range(26):
        o = [A, C, B][i % 3]; bpy.ops.mesh.primitive_cube_add(size=R.uniform(.05, .10)); s = bpy.context.object; s.data.materials.append(sa.m); l = {0: 1.14, 1: 1.02, 2: 1.06}[i % 3]; s.parent = o; s.location = (R.uniform(-.36, .36) * l, R.uniform(-.36, .36) * l, l / 2 + .012); s.rotation_euler = (R.uniform(0, 1), R.uniform(0, 1), R.uniform(0, 3)); s.scale = (1, 1, .45)

def cuero():
    m = Mat('cuero', (.235, .092, .040), .48, Coat_Weight=.18, Coat_Roughness=.35); m.color_ruido((1.3, 1.3, 1.3), [(.3, (.135, .048, .020)), (.7, (.36, .155, .070))]); m.relieve((11, 11, 11), .55, .035, 'TexVoronoi', 2.2); hi = Mat('hilo', (.86, .70, .44), .6); ca = Mat('canto', (.09, .035, .016), .55)
    # una tira enrollada, como cinturón
    L = 13.2
    def esp(t): a = t * 4.35 * tau * .5; r = .40 + .115 * a / pi * 1.12; return a, r
    n = 220; ps = [esp(i / n) for i in range(n + 1)]
    V, F, uv = reja(lambda u, w: Vector((esp(u)[1] * math.cos(esp(u)[0]), esp(u)[1] * math.sin(esp(u)[0]), (w - .5) * .92)), n, 12); o = malla('c', V, F, m); g = o.modifiers.new('g', 'SOLIDIFY'); g.thickness = .095; bisela(o, .02, 3); obs = [o]
    for z in (.36, -.36):
        for i in range(0, 86):
            t = .47 + i / 86 * .52; a, r = esp(t); da = .042 / r; q = [Vector(((r + .052) * math.cos(a + d), (r + .052) * math.sin(a + d), z)) for d in (-da * .8, 0, da * .8)]; obs.append(tubo(q, .013, hi, 6))
    grupo(obs, (0, 0, 0), (math.radians(52), math.radians(-12), math.radians(200)), 1.06)

TODOS = dict(vainilla=vainilla, limon=limon, lavanda=lavanda, madera=madera, rosa=rosa, manzana=manzana, coco=coco, canela=canela, menta=menta, mar=mar, caramelo=caramelo, cuero=cuero)
for nom, f in TODOS.items():
    if solo and nom not in solo: continue
    t = time.time(); e = escena(); f(); e.render.filepath = os.path.join(salida, nom + '.png'); bpy.ops.render.render(write_still=True); print(nom, round(time.time() - t, 1), 's', flush=True)
