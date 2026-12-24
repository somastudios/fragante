"""Losa · un pedazo de la pared encalada al sol, que se repite sin costura. Es el fondo de media página.

   python losa.py <carpeta> <tamaño> <muestras>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mundo import *
carpeta, T, M = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
TEX = os.environ.get('TEX', os.path.join(os.path.dirname(carpeta.rstrip('/')), 'tex')); LADO = 9.
e = empieza(T, T, M); e.cycles.use_denoising = False; tarde(e, .02)
w = primitiva('plane', size=60, rotation=(math.pi / 2, 0, 0)); w.data.materials.append(pared(TEX, LADO))
c = camara(e, (0, -30, 0), (0, 0, 0)); c.data.type = 'ORTHO'; c.data.ortho_scale = LADO; saca(e, f'{carpeta}/losa.png')
