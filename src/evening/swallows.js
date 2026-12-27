// What the swallows look like. How they fly is in swarm.js.
import * as THREE from 'three'
import { turnBy } from '../glsl.js'
import { clamp, lerp, unit } from '../maths.js'
import { skin } from '../skin.js'
import { MOST, Swarm } from './swarm.js'

const SPAN = 11                                               // half the width of one, in cm
const BODY = 0, WING = 1, TAIL = 2

/** One swallow with its wings open: y up, it looks along -z. aData: what it is, how far along, across, and the side of the body it is on. */
function swallow() {
  const p = [], n = [], d = [], index = [], put = (at, way, data) => { p.push(...at); n.push(...way); d.push(...data); return p.length / 3 - 1 }
  const rings = [[-5.9, 0.02], [-5.4, 0.16], [-4.9, 0.55], [-4.1, 0.95], [-2.9, 1.20], [-1.2, 1.42], [0.6, 1.30], [2.2, 0.92], [3.8, 0.42]], around = 7      // the beak, the head, and a body like a drop
  rings.forEach(([z, r], i) => { for (let k = 0; k <= around; k++) { const a = (k / around) * 2 * Math.PI, x = Math.sin(a), y = Math.cos(a); put([x * r, y * r * 0.92 + 0.10 * (i > 2 ? 1 : 0), z], unit([x, y, -0.25 + i * 0.07]), [BODY, i / (rings.length - 1), y, 0]) } })
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < around; k++) { const a = i * (around + 1) + k, b = a + around + 1; index.push(a, a + 1, b, b, a + 1, b + 1) }
  const steps = 9; for (const s of [-1, 1]) {
    const first = p.length / 3; for (let i = 0; i <= steps; i++) { const u = i / steps, x = 0.7 + (SPAN - 0.7) * u, fore = lerp(-2.5, -3.9, clamp(u / 0.36)) + 7.4 * Math.max(0, (u - 0.30) / 0.70) ** 1.55, deep = 3.7 * (1 - u) ** 0.62 * (1 - 0.18 * Math.sin(Math.PI * u)) + 0.05; for (const [v, up] of [[0, 0.10], [0.35, 0.34], [1, 0]]) put([s * x, 0.55 + up * (1 - u), fore + deep * v], [0, 1, 0], [WING, u, v, s]) }
    for (let i = 0; i < steps; i++) for (const k of [0, 1]) { const a = first + 3 * i + k, b = a + 3; if (s > 0) index.push(a, a + 1, b, b, a + 1, b + 1); else index.push(a, b, a + 1, b, b + 1, a + 1) }
    const t = p.length / 3; put([0, 0.15, 2.4], [0, 1, 0], [TAIL, 0, 0, s]); put([s * 0.85, 0.12, 3.0], [0, 1, 0], [TAIL, 0, 1, s]); put([s * 1.3, 0.1, 5.6], [0, 1, 0], [TAIL, 0.45, 1, s]); put([s * 0.35, 0.1, 5.2], [0, 1, 0], [TAIL, 0.45, 0, s]); put([s * 2.5, 0.05, 9.4], [0, 1, 0], [TAIL, 1, 0.5, s])      // a fork with two long points
    for (const f of [[0, 3, 1], [1, 3, 2], [2, 3, 4]]) index.push(...(s > 0 ? f : [f[0], f[2], f[1]]).map((k) => t + k))
  }
  const g = new THREE.InstancedBufferGeometry(); for (const [name, list, size] of [['position', p, 3], ['normal', n, 3], ['aData', d, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size)); g.setIndex(index)
  for (const [name, size] of [['iAt', 4], ['iTurn', 4], ['iWing', 3]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a) } g.instanceCount = 0; return g
}

const LOOK = {
  vertexHead: /* glsl */ `in vec4 iAt, iTurn; in vec3 iWing; out float vUp; ${turnBy}`,
  // iWing: how far the wings are up, how far their ends trail behind, how far they are drawn in
  vertex: /* glsl */ `
  vUp = p.y - 0.12;
  if (aData.x == ${WING}.0) { float u = aData.y, s = aData.w, x = abs(p.x) - 0.7, a = iWing.x - iWing.y * u * u, b = iWing.x - 2.0 * iWing.y * u * u, near = 1.0 - 0.42 * iWing.z * u; p = vec3(s * (0.7 + x * cos(a) * near), p.y + x * sin(a) * near, p.z + 4.6 * iWing.z * u * u); n = vec3(-s * sin(b), cos(b), 0.12); vUp = 1.0; }
  vHere = p; n = turnBy(iTurn, n); at.xyz = turnBy(iTurn, p * iAt.w) + iAt.xyz;`,
  sheet: /* glsl */ `in float vUp;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  int what = int(vData.x + 0.5); float g = grain(vHere, 5.0); vec3 steel = vec3(0.012, 0.022, 0.062) * (0.8 + 0.5 * g), dark = vec3(0.030, 0.024, 0.024);
  if (what == ${BODY}) { float head = smoothstep(0.46, 0.30, vData.y), below = smoothstep(0.12, -0.20, vUp); vec3 pale = mix(vec3(0.62, 0.50, 0.38), vec3(0.40, 0.105, 0.035), head * smoothstep(0.08, 0.20, vData.y)), c = mix(steel, pale, below); return Sheet(c, c * 0.3, 0.06, mix(0.30, 0.75, below), 0.0, 0.3, vec3(0.0)); }
  float quills = 0.5 + 0.5 * sin(vData.z * 21.0 + vData.y * 9.0), px = fwidth(vData.z * 21.0); vec3 c = under ? mix(vec3(0.085, 0.066, 0.058), dark, smoothstep(0.25, 0.0, vData.z)) : mix(steel, dark, 0.5); c *= mix(1.0, 0.72 + 0.4 * quills, smoothstep(2.0, 0.6, px));
  return Sheet(c, vec3(0.20, 0.085, 0.040) * (0.55 + 0.45 * quills), 0.22, 0.50, 0.0, 0.3, vec3(0.0));
}`,
}

export class Swallows {
  static async open(base, places, shared) { return new this(shared, places) }
  constructor(shared, { drawing: where } = {}) {
    this.scene = new THREE.Mesh(swallow(), skin(shared, LOOK, { attributes: { aData: true } }, null, { keep: [0.30, 0.30, 0.30] })); this.scene.frustumCulled = false; this.scene.visible = false
    this.swarm = new Swarm(where); this.turn = new THREE.Quaternion(); this.basis = new THREE.Matrix4(); this.axes = [0, 1, 2].map(() => new THREE.Vector3())
  }
  update(dt, story, events, { camera }) { this.swarm.step(dt, story, events, camera.position.toArray()); this.scene.visible = this.swarm.many > 0; if (this.scene.visible) this.write(this.swarm) }

  write({ birds, many, where: { size } }) {
    const { iAt, iTurn, iWing } = this.scene.geometry.attributes, { turn: q, basis, axes: [x, y, z] } = this
    for (let i = 0; i < many; i++) {
      const b = birds[i], w = b.work, c = Math.cos(b.phase); z.fromArray(b.dir).negate(); y.fromArray(b.up); x.crossVectors(y, z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); y.crossVectors(z, x); q.setFromRotationMatrix(basis.makeBasis(x, y, z))
      iAt.setXYZW(i, b.at[0], b.at[1], b.at[2], b.size * Math.min(1, 0.35 + b.t * 3) * lerp(1, size, b.set)); iTurn.setXYZW(i, q.x, q.y, q.z, q.w); iWing.setXYZ(i, 0.14 + 0.86 * w * Math.sin(b.phase), 0.42 * w * c, clamp(0.55 * (1 - w) + 0.45 * w * Math.max(0, c)))
    }
    this.scene.geometry.instanceCount = many; for (const a of [iAt, iTurn, iWing]) a.needsUpdate = true
  }
}
