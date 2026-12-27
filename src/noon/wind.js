// The two warm winds, as one sees them: petals, small leaves and flying seeds that are carried up the creek, drawn in from all sides where a wind begins and let go where it ends. Where the winds blow stands in bed.js.
import * as THREE from 'three'
import { grains } from '../dust.js'
import { turnBy } from '../glsl.js'
import { TAU, lerp, seeded } from '../maths.js'
import { skin } from '../skin.js'
import { WINDS } from './bed.js'

const STEPS = 128, SEEDS = 420, PETALS = 46      // places at which a wind is known; and so many of each in every wind
/** Where a thing is that the wind carries: s is how far along, 0 to 1. */
const CARRIED = /* glsl */ `
uniform highp sampler2D uWay; uniform vec4 uWind[${WINDS.length}];      // how long a wind is, how wide, how fast
vec3 carried(int w, float s, float far, float a, out vec3 way) {
  float x = s * ${(STEPS - 1).toFixed(1)}; int i = min(int(x), ${STEPS - 2}); float f = x - float(i), cm = s * uWind[w].x, left = uWind[w].x - cm; ivec2 p = ivec2(i, 3 * w), q = ivec2(i + 1, 3 * w);
  vec3 at = mix(texelFetch(uWay, p, 0).xyz, texelFetch(uWay, q, 0).xyz, f), side = mix(texelFetch(uWay, p + ivec2(0, 1), 0).xyz, texelFetch(uWay, q + ivec2(0, 1), 0).xyz, f), up = mix(texelFetch(uWay, p + ivec2(0, 2), 0).xyz, texelFetch(uWay, q + ivec2(0, 2), 0).xyz, f);
  way = normalize(cross(up, side)); float wide = uWind[w].y * far * (1.0 + 1.9 * exp(-cm / 20.0) + 1.2 * exp(-left / 24.0)); a += 0.052 * cm;      // it comes together in a whirl, and falls apart in one
  return at + (side * cos(a) + up * sin(a)) * wide;
}`

const LOOK = {
  vertexHead: /* glsl */ `${CARRIED}
${turnBy}
uniform vec3 cameraPosition; uniform float uWorld; in vec4 iA, iB; flat out vec3 vOwn;`,
  // iA: where along when the clock began, how far from the middle, round it, its size; iB: which wind, how fast it is, a number of its own, petal or leaf
  vertex: /* glsl */ `
  int w = int(iB.x + 0.5); float s = fract(iA.x + uWorld * iB.y * uWind[w].z / uWind[w].x), spin = uWorld * mix(2.6, 6.5, iB.z) * (iB.z > 0.5 ? 1.0 : -1.0) + iB.z * 40.0; vec3 way, mid = carried(w, s, iA.y, iA.z, way), axis = normalize(vec3(sin(iB.z * 91.0), cos(iB.z * 57.0), sin(iB.z * 33.0 + 1.0)));
  vec4 q = vec4(axis * sin(0.5 * spin), cos(0.5 * spin)); float near = distance(mid, cameraPosition), size = iA.w * smoothstep(0.0, 0.03, s) * smoothstep(1.0, 0.96, s) * smoothstep(3.0, 11.0, near); if (iB.w > 0.5) p.x *= 0.62;
  vHere = p; at.xyz = mid + turnBy(q, p * size); n = turnBy(q, n); vOwn = vec3(iB.z, iB.w, near);`,
  sheet: /* glsl */ `flat in vec3 vOwn;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float u = vData.x, s = vData.y, own = vOwn.x, vein = 0.5 + 0.5 * sin(u * 24.0 + 2.0 * grain(vHere, 2.0));
  vec3 petal = mix(mix(vec3(0.94, 0.88, 0.86), vec3(0.90, 0.30, 0.46), smoothstep(0.30, 0.55, own)), vec3(0.95, 0.60, 0.10), step(0.82, own)); petal = mix(petal, vec3(0.93, 0.80, 0.42), 0.6 * smoothstep(0.35, 0.0, s)) * mix(0.86, 1.05, vein);
  vec3 leaf = mix(vec3(0.20, 0.34, 0.05), vec3(0.52, 0.40, 0.06), own) * mix(0.75, 1.1, smoothstep(0.05, 0.12, abs(u)));
  vec3 c = mix(petal, leaf, vOwn.y); return Sheet(c, c * mix(vec3(1.0, 0.86, 0.80), vec3(1.5, 1.4, 0.4), vOwn.y), 0.46, 0.55, 0.15, 0.2, c * 0.05 * smoothstep(60.0, 240.0, vOwn.z));
}`,
}

export class Wind {
  static async open(base, places, shared, stage) { return new Wind(shared, stage) }
  constructor(shared, { lens, quality }) {
    const r = seeded(31), way = new Float32Array(STEPS * 3 * WINDS.length * 4); WINDS.forEach(({ line }, w) => { for (let k = 0; k < STEPS; k++) { const f = line.frame((k / (STEPS - 1)) * line.length); for (const [j, v] of [f.at, f.side, f.up].entries()) way.set(v, ((3 * w + j) * STEPS + k) * 4) } })
    const map = new THREE.DataTexture(way, STEPS, 3 * WINDS.length, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true
    const own = { uWay: { value: map }, uWind: { value: WINDS.map((w) => new THREE.Vector4(w.line.length, w.r, w.speed, 0)) } }, many = (n) => Math.round(n * quality.detail)
    // seeds with their hairs, and what glints between them
    const rows = WINDS.flatMap((_, w) => Array.from({ length: many(SEEDS) }, () => [r(), Math.sqrt(r()) * 1.05, r() * TAU, lerp(0.035, 0.10, r() ** 2), w, lerp(0.8, 1.15, r()), r(), 0, 0, 0, 0, 0]))
    this.seeds = grains(shared, lens, rows, { uniforms: own, head: CARRIED, move: /* glsl */ `
  int one = int(iB.x + 0.5); float s = fract(iA.x + uWorld * iB.y * uWind[one].z / uWind[one].x); vec3 way, p = carried(one, s, iA.y, iA.z + 0.5 * sin(uWorld * 1.3 + iB.z * 20.0), way);
  from = p; to = p + way * uWind[one].z * iB.y / 190.0; r = max(iA.w, 1.1 * uPixel * distance(p, cameraPosition)) * sqrt(smoothstep(0.0, 0.03, s) * smoothstep(1.0, 0.96, s)); solid = 0.7;
  tint = mix(vec3(0.95, 0.92, 0.82), vec3(1.0, 0.80, 0.46), iB.z) * mix(1.7, 1.0, sunAt(p)) * (0.6 + 0.9 * pow(0.5 + 0.5 * sin(uWorld * (2.0 + 3.0 * iB.z) + iB.z * 60.0), 3.0));` }); (lens.fine ??= new THREE.Scene()).add(this.seeds)
    // petals and small leaves: each a spoon of three by five corners
    const at = [], n = [], data = [], index = [], g = new THREE.InstancedBufferGeometry(); for (let i = 0; i < 5; i++) for (const u of [-1, 0, 1]) { const s = i / 4, wide = 0.52 * Math.sin(Math.PI * Math.min(1, 0.08 + 0.86 * s ** 0.8)) ** 0.8; at.push(u * wide, 0.34 * Math.abs(u) * wide + 0.26 * Math.sin(2.6 * s), 1.4 * (s - 0.5)); n.push(-0.35 * u, 1, -0.5 * Math.cos(2.6 * s)); data.push(u, s, 0, 0); if (i && u > -1) { const q = at.length / 3 - 1; index.push(q - 4, q - 3, q - 1, q - 3, q, q - 1) } }
    for (const [k, a, m] of [['position', at, 3], ['normal', n, 3], ['aData', data, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), m)); g.setIndex(index)
    const list = WINDS.flatMap((_, w) => Array.from({ length: many(PETALS) }, () => [[r(), lerp(0.25, 1.05, r()), r() * TAU, lerp(0.55, 1.25, r())], [w, lerp(0.8, 1.05, r()), r(), r() < 0.34 ? 1 : 0]])); for (const [k, j] of [['iA', 0], ['iB', 1]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((row) => row[j])), 4)); g.instanceCount = list.length
    this.scene = new THREE.Mesh(g, skin(shared, LOOK, { attributes: { aData: true } }, null, { uniforms: own, keep: [0.3, 0.3, 0.3] })); this.scene.frustumCulled = false
  }
  update() {}
}
