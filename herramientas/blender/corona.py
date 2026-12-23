"""La gota, parte 1: la forma de la salpicadura, cuadro por cuadro.

   python corona.py <carpeta de salida> <cuadros> [paso de la malla]

   La corona es una distancia con signo: un charco con su hoyo y sus ondas, una lámina delgada que se
   abre, su orilla gruesa, los hilos que salen de ella y las gotas que se sueltan, todo pegado con
   uniones suaves para que se vea un solo líquido. Unidades: el radio de la gota es 1, la superficie
   del charco es z = 0. Necesita numpy, numba y scikit-image. """
import sys, os, numpy as np
from numba import njit, prange
from skimage.measure import marching_cubes

HILOS = 23
az = np.random.default_rng(20261223)
FASE = (np.arange(HILOS) + az.uniform(-.30, .30, HILOS)) / HILOS * 2 * np.pi
FUERZA = az.uniform(.35, 1.35, HILOS)
ABRE = az.uniform(-.10, .22, HILOS)
SUELTA = az.uniform(.36, .62, HILOS)
GORDO = az.uniform(.75, 1.25, HILOS)
SAT = az.uniform(0, 1, (HILOS, 3))

suave = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))

def estado(s):
    """s va de 0 (toca) a 1 (ya se cayó). Regresa los números de la corona en ese instante."""
    abre = np.sqrt(np.clip(s * 1.05, 0, 1))
    base = .70 + 1.95 * abre
    sube = np.sin(np.clip(s / .92, 0, 1) ** .72 * np.pi) ** .92
    alto = 2.75 * sube
    vuelo = .52 + .50 * s                      # cuánto se abre la orilla hacia afuera
    grueso = .080 * (1 - .55 * suave(s / .8)) + .014
    hoyo = .62 * np.sin(np.clip(s / .85, 0, 1) * np.pi) ** .8
    chorro = 0.                                # el chorrito de en medio no se alcanza a ver: ya subió el líquido
    return base, alto, vuelo, grueso, hoyo, chorro

def gotas(s):
    """Las que ya se soltaron: posición, radio y hacia dónde se estiran."""
    g = []
    for i in range(HILOS):
        t0 = SUELTA[i]
        if s <= t0: continue
        base, alto, vuelo, *_ = estado(t0)
        r0 = base + alto * vuelo + .42 * FUERZA[i]; z0 = alto * (1 + .10 * FUERZA[i]) + .30 * FUERZA[i]
        dt = (s - t0) * 4.6; vr = .62 + ABRE[i]; vz = .85 * FUERZA[i] - (t0 - .36) * 1.6
        r = r0 + vr * dt; z = z0 + vz * dt - .62 * dt * dt
        if z > -.2: g.append((r * np.cos(FASE[i]), r * np.sin(FASE[i]), z, .150 * GORDO[i], vr, vz - 1.24 * dt, FASE[i]))
        # una chiquita que se queda atrás
        r2 = r0 + vr * dt * (.62 + .2 * SAT[i, 0]); z2 = z0 + vz * dt * .8 - .66 * dt * dt; a2 = FASE[i] + .05 * (SAT[i, 1] - .5)
        if z2 > -.1: g.append((r2 * np.cos(a2), r2 * np.sin(a2), z2, .052 + .045 * SAT[i, 2], vr, vz, a2))
    return np.array(g, np.float32).reshape(-1, 7)

@njit(fastmath=True)
def smin(a, b, k):
    h = max(k - abs(a - b), 0.) / k
    return min(a, b) - h * h * h * k / 6.

@njit(parallel=True, fastmath=True)
def campo(X, Y, Z, base, alto, vuelo, grueso, hoyo, chorro, s, fase, fuerza, abre, suelta, gordo, G):
    nx, ny, nz = len(X), len(Y), len(Z)
    F = np.empty((nx, ny, nz), np.float32)
    NS = 14
    for i in prange(nx):
        for j in range(ny):
            x, y = X[i], Y[j]; r = np.sqrt(x * x + y * y) + 1e-6; th = np.arctan2(y, x)
            # la orilla no es pareja: sube donde nace cada hilo
            on = 0.; cerca = 9.; ic = 0
            for h in range(len(fase)):
                d = (th - fase[h] + np.pi) % (2 * np.pi) - np.pi
                on += fuerza[h] * np.exp(-(d / .085) ** 2)
                if abs(d) < cerca: cerca = abs(d); ic = h
            leve = .075 * np.sin(2 * th + .8) + .06 * np.sin(5 * th + 2.1) + .045 * np.sin(9 * th) + .03 * np.sin(14 * th + 1.)
            A = alto * (1. + leve + .10 * on); B = base * (1. + .4 * leve)
            C = B + alto * vuelo * (1. + leve + .10 * on)
            gr = grueso * (1. + .25 * np.sin(23 * th + 1.) * .4 + .18 * on)
            # el charco: hoyo adentro de la corona y ondas afuera
            q = r / B
            su = -hoyo * np.exp(-(q / .82) ** 6) + .10 * hoyo * np.exp(-((q - 1.) / .22) ** 2)
            fr = 1.2 + 5.2 * s
            if r > B: su += .055 * np.cos((r - B) * 4.6 - s * 21.) * np.exp(-(r - B) * .62) * min(1., s * 5.) * (1. - .3 * s) * (1. / (1. + np.exp((r - B - fr) * 4.)))
            jt = chorro * 1.55 * np.exp(-(r / (.30 + .10 * chorro)) ** 2)
            su += jt
            su *= 1. - min(1., max(0., (r - 4.6) / 1.0)) ** 2 * (3. - 2. * min(1., max(0., (r - 4.6) / 1.0)))
            for k in range(nz):
                z = Z[k]
                f = (z - su) * .80
                if alto > .06 and r < C + 1.1 and z < A + 1.3 and r > B * .55:
                    # distancia a la lámina: una curva que arranca derecha y se abre
                    d2 = 1e9; tt = 0.
                    pr, pz = B, -.12
                    for n in range(1, NS + 1):
                        t = n / NS
                        cr = B + (C - B) * (t * t * t * .62 + .38 * t * t); cz = -.12 + (A + .12) * (t * (1.22 - .22 * t))
                        ex, ez = cr - pr, cz - pz; wx, wz = r - pr, z - pz
                        u = (wx * ex + wz * ez) / (ex * ex + ez * ez + 1e-9); u = min(1., max(0., u))
                        dx, dz = wx - ex * u, wz - ez * u; dd = dx * dx + dz * dz
                        if dd < d2: d2 = dd; tt = (n - 1 + u) / NS
                        pr, pz = cr, cz
                    lam = np.sqrt(d2) - gr * (1.35 - .92 * tt)
                    # la orilla, redonda y más gorda donde nace un hilo
                    ro = np.sqrt((r - C) ** 2 + (z - A) ** 2) - (grueso * 1.02 + .038 + .035 * on)
                    lam = smin(lam, ro, .16)
                    f = smin(f, lam, .34)
                    # los hilos
                    if cerca < .5:
                        h = ic; crece = min(1., max(0., (s - .10) / .22)); vivo = 1. if s < suelta[h] else max(0., 1. - (s - suelta[h]) * 7.)
                        L = (.16 + .62 * fuerza[h]) * crece * (.35 + .65 * vivo)
                        if L > .03 and alto > .3:
                            ax, ay = np.cos(fase[h]), np.sin(fase[h])
                            sa, sz = .62 + abre[h], .95
                            nn = np.sqrt(sa * sa + sz * sz); sa /= nn; sz /= nn
                            px, py, pzz = x - C * ax, y - C * ay, z - A
                            u = (px * ax + py * ay) * sa + pzz * sz; u = min(L, max(0., u)); w = u / L
                            ddx, ddy, ddz = px - ax * sa * u, py - ay * sa * u, pzz - sz * u
                            rad = .092 * gordo[h] * (1. - .50 * w) + .075 * gordo[h] * w ** 6 * vivo
                            f = smin(f, np.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) - rad, .13)
                for g in range(len(G)):
                    dx, dy, dz = x - G[g, 0], y - G[g, 1], z - G[g, 2]; R = G[g, 3]
                    if abs(dx) > .7 or abs(dy) > .7 or abs(dz) > .7: continue
                    vr, vz = G[g, 4], G[g, 5]; v = np.sqrt(vr * vr + vz * vz) + 1e-6
                    e = ((dx * np.cos(G[g, 6]) + dy * np.sin(G[g, 6])) * vr + dz * vz) / v
                    st = 1. + .16 * min(1.6, v); d = np.sqrt(max(0., dx * dx + dy * dy + dz * dz - e * e) * st + (e / st) ** 2) - R
                    f = smin(f, d, .10)
                F[i, j, k] = f
    return F

def abre_piso(v, f):
    """Quita el fondo y los costados del charco y lo continúa plano hasta el horizonte, cosido a la orilla
       de la malla: así no se ve dónde acaba."""
    r = np.hypot(v[:, 0], v[:, 1]); f = f[~((r[f] > 5.70).any(1) | (v[f, 2] < -.86).any(1))]
    usa = np.unique(f); nuevo = np.full(len(v), -1); nuevo[usa] = np.arange(len(usa)); v = v[usa]; f = nuevo[f]
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); u, c = np.unique(np.sort(e, 1), axis=0, return_counts=True)
    o = np.unique(u[c == 1]); o = o[np.hypot(v[o, 0], v[o, 1]) > 5.3]; o = o[np.argsort(np.arctan2(v[o, 1], v[o, 0]))]
    v[o, 2] = 0; a = np.arctan2(v[o, 1], v[o, 0]); n = len(o); k = len(v); rs = [6.0, 7, 9, 13, 20, 40, 90]
    an = np.concatenate([np.stack([q * np.cos(a), q * np.sin(a), 0 * a], -1) for q in rs]); idx = np.concatenate([o[None], k + np.arange(n * len(rs)).reshape(len(rs), n)])
    p, w = idx[:-1], idx[1:]; p2, w2 = np.roll(p, -1, 1), np.roll(w, -1, 1)
    g = np.concatenate([np.stack([p, w, w2], -1).reshape(-1, 3), np.stack([p, w2, p2], -1).reshape(-1, 3)])
    return np.concatenate([v, an]), np.concatenate([f, g])

def cuadro(s, h):
    m = 6.2; X = np.arange(-m, m + h, h, np.float32); Z = np.arange(-1.15, 6.0, h, np.float32)
    F = campo(X, X, Z, *estado(s), s, FASE, FUERZA, ABRE, SUELTA, GORDO, gotas(s))
    # se cierra por abajo y por los lados, para que sea un sólido
    XX, YY = np.meshgrid(X, X, indexing='ij'); borde = (np.sqrt(XX ** 2 + YY ** 2) - 6.0)[..., None]
    F = np.maximum(np.maximum(F, borde), (-1.0 - Z)[None, None])
    v, f, n, _ = marching_cubes(F, 0., spacing=(h, h, h))
    return abre_piso(v + [X[0], X[0], Z[0]], f) + (n,)

if __name__ == '__main__':
    out, N = sys.argv[1], int(sys.argv[2]); h = float(sys.argv[3]) if len(sys.argv) > 3 else .05
    os.makedirs(out, exist_ok=True)
    a = np.linspace(0, 2 * np.pi, 129)[:-1]; R = np.concatenate([np.linspace(.01, 6, 40), [8, 12, 20, 40, 90]]); n = len(a)
    v = np.concatenate([np.stack([q * np.cos(a), q * np.sin(a), 0 * a], -1) for q in R]); i, j = np.meshgrid(np.arange(len(R) - 1), np.arange(n), indexing='ij'); j2 = (j + 1) % n
    p, q_, w, z = i * n + j, (i + 1) * n + j, (i + 1) * n + j2, i * n + j2
    np.savez_compressed(f'{out}/quieto.npz', v=v.astype(np.float32), f=np.concatenate([np.stack([p, q_, w], -1).reshape(-1, 3), np.stack([p, w, z], -1).reshape(-1, 3)]).astype(np.int32))
    cu = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else range(N)
    for c in cu:
        v, f, _ = cuadro((c + .6) / N, h)
        np.savez_compressed(f'{out}/{c:03d}.npz', v=v.astype(np.float32), f=f.astype(np.int32)); print(c, len(v), flush=True)
