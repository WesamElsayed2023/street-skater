/* =========================================================
   باركور ياسين — Core utilities & global namespace
   All modules attach themselves to window.PK so the game
   runs by simply opening index.html (no build step / server).
   ========================================================= */
window.PK = window.PK || {};

(function () {
  const U = (PK.U = {});

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.approach = (v, target, step) =>
    v < target ? Math.min(v + step, target) : Math.max(v - step, target);

  /** Deterministic seeded random generator (mulberry32). */
  U.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s |= 0;
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.hash = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  U.hexToRgb = (h) => {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  /** amt > 0 lightens toward white, amt < 0 darkens toward black. */
  U.shade = (hex, amt) => {
    const [r, g, b] = U.hexToRgb(hex);
    const f = amt < 0 ? 0 : 255,
      p = Math.abs(amt);
    return `rgb(${Math.round(r + (f - r) * p)},${Math.round(g + (f - g) * p)},${Math.round(b + (f - b) * p)})`;
  };
  U.rgba = (hex, a) => {
    const [r, g, b] = U.hexToRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  };

  /** Rounded rectangle path. */
  U.rr = (ctx, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  U.overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  /** Circle vs rectangle intersection. */
  U.circleRect = (cx, cy, r, R) => {
    const nx = U.clamp(cx, R.x, R.x + R.w),
      ny = U.clamp(cy, R.y, R.y + R.h);
    const dx = cx - nx,
      dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  };

  U.fmtTime = (s) => {
    s = Math.round(s * 10) / 10;
    const m = Math.floor(s / 60),
      r = s - m * 60;
    return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1);
  };

  U.el = (id) => document.getElementById(id);
  U.h = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };

  /** Make a canvas match its CSS size at device pixel ratio; returns {ctx,w,h}. */
  U.fitCanvas = (cv) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth || cv.width,
      h = cv.clientHeight || cv.height;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  };

  U.stars = (n, max = 3) => '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n));
})();
