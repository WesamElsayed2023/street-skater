"""Every animation clip, written as key poses (degrees) and sampled to 30 fps joint rotations.

A joint gets (forward, side, twist). Limbs: forward swings the limb to the front, side lifts it away from the body.
Knees therefore bend with a negative forward, a foot with positive forward points its toes up.
Spine, chest, neck and head: forward = bow, side = tilt to his left, twist = turn to his left.
Clips are in place: the game moves the character. `extras.arc` tells a viewer how high the move would travel."""
import numpy as np
from character_core import NAMES, IDX, PARENT, POS, pos
FPS = 30; MORPHS = ['blink', 'browsUp', 'browsDown', 'smile', 'jawOpen']; AXIAL = ('Hips', 'Spine', 'Chest', 'Neck', 'Head')

def Rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def Ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def Rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def local(name, v):
    f, s, t = np.radians(v)
    if name in AXIAL: return Ry(t) @ Rz(-s) @ Rx(f)
    k = -1 if name.startswith('Right') else 1; return Ry(k * t) @ Rz(k * s) @ Rx(-f)
def quat(m):
    t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0] * 4; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    return np.array(q) / np.linalg.norm(q)

# things that can touch the ground: joint, point in rest pose, how far it sticks out
CONTACT = []
for s, L in ((1, 'Left'), (-1, 'Right')):
    CONTACT += [(L + 'Foot', (s * .142, .0, -.095), 0), (L + 'Foot', (s * .142, 0, .10), 0), (L + 'Toe', (s * .142, 0, .215), 0), (L + 'Leg', (s * .108, .455, .05), .035), (L + 'ForeArm', (s * .217, .975, -.022), .055), (L + 'Hand', (s * .306, .715, .004), .025), (L + 'Fingers2', (s * .322, .640, .012), .010)]
CONTACT += [('Hips', (0, .735, -.105), .012), ('Hips', (.08, .70, -.09), .015), ('Hips', (-.08, .70, -.09), .015), ('Chest', (0, 1.03, -.29), .0), ('Chest', (0, 1.10, .12), .02), ('Head', (0, 1.45, -.17), 0), ('Head', (0, 1.42, .13), 0)]

def fk(rot, hips):
    n = len(NAMES); W = [None] * n; P = np.zeros((n, 3))
    for i, name in enumerate(NAMES):
        p = PARENT[i]
        if p < 0: W[i] = rot[i]; P[i] = 0; continue
        W[i] = W[p] @ rot[i]; P[i] = hips if name == 'Hips' else P[p] + W[p] @ (POS[i] - POS[p])
    return W, P

def two_bone(W, P, rot, a, b, c, target, pole, end=None):
    """Point the chain a-b-c at target (world space); end = world rotation for c."""
    ia, ib, ic = IDX[a], IDX[b], IDX[c]; A = P[ia]; r1, r2 = POS[ib] - POS[ia], POS[ic] - POS[ib]; l1, l2 = np.linalg.norm(r1), np.linalg.norm(r2); d = np.asarray(target, float) - A; D = min(np.linalg.norm(d), (l1 + l2) * .999); u = d / np.linalg.norm(d); q = np.asarray(pole, float); q = q - u * q.dot(u); q /= np.linalg.norm(q)
    ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D); e1 = u * ca + q * np.sqrt(max(0, 1 - ca * ca)); K = A + e1 * l1; e2 = (A + u * D - K) / l2; nrm = np.cross(e1, e2); nrm = nrm / np.linalg.norm(nrm) if np.linalg.norm(nrm) > 1e-5 else np.cross(u, q)
    rest = np.array([-1., 0, 0]) if 'Arm' in a else np.array([1., 0, 0])
    def basis(x, n): x = x / np.linalg.norm(x); n = n - x * n.dot(x); n /= np.linalg.norm(n); return np.stack([x, n, np.cross(x, n)], 1)
    Wa = basis(e1, nrm) @ basis(r1, rest).T; Wb = basis(e2, nrm) @ basis(r2, rest).T; rot[ia] = W[PARENT[ia]].T @ Wa; rot[ib] = Wa.T @ Wb
    if end is not None: rot[ic] = Wb.T @ end

BASE = {'LeftArm': (4, -11, 0), 'LeftForeArm': (14, 0, 0), 'fist': .30, 'ground': 1.0, 'y': 0.0, 'x': 0.0, 'z': 0.0}
def full(p):
    """Fill a pose: 'L'/'R' prefixes, 'both' values, defaults."""
    q = {n: (0, 0, 0) for n in NAMES}; q.update({'LeftArm': BASE['LeftArm'], 'RightArm': BASE['LeftArm'], 'LeftForeArm': BASE['LeftForeArm'], 'RightForeArm': BASE['LeftForeArm'], 'fistL': .3, 'fistR': .3, 'ground': 1., 'y': 0., 'x': 0., 'z': 0., 'by': 0., 'bz': 0.}); q.update({m: 0. for m in MORPHS})
    short = {'Arm': 'Arm', 'Fore': 'ForeArm', 'Hand': 'Hand', 'Leg': 'UpLeg', 'Knee': 'Leg', 'Foot': 'Foot', 'Toe': 'Toe', 'Sh': 'Shoulder'}
    for k, v in p.items():
        if k == 'fist': q['fistL'] = q['fistR'] = v
        elif k in q: q[k] = v
        elif k[0] in 'LR' and k[1:] in short: q[('Left' if k[0] == 'L' else 'Right') + short[k[1:]]] = v
        elif k in short: q['Left' + short[k]] = q['Right' + short[k]] = v
        else: raise KeyError(k)
    for k, v in q.items():
        if k in IDX: q[k] = tuple(v) + (0,) * (3 - len(v)) if isinstance(v, tuple) else (v, 0, 0)
    return q
def swap(p):
    """The same pose for the other side."""
    o = {}
    for k, v in p.items():
        if k in AXIAL: v = v if isinstance(v, tuple) else (v,); v = tuple(v) + (0,) * (3 - len(v)); o[k] = (v[0], -v[1], -v[2])
        elif k[0] in 'LR' and k[:4] not in ('Left', 'Righ'): o[('R' if k[0] == 'L' else 'L') + k[1:]] = v
        elif k == 'x': o[k] = -v
        else: o[k] = v
    return o

def clip(name, dur, keys, loop=True, face='Neutral', ik=None, board=None, extras=None, blink=(), offset=0.0):
    """keys = [(time 0..1, pose)]. Smooth interpolation, wrapping round for loops."""
    n = int(round(dur * FPS)) + 1; T = np.linspace(0, 1, n); ks = [(t, full(p)) for t, p in keys]
    if loop: ks = [(ks[-1][0] - 1, ks[-1][1])] + ks + [(ks[0][0] + 1, ks[0][1]), (ks[1 % len(ks)][0] + 1, ks[1 % len(ks)][1])]
    names = [k for k in ks[0][1]]; vec = lambda p: np.concatenate([np.atleast_1d(np.asarray(p[k], float)) for k in names]); X = np.array([t for t, _ in ks]); Y = np.array([vec(p) for _, p in ks]); M = np.zeros_like(Y); h = np.diff(X)[:, None]; dY = np.diff(Y, axis=0) / h
    # monotone tangents: no overshoot between key poses
    for i in range(1, len(X) - 1): a, b = dY[i - 1], dY[i]; M[i] = np.where(a * b > 0, 2 * a * b / (np.where(a + b == 0, 1, a + b)), 0)
    rots, hp, bp, br, mo = np.zeros((n, len(NAMES), 4)), np.zeros((n, 3)), np.zeros((n, 3)), None, np.zeros((n, len(MORPHS)))
    for j, t in enumerate(T):
        i = int(np.clip(np.searchsorted(X, t, 'right') - 1, 0, len(X) - 2)); s = (t - X[i]) / (X[i + 1] - X[i]); H = X[i + 1] - X[i]; v = (2*s**3-3*s**2+1) * Y[i] + (s**3-2*s**2+s) * H * M[i] + (-2*s**3+3*s**2) * Y[i + 1] + (s**3-s**2) * H * M[i + 1]
        p, o = {}, 0
        for k in names: w = 3 if k in IDX else 1; p[k] = v[o:o + w] if w == 3 else v[o]; o += w
        for S, sg in (('Left', 'fistL'), ('Right', 'fistR')): c = p[sg]; p[S + 'Fingers1'] = np.array([0, -78 * c, 0]); p[S + 'Fingers2'] = np.array([0, -85 * c, 0]); p[S + 'Thumb'] = np.array([-14 * c, -40 * c, 0])
        R = [local(k, p[k]) for k in NAMES]; W, P = fk(R, np.array([p['x'], POS[1][1], p['z'] + POS[1][2]])); low = min((P[IDX[c]] + W[IDX[c]] @ (np.array(q) - pos(c)))[1] - r for c, q, r in CONTACT); g = p['ground']
        hips = np.array([p['x'], POS[1][1] - low * g + p['y'], p['z'] + POS[1][2]])
        if ik:
            for f in ik(t, p): W, P = fk(R, hips); two_bone(W, P, R, *f)
        B = np.eye(3); bpos = np.array([0, p['by'], p['bz']])
        if board: bpos2, B = board(t); bpos = bpos + bpos2
        R[IDX['Board']] = B; rots[j] = [quat(m) for m in R]; hp[j] = hips; bp[j] = bpos; mo[j] = [p[m] for m in MORPHS]
        for c in blink: mo[j, 0] = max(mo[j, 0], np.exp(-((t - c) * dur / .055) ** 2))
    for j in range(1, n): f = np.einsum('ij,ij->i', rots[j], rots[j - 1]) < 0; rots[j][f] *= -1
    if loop: rots[-1] = rots[0] * np.sign(np.einsum('ij,ij->i', rots[0], rots[-1]))[:, None]; hp[-1] = hp[0]; mo[-1] = mo[0]
    return dict(name=name, times=T * dur, rot=rots, pos=dict(Hips=hp, Board=bp), morph=np.clip(mo, 0, 1), board=board is not None, extras=dict(loop=bool(loop), face=face, **(extras or {})))

def all_clips():
    C = []
    # ---------------------------------------------------------------- standing
    a = dict(Hips=(0, 1.5, 0), Spine=2, Chest=(1, -1, 2), Head=(-1, 0, -3), Leg=(1, 0, 0), Knee=-3, Foot=1, smile=.25); b = dict(a, Spine=3.5, Chest=(-1.5, 0, 0), Sh=(0, 3, 0), LArm=(7, -9, 0), RArm=(5, -9, 0), Fore=19, Head=(1, 0, 4), Hips=(0, -1.5, 0))
    C.append(clip('Idle', 3.2, [(0, a), (.5, b)], blink=(.22, .71)))
    # ---------------------------------------------------------------- walk / run: half a stride mirrored
    w0 = dict(Hips=(3, 0, -7), Spine=2, Chest=(0, 0, 13), Head=(-3, 0, -6), LLeg=27, LKnee=-6, LFoot=10, RLeg=-20, RKnee=-14, RFoot=-14, RToe=18, LArm=(-22, -10, 0), LFore=16, RArm=(24, -9, 0), RFore=30, fist=.4)
    w1 = dict(Hips=(3, 3, -2), Spine=2, Chest=(0, 0, 4), Head=(-3, 0, -2), LLeg=11, LKnee=-15, LFoot=3, RLeg=2, RKnee=-56, RFoot=-4, LArm=(-8, -10, 0), LFore=16, RArm=(8, -9, 0), RFore=22, fist=.4)
    w2 = dict(Hips=(3, 1, 4), Spine=2, Chest=(0, 0, -6), Head=(-3, 0, 2), LLeg=-7, LKnee=-5, LFoot=4, RLeg=25, RKnee=-34, RFoot=6, LArm=(9, -10, 0), LFore=22, RArm=(-10, -9, 0), RFore=16, fist=.4)
    C.append(clip('Walk', 1.0, [(0, w0), (.16, w1), (.34, w2), (.5, swap(w0)), (.66, swap(w1)), (.84, swap(w2))], blink=(.4,)))
    r0 = dict(Hips=(13, 0, -10), Spine=6, Chest=(4, 0, 24), Neck=-7, Head=(-10, 0, -12), LLeg=42, LKnee=-24, LFoot=8, RLeg=-22, RKnee=-78, RFoot=-24, LArm=(-52, -4, 0), LFore=82, RArm=(42, -12, 12), RFore=94, fist=.85, browsDown=.25)
    r1 = dict(Hips=(13, 4, -4), Spine=6, Chest=(4, 0, 10), Neck=-7, Head=(-10, 0, -5), LLeg=16, LKnee=-40, LFoot=16, RLeg=20, RKnee=-112, RFoot=-18, LArm=(-22, -5, 0), LFore=84, RArm=(12, -12, 10), RFore=90, fist=.85, browsDown=.25)
    r2 = dict(Hips=(14, 1, 7), Spine=6, Chest=(4, 0, -16), Neck=-7, Head=(-10, 0, 8), LLeg=-30, LKnee=-10, LFoot=-26, LToe=24, RLeg=66, RKnee=-88, RFoot=2, LArm=(28, -12, 10), LFore=90, RArm=(-40, -4, 0), RFore=80, fist=.85, browsDown=.25, y=.015)
    r3 = dict(Hips=(13, 0, 9), Spine=6, Chest=(4, 0, -22), Neck=-7, Head=(-10, 0, 11), LLeg=-30, LKnee=-48, LFoot=-30, LToe=8, RLeg=56, RKnee=-46, RFoot=8, LArm=(38, -12, 12), LFore=94, RArm=(-50, -4, 0), RFore=82, fist=.85, browsDown=.25, y=.05)
    C.append(clip('Run', .60, [(0, r0), (.13, r1), (.29, r2), (.42, r3), (.5, swap(r0)), (.63, swap(r1)), (.79, swap(r2)), (.92, swap(r3))], face='Focused'))
    # ---------------------------------------------------------------- jumps
    cr = dict(Hips=30, Spine=12, Chest=6, Head=-22, Leg=(72, 6, 0), Knee=-108, Foot=34, Arm=(-38, 6, 0), Fore=22, fist=.6); up = dict(Hips=2, Spine=-4, Chest=-4, Head=-8, LLeg=-10, LKnee=-8, LFoot=-38, RLeg=34, RKnee=-60, RFoot=-22, LArm=(145, -14, 0), RArm=(110, -6, 0), Fore=26, fist=.3, ground=0, jawOpen=.25, browsUp=.3)
    tk = dict(Hips=16, Spine=10, Chest=4, Head=-14, LLeg=(74, 8, 0), LKnee=-84, LFoot=-10, RLeg=(56, 10, 0), RKnee=-112, RFoot=-18, LArm=(20, 82, 0), RArm=(10, 78, 0), Fore=18, fist=.2, ground=0, jawOpen=.2, browsUp=.3); dn = dict(Hips=6, Spine=4, Head=8, LLeg=(24, 4, 0), LKnee=-30, RLeg=(12, 4, 0), RKnee=-34, Foot=-8, LArm=(24, 62, 0), RArm=(8, 60, 0), Fore=24, fist=.25, ground=0, browsUp=.2)
    C.append(clip('Jump', .95, [(0, cr), (.24, up), (.48, tk), (.80, dn), (1, dict(dn, LLeg=(16, 4, 0), LKnee=-18, RLeg=(10, 4, 0), RKnee=-20, Foot=6))], loop=False, face='Excited', extras=dict(arc=[.08, 1.0, .75])))
    f0 = dict(dn, Arm=(120, 20, 0)); ball = dict(Spine=26, Chest=20, Neck=12, Head=18, Leg=(118, 4, 0), Knee=-128, Foot=-20, Arm=(58, -4, 0), Fore=74, fist=.7, ground=0, browsDown=.4); C.append(clip('Double Jump', .80, [(0, dict(f0, Hips=0)), (.20, dict(ball, Hips=70)), (.50, dict(ball, Hips=215)), (.76, dict(ball, Hips=325, Leg=(70, 6, 0), Knee=-80, Arm=(40, 40, 0), Fore=30)), (1, dict(dn, Hips=364))], loop=False, face='Focused', extras=dict(arc=[0, 1, .7])))
    ld = dict(Hips=34, Spine=16, Chest=8, Head=-26, LLeg=(84, 10, 0), LKnee=-118, LFoot=34, RLeg=(74, 12, 0), RKnee=-112, RFoot=38, LArm=(28, 34, 0), RArm=(-24, 40, 0), Fore=30, fist=.2, browsDown=.4); C.append(clip('Landing', .60, [(0, dict(dn, ground=1)), (.24, ld), (.42, dict(ld, Hips=30)), (1, a)], loop=False, face='Focused'))
    fa = dict(Hips=(10, 4, 4), Spine=-6, Chest=-6, Head=14, LLeg=(30, 10, 0), LKnee=-52, RLeg=(-14, 12, 0), RKnee=-40, Foot=-18, LArm=(20, 96, 0), RArm=(-10, 84, 0), LFore=30, RFore=22, fist=.05, ground=0, jawOpen=.7, browsUp=.9); fb = dict(fa, Hips=(12, -4, -4), LLeg=(-10, 12, 0), LKnee=-38, RLeg=(28, 10, 0), RKnee=-56, LArm=(-14, 78, 0), RArm=(24, 100, 0)); C.append(clip('Falling', .70, [(0, fa), (.5, fb)], face='Surprised'))
    # ---------------------------------------------------------------- ground moves
    sl = dict(Hips=(-42, 0, 14), Spine=14, Chest=(10, 0, 8), Neck=10, Head=(14, 0, -18), LLeg=(56, 6, 0), LKnee=-10, LFoot=8, RLeg=(74, 22, 0), RKnee=-98, RFoot=12, LArm=(46, 26, 0), LFore=26, RArm=(-46, 26, 0), RFore=6, RHand=(-30, 0, 0), fist=.1, browsDown=.4)
    C.append(clip('Sliding', 1.1, [(0, dict(r3, y=0, ground=1)), (.24, sl), (.5, dict(sl, Chest=(12, 0, 6), LArm=(52, 30, 0))), (.78, sl), (1, dict(sl, LArm=(50, 24, 0)))], loop=False, face='Focused', extras=dict(hold=[.24, .78])))
    ro = dict(Spine=30, Chest=26, Neck=20, Head=24, Leg=(112, 8, 0), Knee=-130, Foot=-10, Arm=(66, 0, 0), Fore=70, fist=.6); C.append(clip('Roll', .75, [(0, dict(ld, Hips=48, Arm=(80, 6, 0))), (.22, dict(ro, Hips=95)), (.5, dict(ro, Hips=215)), (.78, dict(ro, Hips=318, Spine=20, Chest=14)), (1, dict(cr, Hips=386, Arm=(10, 10, 0)))], loop=False, face='Focused'))
    # ---------------------------------------------------------------- climbing: hands and feet reach in turn
    c0 = dict(Hips=(4, 5, 5), Spine=-3, Chest=(-4, 6, -8), Head=(-24, -4, 6), LArm=(166, -6, 0), LFore=14, RArm=(112, -4, 0), RFore=64, LLeg=(4, 6, 0), LKnee=-16, LFoot=-14, RLeg=(88, 14, 0), RKnee=-96, RFoot=8, fist=.55, ground=0, y=0., browsDown=.4); c1 = dict(c0, Hips=(4, 0, 0), Chest=(-4, 0, 0), LArm=(142, -6, 0), LFore=40, RArm=(148, -8, 0), RFore=34, LLeg=(24, 8, 0), LKnee=-50, RLeg=(58, 12, 0), RKnee=-66, y=.03)
    C.append(clip('Climbing', 1.0, [(0, c0), (.25, c1), (.5, swap(c0)), (.75, swap(c1))], face='Focused'))
    v1 = dict(Hips=(38, -20, 0), Spine=8, Chest=(4, -8, 0), Head=(-22, 14, 0), LLeg=(76, 18, 0), LKnee=-104, RLeg=(30, 58, 0), RKnee=-30, Foot=-14, LArm=(66, 6, 0), LFore=4, LHand=(-40, 0, 0), RArm=(-10, 88, 0), RFore=22, fist=.05, ground=0, browsDown=.35)
    C.append(clip('Vaulting', .85, [(0, dict(r2, y=0)), (.20, dict(cr, LArm=(80, 6, 0), LFore=10, RArm=(30, 50, 0), ground=.6)), (.45, v1), (.66, dict(v1, Hips=(18, -12, 0), LLeg=(82, 14, 0), LKnee=-70, RLeg=(72, 26, 0), RKnee=-46, LArm=(-6, 24, 0), LHand=(0, 0, 0))), (.86, dict(dn, Hips=10)), (1, dict(ld, Hips=18, LLeg=(48, 6, 0), LKnee=-66, LFoot=18, RLeg=(26, 6, 0), RKnee=-58, RFoot=22))], loop=False, face='Focused', extras=dict(arc=[.16, .92, .62])))
    # ---------------------------------------------------------------- skateboard: side stance, left foot in front
    deck = .108; s0 = dict(Hips=(20, 0, -74), Spine=(10, 0, 8), Chest=(6, 0, 16), Neck=(-6, 0, 22), Head=(-10, 0, 26), LLeg=(46, 17, 0), LKnee=-74, LFoot=28, RLeg=(46, 17, 0), RKnee=-74, RFoot=28, LArm=(24, 42, 0), LFore=22, RArm=(-4, 50, 0), RFore=34, fist=.2, y=deck, x=.045, smile=.4); feet = lambda lift=0, drop=lambda t: 0: None
    flat = lambda h: np.eye(3)
    def ride(t, p, up=lambda t: 0.0, sp=1.0):
        yaw = Ry(np.radians(p['Hips'][2])); y = deck + .130 + p['by'] + up(t); return [(L + 'UpLeg', L + 'Leg', L + 'Foot', np.array([.058, y, z * sp + p['bz']]), yaw @ np.array([k * .12, 0, 1.]), yaw @ Ry(np.radians(k * 8))) for L, k, z in (('Left', 1, .200), ('Right', -1, -.215))]
    still = lambda t: (np.zeros(3), np.eye(3)); s1 = dict(s0, Hips=(24, 0, -72), Spine=(12, 0, 10), LArm=(30, 50, 0), RArm=(-12, 42, 0), y=deck - .035)
    lean = lambda t: (np.zeros(3), Rz(np.radians(3.5 * np.sin(2 * np.pi * t)))); C.append(clip('Skateboarding', 2.0, [(0, s0), (.5, s1)], face='Happy', ik=ride, board=lean, blink=(.3,)))
    lift = lambda t: .20 * np.sin(np.pi * np.clip((t - .16) / .60, 0, 1)) ** 1.0; kick = lambda t: .26 * np.sin(np.pi * np.clip((t - .18) / .54, 0, 1)) ** .8
    def flip(t): k = np.clip((t - .24) / .42, 0, 1); k = k * k * (3 - 2 * k); pop = np.exp(-((t - .20) / .07) ** 2) * 26; return np.array([0, .0, 0]), Rx(-np.radians(pop)) @ Rz(np.radians(360 * k))
    low = dict(s1, Hips=(32, 0, -74), Spine=(16, 0, 8), Arm=(-10, 30, 0), y=deck - .13); hi = dict(s0, Hips=(24, 0, -74), Spine=(16, 0, 8), LArm=(16, 84, 0), RArm=(-6, 88, 0), Fore=20, y=deck + .02, browsDown=.4)
    C.append(clip('Skateboard Trick', 1.1, [(0, s0), (.14, low), (.30, dict(hi, y=deck + .08)), (.48, hi), (.68, dict(hi, y=deck)), (.80, low), (1, s0)], loop=False, face='Excited', ik=lambda t, p: ride(t, p, lambda u: kick(u)), board=flip, extras=dict(arc=[.17, .76, .55])))
    # ---------------------------------------------------------------- down and up again, celebrate
    lie = dict(Hips=(84, 0, 0), Spine=2, Chest=4, Neck=-10, Head=(-18, 0, 50), LLeg=(2, 8, 0), RLeg=(16, 16, 0), RKnee=-34, LKnee=-4, Foot=-48, LArm=(128, 26, 0), LFore=40, RArm=(110, 34, 0), RFore=70, fist=.1, blink=1); push = dict(lie, Hips=(66, 0, 0), Spine=-8, Chest=-6, Head=(-30, 0, 0), LLeg=(30, 6, 0), LKnee=-70, RLeg=(64, 10, 0), RKnee=-104, Arm=(74, 8, 0), Fore=20, Hand=(-50, 0, 0), blink=.3, browsDown=.6); kneel = dict(Hips=(26, 0, 0), Spine=14, Chest=6, Head=-20, LLeg=(84, 6, 0), LKnee=-92, LFoot=8, RLeg=(4, 8, 0), RKnee=-104, RFoot=-44, LArm=(40, 4, 0), LFore=50, RArm=(12, 10, 0), RFore=20, fist=.4, browsDown=.5)
    C.append(clip('Getting Up', 1.9, [(0, lie), (.14, dict(lie, blink=.6)), (.38, push), (.62, kneel), (.80, dict(cr, Arm=(20, 0, 0), Hips=26)), (1, a)], loop=False, face='Focused'))
    v0 = dict(cr, Hips=16, Leg=(38, 5, 0), Knee=-60, Foot=22, Arm=(20, 4, 0), Fore=96, fist=1, smile=.9); vu = dict(Hips=(-4, 0, 0), Spine=-6, Chest=(-6, 0, 10), Head=(-12, 0, -6), LLeg=(4, 8, 0), LKnee=-10, RLeg=(40, 10, 0), RKnee=-84, Foot=-26, LArm=(16, 26, 0), LFore=100, RArm=(172, -14, 0), RFore=10, fist=1, ground=.0, y=.15, smile=1, jawOpen=.4, browsUp=.5); vs = dict(Hips=(0, 3, 6), Spine=-4, Chest=(-5, 0, 6), Head=(-8, 5, 0), Leg=(4, 9, 0), Knee=-10, Foot=4, LArm=(166, -26, 0), RArm=(172, -22, 0), Fore=8, fist=1, smile=1, browsUp=.3)
    C.append(clip('Victory', 2.4, [(0, v0), (.13, vu), (.25, dict(v0, RArm=(120, 14, 0), RFore=60)), (.42, vs), (.55, dict(vs, Hips=(0, -3, -6), Head=(-8, -5, 0), Fore=26)), (.68, vs), (.84, dict(vs, Hips=(0, -3, -6), Fore=26))], face='Happy'))
    # ---------------------------------------------------------------- extra clips for the vehicles in the game (see README for handle positions)
    def bars(y, z, w): return [(L + 'Arm', L + 'ForeArm', L + 'Hand', np.array([k * w, y, z]), np.array([k * .75, -.55, -.45]), Rx(np.radians(-68)) @ Rz(np.radians(k * -8))) for L, k in (('Left', 1), ('Right', -1))]
    sc = dict(Hips=(10, 0, 0), Spine=8, Chest=4, Head=-14, LLeg=(16, -6, 0), LKnee=-26, LFoot=10, RLeg=(-14, -4, 0), RKnee=-42, RFoot=-8, fist=.8, y=.20, smile=.4)
    C.append(clip('Scooter', 1.6, [(0, sc), (.5, dict(sc, Spine=11, LLeg=(20, -6, 0), LKnee=-34, LFoot=14, RLeg=(-10, -4, 0)))], face='Happy', ik=lambda t, p: bars(.945, .275, .171)))
    def pedal(t, p):
        o = []
        for L, k, f in (('Left', 1, 0), ('Right', -1, np.pi)): q = 2 * np.pi * t + f; o.append((L + 'UpLeg', L + 'Leg', L + 'Foot', np.array([k * .095, .405 + .12 * np.cos(q), -.105 + .12 * np.sin(q)]), np.array([k * .25, .2, 1.]), Rx(np.radians(8 + 8 * np.sin(q)))))
        return o + bars(.900, .268, .228)
    bk = dict(Hips=(24, 0, 0), Spine=14, Chest=8, Neck=-8, Head=-28, fist=.8, ground=0, y=.060, z=-.195, browsDown=.2); C.append(clip('Bicycle', .9, [(0, dict(bk, Hips=(24, 2, 0))), (.5, dict(bk, Hips=(24, -2, 0)))], face='Focused', ik=pedal))
    return C

if __name__ == '__main__':
    for c in all_clips(): assert np.isfinite(c['rot']).all(); print('%-18s %.2f s %3d frames loop=%s hips %.2f..%.2f' % (c['name'], c['times'][-1], len(c['times']), c['extras']['loop'], c['pos']['Hips'][:, 1].min(), c['pos']['Hips'][:, 1].max()))
