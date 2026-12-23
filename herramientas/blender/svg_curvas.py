"""Lee los trazos de un svg sencillo (M L C Z, absolutos o relativos) y los vuelve un objeto de curvas de Blender,
   parado de frente a la cámara, centrado y de ancho 10. """
import bpy, re

def _trazos(d):
    t = re.findall(r'[a-zA-Z]|-?(?:\d+\.\d*|\.\d+|\d+)(?:e-?\d+)?', d); i = 0; x = y = sx = sy = 0; cmd = None; sub = []; actual = None; pc = None
    def n():
        nonlocal i
        v = float(t[i]); i += 1; return v
    while i < len(t):
        if t[i].isalpha(): cmd = t[i]; i += 1
        r = cmd.islower(); c = cmd.upper(); ox, oy = (x, y) if r else (0, 0)
        if c == 'M':
            x, y = ox + n(), oy + n(); sx, sy = x, y; actual = [[(x, y), (x, y), (x, y)]]; sub.append(actual); cmd = 'l' if r else 'L'; pc = None
        elif c in 'LHV':
            nx = ox + n() if c in 'LH' else x; ny = oy + n() if c in 'LV' else y
            actual[-1][2] = actual[-1][1]; actual.append([(nx, ny), (nx, ny), (nx, ny)]); x, y = nx, ny; pc = None
        elif c in 'CS':
            if c == 'C': a = (ox + n(), oy + n())
            else: a = (2 * x - pc[0], 2 * y - pc[1]) if pc else (x, y)
            b = (ox + n(), oy + n()); e = (ox + n(), oy + n()); actual[-1][2] = a; actual.append([b, e, e]); x, y = e; pc = b
        elif c == 'A':  # el optimizador mete arquitos: con una recta basta a este tamaño
            for _ in range(5): n()
            nx, ny = ox + n(), oy + n(); actual[-1][2] = actual[-1][1]; actual.append([(nx, ny), (nx, ny), (nx, ny)]); x, y = nx, ny; pc = None
        elif c == 'Z':
            x, y = sx, sy; pc = None
            if len(actual) > 1 and abs(actual[0][1][0] - actual[-1][1][0]) + abs(actual[0][1][1] - actual[-1][1][1]) < .05: actual[0][0] = actual[-1][0]; actual.pop()
    return sub

def curvas(archivo, esc, ancho=10.0):
    svg = open(archivo, encoding='utf-8').read(); W, H = map(float, re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg).groups()); k = ancho / W
    cu = bpy.data.curves.new('letrero', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for d in re.findall(r' d="([^"]+)"', svg):
        for s in _trazos(d):
            sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(s) - 1); sp.use_cyclic_u = True
            for p, (a, c, b) in zip(sp.bezier_points, s):
                f = lambda q: ((q[0] - W / 2) * k, -(q[1] - H * .42) * k, 0)
                p.handle_left_type = p.handle_right_type = 'FREE'; p.co, p.handle_left, p.handle_right = f(c), f(a), f(b)
    o = bpy.data.objects.new('letrero', cu); esc.collection.objects.link(o); o.rotation_euler = (1.5707963, 0, 0)
    return o
