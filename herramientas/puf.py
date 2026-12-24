"""Puf · la nubecita que sale de cada botón: 10 cuadros en una tira, nada más transparencia (el color lo pone la página).
   python puf.py salida.webp"""
import sys, numpy as np
from PIL import Image, ImageFilter
W, H, N, K = 336, 252, 10, 2600; g = np.random.default_rng(6)
ang = g.normal(0, .23, K) * (.5 + g.random(K)); vel = g.uniform(.25, 1, K) ** .7 * 285; nace = g.random(K) ** 1.6 * .30; r = np.clip(g.lognormal(.25, .55, K), .7, 5.2); onda = g.uniform(0, 6.283, K); vida = g.uniform(.45, 1., K)
tira = Image.new('L', (W * N, H))
for c in range(N):
    t = (c + .6) / N; edad = np.clip((t - nace) / vida, 0, None); vivas = (t > nace) & (edad < 1); im = np.zeros((H, W), np.float32)
    d = vel * (1 - np.exp(-3.4 * (t - nace))); x = 6 + d * np.cos(ang); y = H / 2 + d * np.sin(ang) + 7 * np.sin(onda + 5 * t) * edad + 16 * edad ** 2
    for i in np.nonzero(vivas)[0]:
        rr = r[i] * (1 + .5 * edad[i]); a = min(1, (1 - edad[i]) * 1.5) * (.95 if rr < 3 else .5); x0, x1, y0, y1 = int(max(0, x[i] - rr - 2)), int(min(W, x[i] + rr + 3)), int(max(0, y[i] - rr - 2)), int(min(H, y[i] + rr + 3))
        if x1 <= x0 or y1 <= y0: continue
        Y, X = np.mgrid[y0:y1, x0:x1]; m = np.clip(rr + .5 - np.hypot(X - x[i], Y - y[i]), 0, 1) * a; im[y0:y1, x0:x1] = im[y0:y1, x0:x1] + m * (1 - im[y0:y1, x0:x1])
    # la bruma que queda alrededor
    b = np.asarray(Image.fromarray((np.clip(im, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(13)), np.float32) / 255; im = np.clip(im + b * .75 * (1 - t) ** .5, 0, 1); im[:, -14:] *= np.linspace(1, 0, 14)
    tira.paste(Image.fromarray((im * 255).astype('uint8')), (W * c, 0))
o = Image.new('RGBA', tira.size, (255, 255, 255, 0)); o.putalpha(tira); o.save(sys.argv[1], quality=50, method=6, alpha_quality=62)
