"""Oído · le pregunta a un clasificador de sonidos (YAMNet, 521 clases) qué cree que está oyendo.

   python oido.py archivo.wav [desde hasta] …     o desde Python: oye(x, sr)

   Sirve para saber si el agua suena a agua y no a pitido. No dice si algo es bonito. El modelo se baja una vez de
   storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite y se señala con OIDO=ruta. """
import os, sys, zipfile
import numpy as np
from math import gcd
from scipy.signal import resample_poly
from scipy.io import wavfile

RUTA = os.environ.get('OIDO', 'yamnet.tflite')
_m = None
def modelo():
    global _m
    if _m is None:
        from ai_edge_litert.interpreter import Interpreter
        z = zipfile.ZipFile(RUTA); nombres = z.read([n for n in z.namelist() if n.endswith('.txt')][0]).decode().splitlines()
        i = Interpreter(model_path=RUTA); i.allocate_tensors(); _m = (i, i.get_input_details()[0], i.get_output_details()[0], nombres)
    return _m

def lee(ruta):
    sr, x = wavfile.read(ruta); x = x.astype(np.float32) / (32768. if x.dtype == np.int16 else 2147483648. if x.dtype == np.int32 else 1.)
    return x, sr

def oye(x, sr, arriba=5, busca=(), nivel=.7):
    """Lo que más reconoce en cualquier ventana, y cuánto le da a lo que se busca."""
    i, e, s, nombres = modelo()
    x = np.asarray(x, np.float32); x = x.mean(1) if x.ndim > 1 else x
    if sr != 16000: g = gcd(sr, 16000); x = resample_poly(x, 16000 // g, sr // g).astype(np.float32)
    x = x / (np.abs(x).max() + 1e-9) * nivel; n = 15600
    if len(x) < n: x = np.pad(x, (1200, max(0, n - len(x) - 1200)))[:n] if len(x) < n - 1200 else np.pad(x, (0, n - len(x)))
    r = []
    for a in range(0, max(1, len(x) - n + 1), n // 4): i.set_tensor(e['index'], x[a:a + n].reshape(e['shape']).astype(np.float32)); i.invoke(); r.append(i.get_tensor(s['index']).ravel().copy())
    r = np.max(r, 0); o = np.argsort(-r)
    return [(nombres[k], float(r[k])) for k in o[:arriba]], {b: float(r[nombres.index(b)]) for b in busca}

SINTE = ('Beep, bleep', 'Sine wave', 'Synthesizer')
def di(nom, x, sr, busca=(), arriba=5, nivel=.7): # nivel: qué tan fuerte lo oye; un papel a todo volumen parece balazo
    t, b = oye(x, sr, arriba, tuple(busca) + SINTE, nivel)
    print(f'{nom:18s}', ' · '.join(f'{n} {v:.2f}' for n, v in t), ' ‖ ', ' '.join(f'{n.split(",")[0]} {b[n]:.2f}' for n in busca), '| pitido', f'{max(b[n] for n in SINTE):.2f}', flush=True)

if __name__ == '__main__':
    x, sr = lee(sys.argv[1]); t = list(map(float, sys.argv[2:]))
    if not t: di('todo', x, sr)
    for a, b in zip(t[::2], t[1::2]): di(f'{a:.2f}–{b:.2f}', x[int(a * sr):int(b * sr)], sr)
