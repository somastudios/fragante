"""Empaca · junta las tomas en dos archivos y deja apuntado en dónde empieza cada una (pagina/sonidos.js).

   python empaca.py tomas/ [kbps opus] [kbps aac]

   «uno» es lo que suena al tocar y baja en un rato libre; «dos» es el viaje y los instrumentos de los olores. Cada uno va en Opus y,
   para los iPhone que no lo entienden, en AAC. Empiezan con un tic en 0.05 s: al abrirlos se busca, porque cada formato mete un
   silencio distinto al principio. Se llaman .bin para que viajen igual que las películas. """
import sys, os, json, subprocess, tempfile
import numpy as np
from scipy.io import wavfile
from arma import UNO, DOS
SR = 48000; RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); T = sys.argv[1]; K = int(sys.argv[2]) if len(sys.argv) > 2 else 40; A = int(sys.argv[3]) if len(sys.argv) > 3 else 64
os.makedirs(f'{RAIZ}/publico/sonido', exist_ok=True); indice = {}
for nom, l in (('uno', UNO), ('dos', DOS)):
    y = [np.zeros(int(.30 * SR))]; y[0][int(.05 * SR):int(.05 * SR) + 3] = (.5, .9, .4); a = .30; d = {}
    for k in l: x = np.load(f'{T}/{k}.npy').astype(float); d[k] = [round(a, 4), round(len(x) / SR, 4)]; y += [x, np.zeros(int(.07 * SR))]; a += len(x) / SR + int(.07 * SR) / SR
    y = np.concatenate(y); w = tempfile.mktemp('.wav'); wavfile.write(w, SR, (np.clip(y, -1, 1) * 32767).astype(np.int16)); indice[nom] = d
    for ext, c in (('opus', ['-c:a', 'libopus', '-b:a', f'{K}k', '-vbr', 'on', '-compression_level', '10', '-application', 'audio', '-frame_duration', '20', '-f', 'ogg']), ('aac', ['-c:a', 'aac', '-b:a', f'{A}k', '-movflags', '+faststart', '-f', 'mp4'])):
        s = f'{RAIZ}/publico/sonido/{nom}-{ext}.bin'; subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', w, '-ac', '1', *c, s], check=True); print(nom, ext, os.path.getsize(s) // 1024, 'KB', round(len(y) / SR, 1), 's')
t = '/* Sonidos · en qué segundo empieza cada uno y cuánto dura. Lo escribe herramientas/sonido/empaca.py: no se edita a mano. */\nexport const SONIDOS = {\n' + ''.join(f"  {n}: {{ " + ', '.join(f'{k}: [{v[0]:g}, {v[1]:g}]' for k, v in d.items()) + ' },\n' for n, d in indice.items()) + '}\n'
open(f'{RAIZ}/pagina/sonidos.js', 'w').write(t)
