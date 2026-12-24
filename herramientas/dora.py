"""Dora · pinta de ámbar lo de adentro del atomizador, antes de empacar la película.

   python dora.py carpeta/ salida/ [hasta]      los cuadros van como v000.png y h000.png

   Blender lo hace con el rojo del primer perfume, y el tubo rojo por dentro parecía otra cosa. Aquí cada pixel toma su color
   de una escala de perfume a contraluz según cuánta luz tiene, y se queda con tantito del suyo. Entra poco a poco en los
   primeros cuadros, para que venga del color de la portada. De «hasta» en adelante ya es afuera y no se toca. """
import sys, re, shutil
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

de, a = Path(sys.argv[1]), Path(sys.argv[2]); hasta = int(sys.argv[3]) if len(sys.argv) > 3 else 70
a.mkdir(parents=True, exist_ok=True)
ESCALA = [(0, (12, 4, 6)), (.16, (58, 20, 10)), (.34, (150, 62, 12)), (.55, (232, 142, 40)), (.75, (255, 205, 120)), (1, (255, 246, 222))]
x = [p for p, _ in ESCALA]

def uno(f):
    n = int(re.search(r'\d+', f.stem).group()); s = a / f.name
    if n >= hasta: return shutil.copy(f, s)
    m = np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255
    y = m @ np.array([.42, .46, .12], np.float32)
    oro = np.stack([np.interp(y, x, [c[i] / 255 for _, c in ESCALA]) for i in range(3)], -1)
    t = min(1, .35 + .65 * n / 12); t = .82 * t * t * (3 - 2 * t)
    Image.fromarray(((m + (oro - m) * t).clip(0, 1) * 255 + .5).astype(np.uint8)).save(s)

with ThreadPoolExecutor(4) as h: print(len(list(h.map(uno, sorted(de.glob('[vh]*.png'))))), 'cuadros en', a)
