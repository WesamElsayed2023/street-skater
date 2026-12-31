"""Small mesh toolkit (numpy only) shared by the Blender build and the stand-alone GLB build.
Space: metres, Y up, the character looks along +Z, his left hand is +X."""
import numpy as np

def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def spline(keys, n, ts=None):
    """Catmull-Rom through rows of keys -> n rows."""
    k = np.asarray(keys, float); m = len(k)
    t = np.linspace(0, m - 1, n) if ts is None else np.asarray(ts, float) * (m - 1)
    i = np.clip(np.floor(t).astype(int), 0, m - 2); f = (t - i)[:, None]
    p0, p1, p2, p3 = k[np.maximum(i - 1, 0)], k[i], k[i + 1], k[np.minimum(i + 2, m - 1)]
    return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)

def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

def rot(axis, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    x, y, z = norm(np.asarray(axis, float))
    return np.array([[c+x*x*(1-c), x*y*(1-c)-z*s, x*z*(1-c)+y*s], [y*x*(1-c)+z*s, c+y*y*(1-c), y*z*(1-c)-x*s], [z*x*(1-c)-y*s, z*y*(1-c)+x*s, c+z*z*(1-c)]])

class Mesh:
    """v vertices, uv, f triangles, m material name per triangle."""
    def __init__(s, v, f, uv=None, mat='Fabric'):
        s.v = np.asarray(v, float).reshape(-1, 3); s.f = np.asarray(f, int).reshape(-1, 3)
        s.uv = np.zeros((len(s.v), 2)) if uv is None else np.asarray(uv, float)
        s.m = np.array([mat] * len(s.f), dtype=object) if isinstance(mat, str) else np.asarray(mat, dtype=object)
        s.w = None
    def copy(s): c = Mesh(s.v.copy(), s.f.copy(), s.uv.copy(), s.m.copy()); c.w = s.w; return c
    def move(s, t): s.v = s.v + np.asarray(t, float); return s
    def turn(s, R, about=(0, 0, 0)): a = np.asarray(about, float); s.v = (s.v - a) @ np.asarray(R).T + a; return s
    def scale(s, k): s.v = s.v * np.asarray(k, float); return s
    def flip(s): s.f = s.f[:, ::-1]; return s
    def mirror(s):
        c = s.copy(); c.v[:, 0] *= -1; c.f = c.f[:, ::-1]; return c
    def outward(s):
        a, b, c = (s.v[s.f[:, i]] - s.v.mean(0) for i in range(3))
        if np.einsum('ij,ij->', a, np.cross(b, c)) < 0: s.flip()
        return s
    def clean(s):
        a, b, c = (s.v[s.f[:, i]] for i in range(3))
        ok = np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10
        s.f, s.m = s.f[ok], s.m[ok]
        used = np.unique(s.f); r = np.full(len(s.v), -1); r[used] = np.arange(len(used))
        s.v, s.uv, s.f = s.v[used], s.uv[used], r[s.f]; return s

def join(ms):
    v, uv, f, m, o = [], [], [], [], 0
    for x in ms: v.append(x.v); uv.append(x.uv); f.append(x.f + o); m.append(x.m); o += len(x.v)
    return Mesh(np.concatenate(v), np.concatenate(f), np.concatenate(uv), np.concatenate(m))

def normals(v, f):
    """Smooth normals; vertices at the same place (uv seams) share one."""
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    _, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True); inv = inv.reshape(-1)
    n = np.zeros((inv.max() + 1, 3))
    for i in range(3): np.add.at(n, inv[f[:, i]], fn)
    return norm(n)[inv]

class Grid:
    """Rows x columns of points: keeps the surface around so details can be laid on it."""
    def __init__(s, P, uv_scale=8.0, closed=False):
        s.P = P; s.closed = closed; R, C = P.shape[:2]
        du = np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0); dv = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1)
        s.u = np.r_[0, np.cumsum(du)]; s.t = np.r_[0, np.cumsum(dv)]
        s.uv = np.stack(np.meshgrid(s.u * uv_scale, s.t * uv_scale), -1)
    def mesh(s, mat='Fabric', caps=(False, False)):
        R, C = s.P.shape[:2]; i = np.arange(R * C).reshape(R, C)
        a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
        f = np.stack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)], 1).reshape(-1, 3)
        if not isinstance(mat, str): f2 = np.repeat(np.asarray(mat, dtype=object).ravel(), 2)
        else: f2 = np.array([mat] * len(f), dtype=object)
        v, uv = s.P.reshape(-1, 3), s.uv.reshape(-1, 2)
        for on, row, sgn in ((caps[0], 0, 1), (caps[1], R - 1, -1)):
            if not on: continue
            k = len(v); ring = i[row]; v = np.vstack([v, s.P[row, :-1].mean(0)[None]]); uv = np.vstack([uv, uv[ring].mean(0)[None]])
            e = np.stack([ring[1:], ring[:-1], np.full(C - 1, k)], 1)[:, ::sgn]
            f = np.vstack([f, e]); f2 = np.r_[f2, np.array([mat if isinstance(mat, str) else np.asarray(mat, dtype=object)[min(row, R - 2), 0]] * len(e), dtype=object)]
        return Mesh(v, f, uv, f2)
    def at(s, r, c):
        """Point and normal at fractional (row 0..1, column 0..1)."""
        R, C = s.P.shape[:2]; r = np.clip(np.asarray(r, float), 0, 1) * (R - 1)
        c = (np.asarray(c, float) % 1 if s.closed else np.clip(np.asarray(c, float), 0, 1)) * (C - 1)
        i, j = np.minimum(r.astype(int), R - 2), np.minimum(c.astype(int), C - 2); a, b = (r - i)[..., None], (c - j)[..., None]
        p = lambda q: q[i, j] * (1-a) * (1-b) + q[i+1, j] * a * (1-b) + q[i, j+1] * (1-a) * b + q[i+1, j+1] * a * b
        if not hasattr(s, 'N'):
            du = np.gradient(s.P, axis=1); dv = np.gradient(s.P, axis=0)
            if s.closed: du[:, 0] = du[:, -1] = s.P[:, 1] - s.P[:, -2]
            s.N = norm(np.cross(du, dv))
            if np.einsum('ijk,ijk->', s.N, s.P - s.P.mean((1), keepdims=True)) < 0: s.N = -s.N
        return p(s.P), norm(p(s.N))

def ring_angles(ns, a0=0.0, a1=2 * np.pi): return np.linspace(a0, a1, ns + 1)

def se(c, e): return np.sign(c) * np.abs(c) ** e

def tube(keys, nr, ns, e=1.0, fold=None, ref=(0, 0, 1), ang=None, ts=None, uv_scale=8.0):
    """keys rows [x,y,z,rx,rz]; rx = sideways radius, rz = radius along ref (front). Angle 0 = front, then toward side."""
    K = spline(keys, nr, ts); C, rx, rz = K[:, :3], K[:, 3], K[:, 4]
    T = norm(np.gradient(C, axis=0)); F = norm(np.asarray(ref, float) - T * (T @ np.asarray(ref, float))[:, None]); S = np.cross(F, T)
    a = ring_angles(ns) if ang is None else ang; ca, sa = se(np.cos(a), e), se(np.sin(a), e)
    d = 0 if fold is None else fold(a[None, :], np.linspace(0, 1, nr)[:, None])
    k = 1 + np.broadcast_to(d, (nr, len(a))) / np.maximum((np.abs(rx) + np.abs(rz)) / 2, .004)[:, None]
    P = C[:, None] + (S[:, None] * (sa * rx[:, None])[..., None] + F[:, None] * (ca * rz[:, None])[..., None]) * k[..., None]
    return Grid(P, uv_scale, closed=ang is None)

def layers(rows, ns, e=.85, nr=None, fold=None, ang=None, ts=None, uv_scale=8.0):
    """Horizontal rings: rows [y, rx, z_front, z_back, cx]."""
    r = [list(x) + [0] * (5 - len(x)) for x in rows]; K = spline(r, nr or len(r), ts); a = ring_angles(ns) if ang is None else ang
    ca, sa = np.cos(a), np.sin(a); mid = (K[:, 2] + K[:, 3]) / 2; dz = (K[:, 2] - K[:, 3]) / 2
    d = 0 if fold is None else fold(a[None, :], np.linspace(0, 1, len(K))[:, None])
    d = np.broadcast_to(d, (len(K), len(a)))
    P = np.stack([K[:, 4:5] + se(sa, e) * (K[:, 1:2] + d), np.broadcast_to(K[:, 0:1], d.shape), mid[:, None] + se(ca, e) * (dz[:, None] + d)], -1)
    return Grid(P, uv_scale, closed=ang is None)

def rope(path, r, n, sides=8, closed=False, mat='Rubber', flat=1.0, up=(0, 1, 0)):
    """Round (or flat) cord along a path."""
    p = np.asarray(path, float)
    if closed:
        q = np.vstack([p[-2:], p, p[:3]]); m = len(p); t = (np.linspace(0, m, n) + 2) / (len(q) - 1); C = spline(q, n, t)
    else: C = spline(p, n)
    T = norm(np.gradient(C, axis=0))
    if closed: T[0] = T[-1] = norm(C[1] - C[-2])
    U = norm(np.asarray(up, float) - T * (T @ np.asarray(up, float))[:, None]); S = np.cross(U, T); a = ring_angles(sides)
    r = np.asarray(r, float); r = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r) if r.ndim else np.full(n, float(r))
    P = C[:, None] + S[:, None] * (np.cos(a) * r[:, None])[..., None] + U[:, None] * (np.sin(a) * r[:, None] * flat)[..., None]
    return Grid(P, closed=True).mesh(mat, caps=(not closed, not closed)).outward()

def rbox(size, r, n=3, mat='Fabric', bulge=0.0):
    """Rounded box; n = cells per edge."""
    h = np.asarray(size, float) / 2; r = min(r, h.min() * .999); vs, fs, uvs, o = [], [], [], 0
    def line(k): i = h[k] - r; return np.r_[-h[k], np.linspace(-i, i, max(n - 1, 2)), h[k]] if n > 1 else np.array([-h[k], h[k]])
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3; A, B = np.meshgrid(line(u), line(w), indexing='ij')
        for sg in (-1, 1):
            p = np.zeros(A.shape + (3,)); p[..., ax] = sg * h[ax]; p[..., u] = A; p[..., w] = B
            q = np.clip(p, -(h - r), h - r); p2 = q + norm(p - q + 1e-12) * r
            if bulge: p2[..., ax] += sg * bulge * (1 - (A / h[u]) ** 2) * (1 - (B / h[w]) ** 2)
            i = np.arange(A.size).reshape(A.shape) + o; a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
            f = np.vstack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); fs.append(f if sg > 0 else f[:, ::-1])
            vs.append(p2.reshape(-1, 3)); uvs.append(np.stack([A.ravel(), B.ravel()], 1) * 8); o += A.size
    return Mesh(np.vstack(vs), np.vstack(fs), np.vstack(uvs), mat)

def ribbon(g, path, width, n, lift=.003, mat='Accent', across='c'):
    """Raised strip lying on a Grid. path rows (row, column) 0..1; width in metres."""
    p = np.asarray(path, float); q = spline(p, n) if len(p) > 2 else np.stack([np.linspace(p[0, k], p[1, k], n) for k in range(2)], 1)
    C, N = g.at(q[:, 0], q[:, 1]); T = norm(np.gradient(C, axis=0)); S = norm(np.cross(N, T)); w = width / 2
    # sample the surface again under both edges so the strip hugs it
    def near(X):
        A = g.P.reshape(-1, 3); out = []
        for x, nn in zip(X, N):
            d = ((A - x) ** 2).sum(1); k = np.argsort(d)[:6]; ww = 1 / (d[k] + 1e-7); y = (A[k] * ww[:, None]).sum(0) / ww.sum(); out.append(x + nn * np.dot(y - x, nn))
        return np.array(out)
    L, Rr = near(C - S * w), near(C + S * w)
    P = np.stack([L - N * .003, L + N * lift, C + N * lift * 1.15, Rr + N * lift, Rr - N * .003], 1)
    m = Grid(P).mesh(mat); nn = np.cross(m.v[m.f[:, 1]] - m.v[m.f[:, 0]], m.v[m.f[:, 2]] - m.v[m.f[:, 0]])
    if np.einsum('ij,ij->', nn, np.repeat(np.repeat(N[:-1], 4, 0), 2, 0)) < 0: m.flip()
    return m

def logo(size, depth=.0022, mat='Logo'):
    """The triangular 'A' mark: a tall outline triangle with an open base and a small inner triangle. Lies in XY, faces +Z."""
    s = size / 2; polys = [[(0, 1), (-1, -.8), (-.52, -.8), (0, .16)], [(0, 1), (0, .16), (.52, -.8), (1, -.8)], [(0, -.12), (-.36, -.8), (.36, -.8)]]
    out = []
    for p in polys:
        p = np.array(p) * s; k = len(p); a = np.c_[p, np.full(k, depth)]; b = np.c_[p, np.zeros(k)]; v = np.vstack([a, b])
        f = [(0, i, i + 1) for i in range(1, k - 1)]
        for i in range(k): j = (i + 1) % k; f += [(i, i + k, j + k), (i, j + k, j)]
        out.append(Mesh(v, f, v[:, :2] * 8, mat).outward())
    return join(out)

def star(size, depth=.002, mat='Dark'):
    a = np.arange(10) * np.pi / 5 + np.pi / 2; r = np.where(np.arange(10) % 2 == 0, size / 2, size * .21)
    p = np.c_[np.cos(a) * r, np.sin(a) * r, np.full(10, depth)]; v = np.vstack([p, [[0, 0, depth * 1.4]]])
    return Mesh(v, [(10, i, (i + 1) % 10) for i in range(10)], v[:, :2] * 8, mat)

def wrap(m, g, r, c, up=(0, 1, 0), lift=.0015, tilt=0):
    """Lay a flat XY mesh on a Grid around (row, column)."""
    p, n = g.at(np.array([r]), np.array([c])); p, n = p[0], n[0]; u = np.asarray(up, float); u = norm(u - n * np.dot(u, n)); s = np.cross(u, n)
    if tilt: R = rot(n, tilt); u, s = R @ u, R @ s
    A = g.P.reshape(-1, 3); m = m.copy(); out = []
    for x in m.v:
        q = p + s * x[0] + u * x[1]; d = ((A - q) ** 2).sum(1); k = np.argsort(d)[:8]; w = 1 / (d[k] + 1e-6); y = (A[k] * w[:, None]).sum(0) / w.sum()
        out.append(q + n * (np.dot(y - q, n) + x[2] + lift))
    m.v = np.array(out); return m
