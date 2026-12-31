"""The character itself: skeleton, every mesh part, materials, skin weights, shape keys.
Used by blender_build.py (inside Blender) and build_glb.py (plain Python). numpy only."""
import numpy as np
from geo import *
import head_shape as HS

# ------------------------------------------------------------------ skeleton (rest pose = relaxed A-pose, like the sheet)
J = {'Root': (None, (0, 0, 0)), 'Hips': ('Root', (0, .765, -.005)), 'Spine': ('Hips', (0, .87, -.010)), 'Chest': ('Spine', (0, 1.0, -.015)),
     'Neck': ('Chest', (0, 1.215, -.018)), 'Head': ('Neck', (0, 1.295, -.004)), 'Board': ('Root', (0, 0, 0))}
_L = {'LeftShoulder': ('Chest', (.045, 1.17, -.012)), 'LeftArm': ('LeftShoulder', (.150, 1.160, -.015)), 'LeftForeArm': ('LeftArm', (.217, .975, -.022)), 'LeftHand': ('LeftForeArm', (.282, .790, -.004)),
      'LeftFingers1': ('LeftHand', (.306, .715, .004)), 'LeftFingers2': ('LeftFingers1', (.314, .682, .009)), 'LeftThumb': ('LeftHand', (.283, .757, .024)),
      'LeftUpLeg': ('Hips', (.080, .735, -.005)), 'LeftLeg': ('LeftUpLeg', (.108, .455, .003)), 'LeftFoot': ('LeftLeg', (.136, .130, -.020)), 'LeftToe': ('LeftFoot', (.144, .045, .110))}
for k, (p, v) in _L.items():
    J[k] = (p, v)
for k, (p, v) in _L.items():
    J[k.replace('Left', 'Right')] = (p.replace('Left', 'Right'), (-v[0], v[1], v[2]))
NAMES = list(J); IDX = {n: i for i, n in enumerate(NAMES)}; PARENT = [IDX[J[n][0]] if J[n][0] else -1 for n in NAMES]
POS = np.array([J[n][1] for n in NAMES], float)
def pos(n): return POS[IDX[n]]

# ------------------------------------------------------------------ materials: base colour factor, texture set, tiling handled in uv
def srgb(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
SKIN = '#e29e7c'
MATS = {  # name: colour, texture set, roughness, metal, normal strength
 'Skin': (SKIN, None, .58, 0, 0), 'Hair': ('#ffffff', 'hair', 1, 0, 1.0), 'HairBase': ('#17100e', None, .9, 0, 0),
 'Hoodie': ('#d8161d', 'fleece', 1, 0, .55), 'Sleeve': ('#c9c6cb', 'fleece', 1, 0, .55), 'Vest': ('#2b2c33', 'nylon', 1, 0, .7), 'VestLining': ('#1a1b20', 'nylon', 1, 0, .5), 'Shirt': ('#ececef', 'fleece', 1, 0, .3),
 'Pants': ('#26262b', 'nylon', 1, 0, .8), 'PantsAccent': ('#d8161d', 'nylon', 1, 0, .4), 'Metal': ('#cfd3d9', None, .28, 1, 0), 'Logo': ('#f6f6f6', None, .5, 0, 0),
 'ShoeWhite': ('#eceaec', 'leather', 1, 0, .4), 'ShoeMain': ('#d8161d', 'leather', 1, 0, .5), 'ShoeDark': ('#22232b', 'leather', 1, 0, .5), 'Sole': ('#d01a20', None, .6, 0, 0), 'Sock': ('#eeeeee', 'fleece', 1, 0, .3),
 'Glove': ('#1f2025', 'leather', 1, 0, .7), 'GloveAccent': ('#d8161d', 'leather', 1, 0, .4), 'Pack': ('#2a2b31', 'nylon', 1, 0, .9), 'PackAccent': ('#d8161d', 'nylon', 1, 0, .3),
 'Phones': ('#17181c', None, .33, .1, 0), 'PhonesAccent': ('#d5141b', None, .35, 0, 0), 'PhonesPad': ('#0d0d10', None, .8, 0, 0),
 'BoardGrip': ('#17171a', 'leather', 1, 0, 1), 'BoardDeck': ('#c4161c', 'leather', .8, 0, .3), 'BoardWood': ('#d9a066', None, .6, 0, 0), 'Wheel': ('#f0ede6', None, .45, 0, 0)}

# ------------------------------------------------------------------ skin weights
def chain(P, names, radii):
    """Blend along a chain of joints; radii = half width of each bend."""
    n = len(P); W = np.zeros((n, len(NAMES))); left = np.ones(n); X = [pos(k) for k in names]
    for i in range(1, len(names)):
        a = norm(X[i] - X[i - 1]); b = norm(X[i + 1] - X[i]) if i + 1 < len(names) else a; d = (P - X[i]) @ norm(a + b)
        s = smooth(-radii[i - 1], radii[i - 1], d); W[:, IDX[names[i - 1]]] += left * (1 - s); left = left * s
    W[:, IDX[names[-1]]] += left; return W
def rigid(P, name): W = np.zeros((len(P), len(NAMES))); W[:, IDX[name]] = 1; return W
def torso(P, arm=.55):
    W = chain(P, ['Hips', 'Spine', 'Chest', 'Neck'], [.06, .07, .035])
    for sg, L in ((1, 'Left'), (-1, 'Right')):
        x = P[:, 0] * sg; k = smooth(.095, .185, x) * smooth(1.02, 1.12, P[:, 1]) * arm; W *= (1 - k)[:, None]; W[:, IDX[L + 'Arm']] += k * .6; W[:, IDX[L + 'Shoulder']] += k * .4
    return W
def leg(P, L='Left'): return chain(P, ['Hips', L + 'UpLeg', L + 'Leg', L + 'Foot'], [.075, .06, .03])
def armw(P, L='Left'): return chain(P, [L + 'Shoulder', L + 'Arm', L + 'ForeArm', L + 'Hand'], [.05, .055, .022])

PARTS = []  # name, Mesh with .w, group, morphs
def put(name, mesh, w, group='Clothing', morphs=None):
    mesh.w = w(mesh.v) if callable(w) else w; PARTS.append(dict(name=name, mesh=mesh, group=group, morphs=morphs))
def both(m, wfn):
    """Left part + mirrored right part with matching weights."""
    r = m.mirror(); wl, wr = wfn(m.v, 'Left'), wfn(r.v, 'Right'); j = join([m, r]); j.w = np.vstack([wl, wr]); return j
def weighted(ms):
    j = join(ms); j.w = np.vstack([m.w for m in ms]); return j
def W(m, w): m.w = w(m.v) if callable(w) else w; return m

def wrinkle(amp, seed=0, end=0.0, rings=9.0):
    r = np.random.RandomState(seed).rand(8) * 6.28
    def f(a, t):
        k = amp * (1 + end * smooth(.45, 1.0, t))
        return k * (.55 * np.sin(rings * 2 * np.pi * t + 1.6 * np.sin(a + r[0]) + r[1]) + .45 * np.sin(rings * 1.37 * np.pi * t - 1.9 * np.sin(2 * a + r[2]) + r[3]) + .35 * np.sin(3 * a + 7 * t + r[4]))
    return f

# ================================================================== HEAD
def build_head():
    deg = np.r_[-95, -80, -66, -55, -46, -39, np.linspace(-33, 33, 25), 39, 46, 55, 66, 80, 95]; a = np.radians(deg)
    y = np.r_[-.012, -.004, .006, .015, .024, .034, .044, .052, .0575, .062, .066, .070, .0745, .080, .087, .094, .0995, .1045, .110, .1165, .123, .130, .136, .1405, .1445, .1485, .1525, .157, .162, .168, .175, .182, .190, .200, .212, .226, .240, .254, .267]
    A, Y = np.meshgrid(a, y); P = HS.head(A, Y); g = Grid(P); fa = np.radians(95)
    g.uv = np.stack([A / (2 * fa) + .5, (.267 - Y) / (.267 + .012)], -1); face = g.mesh('Face')
    back = np.radians(np.linspace(95, 265, 11)); yb = y[np.r_[0:6:1, 6:38:3, 38]]; # same rows so the seam is closed
    A2, Y2 = np.meshgrid(back, y); bk = Grid(HS.head(A2, Y2)).mesh('Skin'); under = Grid(P[:1]).P  # chin cap
    ring = np.vstack([P[0], HS.head(A2, Y2)[0][1:-1]]); c = ring.mean(0) + [0, .004, 0]; n = len(ring)
    cap = Mesh(np.vstack([ring, c]), [((i + 1) % n, i, n) for i in range(n)], None, 'Skin')
    nk = tube([[0, 1.165, -.022, .058, .056], [0, 1.20, -.020, .053, .052], [0, 1.245, -.016, .050, .050], [0, 1.30, -.012, .053, .054], [0, 1.335, -.018, .058, .060]], 9, 20).mesh('Skin').outward()
    ears = []
    for sg in (1, -1):
        U, V = 7, 16; t = np.linspace(0, 1, U)[:, None]; f = np.linspace(0, 2 * np.pi, V + 1)[None]
        out = 1 + .12 * np.cos(f - 1.9) - .06 * np.cos(2 * f); ex, ey = np.cos(f) * .0185 * out, np.sin(f) * .0300 * out; ey = ey - .004 * np.exp(-((f - 4.5) / .5) ** 2)
        h = .0125 * smooth(.30, .82, t) * (1 - .75 * smooth(.88, 1, t)) - .003 + .006 * np.exp(-((t - .55) / .13) ** 2) * (np.cos(f - 2.6) > .1) * smooth(.1, .6, np.cos(f - 2.6))
        front = np.stack(np.broadcast_arrays(h, ey * t, -ex * t), -1); rear = np.stack(np.broadcast_arrays(-.010 * (1 - t ** 3), ey * t, -ex * t), -1)
        m = join([Grid(front).mesh('Skin'), Grid(rear).mesh('Skin').flip()])
        nn = normals(m.v, m.f)[:len(front.reshape(-1, 3))].mean(0)
        if nn[0] < 0: m.flip()
        m.turn(rot((0, 1, 0), -26) @ rot((1, 0, 0), -8)).move((.1015, HS.CHIN + .124, -.006)); ears.append(m if sg > 0 else m.mirror())
    keep = P.reshape(-1, 3); M = HS.morphs(keep[:, 0], np.repeat(y, len(a))); fr = smooth(.1, .6, np.cos(np.tile(a, len(y))))
    morph = {k: np.stack([np.broadcast_to(c, len(keep)) for c in v], 1) * fr[:, None] for k, v in M.items()}
    put('Face', face, lambda v: rigid(v, 'Head'), 'Body', morph)
    nk.w = chain(nk.v, ['Chest', 'Neck', 'Head'], [.03, .04]); h = join([bk, cap] + ears); h.w = rigid(h.v, 'Head')
    m = weighted([h, nk]); PARTS.append(dict(name='HeadSkin', mesh=m, group='Body', morphs=None))

def build_hair():
    rs = np.random.RandomState(11); nc, nr = 32, 9; a = np.linspace(0, 2 * np.pi, nc + 1)
    def surf(a, s, lift=1.0):
        y0 = HS.hairline(a); y = y0 + (.2655 - y0) * s; p = HS.skull(a, y); d = p - np.array([0, HS.CHIN + .125, -.012]); n = norm(d * [1, .9, 1])
        dg = np.degrees(np.abs(np.arctan2(np.sin(a), np.cos(a)))); side = np.interp(dg, [0, 30, 60, 85, 110, 150, 180], [.020, .019, .014, .015, .025, .033, .034]); top = .040
        T = (side + (top - side) * smooth(.35, .95, s)) * (smooth(-.25, .30, s)); return p + n * (T * lift)[..., None], n
    A, S = np.meshgrid(a, np.linspace(0, 1, nr)); P, N = surf(A, S, .70); base = Grid(P, closed=True).mesh('HairBase', caps=(False, True)).outward(); locks = [base]
    pts = []; k = 0; cand = rs.rand(9000, 2); area = []
    for u, v in cand:  # blue-noise scatter over the scalp
        an = u * 2 * np.pi; p, n = surf(np.array(an), np.array(v), .72)
        if len(pts) and (((np.array([q[0] for q in pts]) - p) ** 2).sum(1) < .0254 ** 2).any(): continue
        pts.append((p, n, an, v))
    fr = np.radians(np.r_[np.linspace(-74, 74, 25), np.linspace(112, 248, 11)]); fp, fn = surf(fr, np.full(len(fr), .045), .8); pts += [(p, n, an, .02) for p, n, an in zip(fp, fn, fr)]
    for p, n, an, v in pts:
        d = rs.randn(3) * .85 + np.array([0, -.75, 0]) + norm(np.array([p[0], 0, p[2]])) * .15; d = norm(d - n * d.dot(n)); s = np.cross(n, d); R = .0140 + rs.rand() * .0060; tw = (rs.rand() - .5) * 1.2; k = 5; sweep = 3.6 + rs.rand() * .9
        t = np.linspace(0, 1, k + 1); ph = -1.9 + sweep * t; side = (.006 + rs.rand() * .008) * np.sign(rs.rand() - .5)
        C = p + d * (np.sin(ph) * R)[:, None] + n * (np.cos(ph) * R * .92)[:, None] + s * ((t - .5) * 2 * side + tw * .002)[:, None]
        small = .62 + .38 * smooth(.02, .30, v); C = p + (C - p) * small; rad = small * (.0108 + rs.rand() * .0032) * np.array([.55, 1.0, 1.08, 1.02, .78, .22]); T = norm(np.gradient(C, axis=0)); U = norm(s - T * (T @ s)[:, None]); V = np.cross(T, U); q = np.linspace(0, 2 * np.pi, 5)
        G = Grid(C[:, None] + U[:, None] * (np.cos(q) * rad[:, None] * 1.25)[..., None] + V[:, None] * (np.sin(q) * rad[:, None] * .8)[..., None], closed=True); o = rs.rand()
        G.uv = np.stack(np.meshgrid(np.linspace(0, .5, 5) + o, np.linspace(0, .35, k + 1) + o), -1); locks.append(G.mesh('Hair').outward())
    put('Hair', join(locks), lambda v: rigid(v, 'Head'), 'Body'); return len(pts)

# ================================================================== TOP
TORSO = [[.785, .140, .112, -.112], [.800, .150, .120, -.120], [.828, .149, .119, -.119], [.90, .147, .116, -.119], [.99, .150, .115, -.123], [1.07, .157, .114, -.126], [1.125, .158, .106, -.122], [1.165, .136, .088, -.106], [1.200, .098, .070, -.088], [1.225, .066, .055, -.070]]
def build_top():
    g = layers(TORSO, 34, .86, 24, wrinkle(.0016, 3, .0, 7)); rows = 23; mt = np.full((rows, 34), 'Hoodie', dtype=object); body = g.mesh(mt)
    hem = layers([[.766, .140, .112, -.112], [.768, .155, .127, -.127], [.780, .161, .132, -.133], [.800, .1625, .1335, -.135], [.822, .160, .130, -.132], [.830, .150, .121, -.121]], 34, .86).mesh('Hoodie')
    lg = wrap(logo(.082), g, .60, 0.0, lift=.002)
    put('Hoodie', join([body.outward(), hem.outward(), lg]), torso)
    # sleeves: red shoulder, grey pushed-up sleeve that bunches over the elbow, red cuff
    A, E, H = pos('LeftArm'), pos('LeftForeArm'), pos('LeftHand'); on = lambda a, b, t: a + (b - a) * t
    keys = [np.r_[A + [-.055, .012, .002], .046, .050], np.r_[A + [-.012, .006, 0], .062, .067], np.r_[on(A, E, .22), .0625, .066], np.r_[on(A, E, .55), .058, .060], np.r_[on(A, E, .9), .059, .060], np.r_[on(E, H, .16), .062, .062], np.r_[on(E, H, .27), .055, .055], np.r_[on(E, H, .315), .045, .046]]
    s = tube(keys, 22, 18, fold=wrinkle(.0024, 7, 1.7, 7)); mt = np.full((21, 18), 'Sleeve', dtype=object); mt[:7] = 'Hoodie'; sl = s.mesh(mt).outward()
    c = tube([np.r_[on(E, H, .295), .043, .044], np.r_[on(E, H, .30), .0485, .049], np.r_[on(E, H, .35), .0495, .050], np.r_[on(E, H, .41), .0465, .047], np.r_[on(E, H, .425), .043, .0435], np.r_[on(E, H, .40), .036, .036]], 8, 18).mesh('Hoodie').outward()
    m = both(join([sl, c]), armw); PARTS.append(dict(name='Sleeves', mesh=m, group='Clothing', morphs=None))
    # t-shirt collar
    put('Shirt', layers([[1.165, .080, .100, -.070], [1.200, .070, .082, -.066], [1.230, .063, .062, -.066], [1.236, .058, .054, -.064], [1.224, .053, .048, -.062]], 24, .95).mesh('Shirt').outward(), torso)
    # hood: thick rolled collar with a V at the front, and the bag hanging behind
    path = np.array([[0, 1.168, .112], [.042, 1.208, .110], [.080, 1.258, .080], [.101, 1.289, .020], [.095, 1.298, -.045], [.055, 1.294, -.098], [0, 1.290, -.114]]); full = np.vstack([path, (path * [-1, 1, 1])[-2:0:-1]])
    n = 45; m_ = len(full); q = np.vstack([full[-2:], full, full[:3]]); t = (np.linspace(0, m_, n) + 2) / (len(q) - 1); C = spline(q, n, t); f = np.linspace(0, 1, n); k = np.abs(1 - 2 * f)  # 1 at the front, 0 behind
    T = norm(np.gradient(C, axis=0)); T[0] = T[-1] = norm(C[1] - C[-2]); outw = norm(np.c_[C[:, 0], np.zeros(n), C[:, 2] + .02]); outw = norm(outw - T * np.einsum('ij,ij->i', outw, T)[:, None]); upv = np.cross(T, outw); upv *= np.sign(upv[:, 1:2] + 1e-9)
    rw = np.interp(k, [0, .5, .85, 1], [.026, .025, .020, .012]); rh = np.interp(k, [0, .5, .85, 1], [.052, .046, .032, .022]); a = np.linspace(0, 2 * np.pi, 13)
    drop = C - upv * (rh * .55)[:, None]; P = drop[:, None] + outw[:, None] * ((np.cos(a) + .35 * (np.sin(a) < 0) * np.abs(np.sin(a))) * rw[:, None])[..., None] + upv[:, None] * (np.sin(a) * rh[:, None])[..., None]
    P += norm(P - drop[:, None]) * (.0018 * np.sin(f * 60)[:, None] * (1 + np.cos(a)))[..., None]
    hood = Grid(P, closed=True); mt = np.full((n - 1, 12), 'Hoodie', dtype=object); mt[:, 4:8] = 'VestLining'; roll = hood.mesh(mt).outward()
    bag = layers([[1.095, .030, -.120, -.150], [1.105, .070, -.095, -.172], [1.135, .100, -.075, -.190], [1.175, .116, -.055, -.192], [1.215, .118, -.040, -.178], [1.250, .104, -.040, -.155], [1.272, .078, -.050, -.130]], 26, .85, 14, wrinkle(.0022, 5, 0, 4)).mesh('Hoodie', caps=(True, True)).outward()
    put('Hood', join([roll, bag]), torso)

def build_vest():
    # angle columns wrap round the front edges to give the cloth thickness
    op = .50; a = np.r_[op + .03, op - .004, op, np.linspace(op + .05, 2 * np.pi - op - .05, 27), 2 * np.pi - op, 2 * np.pi - op + .004, 2 * np.pi - op - .03]; inn = np.r_[-.010, -.007, 0, np.zeros(27), 0, -.007, -.010]
    rows = [[.835, .152, .119, -.123], [.824, .158, .126, -.130], [.826, .168, .134, -.139], [.842, .171, .137, -.142], [.90, .167, .133, -.140], [.99, .168, .131, -.142], [1.07, .173, .129, -.144], [1.125, .171, .121, -.139], [1.163, .152, .104, -.123], [1.196, .115, .083, -.103], [1.212, .088, .070, -.088], [1.210, .080, .064, -.082]]
    w = wrinkle(.0024, 12, 0, 6); g = layers(rows, 0, .86, 22, lambda x, t: w(x, t) * smooth(.05, .2, t) * (1 - smooth(.8, 1, t)) + inn[None], ang=a); body = g.mesh('Vest')
    nn = normals(body.v, body.f); 
    if np.einsum('ij,ij->', nn, body.v - [0, 1, -.01]) < 0: body.flip()
    ms = [body]; nc = len(a) - 1
    for s, c in ((1, 2.6 / nc), (-1, 1 - 2.6 / nc)):  # zipper tape, teeth, slider, slanted pocket
        r = np.linspace(.10, .90, 30); p, n = g.at(r, np.full(30, c)); ms.append(ribbon(g, np.c_[np.linspace(.09, .91, 12), np.full(12, c)], .011, 14, .0022, 'VestLining')); T = norm(np.gradient(p, axis=0))
        for q, nq, tq in zip(p, n, T): X = np.cross(tq, nq); v = np.array([[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [0, 0, 1.1]]) * [.0042, .0021, .0042]; ms.append(Mesh(q + nq * .002 + v[:, :1] * X + v[:, 1:2] * tq + v[:, 2:] * nq, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], None, 'Metal').outward())
        ms.append(rbox((.010, .024, .006), .002, 1, 'Metal').move(g.at([.14], [c])[0][0] + [0, -.008, .006]))
        c1, c2 = (.115, .165) if s > 0 else (.885, .835); ms.append(ribbon(g, [[.36, c1], [.20, c2]], .010, 6, .0022, 'VestLining')); ms.append(ribbon(g, [[.36, c1 - .004 * s], [.20, c2 - .004 * s]], .0028, 6, .0030, 'PantsAccent'))
    put('Vest', join(ms), torso); return g

# ================================================================== PANTS
def build_pants():
    keys = [[.062, .800, 0, .072, .102], [.067, .765, -.002, .083, .111], [.075, .70, -.004, .089, .110], [.089, .62, -.004, .083, .097], [.098, .54, -.001, .077, .088], [.108, .46, .002, .077, .086], [.119, .38, -.004, .080, .088], [.129, .31, -.010, .083, .090], [.134, .272, -.013, .075, .081], [.136, .250, -.015, .058, .062]]
    g = tube(keys, 26, 18, .92, wrinkle(.0022, 21, 1.9, 8)); m = [g.mesh('Pants').outward()]
    m.append(tube([[.135, .262, -.014, .051, .055], [.136, .258, -.015, .0575, .061], [.137, .240, -.016, .057, .060], [.138, .222, -.017, .055, .058], [.138, .217, -.017, .050, .053], [.137, .235, -.016, .044, .046]], 8, 18).mesh('Pants').outward())
    # accents: side stripe, diagonal knee tapes (column .25 = outer side)
    m += [ribbon(g, [[.05, .27], [.16, .27], [.30, .265]], .017, 10, .0028, 'PantsAccent'), ribbon(g, [[.62, .33], [.655, .24], [.63, .13]], .015, 12, .0030, 'PantsAccent'), ribbon(g, [[.70, .17], [.655, .09]], .013, 7, .0030, 'PantsAccent'), ribbon(g, [[.68, .28], [.80, .27], [.93, .26]], .012, 10, .0026, 'ShoeDark')]
    p, n = g.at([.475], [.255]); R = np.stack([np.array([0, 0, -1.]), np.array([0, 1, 0]), np.array([1, 0, 0])], 1) @ np.eye(3); yaw = np.degrees(np.arctan2(n[0][0], n[0][2])); place = lambda q: q.turn(rot((0, 0, 1), 6) @ rot((0, 1, 0), yaw)).move(p[0])
    m += [place(rbox((.122, .135, .034), .012, 3, 'Pants', .004).move((0, -.010, .002))), place(rbox((.130, .042, .040), .010, 2, 'Pants', .002).move((0, .050, .003))), place(rbox((.026, .096, .010), .003, 2, 'PantsAccent').move((.004, -.030, .020))), place(rbox((.007, .100, .008), .002, 1, 'PantsAccent').move((.052, -.018, .015))), place(rbox((.014, .010, .006), .002, 1, 'Metal').move((.004, .036, .024)))]
    fp, fn = g.at([.18], [.10]); m.append(ribbon(g, [[.10, .06], [.17, .10], [.21, .17]], .005, 8, .0022, 'VestLining'))
    p = both(join(m), leg)
    pel = layers([[.655, .040, .055, -.060], [.668, .070, .072, -.085], [.70, .110, .096, -.106], [.75, .140, .108, -.112], [.79, .142, .108, -.110], [.812, .138, .104, -.106]], 26, .88, 10).mesh('Pants', caps=(True, False)).outward()
    pel.w = rigid(pel.v, 'Hips'); lw = [leg(pel.v, 'Left'), leg(pel.v, 'Right')]; k = smooth(-.07, .07, pel.v[:, 0])[:, None]; pel.w = lw[0] * k + lw[1] * (1 - k)
    PARTS.append(dict(name='Pants', mesh=weighted([p, pel]), group='Clothing', morphs=None))
    ank = tube([[.135, .29, -.014, .040, .043], [.136, .23, -.017, .034, .038], [.137, .19, -.020, .035, .040]], 6, 14).mesh('Skin').outward(); PARTS.append(dict(name='Ankles', mesh=both(ank, leg), group='Body', morphs=None))

# ================================================================== SHOES
def build_shoes():
    X = .142; L = lambda y, zb, zf, rx, w=0: [y, rx, zf, zb, X + w]
    sole = layers([L(.000, -.088, .205, .046, .004), L(.0005, -.100, .222, .058, .004), L(.006, -.109, .234, .066, .004), L(.016, -.111, .238, .069, .004), L(.017, -.109, .236, .067, .004), L(.030, -.110, .238, .068, .004), L(.046, -.107, .236, .0665, .004), L(.052, -.101, .229, .061, .004)], 28, .80)
    mt = np.full((7, 28), 'ShoeWhite', dtype=object); mt[:3] = 'Sole'; ms = [sole.mesh(mt, caps=(True, False)).outward()]
    rows = [L(.046, -.099, .226, .0605, .004), L(.060, -.1015, .222, .0625, .004), L(.074, -.101, .210, .0615, .003), L(.086, -.100, .190, .0590, .002), L(.097, -.099, .160, .0565, .001), L(.110, -.098, .128, .0545), L(.126, -.096, .098, .0530), L(.145, -.094, .076, .0520), L(.165, -.094, .063, .0525), L(.187, -.096, .058, .0550), L(.203, -.098, .056, .0565), L(.211, -.096, .053, .0550), L(.210, -.088, .045, .0480), L(.190, -.080, .036, .0420)]
    NR, NS = 20, 28; up = layers(rows, NS, .86, NR); C = up.P; ctr = (C[:-1, :-1] + C[1:, 1:]) / 2; d = np.degrees(np.arctan2(np.sin((np.arange(NS) + .5) * 2 * np.pi / NS), np.cos((np.arange(NS) + .5) * 2 * np.pi / NS))); d = np.abs(np.broadcast_to(d, ctr.shape[:2])); y, z = ctr[..., 1], ctr[..., 2]
    mt = np.full(ctr.shape[:2], 'ShoeMain', dtype=object); mt[(z > .125) & (y < .112)] = 'ShoeWhite'; mt[(d < 24) & (y > .085)] = 'ShoeWhite'; mt[(d > 140) & (y < .125)] = 'ShoeWhite'; mt[(d > 28) & (y > .180) & (y < .205)] = 'ShoeDark'; mt[(d > 28) & (d < 120) & (y > .128) & (y < .148)] = 'ShoeDark'; mt[-2:] = 'ShoeDark'
    ms.append(up.mesh(mt).outward()); rr = lambda yy: np.interp(yy, [r[0] for r in rows[:11]], np.linspace(0, 10 / 13, 11))
    for s in (1, -1):  # white eyelet band, side panel with star, toe seam
        c = lambda deg: (s * deg / 360) % 1 if s > 0 else 1 - deg / 360
        ms += [ribbon(up, [[rr(.088), c(33)], [rr(.115), c(33)], [rr(.150), c(33)], [rr(.180), c(33)]], .013, 9, .0026, 'ShoeWhite'), ribbon(up, [[rr(.056), c(50)], [rr(.078), c(62)], [rr(.112), c(80)]], .034, 8, .0026, 'ShoeWhite'), ribbon(up, [[rr(.060), c(118)], [rr(.10), c(120)], [rr(.165), c(122)]], .010, 8, .0026, 'ShoeDark'), wrap(star(.040, mat='ShoeDark'), up, rr(.078), c(64), lift=.0045)]
    for i, yy in enumerate((.092, .104, .118, .134, .151, .168)):  # laces
        p, n = up.at([rr(yy)] * 5, np.array([-31, -14, 0, 14, 31]) / 360 % 1); q = p + n * np.array([.003, .006, .008, .006, .003])[:, None]; q[1::2, 1] += (.002 if i % 2 else -.002); ms.append(rope(q, .0042, 7, 6, mat='ShoeWhite', flat=.75, up=(0, .6, .8)))
    tg = lambda m: m.turn(rot((1, 0, 0), -14)).move((X, .206, .064)); ms += [tg(rbox((.058, .052, .016), .006, 3, 'ShoeWhite')), tg(rbox((.040, .032, .006), .002, 1, 'ShoeDark').move((0, .003, .009))), tg(logo(.021, .0015).move((0, .003, .0125)))]
    ms.append(rbox((.020, .040, .008), .003, 1, 'ShoeMain').move((X, .150, -.100)))
    sock = layers([L(.185, -.075, .033, .040), L(.215, -.071, .029, .0385), L(.236, -.067, .025, .0375), L(.238, -.062, .020, .034)], 18, .95).mesh('Sock').outward()
    def sw(v, s):
        k = smooth(.075, .125, v[:, 2]) * (1 - smooth(.11, .14, v[:, 1])); a = smooth(.17, .25, v[:, 1]) * .75; Wt = np.zeros((len(v), len(NAMES))); Wt[:, IDX[s + 'Toe']] = k; Wt[:, IDX[s + 'Leg']] = (1 - k) * a; Wt[:, IDX[s + 'Foot']] = (1 - k) * (1 - a); return Wt
    PARTS.append(dict(name='Shoes', mesh=both(join(ms), sw), group='Clothing', morphs=None)); PARTS.append(dict(name='Socks', mesh=both(sock, sw), group='Clothing', morphs=None))

# ================================================================== ARMS, HANDS, GLOVES
def build_arms():
    E, H, F = pos('LeftForeArm'), pos('LeftHand'), pos('LeftFingers1'); on = lambda a, b, t: a + (b - a) * t; ax = norm(F - H)
    fore = tube([np.r_[on(E, H, .12), .038, .040], np.r_[on(E, H, .45), .037, .038], np.r_[on(E, H, .75), .031, .031], np.r_[on(E, H, 1.02), .026, .024]], 9, 16).mesh('Skin').outward()
    # hand frame: ax down the hand, side = +Z (thumb side), palm faces the body
    side = norm(np.array([0, 0, 1.]) - ax * ax[2]); back = np.cross(side, ax); back *= np.sign(back[0]); hp = lambda a, s, b: H + ax * a + side * s + back * b
    palm = tube([np.r_[hp(-.012, 0, 0), .025, .027], np.r_[hp(.006, 0, 0), .026, .030], np.r_[hp(.030, .002, 0), .022, .040], np.r_[hp(.055, .001, .001), .0205, .0425], np.r_[hp(.080, 0, .001), .0185, .0415], np.r_[hp(.092, 0, .001), .012, .036]], 12, 18, .86, ref=(0, 0, 1)).mesh('Glove', caps=(False, True)).outward()
    band = tube([np.r_[hp(-.020, 0, 0), .024, .026], np.r_[hp(-.018, 0, 0), .0305, .0325], np.r_[hp(.004, 0, 0), .0315, .0345], np.r_[hp(.006, 0, 0), .026, .030]], 6, 18).mesh('Glove').outward(); hand = [palm, band]
    Rm = np.stack([side, -ax, back], 1); pad = lambda m, p: m.turn(Rm).move(p); hand += [pad(rbox((.026, .020, .006), .002, 2, 'GloveAccent'), hp(-.007, .004, .0325)), pad(rbox((.040, .026, .007), .003, 2, 'GloveAccent'), hp(.036, .002, .0215))]
    fing = []; Wf = []
    for i, (s, ln, r) in enumerate(((.030, .066, .0108), (.0100, .074, .0112), (-.0105, .069, .0108), (-.0300, .055, .0098))):
        p0 = hp(.074, s, .001); cur = lambda t: p0 + ax * (ln * t) - back * (.022 * t ** 2) + side * (s * .10 * t); K = np.array([np.r_[cur(t), r * k, r * k] for t, k in ((0, .95), (.22, 1.04), (.45, 1.0), (.50, 1.02), (.52, .90), (.75, .90), (.93, .74), (1.0, .32))])
        g = tube(K, 9, 8, ts=np.linspace(0, 1, 9)); mt = np.full((8, 8), 'Skin', dtype=object); mt[:4] = 'Glove'; fing.append(g.mesh(mt, caps=(False, True)).outward()); fing.append(pad(rbox((.015, .013, .005), .002, 1, 'GloveAccent'), p0 + back * .0125 + ax * .010))
    T = pos('LeftThumb'); td = norm(ax * .80 + side * .62 - back * .10); K = np.array([np.r_[T - td * .018 + td * (.070 * t) + ax * (.012 * t * t), r, r] for t, r in ((0, .0135), (.25, .0145), (.50, .0125), (.53, .0128), (.56, .0112), (.80, .0112), (.95, .0085), (1.02, .0035))]); g = tube(K, 9, 8); mt = np.full((8, 8), 'Skin', dtype=object); mt[:4] = 'Glove'; th = g.mesh(mt, caps=(False, True)).outward()
    fm = join(fing); fw = lambda v, s: chain(v, [s + 'Hand', s + 'Fingers1', s + 'Fingers2'], [.012, .010]); tw = lambda v, s: chain(v, [s + 'Hand', s + 'Thumb'], [.014]); hm = join(hand)
    def hw(v, s): return chain(v, [s + 'ForeArm', s + 'Hand'], [.018])
    PARTS.append(dict(name='Forearms', mesh=both(fore, armw), group='Body', morphs=None))
    def split(ms, name, group):  # gloves and fingertips are separate parts
        for keep, nm, gr in ((lambda m: m != 'Skin', 'Gloves', 'Accessories'), (lambda m: m == 'Skin', 'Fingers', 'Body')):
            out = []
            for m in ms:
                k = np.array([keep(x) for x in m.m]); q = Mesh(m.v, m.f[k], m.uv, m.m[k]); used = np.unique(q.f); 
                if not len(used): continue
                rmap = np.full(len(m.v), -1); rmap[used] = np.arange(len(used)); q2 = Mesh(m.v[used], rmap[q.f], m.uv[used], q.m); q2.w = m.w[used]; out.append(q2)
            PARTS.append(dict(name=nm, mesh=weighted(out), group=gr, morphs=None))
    split([both(hm, hw), both(fm, fw), both(th, tw)], None, None)

# ================================================================== ACCESSORIES
def build_phones():
    ms = [rope([[.094, 1.226, .098], [.120, 1.272, .040], [.110, 1.310, -.030], [.062, 1.330, -.084], [0, 1.336, -.102], [-.062, 1.330, -.084], [-.110, 1.310, -.030], [-.120, 1.272, .040], [-.094, 1.226, .098]], [.0085, .010, .0125, .013, .013, .013, .0125, .010, .0085], 34, 8, mat='Phones', flat=1.25)]
    for s in (1, -1):
        prof = [(-.018, .001), (-.0185, .024), (-.015, .034), (-.006, .037), (-.004, .034), (.000, .040), (.010, .042), (.017, .040), (.0185, .037), (.0205, .0345), (.0205, .029), (.0190, .026), (.0195, .001)]; a = np.linspace(0, 2 * np.pi, 25); P = np.array([[[r * np.cos(t) * .92, r * np.sin(t) * 1.08, h] for t in a] for h, r in prof]); mt = np.full((12, 24), 'Phones', dtype=object); mt[:4] = 'PhonesPad'; mt[8:10] = 'PhonesAccent'
        c = Grid(P, closed=True).mesh(mt).outward(); m = join([c, logo(.030, .0014).move((0, 0, .0195))]); m.turn(rot((0, 0, 1), s * 14)).turn(rot((0, 1, 0), s * 32) @ rot((1, 0, 0), -10)).move((s * .078, 1.196, .134)); ms.append(m)
        ms.append(rbox((.014, .030, .018), .004, 1, 'Phones').turn(rot((0, 1, 0), s * 32)).move((s * .092, 1.232, .112)))
    put('Headphones', join(ms), lambda v: chain(v, ['Chest', 'Neck'], [.001]) * 0 + rigid(v, 'Chest'), 'Accessories')

def build_pack(vest):
    c = np.array([0, 1.030, -.212]); b = [rbox((.255, .300, .110), .050, 6, 'Pack', .014).move(c), rbox((.205, .150, .050), .022, 4, 'Pack', .006).move(c + [0, -.062, -.062]), rbox((.150, .012, .012), .004, 1, 'VestLining').move(c + [0, .018, -.081])]
    for s in (1, -1): b += [rbox((.040, .120, .070), .018, 3, 'Pack', .004).move(c + [s * .134, -.080, .004]), rope([[s * .085, .135, -.060], [s * .108, .115, -.055], [s * .118, .04, -.058], [s * .117, -.06, -.058], [s * .102, -.130, -.052]] + c, .0036, 14, 5, mat='PackAccent'), rbox((.012, .020, .010), .003, 1, 'PackAccent').move(c + [s * .152, -.060, .004])]
    b += [rope(np.array([[-.092, .000, -.086], [-.094, -.05, -.090], [-.088, -.120, -.086], [0, -.132, -.090], [.088, -.120, -.086], [.094, -.05, -.090], [.092, .000, -.086]]) + c, .0030, 26, 5, mat='PackAccent'), rope(np.array([[-.030, .140, -.010], [-.026, .180, -.012], [.026, .180, -.012], [.030, .140, -.010]]) + c, .0072, 10, 6, mat='Pack'), rbox((.022, .012, .008), .003, 1, 'Metal').move(c + [.066, .018, -.088])]
    lg = logo(.074).turn(rot((0, 1, 0), 180)).move(c + [0, .076, -.0705]); b.append(lg); ms = [join(b)]
    for s in (1, -1):  # straps run on the vest
        col = lambda q: q if s > 0 else 1 - q
        pts = [[.93, 1.055, -.148], [.115, 1.170, -.128], [.112, 1.218, -.060], [.113, 1.213, .010], [.115, 1.172, .076], [.116, 1.110, .124], [.120, 1.030, .137], [.136, .955, .122], [.170, .905, .050], [.176, .900, -.040], [.140, .915, -.140]]; pts[0] = [.095, 1.105, -.160]; p = np.array(pts) * [s, 1, 1]; C = spline(p, 30); T = norm(np.gradient(C, axis=0)); o = norm(C - np.array([0, 1.03, -.02]) * [1, 0, 1] - np.c_[np.zeros(30), np.minimum(C[:, 1], 1.10), np.zeros(30)]); o = norm(o - T * np.einsum('ij,ij->i', o, T)[:, None]); S = np.cross(o, T); wd = np.interp(np.linspace(0, 1, 30), [0, .2, .55, .66, 1], [.021, .023, .021, .013, .013])[:, None]; th = .0055
        P = np.stack([C - S * wd - o * .002, C - S * wd * .94 + o * th, C + S * wd * .94 + o * th, C + S * wd - o * .002, C - S * wd - o * .002], 1); ms.append(Grid(P, closed=True).mesh('Pack', caps=(True, True)).outward())
        fr = lambda i: np.stack([S[i], T[i], o[i]], 1) if np.linalg.det(np.stack([S[i], T[i], o[i]], 1)) > 0 else np.stack([-S[i], T[i], o[i]], 1); at = lambda m, i, l=0: m.turn(fr(i)).move(C[i] + o[i] * (th + l))
        ms += [at(rbox((.036, .050, .008), .003, 2, 'PackAccent'), 14, .002), at(rbox((.026, .072, .006), .002, 2, 'PackAccent'), 17, .003)]
        for dx, dy, sx, sy in ((0, .013, .050, .005), (0, -.013, .050, .005), (.0225, 0, .005, .030), (-.0225, 0, .005, .030)): ms.append(at(rbox((sx, sy, .006), .002, 1, 'Metal').move((dx, dy, 0)), 15, .007))
    put('Backpack', join(ms), lambda v: torso(v, .25), 'Accessories')

def build_board():
    n, k = 26, 8; z = np.linspace(-.40, .40, n)[:, None]; u = np.linspace(-1, 1, k + 1)[None]; w = .102 * np.sqrt(np.clip(1 - np.clip((np.abs(z) - .30) / .104, 0, 1) ** 2, .0, 1)); y = .098 + .55 * np.clip(np.abs(z) - .255, 0, 1) ** 1.6 + .006 * u ** 2
    top = np.stack(np.broadcast_arrays(u * w, y, z), -1); bot = top - [0, .011, 0]; up = Grid(top).mesh('BoardGrip'); up = up if normals(up.v, up.f)[:, 1].mean() > 0 else up.flip(); dn = Grid(bot).mesh('BoardDeck'); dn = dn if normals(dn.v, dn.f)[:, 1].mean() < 0 else dn.flip()
    rim = np.vstack([top[:, 0], top[::-1, -1], top[:1, 0]]); r2 = rim - [0, .011, 0]; ed = Grid(np.stack([rim, r2], 0)).mesh('BoardWood').outward(); ms = [up, dn, ed]
    for s in (1, -1):
        ms += [rbox((.060, .020, .055), .006, 1, 'Metal').move((0, .077, s * .215)), rope([[-.085, .052, s * .215], [0, .058, s * .215], [.085, .052, s * .215]], .010, 5, 6, mat='Metal')]
        for q in (1, -1): a = np.linspace(0, 2 * np.pi, 15); P = np.array([[[h, r * np.cos(t), r * np.sin(t)] for t in a] for h, r in ((-.017, .004), (-.017, .020), (-.012, .026), (.012, .026), (.017, .020), (.017, .004))]); ms.append(Grid(P, closed=True).mesh('Wheel').outward().move((q * .085, .026, s * .215)))
    lg = logo(.12).turn(rot((1, 0, 0), 90)).move((0, .0865, 0)); ms.append(lg); put('Skateboard', join(ms), lambda v: rigid(v, 'Board'), 'Props')

def ambient(parts, radius=.16):
    """Soft contact shadows stored as vertex colours."""
    V, N, A = [], [], []
    for p in parts:
        m = p['mesh']; n = normals(m.v, m.f); ar = np.zeros(len(m.v)); fa = np.linalg.norm(np.cross(m.v[m.f[:, 1]] - m.v[m.f[:, 0]], m.v[m.f[:, 2]] - m.v[m.f[:, 0]]), axis=1) / 2
        for i in range(3): np.add.at(ar, m.f[:, i], fa / 3)
        V.append(m.v); N.append(n); A.append(ar)
    P, Q, R = (np.concatenate(x).astype('f4') for x in (V, N, A)); so = np.argsort(P[:, 1]); P, Q, R = P[so], Q[so], R[so]; res = np.ones(len(P), 'f4')
    for i in range(0, len(P), 400):
        e = min(i + 400, len(P)); lo, hi = np.searchsorted(P[:, 1], [P[i, 1] - radius, P[e - 1, 1] + radius])  # only the slice that can matter
        d = P[None, lo:hi] - P[i:e, None]; r2 = (d * d).sum(-1) + 1e-7; r = np.sqrt(r2); c = np.clip(np.einsum('ijk,ik->ij', d, Q[i:e]) / r - .12, 0, 1); back = np.clip(-np.einsum('ijk,jk->ij', d, Q[lo:hi]) / r, 0, 1) * .6 + .4
        res[i:e] = np.exp(-(c * back * R[lo:hi] / (r2 + 4e-4) * np.clip(1 - r / radius, 0, 1) * (r > .004)).sum(1) * .62)
    out = np.ones(len(P)); out[so] = res
    i = 0
    for p in parts: n = len(p['mesh'].v); p['ao'] = np.clip(.30 + .70 * out[i:i + n], .30, 1); i += n
    f = next(p for p in parts if p['name'] == 'Face'); f['ao'] = 1 - (1 - f['ao']) * (1 - .75 * smooth(.03, .08, f['mesh'].v[:, 2]))

def build(ao=True):
    PARTS.clear(); build_head(); n = build_hair(); build_arms(); build_top(); v = build_vest(); build_pants(); build_shoes(); build_phones(); build_pack(v); build_board()
    for p in PARTS:
        m = p['mesh']; 
        if p['morphs'] is None: w = m.w; keep = np.unique(m.f); m.w = None; r = np.full(len(m.v), -1); r[keep] = np.arange(len(keep)); m.v, m.uv, m.f = m.v[keep], m.uv[keep], r[m.f]; m.w = w[keep]
        o = np.argsort(-m.w, axis=1)[:, :4]; w4 = np.take_along_axis(m.w, o, 1); w4[w4 < .02] = 0; p['weights'] = w4 / w4.sum(1, keepdims=True); p['joints'] = np.where(w4 > 0, o, 0); p['normals'] = normals(m.v, m.f)
    fh = [p for p in PARTS if p['name'] in ('Face', 'HeadSkin')]; k = len(fh[0]['mesh'].v); nn = normals(np.vstack([p['mesh'].v for p in fh]), np.vstack([fh[0]['mesh'].f, fh[1]['mesh'].f + k])); fh[0]['normals'], fh[1]['normals'] = nn[:k], nn[k:]  # no seam at the ears
    v = fh[0]['mesh'].v; soft = norm(np.c_[v[:, 0] * 1.05, (v[:, 1] - HS.CHIN - .13) * .55, np.maximum(v[:, 2], .02)]); q = .62 * smooth(.02, .06, v[:, 2])[:, None]; fh[0]['normals'] = norm(fh[0]['normals'] * (1 - q) + soft * q)  # the painted face already holds its own shading
    if ao: ambient([p for p in PARTS if p['group'] != 'Props'])
    for p in PARTS: p.setdefault('ao', np.ones(len(p['mesh'].v)))
    return PARTS

if __name__ == '__main__':
    import collections
    ps = build(False); t = 0
    for p in ps: k = len(p['mesh'].f); t += k; print('%-12s %6d tris %6d verts  %s' % (p['name'], k, len(p['mesh'].v), ','.join(sorted(set(p['mesh'].m)))), 'NaN!' if not np.isfinite(p['mesh'].v).all() else '')
    print('total', t)
