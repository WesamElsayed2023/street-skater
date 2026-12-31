// Checks the exported character without any library:  node validate_glb.js [file.glb]
// Container, accessors, indices, textures, rig, skin weights, then moves every vertex through every clip and measures it.
const fs = require('fs'), path = require('path'), file = process.argv[2] || path.join(__dirname, '..', 'Exports', 'character.glb');
const b = fs.readFileSync(file), bad = [], ok = (c, m) => { if (!c) bad.push(m); }, info = [];
ok(b.readUInt32LE(0) === 0x46546C67 && b.readUInt32LE(4) === 2, 'not a glTF 2 binary'); ok(b.readUInt32LE(8) === b.length, 'length field is wrong');
const jl = b.readUInt32LE(12), g = JSON.parse(b.slice(20, 20 + jl)), bin = b.slice(28 + jl); ok(bin.length === g.buffers[0].byteLength, 'buffer length');
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, A = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array };
const read = (view, off, type, n) => { const o = bin.byteOffset + g.bufferViews[view].byteOffset + (off || 0), C = A[type]; return new C(bin.buffer.slice(o, o + n * C.BYTES_PER_ELEMENT)); };
const acc = g.accessors.map((a, i) => {
  if (a.sparse || a.bufferView == null) { const k = N[a.type], d = a.bufferView == null ? new A[a.componentType](a.count * k) : read(a.bufferView, a.byteOffset, a.componentType, a.count * k), s = a.sparse; if (s) { const ix = read(s.indices.bufferView, s.indices.byteOffset, s.indices.componentType, s.count), v = read(s.values.bufferView, s.values.byteOffset, a.componentType, s.count * k); ix.forEach((q, j) => { ok(q < a.count, 'sparse index in accessor ' + i); for (let c = 0; c < k; c++) d[q * k + c] = v[j * k + c]; }); } return d; }
  const v = g.bufferViews[a.bufferView], n = a.count * N[a.type], C = A[a.componentType]; ok(n * C.BYTES_PER_ELEMENT <= v.byteLength, 'accessor ' + i + ' overruns'); ok(v.byteOffset % 4 === 0, 'alignment'); const d = new C(bin.buffer.slice(bin.byteOffset + v.byteOffset, bin.byteOffset + v.byteOffset + n * C.BYTES_PER_ELEMENT)); for (const x of d) if (!Number.isFinite(x)) { bad.push('accessor ' + i + ' has NaN'); break; } return d; });
for (const im of g.images) { const v = g.bufferViews[im.bufferView], h = bin.slice(v.byteOffset, v.byteOffset + 4); ok(h[0] === 0xff && h[1] === 0xd8 || h.toString('latin1', 1, 4) === 'PNG', 'image ' + im.name); }
for (const m of g.materials) for (const t of [m.normalTexture, m.pbrMetallicRoughness.baseColorTexture, m.pbrMetallicRoughness.metallicRoughnessTexture]) if (t) ok(g.textures[t.index], 'missing texture in ' + m.name);
const sk = g.skins[0], J = sk.joints, ibm = acc[sk.inverseBindMatrices], parent = {}; g.nodes.forEach((n, i) => (n.children || []).forEach((c) => (parent[c] = i)));
const names = J.map((j) => g.nodes[j].name), need = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', ...['Left', 'Right'].flatMap((s) => ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'Toe'].map((x) => s + x))]; need.forEach((n) => ok(names.includes(n), 'joint ' + n + ' missing'));
let tris = 0, verts = 0; const meshes = [];
for (const n of g.nodes) if (n.mesh != null) {
  const M = g.meshes[n.mesh], seen = {}; let t = 0;
  for (const p of M.primitives) {
    const at = p.attributes, key = at.POSITION, ix = acc[p.indices]; t += ix.length / 3;
    if (!seen[key]) {
      const P = acc[at.POSITION], jn = acc[at.JOINTS_0], nr = acc[at.NORMAL], uv = acc[at.TEXCOORD_0], c = P.length / 3, w = Float32Array.from(acc[at.WEIGHTS_0], g.accessors[at.WEIGHTS_0].normalized ? (x) => x / 255 : (x) => x); verts += c; ok(uv.length / 2 === c, n.name + ' uv');
      for (let i = 0; i < c; i++) { if (Math.abs(w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3] - 1) > .002) { bad.push(n.name + ' weights do not add up to 1'); break; } if (Math.abs(Math.hypot(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]) - 1) > .01) { bad.push(n.name + ' normal not unit length'); break; } if (Math.max(...jn.slice(i * 4, i * 4 + 4)) >= J.length) { bad.push(n.name + ' joint out of range'); break; } }
      meshes.push((seen[key] = { name: n.name, P, jn, w, c, ix: [] }));
    }
    seen[key].ix.push(ix); for (const i of ix) if (i >= seen[key].c) { bad.push(n.name + ' index out of range'); break; }
  }
  tris += t; info.push(n.name.padEnd(12) + String(t).padStart(6) + ' tris  ' + (n.extras || {}).group);
}
const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const trs = (t, [x, y, z, w], s) => [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1];
// value of one channel at a time: every channel may have its own keys
const key = (v, t, m) => { const T = v.at; let i = 0; while (i < T.length - 1 && T[i + 1] <= t) i++; const a = Array.from(v.subarray(i * m, i * m + m)); if (v.step || i >= T.length - 1 || t <= T[i]) return a; const b = v.subarray((i + 1) * m, (i + 2) * m), k = (t - T[i]) / (T[i + 1] - T[i]), s = m === 4 && a.reduce((x, y, c) => x + y * b[c], 0) < 0 ? -1 : 1, o = a.map((x, c) => x + (b[c] * s - x) * k), l = m === 4 ? Math.hypot(...o) : 1; return o.map((x) => x / l); };
const clips = g.animations || []; for (const n of ['Idle', 'Walk', 'Run', 'Jump', 'Double Jump', 'Landing', 'Sliding', 'Climbing', 'Vaulting', 'Skateboarding', 'Skateboard Trick', 'Falling', 'Getting Up', 'Victory']) ok(clips.some((c) => c.name === n), 'clip ' + n + ' missing');
for (const a of clips) {
  const end = Math.max(...a.samplers.map((s) => acc[s.input][acc[s.input].length - 1])), tr = {}; for (const c of a.channels) { const s = a.samplers[c.sampler]; (tr[c.target.node] = tr[c.target.node] || {})[c.target.path] = Object.assign(acc[s.output], { at: acc[s.input], step: s.interpolation === 'STEP' }); ok(acc[s.output].length % acc[s.input].length === 0, a.name + ' key count'); }
  let top = -9, low = 9, wide = 0, stretch = 0, jump = 0;
  for (let j = 0; j < 6; j++) {
    const time = j / 5 * end, W = {}, node = (i) => { if (W[i]) return W[i]; const n = g.nodes[i], q = tr[i] || {}, at = (k, m, d) => q[k] ? key(q[k], time, m) : n[k] || d; const L = trs(at('translation', 3, [0, 0, 0]), at('rotation', 4, [0, 0, 0, 1]), at('scale', 3, [1, 1, 1])); return (W[i] = parent[i] != null ? mul(node(parent[i]), L) : L); };
    const S = J.map((n, i) => mul(node(n), ibm.slice(i * 16, i * 16 + 16)));
    for (const m of meshes) {
      const Q = new Float64Array(m.c * 3); for (let i = 0; i < m.c; i++) for (let k = 0; k < 4; k++) { const w = m.w[i * 4 + k]; if (!w) continue; const s = S[m.jn[i * 4 + k]]; for (let r = 0; r < 3; r++) Q[i * 3 + r] += w * (s[r] * m.P[i * 3] + s[4 + r] * m.P[i * 3 + 1] + s[8 + r] * m.P[i * 3 + 2] + s[12 + r]); }
      if (m.name !== 'Skateboard') for (let i = 0; i < m.c; i++) { const y = Q[i * 3 + 1]; if (y > top) top = y; if (y < low) low = y; const d = Math.hypot(Q[i * 3], Q[i * 3 + 2]); if (d > wide) wide = d; }
      for (const ix of m.ix) for (let i = 0; i < ix.length; i += 3) { const p = ix[i], q = ix[i + 1], e = (V) => Math.hypot(V[p * 3] - V[q * 3], V[p * 3 + 1] - V[q * 3 + 1], V[p * 3 + 2] - V[q * 3 + 2]), d = e(Q) - e(m.P); if (d > stretch) stretch = d; }
    }
  }
  for (const k in tr) if (tr[k].rotation) { const r = tr[k].rotation; for (let i = 4; i < r.length; i += 4) { let d = 0, u = 0; for (let c = 0; c < 4; c++) { d += r[i + c] * r[i - 4 + c]; u += r[i + c] ** 2; } if (Math.abs(u - 1) > .001) { bad.push(a.name + ' quaternion'); break; } if (g.nodes[k].name !== 'Board') jump = Math.max(jump, 2 * Math.acos(Math.min(1, Math.abs(d))) * 180 / Math.PI / Math.max(1, (r.at[i / 4] - r.at[i / 4 - 1]) * 30)); } }
  ok(stretch < .16, a.name + ' tears the mesh (' + stretch.toFixed(3) + ' m)'); ok(top < 2.1 && low > -.35 && wide < 1.4, a.name + ' leaves its space'); ok(jump < 60, a.name + ' pops ' + jump.toFixed(0) + ' degrees in a frame');
  info.push(a.name.padEnd(17) + end.toFixed(2) + ' s  height ' + low.toFixed(2) + '..' + top.toFixed(2) + ' m  largest edge stretch ' + (stretch * 100).toFixed(1) + ' cm  fastest joint ' + jump.toFixed(0) + ' deg/frame');
}
info.push(`${tris} triangles, ${verts} vertices, ${J.length} joints, ${g.materials.length} materials, ${g.images.length} textures, ${clips.length} clips, ${(b.length / 1e6).toFixed(2)} MB`);
console.log(info.join('\n')); console.log(bad.length ? 'PROBLEMS:\n- ' + bad.join('\n- ') : 'VALID: no problems found'); process.exit(bad.length ? 1 : 0);
