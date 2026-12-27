// A snail with a drop of water on its shell. It sits once in every world where nobody would look, and it was there before us. Its shape is reckoned here: a tube that grows by the same share with every turn is the shell, and a slug with four stalks lives in it.
// Come too near and it draws its eyes in; hang still and they come out again, one after the other, and turn to us.
import * as THREE from 'three'
import { bead } from './beads.js'
import { TAU, add, clamp, cross, lerp, scale, smooth, toward, unit } from './maths.js'
import { skin } from './skin.js'

const TURNS = 4.3, GROWS = 2.05, SEEN = 170, SHY = 15          // turns of the shell and how much wider each is than the one before; cm: from where it can be seen, and how near is too near
const DROP = { at: [-0.20, 1.71, 0.34], up: [-0.10, 0.98, -0.12], r: 0.30 }

/** Its own axes: x to its right, y up, z backwards. aData: what it is (0 skin, 1 shell, -1 eye), then for the skin how far along a stalk, for the shell the turn and the place around the tube; w: which stalk, 1 to 4, or 0. aRoot: where the stalk grows. */
function shape() {
  const at = [], normal = [], data = [], root = [], index = [], put = (p, n, d, r = [0, 0, 0]) => { at.push(...p); normal.push(...unit(n)); data.push(...d); root.push(...r); return at.length / 3 - 1 }
  const grid = (rows, round) => { const n = at.length / 3 - rows * round; for (let i = 0; i < rows - 1; i++) for (let k = 0; k < round; k++) { const a = n + i * round + k, b = n + i * round + ((k + 1) % round); index.push(a, a + round, b, b, a + round, b + round) } }
  // the shell. Its axis points to the right and a little up and back; it grows over the back and the top to the front
  const axis = unit([0.90, 0.30, 0.22]), X = unit(cross([0, 1, 0], axis)), Y = cross(axis, X), steps = 190, round = 22, middle = [-0.12, 1.02, 0.42]
  for (let i = 0; i < steps; i++) {
    const s = i / (steps - 1), th = -TAU * TURNS * (1 - s), k = GROWS ** (th / TAU), a = th + Math.PI + 0.75, out = add(scale(X, -Math.cos(a)), scale(Y, Math.sin(a))), lip = 1 + 0.10 * smooth(0.985, 1, s)
    for (let j = 0; j < round; j++) {
      const w = (j / round) * TAU, c = Math.cos(w), d = Math.sin(w), rib = 1 + 0.012 * Math.sin(th * 26) * smooth(0, 0.6, s), r = 0.50 * k * rib * lip
      put(add(middle, add(scale(out, 0.52 * k + c * r), scale(axis, 0.62 - 0.98 * k + d * r * 0.92))), add(scale(out, c), scale(axis, d)), [1, s, j / round, 0])
    }
  }
  grid(steps, round)
  // the body: a foot that is flat below, a neck that rises, a round head
  const along = 40, cap = 10, rows = along + cap, ring = 28
  for (let i = 0; i < rows; i++) {
    const u = Math.min(1, i / along), e = (Math.max(0, i - along) / (cap - 1)) * (Math.PI / 2), round = Math.cos(e), rise = smooth(0.60, 1, u), z = lerp(2.55, -1.86, u) - 0.34 * Math.sin(e), low = 0.42 * rise * rise + 0.20 * (1 - round)
    const wide = Math.max(1e-3, 0.52 * Math.sin(Math.PI * Math.min(0.5, 0.012 + 0.62 * u)) ** 0.9 * lerp(1, 0.62, smooth(0.55, 0.95, u)) * round), high = Math.max(1e-3, lerp(0.05, 0.76, smooth(0.0, 0.5, u)) * lerp(1, 0.80, smooth(0.6, 0.95, u)) * round), lean = e > 0 ? -Math.sin(e) / 0.34 : u < 0.4 ? 0.9 : 0
    for (let j = 0; j < ring; j++) { const w = (j / ring) * TAU, c = Math.cos(w), d = Math.sin(w), skirt = 1 + 0.17 * (1 - rise) * Math.exp(-(((d + 0.10) / 0.16) ** 2)); put([c * wide * skirt, 0.05 + low + (d > 0 ? d * high : d * lerp(0.05, 0.6 * high, rise)), z], [(c * round) / wide, ((d > 0 ? d : d * lerp(5, 1.6, rise)) * round) / high, lean], [0, 0, u, 0]) }
  }
  grid(rows, ring)
  // the soft collar that fills the mouth of the shell
  const collar = [-0.22, 0.66, 0.0], m = 12, r = [0.47, 0.50, 0.46]; for (let i = 0; i < m; i++) for (let j = 0; j < ring; j++) { const a = (i / (m - 1)) * Math.PI, w = (j / ring) * TAU, q = [Math.sin(a) * Math.cos(w), Math.cos(a), -Math.sin(a) * Math.sin(w)]; put(q.map((v, k) => v * r[k] + collar[k]), q.map((v, k) => v / r[k]), [0, 0, 0.45, 0]) }
  grid(m, ring)
  // two long stalks with the eyes, and two short ones that feel
  for (const [id, x, y, z, way, long, thick] of [[1, 0.15, 0.98, -1.86, [0.34, 0.84, -0.42], 1.12, 0.056], [2, -0.15, 0.98, -1.86, [-0.34, 0.84, -0.42], 1.12, 0.056], [3, 0.15, 0.64, -2.08, [0.34, -0.10, -0.93], 0.32, 0.040], [4, -0.15, 0.64, -2.08, [-0.34, -0.10, -0.93], 0.32, 0.040]]) {
    const n = 22, m = 10, go = unit(way), side = unit(cross(go, [0, 0, 1])), up = cross(side, go), base = [x, y, z]
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1), eye = id < 3, bulb = eye ? 0.050 * Math.exp(-(((s - 0.955) / 0.05) ** 2)) : 0.012 * smooth(0.7, 0.95, s), end = clamp((s - 0.95) / 0.05), r = Math.max(1e-3, (thick * lerp(1.9, 0.62, s ** 0.45) + bulb) * Math.sqrt(1 - end * end))
      for (let j = 0; j < m; j++) { const w = (j / m) * TAU, out = add(scale(side, Math.cos(w)), scale(up, Math.sin(w))); put(add(base, add(scale(go, s * long), scale(out, r))), add(scale(out, Math.sqrt(1 - end * end)), scale(go, end * 1.2)), [eye && s > 0.94 ? -1 : 0, s, 0.95, id], base) }
    }
    grid(n, m)
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', at, 3], ['normal', normal, 3], ['aData', data, 4], ['aRoot', root, 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n))
  g.setIndex(index); return g
}

const SNAIL = {
  // uOut: how far each of the four stalks is out; uTurn: where the eyes look, in its own axes; uCreep: a wave that runs through the foot
  vertexHead: /* glsl */ `uniform vec4 uOut; uniform vec3 uTurn; uniform float uCreep; in vec3 aRoot;`,
  vertex: /* glsl */ `
  if (aData.w > 0.5) {
    int i = int(aData.w) - 1; float s = aData.y, o = uOut[i]; vec3 q = p - aRoot; q *= mix(0.10, 1.0, o); q += uTurn * s * s * 0.42 * o; q += 0.05 * s * s * o * vec3(sin(uCreep * 1.7 + aData.w * 2.1), 0.0, sin(uCreep * 1.3 + aData.w)); q.xz *= mix(1.35, 1.0, o);
    p = aRoot + q;
  } else if (aData.x < 0.5) p.y += 0.018 * sin(9.0 * p.z + 2.2 * uCreep) * smoothstep(0.30, 0.05, p.y);
  vHere = p; at = modelMatrix * vec4(p, 1.0);`,
  sheet: /* glsl */ `
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  if (vData.x < -0.4) return Sheet(vec3(0.010, 0.009, 0.012), vec3(0.0), 0.0, 0.2, 1.0, 0.10, vec3(0.0));
  if (vData.x > 0.5) {      // horn, thin and warm, with brown bands along the turns and the fine lines of its growth across them
    float turn = vData.y, w = vData.z, old = 1.0 - turn, g = grain(vHere, 9.0), lines = 0.5 + 0.5 * sin(turn * 760.0 + 5.0 * g), band = exp(-pow((w - 0.13 - 0.02 * g) / 0.045, 2.0)) + 0.75 * exp(-pow((w - 0.90 + 0.02 * g) / 0.06, 2.0)) + 0.5 * exp(-pow((w - 0.27) / 0.025, 2.0));
    vec3 horn = mix(vec3(0.62, 0.36, 0.13), vec3(0.76, 0.56, 0.30), smoothstep(0.3, 0.9, g)); horn = mix(horn, vec3(0.42, 0.20, 0.08), 0.65 * smoothstep(0.35, 1.0, old)); vec3 c = mix(horn, vec3(0.105, 0.040, 0.018), clamp(band, 0.0, 0.92)) * mix(0.82, 1.06, lines);
    n = normalize(n + 0.07 * (lines - 0.5) * vec3(0.3, 0.1, 1.0)); return Sheet(c, c * c * vec3(1.9, 1.3, 0.8), 0.30, 0.30, 0.55, 0.16, vec3(0.0));
  }
  // skin, wet, in fine tiles, paler at the edge of the foot, darker along the neck and on the stalks
  vec3 q = vHere * vec3(1.0, 1.0, 0.62); float a = cells(q, 17.0), b = grain(vHere, 24.0), stalk = step(0.5, vData.w), dark = max(smoothstep(0.55, 1.0, vData.z) * smoothstep(0.35, 0.95, vHere.y), 0.75 * stalk), hill = smoothstep(0.52, 0.10, a);
  vec3 c = mix(vec3(0.50, 0.41, 0.30), vec3(0.24, 0.19, 0.155), dark) * mix(mix(0.62, 1.10, hill), 0.95, 0.7 * stalk) * mix(0.85, 1.1, grain(vHere, 3.0)); float px = length(fwidth(q)) * 17.0;
  n = normalize(n + (1.0 - stalk) * smoothstep(1.2, 0.3, px) * 0.42 * (vec3(cells(q + vec3(0.02, 0.0, 0.0), 17.0), cells(q + vec3(0.0, 0.02, 0.0), 17.0), cells(q + vec3(0.0, 0.0, 0.02), 17.0)) - a) * 3.0 + 0.08 * (vec3(b) - 0.5)); return Sheet(c, c * vec3(1.35, 1.0, 0.72), 0.34, 0.45, 0.85, 0.15, vec3(0.0));
}`,
}

export class Snail {
  static async open(base, places, shared) { return new Snail(shared) }

  constructor(shared) {
    const u = (value) => ({ value }), g = shape(), own = this.own = { uOut: u(new THREE.Vector4(1, 1, 1, 1)), uTurn: u(new THREE.Vector3()), uCreep: u(0) }
    this.scene = new THREE.Group(); this.mesh = new THREE.Mesh(g, skin(shared, SNAIL, { attributes: { aData: true } }, null, { uniforms: own, keep: [0.15, 0.15, 0.15] })); this.mesh.frustumCulled = false; this.body = new THREE.Group(); this.body.add(this.mesh); this.scene.add(this.body)
    this.drop = bead(shared, this.body.matrixWorld, DROP.at, unit(DROP.up), DROP.r); this.clear = new THREE.Scene(); this.clear.add(this.drop)
    this.out = [1, 1, 1, 1]; this.t = 0; this.fright = this.met = -99; this.at = [0, 0, 0]
  }

  /** at: where its foot is, up: away from what it sits on, ahead: where it is going. */
  set({ at, up, ahead }) {
    const y = unit(up), x = unit(cross(ahead, y)), z = cross(x, y); this.at = at; this.up = y
    this.body.matrixAutoUpdate = false; this.body.matrix.makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)).setPosition(...at); this.body.updateMatrixWorld(true); this.back = this.body.matrix.clone().invert()
  }

  update(dt, story, events, { camera }) {
    if (story.snail !== this.place) this.set(this.place = story.snail)
    const eye = camera.position, far = Math.hypot(eye.x - this.at[0], eye.y - this.at[1], eye.z - this.at[2]); this.scene.visible = this.drop.visible = far < SEEN
    for (const e of events) if (e.name === 'found' && e.what === 'snail') this.met = this.t
    if (far > SEEN) return
    this.t += dt; const { t, own } = this, shy = far < SHY && (t - this.fright > 9 || story.bird.speed > 12); if (shy) this.fright = t      // it gets used to who hangs still
    const since = t - this.fright, greets = t - this.met < 3.2
    this.out = this.out.map((o, i) => { const later = since - 1.1 - [0, 0.75, 0.3, 0.2][i], to = greets ? 1.12 : since < 0.9 ? 0.02 : clamp(later / 1.6); return lerp(o, to, toward(since < 0.9 && !greets ? 16 : 3.5, dt)) })
    own.uOut.value.fromArray(this.out); own.uCreep.value += dt * (greets ? 2.4 : 1)
    const to = new THREE.Vector3(eye.x, eye.y, eye.z).applyMatrix4(this.back).add(new THREE.Vector3(0, -1.9, 2.0)).normalize(); own.uTurn.value.lerp(greets || far < 60 ? to : ZERO, toward(greets ? 5 : 1.6, dt))      // and it looks who is there
  }
}
const ZERO = new THREE.Vector3()
