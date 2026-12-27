// A firefly as one sees it from closer than an arm's length: a small dark beetle with a pale shield over its head, soft wing cases with pale seams, and the light in the last rings of its belly.
// Its own frame, in cm: x to its right, y to its head, z up through its back; the light sits at y -0.4.
import * as THREE from 'three'
import { smooth } from '../maths.js'
import { EXACT, light, turnBy } from '../glsl.js'
import { skin } from '../skin.js'

const DARK = [0.030, 0.020, 0.013], PALE = [0.46, 0.33, 0.12], ROSE = [0.40, 0.13, 0.06], LAMP = [0.62, 0.60, 0.36], EYE = [0.006, 0.005, 0.005]
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t)

function build() {
  const at = [], normal = [], front = [], through = [], data = [], index = []
  // a sheet of w by h cells: f(u, v) gives [x, y, z], how(u, v, p) its colour, its share of light that comes through, and how much of it is lamp
  const sheet = (w, h, f, how, side = 0, out = null) => {
    const first = at.length / 3, e = 1e-3
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
      const u = i / w, v = j / h, p = f(u, v), a = f(u + (u > 0.5 ? -e : e), v), b = f(u, v + (v > 0.5 ? -e : e)), su = u > 0.5 ? -1 : 1, sv = v > 0.5 ? -1 : 1, x = a.map((q, k) => (q - p[k]) * su), y = b.map((q, k) => (q - p[k]) * sv)
      let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; let l = Math.hypot(...n); if (l < 1e-9) { n = out ? p.map((q, k) => q - out[k]) : [0, 0, 1]; l = Math.hypot(...n) } n = n.map((q) => q / l); if (out && n[0] * (p[0] - out[0]) + n[1] * (p[1] - out[1]) + n[2] * (p[2] - out[2]) < 0) n = n.map((q) => -q)
      const { c, t = 0.05, rough = 0.42, lamp = 0 } = how(u, v, p, n); at.push(...p); normal.push(...n); front.push(...c.map((q) => Math.sqrt(q)), t); through.push(...c.map((q) => Math.sqrt(Math.min(1, q * 1.4))), rough); data.push(lamp, side, 0, 0)
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = first + j * (w + 1) + i; index.push(k, k + 1, k + w + 2, k, k + w + 2, k + w + 1) }
  }
  const ball = ([x, y, z], [a, b, c], w, h, how) => sheet(w, h, (u, v) => { const p = u * 2 * Math.PI, q = v * Math.PI; return [x + a * Math.sin(q) * Math.cos(p), y + b * Math.cos(q), z + c * Math.sin(q) * Math.sin(p)] }, how, 0, [x, y, z])
  const thread = (points, r, c) => { for (let k = 0; k + 1 < points.length; k++) { const [a, b] = [points[k], points[k + 1]], d = b.map((q, i) => q - a[i]), l = Math.hypot(...d), s = Math.abs(d[2]) < 0.8 * l ? [0, 0, 1] : [1, 0, 0], x = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]].map((q) => q / l), m = Math.hypot(...x), X = x.map((q) => q / m), Y = [d[1] * X[2] - d[2] * X[1], d[2] * X[0] - d[0] * X[2], d[0] * X[1] - d[1] * X[0]].map((q) => q / l), middle = a.map((q, i) => (q + b[i]) / 2); sheet(3, 1, (u, v) => { const w = r * (1 - 0.35 * (k + v) / points.length), p = u * 2 * Math.PI; return a.map((q, i) => q + d[i] * v + (X[i] * Math.cos(p) + Y[i] * Math.sin(p)) * w) }, () => ({ c, rough: 0.6 }), 0, middle) } }
  // the belly: rings one behind the other, the last ones are the lamp
  const width = (y) => Math.sqrt(Math.max(0, 1 - Math.abs((y + 0.16) / 0.47) ** 3.2))
  sheet(12, 14, (u, v) => { const y = 0.30 - 0.93 * v, w = width(y) * (1 + 0.035 * Math.cos((y + 0.02) * 2 * Math.PI / 0.105)), p = u * 2 * Math.PI; return [0.172 * w * Math.cos(p), y, -0.028 + 0.078 * w * Math.sin(p)] }, (u, v, p, n) => {
    const lamp = smooth(-0.235, -0.285, p[1]) * (0.35 + 0.65 * smooth(0.6, -0.1, n[2])), seam = 0.5 + 0.5 * Math.cos((p[1] + 0.02) * 2 * Math.PI / 0.105); return { c: mix(mix(DARK, [0.10, 0.06, 0.03], 1 - seam), LAMP, lamp), t: 0.05 + 0.4 * lamp, lamp: lamp * (0.72 + 0.28 * seam) } }, 0, [0, -0.16, -0.028])
  ball([0, 0.30, -0.035], [0.150, 0.16, 0.085], 10, 6, () => ({ c: DARK }))
  // the shield over its head
  sheet(14, 4, (u, v) => { const a = (u - 0.5) * 2 * Math.PI, r = v, x = Math.sin(a), y = Math.cos(a); return [0.205 * r * x * (1 - 0.16 * Math.max(0, y) * r), 0.345 + (y > 0 ? 0.175 : 0.115) * r * y, 0.050 + 0.058 * (1 - r * r) - 0.012 * r] }, (u, v, p) => { const spot = smooth(0.62, 0.30, Math.hypot(p[0] / 0.115, (p[1] - 0.35) / 0.17)), blush = smooth(0.95, 0.5, Math.hypot((Math.abs(p[0]) - 0.075) / 0.07, (p[1] - 0.33) / 0.11)); return { c: mix(mix(PALE, ROSE, 0.7 * blush), DARK, spot), t: 0.35 * (1 - spot), rough: 0.45 } }, 0, [0, 0.35, -0.3])
  // its wing cases
  for (const s of [1, -1]) sheet(5, 11, (u, v) => { const w = 0.213 * (1 - 0.22 * (1 - v) ** 4) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.52) / 0.48) ** 2.7)); return [s * (0.002 + u * w), 0.245 - 0.845 * v, (0.082 + 0.030 * Math.sin(Math.PI * Math.min(1, v * 1.1))) * (1 - 0.92 * u ** 2.6) * (1 - 0.55 * Math.max(0, (v - 0.55) / 0.45) ** 2) + 0.004 * Math.cos(u * 9.4) - 0.008] }, (u) => ({ c: mix(DARK, PALE, Math.max(smooth(0.80, 0.93, u), 0.75 * smooth(0.10, 0.02, u))), t: 0.10 + 0.35 * smooth(0.80, 0.95, u), rough: 0.40 }), s, [s * 0.09, -0.15, -0.35])
  ball([0, 0.470, -0.018], [0.072, 0.066, 0.055], 8, 5, () => ({ c: DARK })); for (const s of [1, -1]) ball([s * 0.068, 0.482, -0.012], [0.048, 0.050, 0.050], 8, 6, () => ({ c: EYE, rough: 0.12 }))
  for (const s of [1, -1]) {
    thread([[s * 0.028, 0.52, 0.010], [s * 0.075, 0.62, 0.040], [s * 0.145, 0.71, 0.055], [s * 0.225, 0.78, 0.045], [s * 0.310, 0.82, 0.020]], 0.0125, DARK)
    for (const [y, fore] of [[0.36, 0.16], [0.17, 0.02], [0.03, -0.17]]) thread([[s * 0.09, y, -0.085], [s * 0.215, y + 0.35 * fore, -0.060], [s * 0.300, y + 0.9 * fore, -0.150], [s * 0.345, y + 1.35 * fore, -0.172]], 0.0155, mix(DARK, PALE, 0.10))
  }
  const g = new THREE.InstancedBufferGeometry(), put = (name, list, size) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size)); put('position', at, 3); put('normal', normal, 3); put('aFront', front, 4); put('aThrough', through, 4); put('aData', data, 4); g.setIndex(index); return g
}

const BEETLE = {
  vertexHead: 'in vec4 iRoom; flat out float vGlow; flat out vec4 vRoom; out vec3 vLocal;',
  // the wing cases open like the doors of a car
  vertex: /* glsl */ `
  vGlow = iAt.w; vRoom = iRoom; vLocal = position.xyz; float side = aData.y;
  if (side != 0.0 && iSize.w > 0.0) {
    float a = side * 0.98 * iSize.w, c = cos(a), s = sin(a), e = -0.62 * iSize.w, k = cos(e), l = sin(e); vec3 o = vec3(side * 0.075, 0.20, 0.06), q = position.xyz - o, m = normal.xyz;
    q = vec3(q.x, q.y * k - q.z * l, q.y * l + q.z * k); m = vec3(m.x, m.y * k - m.z * l, m.y * l + m.z * k); q = vec3(q.x * c - q.y * s, q.x * s + q.y * c, q.z) + o; m = vec3(m.x * c - m.y * s, m.x * s + m.y * c, m.z);
    vHere = turnBy(iTurn, q * iSize.xyz) + iAt.xyz; at = modelMatrix * vec4(vHere, 1.0); n = turnBy(iTurn, m); vLocal = q;
  }
  if (iRoom.z > 0.5) at = vec4(0.0, 1e6, 0.0, 1.0);            // out of focus it is painted in sparks.js, and only its wings here`,
  sheet: /* glsl */ `
flat in float vGlow; flat in vec4 vRoom; in vec3 vLocal;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  LAMPED = 0.10; SKY *= vRoom.w;                              // the light of the others comes from far and from all sides, and in a lit bell there is no moon; there the lens has closed, but a flame still burns white
  vec4 f = vFront, g = vThrough; vec3 front = f.rgb * f.rgb * 0.6, d = vLocal - vec3(0.0, -0.42, -0.12), lamp = vec3(1.0, 0.93, 0.20) * vGlow; float lit = vData.x * (0.55 + 0.45 * smoothstep(0.02, 0.30, 0.5 + 0.5 * cos((vLocal.y + 0.02) * 59.84))), near = dot(d, d) + 0.02;
  return Sheet(front, g.rgb * g.rgb * 0.6, f.a, g.a, 0.25, 0.22, lamp * ((5.0 + 15.0 * (1.0 - vRoom.w)) * lit * lit * (0.40 + 0.60 * max(dot(n, v), 0.0)) + (front * max(-dot(n, d) / sqrt(near), 0.0) + 0.5 * g.rgb * g.rgb * f.a) * (1.0 - lit) * 0.16 / near) + (front + 0.012 + 0.055 * (1.0 - vRoom.w)) * vec3(1.0, 0.60, 0.20) * vRoom.x * (0.75 + 0.25 * dot(n, v)));
}`,
}

// Its hind wings beat sixty times a second: what one sees is all their places at once, a fan of thin smoke at each side, thicker where they turn round. A ray through the box round them adds up what it meets.
const LOW = [-1.12, -0.32, -0.80], HIGH = [1.12, 0.46, 1.02]
function box() {
  const g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1, 1, 1); g.setAttribute('corner', b.attributes.position); g.setIndex(b.index); return g
}
const smoke = (shared, steps) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: shared,
  vertexShader: `${EXACT} ${light} ${turnBy}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition, uSkyUp; in vec3 corner; in vec4 iAt, iTurn, iSize, iRoom; out vec3 vOn; flat out vec3 vEye, vAhead, vAir; flat out float vLamp;
void main() {
  vec4 back = vec4(-iTurn.xyz, iTurn.w); vec3 p = mix(vec3(${LOW}), vec3(${HIGH}), corner + 0.5), at = turnBy(iTurn, p * iSize.x) + iAt.xyz, away = cameraPosition - iAt.xyz, v = normalize(away); float thin = 0.105 * iSize.w * iSize.w;
  vOn = p; vEye = turnBy(back, away) / iSize.x; vAhead = turnBy(back, vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z)) * iSize.x; vLamp = iRoom.y * thin;
  vAir = (SUN_RGB * SUN_E * 0.020 * (0.4 + 2.0 * pow(max(dot(-v, SUN), 0.0), 4.0)) + uSkyUp * 0.5) * thin * iRoom.w; gl_Position = iSize.w > 0.02 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`,
  fragmentShader: `${EXACT}
uniform sampler2D uBehind; uniform vec2 uScreen; in vec3 vOn; flat in vec3 vEye, vAhead, vAir; flat in float vLamp; out vec4 colour;
void main() {
  vec3 d = normalize(vOn - vEye), a = (vec3(${LOW}) - vEye) / d, b = (vec3(${HIGH}) - vEye) / d, near = min(a, b), last = max(a, b), sum = vec3(0.0);
  float t = max(max(near.x, near.y), max(near.z, 0.0)), end = min(min(last.x, last.y), min(last.z, textureLod(uBehind, gl_FragCoord.xy / uScreen, 0.0).a / max(-dot(d, vAhead), 1e-3))), go = (end - t) / ${steps}.0; if (go <= 0.0) discard;                 // what is solid ends it
  t += go * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
  for (int k = 0; k < ${steps}; k++, t += go) {
    vec3 p = vEye + d * t, l = p - vec3(0.0, -0.42, -0.12); float x = abs(p.x) - 0.075, z = p.z - 0.055, r = length(vec2(x, z)), s = r / 0.98, turn = abs(atan(z, x) - 0.12) / 1.02, wide = 0.20 * sqrt(s) * (1.0 - pow(min(s, 1.0), 5.0)) + 0.02;
    float is = smoothstep(1.0, 0.45, abs(p.y - 0.18 + 0.20 * s) / wide) * smoothstep(1.08, 0.84, turn) / sqrt(1.16 - min(turn * turn, 1.1)) * smoothstep(0.02, 0.20, s) * smoothstep(1.0, 0.80, s) / (r + 0.12);
    sum += (vAir + vec3(1.0, 0.86, 0.22) * vLamp * 0.055 / (dot(l, l) + 0.10)) * is;
  }
  colour = vec4(sum * go * 1.7, 0.0);
}`,
})

export class Beetles {
  constructor(shared, most, steps = 12) {
    const g = this.geometry = build(), list = (name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
    this.at = list('iAt'); this.turn = list('iTurn'); this.size = list('iSize'); this.room = list('iRoom'); g.instanceCount = 0; this.most = most
    this.mesh = new THREE.Mesh(g, skin(shared, BEETLE, { attributes: g.attributes, extent: 1 }, { extent: 1, size: 1 }, { keep: [0, 0, 0], wet: 0.25 })); this.mesh.frustumCulled = false; this.mesh.visible = false
    const h = this.smoke = new THREE.Mesh(box(), smoke(shared, steps)); for (const n of ['iAt', 'iTurn', 'iSize', 'iRoom']) h.geometry.setAttribute(n, g.attributes[n]); h.geometry.instanceCount = 0; h.frustumCulled = false; h.visible = false; h.renderOrder = -1      // before the bodies, or it would lie on them like fog; three.js draws what calls itself transparent only after all that is solid
    this.all = Array.from({ length: 160 }, () => ({ far: 0, x: 0, y: 0, z: 0, glow: 0, open: 0, size: 1, room: 0, level: 0, wings: 0, hidden: 0, q: new THREE.Quaternion() })); this.n = 0; this.m = new THREE.Matrix4(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.c = new THREE.Vector3()
  }

  /** One of them, if it is near enough: where it is and how far, and where its head and its back point; the rest as in body() (fireflies.js), of which it paints what the soft lights do not. */
  put({ x, y, z, d: far, light, flies, size, room, level, soft, melts }, head, back) {
    if (far > 62 || far < 1.5 || this.n >= this.all.length) return
    const o = this.all[this.n++], { m, a, b, c } = this, k = smooth(62, 52, far), d = 0.4 * size * (1 - k); a.copy(head).normalize()
    o.far = far; o.x = x - a.x * d; o.y = y - a.y * d; o.z = z - a.z * d; o.glow = light * (1 - soft) * (1 - melts); o.wings = light * (1 - soft) * (1 - 0.5 * melts); o.hidden = melts < 1 ? 0 : 1; o.open = flies; o.room = room; o.level = level; o.size = size * k      // far away it shrinks into its light
    b.crossVectors(a, back).normalize(); c.crossVectors(b, a); o.q.setFromRotationMatrix(m.makeBasis(b, a, c))
  }

  show() {
    const { all, most, at, turn, size, room } = this; let n = this.n
    if (n > most) { for (let i = n; i < all.length; i++) all[i].far = Infinity; all.sort((a, b) => a.far - b.far); n = most }
    for (let i = 0; i < n; i++) { const o = all[i], k = i * 4; at.array[k] = o.x; at.array[k + 1] = o.y; at.array[k + 2] = o.z; at.array[k + 3] = o.glow; o.q.toArray(turn.array, k); size.array[k] = size.array[k + 1] = size.array[k + 2] = o.size; size.array[k + 3] = o.open; room.array[k] = o.room * o.level * 0.55; room.array[k + 1] = o.wings; room.array[k + 2] = o.hidden; room.array[k + 3] = 1 - 0.88 * o.room }
    this.geometry.instanceCount = this.smoke.geometry.instanceCount = n; this.mesh.visible = this.smoke.visible = n > 0; if (n) for (const a of [at, turn, size, room]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true }
    this.n = 0
  }
}
