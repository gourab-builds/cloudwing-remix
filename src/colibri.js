// A hummingbird that costs little, for those that come in numbers: a smooth body whose feathers are only drawn on it, and wings that are nothing but a blur. The one of the morning (bird.js) has every feather, and is much too dear to be there three times.
import * as THREE from 'three'
import { add, clamp, cross, dot, lerp, scale, smooth, sub, toward, unit } from './maths.js'
import { RAMP } from './self.js'
import { skin } from './skin.js'

const u = (value) => ({ value })
const BODY = 0, BEAK = 1, EYE = 2, TAIL = 3
const ROUND = 40                                              // so many feathers go round it
/** The body from the root of the beak to the root of the tail: [z, y, half its width, half its height]. It looks along -z, and with its beak and its tail it is about one long. */
const LINE = [
  [-0.293, 0.001, 0.005, 0.005], [-0.290, 0.002, 0.015, 0.014], [-0.280, 0.006, 0.032, 0.031], [-0.262, 0.012, 0.0495, 0.049], [-0.234, 0.016, 0.0625, 0.0625], [-0.200, 0.011, 0.068, 0.070], [-0.160, -0.002, 0.070, 0.077], [-0.112, -0.018, 0.076, 0.086], [-0.050, -0.031, 0.084, 0.094],
  [0.025, -0.036, 0.083, 0.090], [0.100, -0.029, 0.068, 0.072], [0.170, -0.015, 0.045, 0.044], [0.220, -0.006, 0.029, 0.024], [0.258, 0.000, 0.016, 0.009], [0.274, 0.002, 0.004, 0.003],
]
const through = (list, x) => {      // a smooth line through numbers that stand side by side
  const i = Math.min(Math.floor(x), list.length - 2), t = x - i, [a, b, c, d] = [list[i - 1] ?? list[i], list[i], list[i + 1], list[i + 2] ?? list[i + 1]]
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))
}
const feather = (z) => lerp(0.0090, 0.0205, smooth(-0.24, 0.02, z))      // how long one is that far down the body

/**
 * What the kinds differ in. beak: [how long, how far it bends down]; head: how large; tail: [how long, how much longer the outer ones are, white: 0 none, 0.7 the very tips of the outer three, 1 their outer half, 2 all but a dark band]; wings: how long; fan: whether one flies close enough behind it to see the single feathers of its wings and its tail; first: whether it wears its first feathers, with a pale edge to each and a white tuft on both sides of the tail.
 * Colours are wavelengths, as in all feathers that shine: [nm, a second one that mixes in, how much of it, how bright]. body, belly, crown, nape, throat: its middle, rim: its edge. spot: how white the fleck behind its eye is, and cap: how white its crown. skin: what the feathers look like where nothing shines.
 */
export const KINDS = {
  sabrewing: { beak: [0.215, 0.034], head: 1, tail: [0.30, -0.06, 1], wings: 0.50, fan: true, body: [446, 410, 0.35, 0.62], belly: [436, 410, 0.5, 0.95], crown: [440, 410, 0.4, 0.80], nape: [470, 440, 0.4, 0.45], throat: [424, 410, 0.4, 1.25], rim: [440, 420, 0.4, 1.0], spot: 1, cap: 0, skin: [0.020, 0.012, 0.034] },
  snowcap: { beak: [0.150, 0], head: 1.13, tail: [0.20, 0.02, 2], wings: 0.45, fan: true, body: [645, 412, 0.38, 0.40], belly: [636, 408, 0.50, 0.52], crown: [600, 470, 0.5, 0.3], nape: [660, 410, 0.40, 0.42], throat: [645, 405, 0.55, 0.70], rim: [645, 405, 0.5, 0.55], spot: 0, cap: 1, skin: [0.070, 0.011, 0.028] },
  young: { beak: [0.150, 0.003], head: 1.10, tail: [0.20, 0.02, 0.7], wings: 0.45, fan: true, first: true, body: [556, 536, 0.35, 0.66], belly: [560, 540, 0.4, 0.16], crown: [548, 530, 0.35, 0.60], nape: [560, 540, 0.3, 0.46], throat: [560, 540, 0.4, 0.20], rim: [552, 535, 0.4, 0.42], spot: 1, cap: 0, skin: [0.105, 0.100, 0.082] },      // green above and pale grey below, as all of ours are in their first year
  fiery: { beak: [0.180, 0.004], head: 1.03, tail: [0.27, 0.05, 0], wings: 0.47, fan: true, body: [540, 520, 0.3, 0.75], belly: [532, 500, 0.4, 0.85], crown: [466, 450, 0.3, 1.0], nape: [500, 480, 0.3, 0.10], throat: [664, 630, 0.35, 2.0], rim: [596, 575, 0.4, 1.4], spot: 0.8, cap: 0, skin: [0.013, 0.026, 0.012] },
}
const PLACES = ['body', 'belly', 'crown', 'nape', 'throat', 'rim']

/** Body, beak, eyes and tail in one piece. aData: what it is, and for the body how many feathers from the beak and how far round (0 its back, 1 and -1 its belly); for a tail feather how far along, how far across and which one it is. */
function shape({ beak: [long, bend], head, tail: [far, fork] }) {
  const p = [], n = [], d = [], index = [], put = (at, out, data) => { p.push(...at); n.push(...out); d.push(...data); return p.length / 3 - 1 }
  const net = (rows, cols, at, data) => {      // a surface over rows and columns; its normals come from its neighbours
    const first = p.length / 3, P = (i, k) => at(i, k)
    for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) { const e = 1e-3, a = sub(P(Math.min(i + e, rows), k), P(Math.max(i - e, 0), k)), b = sub(P(i, k + e), P(i, k - e)); put(P(i, k), unit(cross(a, b)), data(i, k)) }
    for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const a = first + i * (cols + 1) + k, b = a + cols + 1; index.push(a, b, a + 1, a + 1, b, b + 1) }
  }
  const rows = 40, cols = 28, rings = Array.from({ length: rows + 1 }, (_, i) => through(LINE, ((i / rows) ** 1.12) * (LINE.length - 1)))
  const grown = ([z, y, w, h]) => { const k = lerp(1, head, smooth(-0.11, -0.20, z)); return [-0.17 + (z + 0.17) * (z < -0.17 ? k : 1), y * k, w * k, h * k] }, ring = (i) => { const j = Math.min(Math.floor(i), rows - 1), t = i - j; return grown(rings[j]).map((v, m) => lerp(v, grown(rings[j + 1])[m], t)) }
  const count = [0]; for (let i = 1; i <= rows; i++) { const [a] = ring(i - 1), [b] = ring(i); count.push(count[i - 1] + (b - a) / feather((a + b) / 2)) }
  net(rows, cols, (i, k) => { const [z, y, w, h] = ring(i), a = ((k / cols) * 2 - 1) * Math.PI; return [Math.sin(a) * w, y + Math.cos(a) * h, z] }, (i, k) => [BODY, count[Math.round(i)], (k / cols) * 2 - 1, 0])
  const from = grown(LINE[1])[0]; net(12, 8, (i, k) => { const s = i / 12, a = (k / 8) * 2 * Math.PI, r = 0.0125 * (1 - s) ** 0.8 + 0.0016 * (1 - s ** 6), z = from + 0.012 - (long + 0.012) * s; return [-Math.sin(a) * r, 0.002 - bend * s * s + Math.cos(a) * r * 0.85, z] }, (i, k) => [BEAK, i / 12, Math.cos((k / 8) * 2 * Math.PI), 0])
  const er = 0.0185 * head ** 0.4, at = Array.from({ length: rows + 1 }, (_, i) => ring(i)).reduce((best, q) => (Math.abs(q[0] + 0.17 + 0.080 * head) < Math.abs(best[0] + 0.17 + 0.080 * head) ? q : best)), ez = at[0], ey = at[1] + 0.010 * head, ex = at[2] * Math.sqrt(1 - ((ey - at[1]) / at[3]) ** 2) - 0.45 * er      // the eyes stand out of the head by half
  for (const s of [-1, 1]) net(8, 12, (i, k) => { const a = (i / 8) * Math.PI, b = (k / 12) * 2 * Math.PI * s; return [s * ex + s * Math.cos(a) * er * 0.92, ey + Math.sin(a) * Math.sin(b) * er, ez + Math.sin(a) * Math.cos(b) * er] }, (i) => [EYE, i / 8, 0, s])
  for (let k = 0; k < 10; k++) {
    const own = k - 4.5, side = Math.abs(own) / 4.5, l = far * (1 + fork * (side * side - 0.3) * 4), y = 0.002 - 0.0016 * Math.abs(own)
    net(12, 2, (i, j) => { const s = 1 - (1 - i / 12) ** 1.7, w = 0.0205 * Math.min(1, 0.36 + 1.25 * s) * Math.sqrt(Math.max(0, 1 - Math.max(0, (s - 0.80) / 0.20) ** 2.2)) + 0.0003; return [-(j - 1) * w + own * 0.0022, y - 0.0022 * (j - 1) ** 2, 0.205 + l * s] }, (i, j) => [TAIL, 1 - (1 - i / 12) ** 1.7, j - 1, own])
  }
  const g = new THREE.BufferGeometry(); for (const [name, list, size] of [['position', p, 3], ['normal', n, 3], ['aData', d, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size)); g.setIndex(index); return g
}

/** Both wings as the blur they are: s from one end of the beat to the other, r from the shoulder to the tip; one sheet for the way down and one for the way up, a little apart. */
function blur() {
  const d = [], index = [], S = 30, R = 9
  for (const lift of [0, 1]) for (const side of [-1, 1]) { const first = d.length / 4; for (let i = 0; i <= S; i++) for (let k = 0; k <= R; k++) d.push(lift, (i / S) * 2 - 1, k / R, side); for (let i = 0; i < S; i++) for (let k = 0; k < R; k++) { const a = first + i * (R + 1) + k, b = a + R + 1; index.push(a, a + 1, b, b, a + 1, b + 1) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((d.length / 4) * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array((d.length / 4) * 3), 3)); g.setAttribute('aData', new THREE.Float32BufferAttribute(d, 4)); g.setIndex(index); return g
}

// uPose: how far its body hangs down behind the neck, and how the head turns on it: to the side, up, and tilted. All of it in one skin that bends.
const BEND = /* glsl */ `uniform vec4 uPose; uniform vec2 uSpread;
mat3 roll(vec3 a, float t) { float c = cos(t), s = sin(t); vec3 k = (1.0 - c) * a; return mat3(k.x * a + vec3(c, s * a.z, -s * a.y), k.y * a + vec3(-s * a.z, c, s * a.x), k.z * a + vec3(s * a.y, -s * a.x, c)); }
void hang(inout vec3 p, inout vec3 n, float z) { float w = smoothstep(-0.235, 0.045, z); mat3 m = roll(vec3(1.0, 0.0, 0.0), uPose.x * w); vec3 c = vec3(0.0, 0.026, -0.150); p = c + m * (p - c); n = m * n; }`
const COAT = {
  vertexHead: BEND,
  vertex: /* glsl */ `
  vHere = position.xyz; int what = int(aData.x + 0.5);
  if (what == ${TAIL}) { mat3 m = roll(vec3(1.0, 0.0, 0.0), uSpread.y) * roll(vec3(0.0, 1.0, 0.0), aData.w * uSpread.x); vec3 c = vec3(0.0, 0.0, 0.205); p = c + m * (p - c); n = m * n; }
  float head = smoothstep(-0.125, -0.185, position.z); if (head > 0.0) { mat3 m = roll(vec3(0.0, 1.0, 0.0), uPose.y * head) * roll(vec3(1.0, 0.0, 0.0), uPose.z * head) * roll(vec3(0.0, 0.0, 1.0), uPose.w * head); vec3 c = vec3(0.0, -0.006, -0.165); p = c + m * (p - c); n = m * n; }
  hang(p, n, position.z); at = modelMatrix * vec4(p, 1.0);`,
  sheet: /* glsl */ `
uniform vec3 uRamp[24], uSkin; uniform vec4 uPlaces[6]; uniform vec4 uMarks; uniform float uBlink;      // uMarks: white behind the eye, on the crown, of the tail, how large its head is
vec3 wave(float nm, float c) { c = mix(1.0, c, 0.6); float p = sat((nm * sqrt(1.0 - (1.0 - c * c) / 2.72) - 390.0) / 300.0) * 23.0; int i = min(int(p), 22); return mix(uRamp[i], uRamp[i + 1], p - float(i)); }      // at a slant a feather shines in a shorter wave
vec3 shines(vec4 k, float c) { return mix(wave(k.x, c), wave(k.y, c), k.z) * k.w; }
float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  int what = int(vData.x + 0.5); vec3 p = vHere;
  if (what == ${EYE}) { vec3 r = reflect(-v, n); float lid = smoothstep(-0.02, 0.02, uBlink * 1.1 - vData.y); return Sheet(mix(vec3(0.006, 0.004, 0.003), uSkin * 2.0, lid), vec3(0.0), 0.0, 0.3, 1.0 - 0.8 * lid, 0.03, (1.0 - lid) * vec3(0.9, 0.95, 1.0) * SKY * 0.5 * smoothstep(0.93, 0.98, dot(r, normalize(vec3(-0.3, 0.85, 0.35))))); }
  if (what == ${BEAK}) { float g = grain(p * vec3(1.0, 1.0, 0.12), 900.0); return Sheet(vec3(0.012, 0.010, 0.010) * (0.7 + 0.7 * g), vec3(0.0), 0.0, 0.34, 0.25, 0.12, vec3(0.0)); }
  float c0 = max(dot(n, v), 0.0);
  if (what == ${TAIL}) {      // blades with a dark shaft, and what is white in them
    float s = vData.y, x = abs(vData.z), k = abs(vData.w), rib = smoothstep(0.10, 0.03, x), barb = 0.5 + 0.5 * sin((s * 34.0 + x * 5.0) * 6.283), px = fwidth(s * 34.0); barb = mix(barb, 0.5, smoothstep(0.25, 0.6, px));
    float white = uMarks.z > 1.5 ? 1.0 - smoothstep(0.62, 0.68, s) * smoothstep(0.93, 0.88, s) : uMarks.z > 0.5 ? smoothstep(0.0, 0.08, s + 0.10 * x - (uMarks.z > 0.9 ? 0.52 : 0.76)) * step(2.0, k) : 0.0; if (uMarks.z > 1.5 && k < 1.0) white *= 0.25;
    vec3 shine = shines(uPlaces[1], c0) * (under ? 0.10 : 0.35); METAL = shine * (1.0 - white) * (1.0 - rib); PLATES = 0.45; vec3 f = mix(vec3(0.016, 0.015, 0.022) + 0.05 * shine, vec3(0.80, 0.78, 0.74), white) * (0.78 + 0.35 * barb) * (1.0 - 0.6 * rib);
#ifdef FAN
    float gap = 1.0 - 0.72 * smoothstep(0.66, 0.94, x) * smoothstep(0.04, 0.30, s); f *= gap; METAL *= gap;      // between two blades it is dark
#endif
    return Sheet(f, mix(vec3(0.05, 0.035, 0.03), vec3(0.85, 0.80, 0.70), white), mix(0.12, 0.40, white), 0.5, 0.0, 0.2, vec3(0.0));
  }
  // feathers like tiles on a roof: the tips of one row lie over the roots of the next. Where they are finer than the picture they melt into one.
  vec2 q = vec2(vData.y, vData.z * ${ROUND / 2}.0); float fine = smoothstep(0.95, 0.35, max(fwidth(q.x), min(fwidth(q.y), 1.0))), i = floor(q.x), f = q.x - i, odd = mod(i, 2.0), a = q.y + 0.5 * (1.0 - odd), b = q.y + 0.5 * odd, xa = fract(a) - 0.5, reach = 0.66 * sqrt(max(1.0 - 3.9 * xa * xa, 0.0));
  bool over = f < reach; vec2 id = over ? vec2(i - 1.0, floor(a)) : vec2(i, floor(b)); float x = over ? xa : fract(b) - 0.5, own = chance(id), rim = over ? smoothstep(0.20, 0.0, reach - f) : 0.0, shade = over ? 1.0 : mix(0.42, 1.0, smoothstep(0.0, 0.34, f - reach)), l = over ? 1.0 + f : f;
  vec3 X = dFdx(vAt), Y = dFdy(vAt); vec2 qx = dFdx(q), qy = dFdy(q); vec3 along = X * qy.y - Y * qx.y, side = Y * qx.x - X * qy.x; along *= sign(dot(along, vec3(1.0)) == 0.0 ? 1.0 : 1.0) / max(length(along), 1e-6); side /= max(length(side), 1e-6);
  float barb = grain(vec3(x * 9.0, l * 2.4 + own * 13.0, own * 7.0), 1.0) - 0.5; vec3 m = normalize(n + fine * (side * (x * 0.62 + 0.30 * barb + 0.34 * (own - 0.5)) + along * (0.20 * (l - 0.9) + 0.28 * (chance(id + 7.1) - 0.5)))); if (dot(m, v) < 0.03) m = normalize(m + v * (0.03 - dot(m, v)));
  // where on the bird this is
  float size = uMarks.w, z = p.z, low = abs(vData.z), headz = (z + 0.17) / size - 0.17, crown = smoothstep(0.50, 0.40, low + 0.9 * max(headz + 0.225, 0.0)) * smoothstep(-0.150, -0.172, headz), throat = smoothstep(0.50, 0.62, low + 0.30 * smoothstep(-0.18, -0.30, headz)) * smoothstep(-0.070, -0.115, z), middle = smoothstep(0.66, 0.86, low) * smoothstep(-0.085, -0.150, z), belly = smoothstep(0.46, 0.66, low + 0.07 * (own - 0.5)), nape = smoothstep(0.55, 0.42, low) * smoothstep(-0.180, -0.165, headz) * smoothstep(-0.095, -0.130, z);
  float c = max(dot(m, v), 0.0), wide = mix(c, sqrt(c), 0.4); vec3 s = mix(shines(uPlaces[0], wide), shines(uPlaces[1], wide), belly); s = mix(s, shines(uPlaces[3], wide), nape); s = mix(s, shines(uPlaces[2], wide), crown * (1.0 - uMarks.y)); vec3 gorget = mix(shines(uPlaces[5], wide), shines(uPlaces[4], wide), middle); s = mix(s, gorget, throat);
  float gem = max(throat, 0.75 * crown), tone = mix(1.0, (0.72 + 0.56 * own) * shade * (1.0 - 0.42 * rim) * (0.90 + 0.5 * barb), fine) * mix(0.86, 1.0, fine), face = smoothstep(0.10, 0.85, c); s *= tone;
  float vent = smoothstep(0.16, 0.22, z) * belly, white = max(uMarks.y * crown, uMarks.x * smoothstep(0.011, 0.007, length(vec2((headz + 0.217) * 0.8, p.y / size - 0.033))) * step(0.02, abs(p.x)));
#ifdef FIRST
  float tuft = smoothstep(0.115, 0.150, z + 0.012 * own) * smoothstep(0.232, 0.205, z) * smoothstep(0.27, 0.35, low + 0.05 * own) * smoothstep(0.72, 0.60, low), pale = mix(0.24, over ? smoothstep(0.30, 0.12, reach - f) : 0.0, fine) * (1.0 - 0.7 * belly); white = max(white, tuft);
#endif
  vec3 skin_ = uSkin * tone * mix(1.0, 1.6, belly); METAL = s * mix(0.34, 0.75, gem) * face * (1.0 - white) * (1.0 - 0.7 * vent); FIRE = s * mix(0.10, 0.55, gem) * face * face * (1.0 - white); PLATES = mix(0.50, 0.34, gem); SPEC *= 0.35; n = m;
  vec3 front = mix(skin_ + s * 0.13 * (0.35 + 0.65 * face), vec3(0.80, 0.79, 0.76) * mix(1.0, 0.72 + 0.36 * own, fine) * mix(1.0, shade, 0.5 * fine), white); front = mix(front, vec3(0.42, 0.40, 0.38) * tone, 0.55 * vent);
#ifdef FIRST
  pale *= 1.0 - white; front = mix(front, vec3(0.46, 0.31, 0.17), 0.60 * pale); METAL *= 1.0 - 0.6 * pale; FIRE *= 1.0 - 0.6 * pale;
#endif
  return Sheet(front, front * vec3(1.0, 0.8, 0.5), 0.06, 0.62, 0.0, 0.3, s * (0.070 + 0.050 * gem) * mix(0.5, 1.0, face) * SUN_RGB);      // a little of its colour is there in any light, or nobody would know it again
}`,
}

// Where a wing is seen for longer it is denser: at both ends of the beat, and near the shoulder. What moves in it are the ends of single feathers.
const WINGS = {
  vertexHead: `${BEND} uniform float uLong; out vec3 vWing; const float PI = 3.14159265;`,
  vertex: /* glsl */ `
  float s = aData.y, r = aData.z, side = aData.w, a = 1.16 * s + 0.10 - 0.16 * r * r * s, up = (aData.x - 0.5) * 2.0; vec3 d = normalize(vec3(0.0, 0.86, 0.50)), e = normalize(vec3(side * cos(a), 0.0, 0.0) + d * sin(a) + vec3(0.0, -0.05, 0.10)); n = normalize(cross(vec3(1.0, 0.0, 0.0), d)) * -1.0; p = vec3(side * 0.050, 0.016, -0.075) + e * r * uLong + n * (up * 0.034 * sin(PI * 0.5 * (s + 1.0)) * smoothstep(0.0, 0.5, r) + 0.05 * s * s * r); n = normalize(n - 0.16 * up * s * d);
  hang(p, n, -0.02); vWing = vec3(s, r, side); vHere = p; at = modelMatrix * vec4(p, 1.0);`,
  fragment: /* glsl */ `in vec3 vWing; uniform float uBeat, uLong;
void main() {
  vec3 v = normalize(cameraPosition - vAt), n = normalize(vNormal); if (dot(n, v) < 0.0) n = -n; float s = vWing.x, r = vWing.y;
  float chord = 0.022 + 0.098 * smoothstep(0.02, 0.38, r) * (1.0 - pow(r, 5.0)), cover = 1.35 * chord / (max(r * uLong, 0.02) * 1.16 * PI * sqrt(max(1.0 - 0.92 * s * s, 0.08))), rows = grain(vec3(r * 26.0, s * 1.1 + uBeat * 0.13, 0.5), 1.0), a = min(cover * (0.62 + 0.76 * rows) * (0.90 + 0.22 * sin(uBeat + 2.6 * s)), 0.90); a = 1.0 - pow(1.0 - a, 1.0 / max(abs(dot(n, v)), 0.30));
  float dark = 1.0;
#ifdef FAN
  // the single feathers stand in it like the ribs of a fan: close together and dark at the shoulder, and each ends where it likes
  float q = (s + 0.16 * r * r) * 27.0, rib = 0.62 * grain(vec3(q + uBeat * 0.11, r * 1.3, 0.5), 1.0) + 0.38 * grain(vec3(q * 2.3 - uBeat * 0.17, r * 2.0, 7.5), 1.0), out_ = smoothstep(0.10, 0.50, r); rib = smoothstep(0.34, 0.64, rib);
  a = min(cover * (1.55 + 1.1 * r) * mix(1.0, 0.16 + 1.5 * rib, out_), 0.93); a = 1.0 - pow(1.0 - a, 1.0 / max(abs(dot(n, v)), 0.42)); r += 0.17 * (0.5 - grain(vec3(q * 0.8 + uBeat * 0.11, 2.5, 3.5), 1.0)) * out_; dark = mix(0.34, 1.0, smoothstep(0.06, 0.62, r)) * mix(1.0, 1.25 - 0.55 * rib, out_);
#endif
  a *= smoothstep(1.0, 0.90, r) * smoothstep(1.0, 0.94, abs(s)); if (a < 0.004) discard;
  vec3 c = dark * tissue(vec3(0.060, 0.050, 0.048), vec3(0.30, 0.19, 0.115), 0.42, 0.5, 0.0, 0.3, uKeep, vAt, n, v, gl_FragCoord.xy); c /= max(1.0, max(c.r, max(c.g, c.b)) / 0.42); colour = vec4(c * a, a);      // in the full sun it is a veil of light, not a sheet of paper
}`,
}
const CLEAR = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }

/** One of them. solid and clear: its body, and its wings, which one can see through. long: how many cm it is long. */
export class Colibri {
  constructor(shared, kind, long = 10) {
    const k = KINDS[kind], fan = k.fan ? { FAN: '' } : {}, first = k.first ? { FIRST: '' } : {}, own = (this.own = { uPose: u(new THREE.Vector4()), uSpread: u(new THREE.Vector2(0.09, 0)), uBlink: u(0), uBeat: u(0) })
    const coat = { ...own, uRamp: u(RAMP.map((c) => new THREE.Vector3(...c))), uSkin: u(new THREE.Vector3(...k.skin)), uPlaces: u(PLACES.map((n) => new THREE.Vector4(...k[n]))), uMarks: u(new THREE.Vector4(k.spot, k.cap, k.tail[2], k.head)) }
    this.solid = new THREE.Mesh(shape(k), skin(shared, COAT, { attributes: { aData: true } }, null, { keep: [0.34, 0.34, 0.34], uniforms: coat, defines: { PLUMAGE: '', ...fan, ...first } })); this.clear = new THREE.Mesh(blur(), skin(shared, WINGS, { attributes: { aData: true } }, null, { keep: [0.4, 0.4, 0.4], uniforms: { ...own, uLong: u(k.wings) }, defines: fan, ...CLEAR }))
    this.long = long; this.matrix = new THREE.Matrix4(); for (const m of [this.solid, this.clear]) { m.frustumCulled = false; m.matrixAutoUpdate = false }
    this.x = new THREE.Vector3(); this.y = new THREE.Vector3(); this.z = new THREE.Vector3()
  }
  /** at: where its neck is; ahead and up: how it lies in the air. */
  lies(at, ahead, up) { const { x, y, z, long, matrix: m } = this; z.fromArray(ahead).negate().normalize(); x.fromArray(up).cross(z).normalize(); y.crossVectors(z, x); m.makeBasis(x, y, z).scale(new THREE.Vector3(long, long, long)).setPosition(...at); for (const o of [this.solid, this.clear]) { o.matrix.copy(m); o.matrixWorldNeedsUpdate = true } }
  /** hangs: how far its body hangs down behind its neck, as an angle; looks: how its head turns: to the side, up, tilted; spread: how open its tail is; dips: how far down it holds it; beat: where its wings are, for what flickers in their blur. */
  poses({ hangs = 0, looks = [0, 0, 0], spread = 0.09, dips = 0, blink = 0, beat = 0 }) { const { uPose, uSpread, uBlink, uBeat } = this.own; uPose.value.set(hangs, ...looks); uSpread.value.set(spread, dips); uBlink.value = blink; uBeat.value = beat }
}

/** How one of them carries itself: it leans into its turns, hangs upright while it hovers and brakes with its tail, turns its head to whatever it looks at, and blinks. own: 0 to 1, so that no two do it in time; trails: how far its body hangs down while it flies fast. */
export class Poise {
  constructor(own, wink = 3, trails = 0.10) { Object.assign(this, { own, wink, trails, at: null, v: [0, 0, 0], pull: [0, 0, 0], fast: 0, ahead: [0, 0, -1], up: [0, 1, 0], hangs: 0.7, turn: [0, 0, 0], spread: 0.1, dips: 0, beat: 6 * own, age: 0, shut: 0 }) }
  /** It is here now, dt seconds later. */
  moves(at, dt) {
    const first = (this.first = !this.at), was = this.v, v = first ? [0, 0, 0] : scale(sub(at, this.at), 1 / dt), k = first ? 1 : toward(12, dt); this.at = at; this.age += dt; this.v = was.map((q, i) => q + (v[i] - q) * k); this.fast = Math.hypot(...this.v)
    this.pull = this.pull.map((q, i) => q + ((dt ? (this.v[i] - was[i]) / dt : 0) - q) * toward(6, dt))
  }
  /** Which way up it would be in the air by the way it is pulled. */
  get upright() { return unit(add([0, 1, 0], scale(this.pull, 0.0021))) }
  /** to: where its beak points; up: where its back is; quick: how fast it turns there; hovers: whether it hangs when it is slow. */
  lies(to, up, dt, quick = 7, hovers = true) {
    const soft = this.first ? 1 : toward(quick, dt), near = (list, want) => unit(list.map((q, i) => q + (want[i] - q) * soft)); this.ahead = near(this.ahead, to); this.up = near(this.up, up)
    const hover = (this.hover = hovers ? smooth(130, 30, this.fast) : 0), slows = clamp(-dot(this.pull, this.ahead) / 500), ease = this.first ? 1 : toward(6, dt); this.hangs += (lerp(this.trails, 0.78, hover) + 0.35 * slows - this.hangs) * ease; this.spread += (lerp(0.060, 0.105, hover) + 0.06 * slows - this.spread) * ease; this.dips += (0.10 * Math.sin(this.age * 1.7 + 9 * this.own) * hover - 0.35 * slows - this.dips) * ease
  }
  /** It turns its head to a place. glance: how much of the way, 0 to 1; sky: how much it looks up instead. next(): how many seconds it is until it blinks again. */
  looks(place, glance, dt, next, sky = 0) {
    const us = unit(sub(place, this.at)), x = unit(cross(this.ahead, this.up)), y = cross(x, this.ahead), l = [dot(us, x), dot(us, y), dot(us, this.ahead)], much = glance.call ? glance(l) : glance
    const want = [clamp(Math.atan2(-l[0], l[2]), -1.25, 1.25) * much, clamp(Math.asin(clamp(l[1], -1, 1)), -0.5, 0.6) * much + 0.30 * sky * (1 - much), 0.16 * Math.sin(this.age * 0.7 + 5 * this.own) * this.hover * (0.4 + 0.6 * much)]; this.turn = this.turn.map((q, i) => q + (want[i] - q) * (this.first ? 1 : toward(9, dt)))
    this.wink -= dt; if (this.wink < 0) this.wink = next(); this.shut = smooth(0.16, 0.08, Math.abs(this.wink - 0.16)); this.beat += dt * (40 + 20 * this.own)
  }
  /** look: the bird that is drawn like that. */
  shows(look) { look.lies(this.at, this.ahead, this.up); look.poses({ hangs: this.hangs, looks: this.turn, spread: this.spread, dips: this.dips, blink: this.shut, beat: this.beat }) }
}
