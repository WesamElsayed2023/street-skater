"""Shape of the head: one function used by the mesh and by the texture bake, so the painted face always fits."""
import numpy as np
from geo import smooth
CHIN = 1.293  # height of the chin above the ground
_Y = np.array([-.012, 0, .015, .04, .07, .104, .15, .185, .21, .235, .255, .267])
_W = np.array([.032, .053, .067, .081, .089, .097, .1015, .100, .094, .079, .055, .010])
_F = np.array([.070, .088, .097, .099, .102, .103, .102, .104, .099, .084, .058, .010])
_B = np.array([-.01, -.02, -.035, -.062, -.095, -.118, -.132, -.131, -.122, -.102, -.070, -.012])

def _i(t, y):
    # smooth interpolation of the tables
    m = np.gradient(t, _Y); y = np.clip(y, _Y[0], _Y[-1]); k = np.clip(np.searchsorted(_Y, y) - 1, 0, len(_Y) - 2); h = _Y[k + 1] - _Y[k]; s = (y - _Y[k]) / h
    return (2*s**3-3*s**2+1)*t[k] + (s**3-2*s**2+s)*h*m[k] + (-2*s**3+3*s**2)*t[k+1] + (s**3-s**2)*h*m[k+1]

def skull(a, y):
    """a = angle from the front (+ toward his left), y = height above the chin. Plain head without features."""
    a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float)); w, f, b = _i(_W, y), _i(_F, y), _i(_B, y); c, s = np.cos(a), np.sin(a)
    x = w * np.sign(s) * np.abs(s) ** .93; z = np.where(c > 0, f * np.abs(c) ** .82, -b * -np.abs(c) ** .95)
    yy = y + (1 - smooth(.0, .085, y)) * .040 * smooth(-.2, 1.0, -np.cos(a)) + (1 - smooth(-.01, .06, y)) * .016 * smooth(.35, 1.4, np.abs(a))
    return np.stack([x, yy + CHIN, z], -1)

def _g(x, y, cx, cy, sx, sy): return np.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)

def relief(x, y):
    """Forward push that sculpts the face; x sideways, y above the chin."""
    s = np.abs(x); d = np.zeros_like(x)
    # nose: bridge, tip, wings, shadow under it
    br = smooth(.098, .118, y) * (1 - smooth(.140, .178, y)); d += br * (.0135 - .0075 * smooth(.108, .16, y)) * np.exp(-(x / (.0095 + .006 * (1 - smooth(.105, .13, y)))) ** 2)
    d += .0095 * _g(x, y, 0, .1160, .0125, .0125) + .0060 * _g(s, y, .0135, .1105, .0065, .0070) - .0012 * _g(x, y, 0, .0985, .016, .004)
    # eye sockets, eyeballs with lids, brow ridge
    d += -.0085 * _g(s, y, .043, .151, .021, .0125) + .0065 * _g(s, y, .046, .1495, .0125, .0085) - .0045 * _g(s, y, .023, .150, .007, .012) + .0035 * _g(s, y, .045, .1725, .026, .0075)
    # lips, corners, groove, chin, cheeks
    d += .0050 * _g(x, y, 0, .0725, .022, .0052) + .0056 * _g(x, y, 0, .0600, .019, .0058) - .0028 * _g(x, y, 0, .0665, .030, .0022) - .0040 * _g(s, y, .043, .068, .008, .010)
    d += -.0025 * _g(x, y, 0, .086, .005, .008) - .0035 * _g(x, y, 0, .044, .022, .0065) + .0060 * _g(x, y, 0, .020, .024, .014) + .0040 * _g(s, y, .058, .108, .022, .020)
    return d

def head(a, y):
    p = skull(a, y); f = smooth(.15, .6, np.cos(a)); q = p.copy(); q[..., 2] += relief(p[..., 0], np.broadcast_to(y, p.shape[:-1])) * f; return q

def morphs(x, y):
    """Facial shape keys: name -> (dx, dy, dz) at face position x, y."""
    s, sg = np.abs(x), np.sign(x); z = np.zeros_like(x); eye = _g(s, y, .046, .149, .024, .013); M = {}
    M['blink'] = (z, -(y - .1455) * .93 * np.exp(-((s - .046) / .024) ** 4 - ((y - .149) / .0125) ** 4), .0012 * eye)
    M['browsUp'] = (z, .0075 * _g(s, y, .046, .176, .030, .015), z); M['browsDown'] = (-sg * .003 * _g(s, y, .026, .173, .016, .012), -.0075 * _g(s, y, .030, .174, .022, .014) + .0025 * _g(s, y, .066, .176, .014, .012), .002 * _g(s, y, .026, .172, .014, .01))
    M['smile'] = (sg * .0055 * _g(s, y, .040, .070, .018, .014), .0075 * _g(s, y, .043, .071, .016, .014) + .0025 * _g(s, y, .055, .100, .022, .018), .003 * _g(s, y, .058, .100, .022, .02))
    low = 1 - smooth(.058, .0665, y); M['jawOpen'] = (z, -.017 * low * np.exp(-(x / .062) ** 4), -.004 * low * np.exp(-(x / .06) ** 2))
    return M

def hairline(a):
    """Lowest hair height above the chin for each angle."""
    d = np.degrees(np.abs(np.arctan2(np.sin(a), np.cos(a)))); return np.interp(d, [0, 14, 35, 50, 62, 70, 77, 83, 100, 110, 125, 145, 180], [.216, .219, .214, .200, .172, .132, .130, .163, .165, .115, .062, .030, .022])
