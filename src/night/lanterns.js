// Bells in which fireflies live are lanterns: their thin petals glow (lantern() in ../forest.js), and they light what hangs round them (glow.js). How bright each is follows from how many live in it.
import * as THREE from 'three'
import { clamp, seeded, smooth, toward, turn } from '../maths.js'
import { glowOf } from './glow.js'

const SHAPES = ['trumpet_kit_open', 'trumpet_kit_half', 'trumpet_kit_bud'], WIDE = 256
export const RESTS = 40                                      // so many have a place of their own in one bell

/** Puts light i (of eight) of shape s where lantern() in ../forest.js looks for it: it takes four at a time. */
export function lamp(rows, s, i, x, y, z, w) { const c = i & 3, r = s * 8 + (i >> 2); rows[r].setComponent(c, x); rows[r + 2].setComponent(c, y); rows[r + 4].setComponent(c, z); rows[r + 6].setComponent(c, w) }

/** How bright a bell is in which n live: one is a glimmer, five a night light, fifteen a lamp, thirty a feast. */
export const bright = (n) => 1.9 * (1 - Math.exp(-n / 20))

export class Lanterns {
  static glows = true
  static async open(base, places, shared) { return new Lanterns(shared) }

  constructor(shared) {
    this.glow = glowOf(shared); this.shared = shared; this.bells = this.live = null; this.awake = 1
    const table = (Type, h, format, type) => Object.assign(new THREE.DataTexture(new Type(WIDE * h * (format === THREE.RedFormat ? 1 : 4)), WIDE, h, format, type), { unpackAlignment: 1, needsUpdate: true })
    shared.uBells.value = table(Uint8Array, 96, THREE.RedFormat, THREE.UnsignedByteType); shared.uLit.value = table(Float32Array, 3, THREE.RGBAFormat, THREE.FloatType)
  }

  /** The bells of this forest, and where fireflies sit in them. */
  found({ forest: { set: { plants, kits }, shapes } }) {
    this.rests = SHAPES.map((name) => rests(shapes.find((s) => s.name === name))); this.rests.forEach((all, k) => all.slice(0, 8).forEach((r, i) => lamp(this.shared.uRests.value, k, i, ...r.at, r.lies)))
    this.bells = []; const which = this.shared.uBells.value.image.data, lit = this.shared.uLit.value.image.data
    for (let i = 0; i < plants.n && this.bells.length < WIDE - 1; i++) {
      const shape = SHAPES.indexOf(kits[plants.kit[i]].name); if (shape < 0) continue
      const at = [...plants.at.subarray(i * 3, i * 3 + 3)], q = [...plants.turn.subarray(i * 4, i * 4 + 4)], scale = plants.scale[i], k = this.bells.length + 1, down = (cm) => turn(q, [0, -cm * scale, 0]).map((v, c) => v + at[c]), out = turn(q, [0, -1, 0])
      const from = (cm, soft, reach, more) => ({ at: down(cm), soft, reach, aim: out, more, had: 0 })
      this.bells.push({ plant: i, k, shape, scale, at, q, out, mouth: down(21.5), level: 0, n: 0, sits: 0, wants: 0, goal: 0, had: 0, coming: 0, since: 9, was: false, shown: 0, passes: 0, rich: 0, swarm: 0, swayed: 0, ex: 0, ey: 0, ez: 0, nx: 0, ny: 0, nz: 0, turn: new THREE.Quaternion(...q), foot: new THREE.Vector3(...at), size: shapes.find((s) => s.name === SHAPES[shape]).extent, due: new Uint8Array(RESTS), lamps: [from(9, 9 * scale, 90, 0), from(19, 8 * scale, 105, 2.4)] })
      which[i] = k; lit.set([0, 0, 0, shape], k * 4); lit.set([...at, 1 / scale], (WIDE + k) * 4); lit.set(q, (2 * WIDE + k) * 4)
    }
    this.shared.uBells.value.needsUpdate = this.shared.uLit.value.needsUpdate = true; this.of = new Map()
  }

  /** The bell of a place where one drinks. */
  bell(target) {
    if (!this.of.has(target.id)) { let best = null, near = 6; for (const b of this.bells) { const d = Math.hypot(b.mouth[0] - target.mouth[0], b.mouth[1] - target.mouth[1], b.mouth[2] - target.mouth[2]); if (d < near) { near = d; best = b } } this.of.set(target.id, best) }
    return this.of.get(target.id)
  }

  async settle(stage) { if (!this.bells) this.found(stage) }

  update(dt, story, events, stage) {
    if (!this.bells) this.found(stage)
    const { shared, glow } = this, data = shared.uLit.value.image.data, hush = story.hush ?? 0, { x, y, z, w: run } = shared.uWave.value, still = 3 * (1 - smooth(380, 620, run)); let changed = false
    this.awake += (1 - 0.94 * smooth(0, 1, hush) - this.awake) * toward(hush > 0.5 ? 16 : 7, dt); shared.uGlows.value.x = this.awake
    for (const b of this.bells) b.wants = b.swarm = 0
    for (const t of story.targets) { const lit = story.lit?.get(t.id), n = lit ? lit.n : story.rich?.has(t.id) ? 8 : 0; if (n) { const b = this.bell(t); if (b) { b.wants = n; b.swarm = story.rich?.has(t.id) ? 1 : 0 } } }
    for (const b of this.bells) {
      if (b.rich !== b.swarm) b.rich = Math.abs(b.swarm - b.rich) < 0.01 ? b.swarm : b.rich + (b.swarm - b.rich) * toward(1.6, dt)
      if (b.wants !== b.goal) { b.had = Math.min(b.goal, b.wants); b.goal = b.wants; b.since = 0 }
      // those that are still on their way have no light on the petals yet: it comes up as they pass the mouth. The fireflies count them anew in every step, and in the first they have not yet
      const here = b.since > 0 ? Math.max(b.had, b.goal - b.coming) : b.had; if (b.coming) b.coming = 0
      let passes = 0; if (run > 0 && b.level < 1) { const m = b.mouth, X = m[0] - x, Y = m[1] - y, Z = m[2] - z, d = Math.sqrt(X * X + Y * Y + Z * Z) - run; passes = still * (1 - b.level) * Math.exp((-d * d) / (d > 0 ? 900 : 10000)); if (passes < 0.02) passes = 0 }      // the wave of light passes: each of them is a lantern for a moment, quickly bright and slowly dark
      const live = b === this.live; let sits = live ? 8 : b.n; if (b.goal > 0 && !live) for (let k = 0; k < 8; k++) if (b.due[k]) { sits = Math.min(sits, k); break }
      if (b.since > 6 && b.n === here && b.sits === sits && b.was === live && b.passes === passes) continue
      b.sits = b.was === live && !live ? b.sits + clamp(sits - b.sits, -16 * dt, 16 * dt) : sits; b.was = live
      b.since += dt; b.n = Math.abs(here - b.n) < 0.01 ? here : b.n + (here - b.n) * toward(9, dt); b.level = bright(b.n) * (1 + (b.goal > b.had && !story.calm ? 0.30 * smooth(0, 0.35, b.since) * (1 - smooth(0.45, 1.5, b.since)) : 0))      // it shines out for a moment, and settles
      const i = b.k * 4; b.passes = passes; data[i] = Math.max(b.level, passes); data[i + 1] = b.sits; data[i + 2] = 0.34 + 0.12 * Math.exp(-b.n / 3); data[i + 3] = live ? 3 : b.shape; changed = true
    }
    if (changed) shared.uLit.value.needsUpdate = true
    // the coarse picture follows, one bell for each picture
    let far = null, most = 0.012; for (const b of this.bells) { const d = Math.abs(b.level - b.shown); if (d > most) { most = d; far = b } }
    if (far) { far.shown = far.level; glow.shine(far.lamps[0], far.level); glow.shine(far.lamps[1], 0.7 * far.level) }
    glow.show(stage.renderer)
  }

  film() {}
  free() { this.bells = this.live = null }
}

/** Where fireflies rest in a bell of this shape: by turns deep in the throat and a third of the way down, each on the wall as it really is. at: the place, in: the way into the room, lies: how far from upright they sit. */
function rests({ extent, attributes: { position, normal, aFront } }) {
  const any = seeded(5), p = position.array, n = normal.array, wall = []; for (let i = 0; i < position.count; i++) { const y = (p[i * 4 + 1] / 32767) * extent, f = [0, 1, 2].map((k) => aFront.array[i * 4 + k] ** 2); if (y < -5.4 && y > -18 && f[0] > f[1] * 0.9) wall.push([(p[i * 4] / 32767) * extent, y, (p[i * 4 + 2] / 32767) * extent, i]) }
  const all = []; while (all.length < RESTS) {
    const k = all.length; let best = null, room = -1
    for (let c = 0; c < 9; c++) {                              // of nine places by chance the one that is farthest from the others
      const a = any() * 6.2832, h = k % 2 ? 9.6 + 5 * any() ** 1.3 : 6.0 + 3.2 * any(), x = Math.cos(a), z = Math.sin(a); let on = null, near = Infinity
      for (const q of wall) { const r = Math.hypot(q[0], q[2]), d = ((q[0] / r - x) ** 2 + (q[2] / r - z) ** 2) * r * r + (q[1] + h) ** 2; if (d < near) { near = d; on = q } }
      const free = Math.min(5, ...all.map(({ at }) => Math.hypot(at[0] - on[0], at[1] - on[1], at[2] - on[2]))) + any(); if (free > room) { room = free; best = on }
    }
    const i = best[3], r = Math.hypot(best[0], best[2]), side = Math.sign(n[i * 4] * best[0] + n[i * 4 + 2] * best[2]) || 1, into = [-n[i * 4], -n[i * 4 + 1], -n[i * 4 + 2]].map((v) => (v * side) / 127)
    all.push({ at: [best[0], best[1], best[2]], into, lies: any() < 0.2 ? any() * 6.2832 : (any() + any() + any() - 1.5) * 1.5, r })
  }
  return all
}
