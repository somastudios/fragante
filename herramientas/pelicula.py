"""Película · junta los cuadros de la gota en un archivo que la página puede ir abriendo mientras baja.

    python herramientas/pelicula.py carpeta/v publico/intro/gota-v

En la carpeta van los cuadros de gota_render.py. También acepta medios cuadros (v016.5.png): se acomodan por su número.

Salen dos: -vp9.bin y -h264.bin (para Safari). Los dos usan la misma caja (IVF): 32 bytes de encabezado y, por cada
cuadro, su tamaño, su número y sus datos. Los cuadros van en grises: el color lo pone la página."""
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

carpeta, salida = Path(sys.argv[1]), Path(sys.argv[2])
crf = sys.argv[3] if len(sys.argv) > 3 else '33'
salida.parent.mkdir(parents=True, exist_ok=True)
fila = Path(tempfile.mkdtemp())
for n, f in enumerate(sorted(carpeta.glob(carpeta.name[0] + '*.png'), key=lambda f: float(f.stem[1:]))):
    shutil.copy(f, fila / f'{n:03d}.png')
patron = str(fila / '%03d.png')
# un poco de grano antes de comprimir: sin él, los negros suaves salen en escalones
base = ['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', patron, '-vf', 'format=gray,noise=alls=2:allf=t,format=yuv420p', '-an']

vp9 = salida.with_name(salida.name + '-vp9.bin')
for paso in ('1', '2'):
    subprocess.run(base + ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', crf, '-g', '120', '-row-mt', '1', '-tile-columns', '1', '-deadline', 'good', '-cpu-used', '1' if paso == '2' else '4', '-pass', paso, '-passlogfile', str(salida.parent / '.paso'), '-f', 'ivf', str(vp9)], check=True)
for f in salida.parent.glob('.paso*'):
    f.unlink()

cruda = salida.with_suffix('.264')
subprocess.run(base + ['-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'film', '-crf', str(int(crf) - 8), '-profile:v', 'high', '-bf', '0', '-g', '120', '-x264-params', 'aud=1:repeat-headers=1', '-f', 'h264', str(cruda)], check=True)
b = cruda.read_bytes()
cruda.unlink()
corte = b'\x00\x00\x00\x01\x09'  # donde empieza cada cuadro
partes = [corte + p for p in b.split(corte)[1:]]
w, h = struct.unpack('<HH', vp9.read_bytes()[12:16])
caja = b'DKIF' + struct.pack('<HH4sHHIIII', 0, 32, b'H264', w, h, 30, 1, len(partes), 0)
for i, p in enumerate(partes):
    caja += struct.pack('<IQ', len(p), i) + p
salida.with_name(salida.name + '-h264.bin').write_bytes(caja)
print(salida.name, len(partes), 'cuadros', f'{w}x{h}', f'vp9 {vp9.stat().st_size/1024:.0f} KB', f'h264 {len(caja)/1024:.0f} KB')
shutil.rmtree(fila)
