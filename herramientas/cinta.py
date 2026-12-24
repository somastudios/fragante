"""Cinta · junta los cuadros de Blender en un archivo que la página puede ir usando mientras baja.

   python cinta.py carpeta/ prefijo salida.bin [calidad] [ancho] [--doble] [--cada N] [--partes]

   --doble guarda la transparencia como una segunda imagen debajo del color, y la tarjeta de video las junta: pesa la cuarta
   parte que un WebP con alfa. --cada N deja uno de cada N cuadros (siempre el primero y el último).
   --partes deja lo primero (1 de cada 16) en salida.bin y lo demás en salida.2.bin, que se baja hasta que hace falta.

   Encabezado: 4 bytes con su largo y un JSON con cuántos son, su tamaño, en qué orden vienen y cuánto pesa cada uno.
   El orden es de prisa: 0, 16, 32… luego 8, 24… luego 4, 12… y al final los nones. """
import sys, json, struct, glob, io, re
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageFilter

args = [a for a in sys.argv[1:] if not a.startswith('--')]
carpeta, prefijo, salida = args[:3]; calidad = int(args[3]) if len(args) > 3 else 62; ancho = int(args[4]) if len(args) > 4 else 0
doble = '--doble' in sys.argv; cada = int(sys.argv[sys.argv.index('--cada') + 1]) if '--cada' in sys.argv else 1
if '--cada' in sys.argv: args = [a for a in args if a != str(cada)] if len(args) > 3 and args[-1] == str(cada) else args
fs = sorted([f for f in glob.glob(f'{carpeta}/{prefijo}*.png') if re.search(prefijo + r'\d+(\.\d+)?\.png$', f)], key=lambda f: float(re.search(r'(\d+(\.\d+)?)\.png$', f).group(1)))
fs = [f for i, f in enumerate(fs) if i % cada == 0 or i == len(fs) - 1]; n = len(fs)
orden = [i for paso, ini in ((16, 0), (16, 8), (8, 4), (4, 2), (2, 1)) for i in range(ini, n, paso)]
def uno(i):
    m = Image.open(fs[i]).convert('RGBA' if doble else 'RGB')
    if doble:
        # la sombra trae grano del render: se alisa donde no hay objeto, y lo que casi no se ve se borra
        p = np.asarray(m, np.float32) / 255; a = p[..., 3]; c = p[..., :3] * a[..., None]; g = lambda x, r: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
        filo = np.clip(np.abs(a - g(a, 3)) * 14, 0, 1); filo = np.clip(g(np.maximum(filo, (a > .96)), 2) * 2.2, 0, 1); a = a * filo + g(g(a, 2), 2) * (1 - filo); c = np.stack([c[..., k] * filo + g(g(c[..., k], 2), 2) * (1 - filo) for k in range(3)], -1); q = np.clip((a - .035) / .965, 0, 1); c *= (q / np.maximum(a, 1e-3))[..., None]
        d = np.concatenate([c, np.repeat(q[..., None], 3, -1)]); m = Image.fromarray((np.clip(d, 0, 1) * 255 + .5).astype('uint8'))
    if ancho and m.width != ancho: m = m.resize((ancho, round(m.height * ancho / m.width / 2) * 2 if doble else round(m.height * ancho / m.width)), Image.LANCZOS)
    b = io.BytesIO(); m.save(b, 'WEBP', quality=calidad, method=6); return b.getvalue(), m.size
with ThreadPoolExecutor(4) as x: l = list(x.map(uno, orden))
w, h = l[0][1]
ks = [float(re.search(r'(\d+(\.\d+)?)\.png$', f).group(1)) for f in fs]; ks = [int(k) if k == int(k) else k for k in ks]
cab = json.dumps({'n': n, 'k': ks, 'w': w, 'h': h // 2 if doble else h, 'doble': doble, 'orden': orden, 'tam': [len(b) for b, _ in l]}, separators=(',', ':')).encode()
corte = -(-n // 16) if '--partes' in sys.argv else n
open(salida, 'wb').write(struct.pack('<I', len(cab)) + cab + b''.join(b for b, _ in l[:corte]))
if corte < n: open(salida.replace('.bin', '.2.bin'), 'wb').write(b''.join(b for b, _ in l[corte:]))
print(salida, n, 'cuadros', f'{w}x{h}', f'{sum(len(b) for b, _ in l) / 1024:.0f} KB', f'primera vista {sum(len(b) for b, _ in l[:-(-n // 16)]) / 1024:.0f} KB')
