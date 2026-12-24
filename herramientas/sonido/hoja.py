"""Hoja · los sonidos dibujados, para revisarlos con los ojos: abajo lo grave, arriba lo agudo, de izquierda a derecha el tiempo.

   python hoja.py salida.png a.wav b.wav …"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from oido import lee
ESC = np.array([[8, 6, 22], [58, 16, 84], [160, 36, 92], [236, 92, 62], [252, 176, 66], [252, 250, 214]], float)
def dibuja(x, sr, w=250, h=220, piso=78, dur=None):
    x = x.mean(1) if x.ndim > 1 else x; dur = dur or len(x) / sr; n = 1024; H = np.hanning(n); paso = max(24, int(dur * sr / w)); X = np.pad(x, (n // 2, n + int(dur * sr)))
    S = np.array([np.abs(np.fft.rfft(X[i * paso:i * paso + n] * H)) for i in range(w)]); f = np.geomspace(60, 20000, h); k = f / (sr / n); a = np.floor(k).astype(int); b = np.minimum(a + 1, S.shape[1] - 1); r = k - a
    D = S[:, a] * (1 - r) + S[:, b] * r; D = 20 * np.log10(D / D.max() + 1e-9); v = np.clip(1 + D / piso, 0, 1).T[::-1] * 5; i = np.minimum(v.astype(int), 4); return Image.fromarray((ESC[i] + (ESC[i + 1] - ESC[i]) * (v - i)[..., None]).astype(np.uint8))
def hoja(salida, cosas, cols=7, w=250, h=220):
    fil = -(-len(cosas) // cols); m = Image.new('RGB', (cols * (w + 8), fil * (h + 26)), (20, 18, 30)); d = ImageDraw.Draw(m)
    try: fo = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
    except Exception: fo = ImageFont.load_default()
    for q, (nom, x, sr) in enumerate(cosas):
        X, Y = (q % cols) * (w + 8), (q // cols) * (h + 26); m.paste(dibuja(x, sr, w, h), (X, Y + 20)); d.text((X + 4, Y + 3), f'{nom}  {len(x) / sr:.2f} s', fill=(235, 225, 205), font=fo)
        for hz in (200, 1000, 5000): yy = Y + 20 + int(h * (1 - np.log(hz / 60) / np.log(20000 / 60))); d.line((X, yy, X + 5, yy), fill=(255, 255, 255))
    m.save(salida)
if __name__ == '__main__': hoja(sys.argv[1], [(os.path.basename(f)[:-4], *lee(f)) for f in sys.argv[2:]])
