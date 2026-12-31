"""Bakes every texture into ../Textures. Needs numpy + Pillow. The faces come from the reference sheet;
all fabrics, hair and leather are procedural."""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from head_shape import skull, CHIN
from geo import smooth
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'Textures')
SKIN = np.array([226, 158, 124.])
sheet = Image.open(os.path.join(HERE, '..', 'Reference', 'character_sheet.png')).convert('RGB')

# landmarks: eyes, nose base, mouth, chin, temples, cheeks, jaw, hairline (his right side is on the left of the picture)
CANON = np.array([(-.046, .150), (.046, .150), (0, .104), (0, .066), (0, .0), (-.1, .135), (.1, .135), (-.088, .066), (.088, .066), (-.057, .017), (.057, .017), (0, .222), (-.07, .207), (.07, .207)])
FACES = {  # crop box, zoom, landmarks in the zoomed crop
 'Neutral': ((0, 80, 360, 560), 3, [(345, 527), (587, 502), (470, 637), (487, 737), (492, 910), (228, 565), (757, 540), (262, 735), (725, 725), (355, 860), (640, 860), (430, 305), (262, 350), (680, 335)]),
 'Happy': ((1205, 45, 1530, 360), 4, [(607, 255), (722, 248), (665, 298), (667, 350), (672, 435), (535, 290), (782, 280), (550, 350), (770, 350), (605, 415), (735, 415), (640, 148), (560, 180), (740, 170)]),
 'Excited': ((1205, 45, 1530, 360), 4, [(1045, 260), (1158, 260), (1110, 315), (1106, 372), (1115, 450), (965, 285), (1212, 275), (985, 365), (1195, 360), (1050, 430), (1170, 430), (1080, 148), (1000, 185), (1180, 170)]),
 'Angry': ((1205, 45, 1530, 360), 4, [(160, 995), (275, 992), (222, 1072), (225, 1110), (225, 1175), (92, 1010), (335, 1005), (118, 1105), (318, 1105), (170, 1158), (280, 1158), (215, 905), (120, 915), (310, 900)]),
 'Surprised': ((1205, 45, 1530, 360), 4, [(627, 917), (742, 915), (697, 972), (700, 1028), (700, 1130), (548, 960), (790, 950), (562, 1040), (775, 1035), (620, 1105), (755, 1105), (660, 808), (575, 845), (760, 825)]),
 'Focused': ((1205, 45, 1530, 360), 4, [(1035, 1000), (1150, 1000), (1095, 1078), (1098, 1116), (1098, 1180), (965, 1015), (1210, 1010), (990, 1110), (1192, 1108), (1045, 1162), (1155, 1162), (1085, 908), (990, 920), (1185, 905)]),
}
def tps(src, dst, q, lam=2e-5):
    """Thin-plate spline src -> dst evaluated at q."""
    U = lambda r2: np.where(r2 > 0, r2 * np.log(np.maximum(r2, 1e-20)), 0); n = len(src); K = U(((src[:, None] - src[None]) ** 2).sum(-1)) + lam * np.eye(n); P = np.c_[np.ones(n), src]
    A = np.zeros((n + 3, n + 3)); A[:n, :n] = K; A[:n, n:] = P; A[n:, :n] = P.T; w = np.linalg.solve(A, np.vstack([dst, np.zeros((3, 2))]))
    out = np.zeros(q.shape); flat = q.reshape(-1, 2); o = out.reshape(-1, 2)
    for i in range(0, len(flat), 60000): c = flat[i:i + 60000]; o[i:i + 60000] = U(((c[:, None] - src[None]) ** 2).sum(-1)) @ w[:n] + np.c_[np.ones(len(c)), c] @ w[n:]
    return o.reshape(q.shape)
def sample(img, xy):
    H, W = img.shape[:2]; x = np.clip(xy[..., 0], 0, W - 1.001); y = np.clip(xy[..., 1], 0, H - 1.001); i, j = x.astype(int), y.astype(int); a, b = (x - i)[..., None], (y - j)[..., None]
    return img[j, i] * (1-a) * (1-b) + img[j, i+1] * a * (1-b) + img[j+1, i] * (1-a) * b + img[j+1, i+1] * a * b

FACE_A, FACE_Y0, FACE_Y1 = np.radians(95), -.012, .267  # the part of the head the face texture covers
def bake_faces(N=768):
    u, v = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N); a = (u - .5) * 2 * FACE_A; y = FACE_Y1 + (FACE_Y0 - FACE_Y1) * v
    p = skull(a, y); q = np.stack([p[..., 0], y], -1)
    r = np.hypot(q[..., 0] / .088, (y - .118) / .128)
    for name, (box, zoom, lm) in FACES.items():
        big = sheet.crop(box); big = big.resize((big.width * zoom, big.height * zoom), Image.LANCZOS); hi = name == 'Neutral'
        big = big.filter(ImageFilter.UnsharpMask(3 if hi else 4, 60 if hi else 45, 1)); im = np.asarray(big, float)
        c = sample(im, tps(CANON, np.array(lm, float), q))
        # one skin tone for every expression: match the cheeks
        ck = (np.abs(np.abs(q[..., 0]) - .05) < .012) & (np.abs(y - .092) < .012); gain = SKIN * np.array([1.03, 1.03, 1.03]) / c[ck].mean(0); c = c * (1 + (gain - 1) * .85)
        # fade to plain skin at the sides, under the jaw and above the hairline
        rr = r if hi else r * (1 + .16 * (1 - smooth(.0, .07, y)))
        m = 1 - smooth(.80, 1.0, rr); top = 1 - smooth(.198, .214, y); m = m * np.maximum(top, 1 - smooth(.0, .06, np.abs(q[..., 0])) * 1) * (1 - smooth(.222, .235, y))
        lum = c.mean(-1); edge = smooth(.70, .92, r); m = m * (1 - edge * (lum < 95) * ~((y > .150) & (y < .196)))  # drop hair / background caught at the rim
        m = np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5)), float) / 255
        # low-frequency skin so the join is invisible
        out = c * m[..., None] + SKIN * (1 - m[..., None])
        Image.fromarray(np.clip(out, 0, 255).astype('uint8')).save(os.path.join(OUT, 'face_%s_basecolor.jpg' % name.lower()), quality=93)

def noise(n, f, seed):
    """Tileable value noise."""
    g = np.random.RandomState(seed).rand(f, f); x = np.arange(n) / n * f; i = x.astype(int); t = x - i; t = t * t * (3 - 2 * t); j = (i + 1) % f
    r = g[i] * (1 - t)[:, None] + g[j] * t[:, None]; return r[:, i] * (1 - t) + r[:, j] * t
def fbm(n, f, seed, o=4): return sum(noise(n, f * 2 ** k, seed + k) * .5 ** k for k in range(o)) / sum(.5 ** k for k in range(o))
def save(name, h, k, base, rough, metal=0.0, ao=None):
    """height -> normal map, plus base colour and occlusion/roughness/metal map."""
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.stack([-dx, dy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(((n * .5 + .5) * 255).astype('uint8')).save(os.path.join(OUT, name + '_normal.jpg'), quality=92, subsampling=0)
    b = np.clip(base, 0, 1); b = np.repeat(b[..., None], 3, -1) if b.ndim == 2 else b; Image.fromarray((b * 255).astype('uint8')).save(os.path.join(OUT, name + '_basecolor.jpg'), quality=90)
    orm = np.stack([np.ones_like(h) if ao is None else ao, np.clip(rough, 0, 1), np.full_like(h, metal)], -1); Image.fromarray((np.clip(orm, 0, 1) * 255).astype('uint8')).save(os.path.join(OUT, name + '_orm.jpg'), quality=88)
def surfaces(n=512):
    x, y = np.meshgrid(np.arange(n) / n, np.arange(n) / n); t = 2 * np.pi
    w = np.abs(np.sin(t * (24 * x + 12 * y))) * .5 + np.abs(np.sin(t * (24 * x - 12 * y))) * .5; f = fbm(n, 6, 3); g = fbm(n, 64, 9, 2)          # soft fleece knit
    save('fleece', w * .35 + g * .5 + f * 1.6, 1.6, .86 + .10 * g + .08 * (f - .5), .82 + .12 * g)
    w = (np.sin(t * 64 * x) * np.sign(np.sin(t * 32 * y)) + np.sin(t * 64 * y) * np.sign(np.sin(t * 32 * x))) * .25; f = fbm(n, 5, 21)                # woven nylon
    save('nylon', w * .55 + f * 2.2, 1.3, .86 + .10 * w + .10 * (f - .5), .60 + .16 * f)
    f, g = fbm(n, 24, 31), fbm(n, 6, 35); save('leather', np.abs(f - .5) * 2.4 + g * .6, 1.5, .92 + .08 * g, .42 + .18 * f)                          # shoes, gloves
    c = x * 14 + .35 * np.sin(t * y * 3) + .2 * np.sin(t * (y * 7 + x * 2)); s = .5 + .5 * np.sin(t * c); q = noise(n, 128, 41); s2 = .5 + .5 * np.sin(t * (c * 3 + .4)); h = s * .7 + s2 * .3; hh = (h * .75 + q * .25)[..., None]  # hair strands
    save('hair', h * 3, 1.4, np.array([.215, .165, .150]) * (.45 + .95 * hh), .50 + .2 * (1 - h))
if __name__ == '__main__': bake_faces(); surfaces(); print({f: os.path.getsize(os.path.join(OUT, f)) // 1024 for f in sorted(os.listdir(OUT))})
