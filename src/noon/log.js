// Wood at the creek that is not a plant any more. The bough over the choir's pool, on which its conductor sleeps; and the hollow log on the water of the long pool, through which the second wind blows. A tree fell long ago: its bark is there, its wood has gone, moss sits on it, and where it broke open above the sun looks in. Two bunches of roots hang into it from what grows on its back.
import * as THREE from 'three'
import { TAU, add, cross, distance, lerp, scale, seeded, smooth, sub, unit } from '../maths.js'
import { skin } from '../skin.js'
import { Line } from '../line.js'
import { KNOCKS, LOG, PERCH, WINDS } from './bed.js'
import { MOSS } from './stones.js'

const axis = unit(sub(LOG.to, LOG.from)), side = unit(cross(axis, [0, 1, 0])), up = cross(side, axis), long = distance(LOG.from, LOG.to), wave = (a, k) => Math.sin(a * k + 1.7 * Math.sin(a * (k - 1) + k))
/** A place in the log: s cm along it, at the angle a from its top to its right side, r cm from its middle. */
const place = (s, a, r) => add(add(LOG.from, scale(axis, s)), add(scale(up, r * Math.cos(a)), scale(side, r * Math.sin(a))))
/** How much wood there is up to the nearest edge, in cm: that of a hole or that of one of its broken ends. */
function edge(s, a) {
  const torn = 3.2 * wave(a, 3) + 2.0 * wave(a, 7) + 1.2 * wave(a, 13); let least = Math.min(s + 4 + torn, long + 4 - s + 2.6 * wave(a + 2, 3) + 2.2 * wave(a, 8) + 1.1 * wave(a, 14))
  for (const [at, turn, l, w] of LOG.holes) { let d = a - turn; d -= TAU * Math.round(d / TAU); const x = (s - at) / l, y = (d * LOG.radius) / w, q = Math.hypot(x, y), ragged = 0.10 * Math.sin(5 * Math.atan2(y, x) + at) + 0.05 * Math.sin(11 * Math.atan2(y, x)); least = Math.min(least, (q - 1 - ragged) * Math.min(l, w)) }
  return least
}

function build() {
  const at = [], data = [], index = [], rows = 74, round = 60, from = -10, to = long + 10, r = seeded(29)
  for (const inside of [0, 1]) {
    const first = at.length / 3, kept = []
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= round; i++) {
      let s = lerp(from, to, j / rows), a = (i / round) * TAU, e = edge(s, a); const cell = 1.7
      if (e < 0 && e > -1.6 * cell) for (let k = 0; k < 3; k++) { const gs = (edge(s + 0.2, a) - edge(s - 0.2, a)) / 0.4, ga = (edge(s, a + 0.01) - edge(s, a - 0.01)) / (0.02 * LOG.radius), l = gs * gs + ga * ga || 1; s -= (0.9 * e * gs) / l; a -= (0.9 * e * ga) / l / LOG.radius; e = edge(s, a) }
      const thick = smooth(-0.2, 3.4, e) ** 0.5, middle = (LOG.radius + LOG.hollow) / 2, bumps = 0.55 * wave(a, 4) + 0.35 * wave(a + 0.03 * s, 9) + 0.4 * Math.sin(0.11 * s + 2 * a), skinAt = inside ? LOG.hollow + 0.5 * bumps : LOG.radius + bumps + 1.6 * smooth(20, 0, s) * wave(a, 5)
      at.push(...place(s, a, lerp(middle + 0.4 * bumps, skinAt, thick))); data.push(inside, s, a * LOG.radius, Math.min(1, Math.max(0, e) / 14)); kept.push(e > -0.35)
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < round; i++) { const q = j * (round + 1) + i, t = [[q, q + 1, q + round + 1], [q + 1, q + round + 2, q + round + 1]]; for (const [x, y, z] of t) if (kept[x] && kept[y] && kept[z]) index.push(first + x, first + (inside ? z : y), first + (inside ? y : z)) }
  }
  // roots: thin, crooked, hanging from the roof of it
  const root = (foot, tip, thick) => {
    const n = 9, m = 6, first = at.length / 3, d = sub(tip, foot), x = unit(cross(d, axis)), y = unit(cross(d, x)), b = [r() * 6, r() * 6]
    for (let j = 0; j <= n; j++) { const u = j / n, c = add(add(foot, scale(d, u)), add(scale(x, 1.3 * Math.sin(b[0] + 6 * u) * u), scale(y, 1.3 * Math.sin(b[1] + 5 * u) * u))), w = thick * lerp(1, 0.16, u ** 0.8); for (let i = 0; i < m; i++) { const a = (i / m) * TAU; at.push(...add(c, add(scale(x, w * Math.cos(a)), scale(y, w * Math.sin(a))))); data.push(2, 8 * u, a, 1 - u) } }
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const p = first + j * m + i, q = first + j * m + ((i + 1) % m); index.push(p, q, p + m, q, q + m, p + m) }
  }
  const [wind] = [WINDS[1].line], roof = (p) => { const d = sub(p, LOG.from), s = d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2], off = sub(p, add(LOG.from, scale(axis, s))), a = Math.atan2(off[0] * side[0] + off[1] * side[1] + off[2] * side[2], off[0] * up[0] + off[1] * up[1] + off[2] * up[2]); return [s, a] }
  for (const { s, off: [x, y], r: wide } of KNOCKS.filter((k) => k.root)) for (let k = 0; k < 9; k++) { const tip = wind.beside(s + lerp(-0.8, 0.8, r()) * wide, [x + lerp(-0.7, 0.7, r()) * wide, y - lerp(0.35, 1, r()) * wide]), [u, a] = roof(tip); root(place(u + lerp(-2, 2, r()), a * 0.55, LOG.hollow + 1.4), tip, lerp(0.35, 0.95, r())) }
  for (let k = 0; k < 26; k++) { const s = lerp(3, long - 3, r()), a = lerp(-1.2, 1.2, r()); if (edge(s, a) > 3) root(place(s, a, LOG.hollow + 1), place(s + lerp(-2, 2, r()), a * 0.9, LOG.hollow - lerp(1.5, 4.5, r())), lerp(0.12, 0.3, r())) }
  // the bough
  {
    const line = new Line(PERCH.line.map((p) => p.slice(0, 3))), marks = PERCH.line.map((p) => line.near(p.slice(0, 3), 0, 999)), thick = (s) => { let k = 0; while (k < marks.length - 2 && s > marks[k + 1]) k++; return lerp(PERCH.line[k][3], PERCH.line[k + 1][3], smooth(marks[k], marks[k + 1], s)) }, n = 72, m = 22, first = at.length / 3
    for (let j = 0; j <= n; j++) { const s = (j / n) * line.length, f = line.frame(s), end = Math.sqrt(Math.max(0, 1 - Math.max(0, (s - line.length + 5) / 5) ** 2)); for (let i = 0; i <= m; i++) { const a = (i / m) * TAU, q = thick(s) * end * (1 + 0.09 * wave(a + 0.05 * s, 3) + 0.07 * Math.sin(0.24 * s + 1.3) + 0.05 * Math.sin(0.61 * s + 2 * a)); at.push(...add(f.at, add(scale(f.side, q * Math.sin(a)), scale(f.up, q * Math.cos(a))))); data.push(3, s, a * 3, 1) } }
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const p = first + j * (m + 1) + i; index.push(p, p + 1, p + m + 1, p + 1, p + m + 2, p + m + 1) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setAttribute('aData', new THREE.BufferAttribute(new Float32Array(data), 4)); g.setIndex(index); g.computeVertexNormals(); return g
}

const WOOD = {
  // vData: 0 its bark, 1 its inside, 2 a root, 3 the bough; how far along; how far round; how far from an edge
  sheet: /* glsl */ `
${MOSS}
bool LIMB = false;                                            // the living bough has a finer skin than the log: small plates, and lichen on them
float furrows(vec3 q) { return LIMB ? 0.46 * grain(q * vec3(0.42, 0.13, 0.42), 1.0) + 0.32 * grain(q * vec3(1.15, 0.46, 1.15) + 9.0, 1.0) + 0.22 * grain(q * vec3(2.7, 1.5, 2.7) + 3.0, 1.0) : 0.58 * grain(q * vec3(0.52, 0.075, 0.52), 1.0) + 0.42 * grain(q * vec3(1.55, 0.20, 1.55) + 9.0, 1.0); }
float skinOf(vec3 q, float kind, float fine) { float f = furrows(q); return kind < 0.5 ? 1.0 * smoothstep(0.30, 0.66, f) + 0.22 * fine * grain(q * vec3(2.6, 0.5, 2.6), 1.0) : 0.55 * f + 0.10 * fine * grain(q * vec3(4.0, 0.3, 4.0), 1.0); }
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  bool bough = LIMB = vData.x > 2.5; float kind = bough ? 0.0 : vData.x, small = bough ? 3.2 : 1.0, dist = length(cameraPosition - vAt), fine = smoothstep(120.0, 25.0, dist); vec3 g = n, q = (bough ? vec3(vData.z, vData.y, 4.0) : vec3(0.93 * vAt.x - 0.365 * vAt.z, vData.y, vAt.y)) * small; up = n.y;
  float h = skinOf(q, kind, fine) / small, f = furrows(q); vec3 moss = rind(vAt, bough ? 0.50 : kind < 0.5 ? 0.66 : 0.0, fine); float m = kind < 0.5 ? moss.y : 0.0;
  if (dist < 500.0 && kind < 1.5) { vec3 a = vAt + dFdx(vAt), b = vAt + dFdy(vAt); n = normalize(mix(g, bump(vAt, n, mix(h, moss.x, m), mix(skinOf(q + dFdx(q), kind, fine) / small, rind(a, 0.66, fine).x, m), mix(skinOf(q + dFdy(q), kind, fine) / small, rind(b, 0.66, fine).x, m)), 0.8)); }
  vec3 bark = mix(vec3(0.026, 0.017, 0.011), mix(vec3(0.130, 0.088, 0.056), vec3(0.185, 0.160, 0.130), grain(vAt, 0.12)), smoothstep(0.28, 0.66, f)), rot = mix(vec3(0.060, 0.026, 0.010), vec3(0.300, 0.150, 0.058), smoothstep(0.25, 0.75, f + 0.35 * (grain(vAt, 0.10) - 0.5)));
  if (bough) { float a = grain(vAt, 0.35), l = smoothstep(0.34, 0.24, cells(vAt + 0.5 * a, 0.62) + 0.10 * (grain(vAt, 2.6) - 0.5)) * smoothstep(0.40, 0.55, a); bark = mix(mix(vec3(0.050, 0.036, 0.024), mix(vec3(0.150, 0.112, 0.076), vec3(0.205, 0.185, 0.145), a), smoothstep(0.30, 0.56, f)), vec3(0.052, 0.066, 0.022), 0.55 * smoothstep(0.42, 0.70, grain(vAt + 5.0, 0.22))); bark = mix(bark, mix(vec3(0.250, 0.285, 0.200), vec3(0.420, 0.440, 0.330), grain(vAt, 3.0)), 0.75 * l); }
  vec3 c = kind < 0.5 ? mix(bark, cushions(vAt, moss.z), m) : kind < 1.5 ? rot : mix(vec3(0.110, 0.062, 0.030), vec3(0.260, 0.170, 0.090), f); c = mix(mix(vec3(0.285, 0.195, 0.112), vec3(0.130, 0.084, 0.046), f), c, kind > 1.5 ? 1.0 : smoothstep(0.02, 0.20, vData.w));      // where it broke the wood is lighter
  float in_ = kind < 0.5 ? 1.0 : mix(0.85, 0.34, vData.w); SKY *= in_ * mix(0.6, 1.05, smoothstep(0.25, 0.7, f)); SPEC *= mix(0.5, 0.0, m);
  return Sheet(c, kind > 1.5 ? c * 0.5 : vec3(0.120, 0.215, 0.040) * 0.8 * m, kind > 1.5 ? 0.15 : 0.2 * m, mix(0.82, 0.95, m), kind < 0.5 ? 0.25 * (1.0 - m) : 0.12, 0.10, kind < 0.5 ? vec3(0.0) : c * SUN_RGB * SUN_E * 0.020 * (1.0 - vData.w));      // the sun that falls in through the hole lights what is round it
}`,
}

export class Log {
  static async open(base, places, shared) { return new Log(shared) }
  constructor(shared) { const g = build(), put = (o, into) => { o.frustumCulled = false; into.add(o); return o }; this.scene = new THREE.Group(); this.mesh = put(new THREE.Mesh(g, skin(shared, WOOD, { attributes: { aData: true } }, null, { side: THREE.FrontSide })), this.scene); this.casts = new THREE.Scene(); put(new THREE.Mesh(g), this.casts) }
  update() {}
  choose(camera) { this.mesh.visible = camera.position.z < -60 && camera.position.z > LOG.to[2] - 420 }
}
