// The bed of the creek and the stones in it: basalt with lichen and moss, dark where the water reaches, and on everything that lies in the water the net of light that the waves throw down.
import * as THREE from 'three'
import { skin } from '../skin.js'
import { POOLS, ground, stones } from './bed.js'
import { kinds, lies, rock } from './rocks.js'

const NEAR = [95, 260]      // cm: closer than that a stone is drawn with all its corners, closer than that with a quarter of them, and beyond with a sixteenth
const attribute = (list, n, Type = Float32Array) => new THREE.BufferAttribute(new Type(list), n)
/** How high the water stands, for shaders, and the light that waves gather under it. */
export const LEVEL = /* glsl */ `
uniform float uWorld;
float level(float z) { return ${POOLS.slice().reverse().map(([z, y], k, all) => (k < all.length - 1 ? `z <= ${z.toFixed(1)} ? ${y.toFixed(1)} : ` : y.toFixed(1))).join('')}; }
float net(vec2 p, float t) { float s = 0.0; for (int k = 0; k < 2; k++) { vec3 q = vec3(p * (k == 0 ? 0.085 : 0.13), t * (k == 0 ? 0.050 : -0.061) + float(k) * 3.7); float a = abs(texture(uNoise, q).r - 0.5) * 2.0; s += smoothstep(0.16, 0.0, a); } return s; }
/** The same light thrown back from the water onto what hangs over it: wide and soft. */
float soft(vec2 p, float t) { return smoothstep(0.55, 0.0, abs(texture(uNoise, vec3(p * 0.052, t * 0.045)).r - 0.5) * 2.0) + 0.6 * smoothstep(0.5, 0.0, abs(texture(uNoise, vec3(p * 0.081 + 0.3, 0.4 - t * 0.052)).r - 0.5) * 2.0); }`

/** What grows on stones and on wood: rind() says how high, cushions() in which green. */
export const MOSS = /* glsl */ `
float up;
/** x: how high the skin stands out here, in cm; y: how much of it is moss; z: how much light gets down there. */
vec3 rind(vec3 p, float mossy, float fine) {
  float b = grain(p + 9.7, 0.62), c = grain(p + 4.4, 2.6), e = grain(p + 3.1, 0.21), pits = smoothstep(0.24, 0.10, cells(p + 21.0, 1.25)) * smoothstep(0.42, 0.62, grain(p + 50.0, 0.17)), rock = 1.1 * (e - 0.5) + 0.42 * (b - 0.5) + fine * (0.12 * (c - 0.5) - 0.10 * pits);
  float grown = 0.62 * up + 0.86 * (mossy - 0.5) + 0.42 * (grain(p, 0.050) - 0.5) + 0.34 * (grain(p + 77.0, 0.45) - 0.5), m = smoothstep(0.30, 0.42, grown + 0.16 * (grain(p + 7.0, 2.6) - 0.5)), lie = smoothstep(0.22, 0.55, grown);
  float cushion = grain(p + 5.0, 0.34), tuft = grain(p + 2.0, 1.5), tips = grain(p + 2.0, 5.2), moss = 1.0 * smoothstep(0.2, 0.8, cushion) + 0.30 * (tuft - 0.5) + fine * 0.16 * (tips - 0.5);
  return vec3(mix(rock, 0.3 * rock + 0.25 + moss, lie), m, mix(0.50 + 0.70 * (b - 0.2) + 0.5 * (e - 0.5) - 0.3 * pits * fine, 0.20 + 0.52 * smoothstep(0.15, 0.80, cushion) + 0.34 * tuft + 0.45 * fine * (tips - 0.42), m));
}
vec3 cushions(vec3 p, float low) { return mix(vec3(0.008, 0.017, 0.004), mix(vec3(0.041, 0.083, 0.017), vec3(0.098, 0.134, 0.030), smoothstep(0.45, 0.75, grain(p + 60.0, 0.045) + 0.25 * (grain(p, 1.5) - 0.5))), clamp(low, 0.0, 1.15)); }`
const ROCK = /* glsl */ `${MOSS}
/** The colours of dry rock at a place. */
vec3 basalt(vec3 p, float low, float own, float fine) {
  float tone = grain(p + 13.0, 0.045), spots = cells(p + 3.0, 0.20) + 0.42 * (grain(p, 1.1) - 0.5) + 0.2 * (grain(p, 3.6) - 0.5), lichen = smoothstep(0.43, 0.49, spots) * smoothstep(0.44, 0.62, grain(p + 40.0, 0.040)), speck = grain(p + 5.0, 7.0);
  vec3 c = mix(vec3(0.060, 0.055, 0.050), mix(vec3(0.205, 0.190, 0.170), vec3(0.265, 0.215, 0.160), smoothstep(0.42, 0.68, grain(p + 90.0, 0.032) + 0.25 * (own - 0.5))), clamp(low, 0.0, 1.0)) * mix(0.72, 1.25, tone) * (1.0 + 0.5 * fine * (speck - 0.5));
  return mix(c, mix(vec3(0.33, 0.38, 0.30), vec3(0.52, 0.51, 0.41), grain(p, 0.7)) * (0.7 + 0.5 * grain(p, 5.0)), 0.8 * lichen);
}
/** What the water does to what is under it and just above it: x: how wet, y: how far under. */
vec2 soaked(vec3 p) { float y = p.y - level(p.z) - 2.2 * (grain(p + 33.0, 0.16) - 0.5); return vec2(smoothstep(4.5, 0.6, y), max(-y, 0.0)); }`

const STONE = {
  vertexHead: /* glsl */ `in vec2 iOwn; out vec2 vOwn;`, vertex: /* glsl */ `vOwn = iOwn;`,
  sheet: /* glsl */ `
in vec2 vOwn; ${LEVEL}
${ROCK}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float dist = length(cameraPosition - vAt), fine = smoothstep(200.0, 40.0, dist); vec3 g = n; vec2 wet = soaked(vAt); up = n.y; float mossy = vOwn.x * (1.0 - wet.x);
  vec3 h = rind(vHere, mossy, fine); if (dist < 700.0) { n = bump(vAt, n, h.x, rind(vHere + dFdx(vAt), mossy, fine).x, rind(vHere + dFdy(vAt), mossy, fine).x); n = normalize(mix(g, n, mix(0.85, 0.55, h.y))); }
  vec3 rock = basalt(vHere, h.z, vOwn.y, fine); rock = mix(rock, rock * vec3(0.55, 0.72, 0.42), 0.5 * smoothstep(0.45, 0.70, grain(vHere + 90.0, 0.06)) * (1.0 - wet.x)); rock = mix(rock, rock * vec3(0.40, 0.42, 0.40), wet.x); rock = mix(rock, vec3(0.060, 0.062, 0.026), 0.55 * smoothstep(1.0, 9.0, wet.y));      // wet stone is dark, and what is always under water has a skin of algae
  vec3 moss = cushions(vHere, h.z), front = mix(rock, moss, h.y), trans = vec3(0.170, 0.225, 0.036) * (0.45 + 0.7 * h.z) * h.y; SKY *= mix(0.55, 1.05, clamp(h.z, 0.0, 1.0)); SPEC *= mix(mix(0.5, 0.9, wet.x), 0.0, h.y);
  float slant = 1.0 - abs(dot(g, v)), back = pow(max(-dot(v, SUN), 0.0), 2.0), lit = sunAt(vAt + g * 0.9 + SUN * 1.2); vec3 glow = SUN_RGB * SUN_E * h.y * lit * (pow(slant, 3.0) * back * vec3(0.092, 0.098, 0.020) + 0.10 * pow(slant, 2.0) * max(dot(g, SUN), 0.0) * moss);
  float play = net(vAt.xz + SUN.xz / max(SUN.y, 0.2) * abs(vAt.y - level(vAt.z)), uWorld), over = smoothstep(30.0, 2.0, vAt.y - level(vAt.z)) * step(wet.y, 0.0) * smoothstep(0.45, -0.35, g.y);      // under the water the net of light lies on it, and above it its reflection plays on what hangs over: it comes from the water in front of each face, so that it is stretched nowhere
  glow += front * SUN_RGB * SUN_E * (smoothstep(0.0, 3.0, wet.y) * exp(-0.03 * wet.y) * max(0.25 + 0.75 * g.y, 0.0) * (0.55 * play - 0.12) * lit + 0.030 * over * soft(vAt.xz + g.xz / max(length(g.xz), 0.5) * (vAt.y - level(vAt.z)), uWorld) * openness(vAt));
  return Sheet(front, trans, 0.22 * h.y, mix(mix(0.74, 0.40, wet.x), 0.95, h.y), 0.85 * wet.x * (1.0 - h.y) * step(wet.y, 0.6), 0.10, max(glow, vec3(0.0)));
}`,
}
const EARTH = {
  sheet: /* glsl */ `
${LEVEL}
${ROCK}
float pebbles(vec3 p) { return max(cells(vec3(p.xz * 1.0, 0.7).xzy, 0.42), 0.72 * cells(vec3(p.xz * 1.0, 4.7).xzy, 0.95)); }
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float dist = length(cameraPosition - vAt), fine = smoothstep(200.0, 40.0, dist); vec3 g = n; vec2 wet = soaked(vAt); up = mix(g.y, 1.0, 0.22); float bed = smoothstep(6.0, 1.0, vAt.y - level(vAt.z)) * smoothstep(0.50, 0.78, g.y);      // gravel lies where it is flat, a steep wall is rock down into the water
  vec3 h = rind(vAt, 0.62 * (1.0 - wet.x), fine); float p0 = pebbles(vAt); if (dist < 600.0) n = normalize(mix(g, bump(vAt, n, mix(h.x, -1.6 * p0, bed), mix(rind(vAt + dFdx(vAt), 0.62 * (1.0 - wet.x), fine).x, -1.6 * pebbles(vAt + dFdx(vAt)), bed), mix(rind(vAt + dFdy(vAt), 0.62 * (1.0 - wet.x), fine).x, -1.6 * pebbles(vAt + dFdy(vAt)), bed)), 0.72 * smoothstep(520.0, 120.0, dist)));
  vec3 soil = mix(vec3(0.030, 0.019, 0.011), vec3(0.120, 0.078, 0.042), clamp(h.z, 0.0, 1.0)) * (0.7 + 0.6 * grain(vAt, 0.9)), gravel = mix(vec3(0.24, 0.20, 0.15), vec3(0.10, 0.098, 0.090), smoothstep(0.35, 0.65, grain(vAt.xzy * vec3(1.0, 1.0, 0.0) + 31.0, 0.62))) * mix(1.1, 0.35, smoothstep(0.25, 0.62, p0));
  soil = mix(soil, basalt(vAt, h.z, 0.4, fine), smoothstep(0.80, 0.52, g.y + 0.25 * (grain(vAt, 0.12) - 0.5))); vec3 front = mix(mix(soil, cushions(vAt, h.z), h.y), gravel, bed); front = mix(front, front * vec3(0.42, 0.44, 0.40), wet.x); front = mix(front, vec3(0.070, 0.070, 0.030), 0.45 * smoothstep(2.0, 16.0, wet.y)); SKY *= mix(0.5, 1.0, clamp(h.z, 0.0, 1.0)); SPEC *= 0.3 * (1.0 - h.y);
  float play = net(vAt.xz + SUN.xz / max(SUN.y, 0.2) * -wet.y, uWorld), lit = sunAt(vAt + g * 0.6 + SUN * 1.0); vec3 glow = front * SUN_RGB * SUN_E * smoothstep(0.0, 3.0, wet.y) * exp(-0.03 * wet.y) * (0.60 * play - 0.12) * lit;
  return Sheet(front, vec3(0.10, 0.18, 0.04) * h.y * (1.0 - bed), 0.18 * h.y * (1.0 - bed), 0.85, 0.7 * wet.x * step(wet.y, 0.6), 0.12, max(glow, vec3(0.0)));
}`,
}

export class Stones {
  static async open(base, places, shared) { return new Stones(shared) }
  constructor(shared) {
    this.scene = new THREE.Group(); this.frustum = new THREE.Frustum(); this.seen = new THREE.Matrix4(); this.ball = new THREE.Sphere(); this.all = stones().map((s) => { const turn = lies(s); return { ...s, turn, r: 1.12 * Math.max(...s.size), row: [...s.at, 1, ...turn, ...s.size, 1, s.moss ?? 0.5, (s.at[0] * 0.137 + s.at[2] * 0.311) % 1] } })
    const put = (mesh, into = this.scene) => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; into.add(mesh); return mesh }, look = skin(shared, STONE, null, { extent: 1, size: 1 }, { side: THREE.FrontSide })
    this.draws = [4, 3, 2].map((fine) => Array.from({ length: kinds }, (_, shape) => {
      const { at, n, index } = rock(shape, fine), g = new THREE.InstancedBufferGeometry(), many = this.all.filter((s) => s.shape === shape).length, each = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(many * k), k); a.setUsage(THREE.DynamicDrawUsage); return a }
      g.setAttribute('position', attribute(at.flat(), 3)); g.setAttribute('normal', attribute(n.flat(), 3)); g.setIndex(index); for (const [name, k] of [['iAt', 4], ['iTurn', 4], ['iSize', 4], ['iOwn', 2]]) g.setAttribute(name, each(k)); g.instanceCount = 0
      return { mesh: put(new THREE.Mesh(g, look)), g, n: 0 }
    }))
    // in the sun's picture all of them stand, with a sixteenth of their corners
    this.casts = new THREE.Scene(); for (let k = 0; k < kinds; k++) { const { at, index } = rock(k, 2), list = this.all.filter((s) => s.shape === k), g = new THREE.BufferGeometry(), p = [], i = []; for (const s of list) { const from = p.length / 3, m = new THREE.Matrix4().compose(new THREE.Vector3(...s.at), new THREE.Quaternion(...s.turn), new THREE.Vector3(...s.size)), v = new THREE.Vector3(); for (const q of at) p.push(...v.set(...q).applyMatrix4(m).toArray()); for (const j of index) i.push(from + j) } g.setAttribute('position', attribute(p, 3)); g.setIndex(i); put(new THREE.Mesh(g), this.casts) }
    const earth = land(); put(new THREE.Mesh(earth, skin(shared, EARTH, null, null, { side: THREE.FrontSide }))); put(new THREE.Mesh(earth), this.casts)
  }
  update() {}
  choose(camera, detail = 1) {
    const { frustum, ball, draws } = this, eye = camera.position; frustum.setFromProjectionMatrix(this.seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); for (const level of draws) for (const d of level) d.n = 0
    for (const s of this.all) {
      const { row, r } = s; ball.center.set(row[0], row[1], row[2]); ball.radius = r; if (!frustum.intersectsSphere(ball)) continue; const far = ball.center.distanceTo(eye) - r, d = draws[far < NEAR[0] * detail ? 0 : far < NEAR[1] * detail ? 1 : 2][s.shape], i = d.n++, { iAt, iTurn, iSize, iOwn } = d.g.attributes
      for (let k = 0; k < 4; k++) { iAt.array[i * 4 + k] = row[k]; iTurn.array[i * 4 + k] = row[4 + k]; iSize.array[i * 4 + k] = row[8 + k] } iOwn.array[i * 2] = row[12]; iOwn.array[i * 2 + 1] = row[13]      // number by number, without a list: this runs for every picture
    }
    for (const level of draws) for (const { mesh, g, n } of level) { mesh.visible = n > 0; g.instanceCount = n; if (n) for (const name of ['iAt', 'iTurn', 'iSize', 'iOwn']) { const a = g.attributes[name]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true } }
  }
  free() { this.casts.traverse((o) => o.geometry?.dispose()) }
}

/** The ground as one sheet, twice as fine at the rock round which the first wind carries us. */
function land() {
  const xs = [], zs = [], at = [], index = []; for (let x = -200; x <= 200; x += x >= 90 && x < 135 ? 2.5 : 5) xs.push(x); for (let z = 150; z >= -1290; z -= z <= -245 && z > -310 ? 2.5 : 5) zs.push(z)
  for (const z of zs) for (const x of xs) at.push(x, Math.min(ground(x, z), 230), z)
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + 1, c = a + xs.length, d = c + 1; index.push(a, b, c, b, d, c) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', attribute(at, 3)); g.setIndex(index); g.computeVertexNormals(); return g      // the mean of the faces round a corner, the big ones most: so a wall is a wall from top to bottom, however few corners it has
}
