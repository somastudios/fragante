"""Cinta · junta los cuadros de Blender en un archivo que la página puede ir usando mientras baja.

   python cinta.py carpeta/ prefijo salida.bin [calidad] [ancho] [--alfa]

   Encabezado: 4 bytes con su largo y un JSON con cuántos son, su tamaño, en qué orden vienen y cuánto pesa cada uno.
   El orden es de prisa: 0, 8, 16… luego 4, 12… luego 2, 6… y al final los nones. """
import sys, json, struct, glob, io, re
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith('--')]
carpeta, prefijo, salida = args[:3]; calidad = int(args[3]) if len(args) > 3 else 62; ancho = int(args[4]) if len(args) > 4 else 0
alfa = '--alfa' in sys.argv
fs = sorted(glob.glob(f'{carpeta}/{prefijo}*.png'), key=lambda f: float(re.search(r'(\d+(\.\d+)?)\.png$', f).group(1)))
n = len(fs)
orden = [i for paso, ini in ((8, 0), (8, 4), (4, 2), (2, 1)) for i in range(ini, n, paso)]
def uno(i):
    m = Image.open(fs[i]).convert('RGBA' if alfa else 'RGB')
    if ancho and m.width != ancho: m = m.resize((ancho, round(m.height * ancho / m.width)), Image.LANCZOS)
    b = io.BytesIO(); m.save(b, 'WEBP', quality=calidad, method=6, alpha_quality=80); return b.getvalue(), m.size
with ThreadPoolExecutor(4) as x: l = list(x.map(uno, orden))
w, h = l[0][1]
cab = json.dumps({'n': n, 'w': w, 'h': h, 'orden': orden, 'tam': [len(b) for b, _ in l]}, separators=(',', ':')).encode()
open(salida, 'wb').write(struct.pack('<I', len(cab)) + cab + b''.join(b for b, _ in l))
print(salida, n, 'cuadros', f'{w}x{h}', f'{sum(len(b) for b, _ in l) / 1024:.0f} KB', f'primera vista {sum(len(b) for b, _ in l[:-(-n // 8)]) / 1024:.0f} KB')
