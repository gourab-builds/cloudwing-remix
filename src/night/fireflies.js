// The fireflies: in rows that show the way, round us, into bells and out of them, blown away, and hundreds of loose ones that make the depth of the night. And the light that ours throw on everything near us.
import * as THREE from 'three'
import { TAU, clamp, lerp, seeded, smooth, toward } from '../maths.js'
import { Beetles } from './beetle.js'
import { Lanterns, RESTS, lamp } from './lanterns.js'
import { Sparks } from './sparks.js'
import { MOON } from './rules.js'

const LOOSE = 950, MOVERS = 170, HOME = 240, FULL = 15          // so many at once: loose in the garden; with something to do; over the clearing at the end; round us
const [FREE, HANGS, OURS, INTO, OUT, LOST, AHEAD] = [0, 1, 2, 3, 4, 5, 6], WARM = [1, 1, 0.9, 1, 0.9, 0.8, 1]
const STEP = 0.14, ROUND = 1.5                               // seconds from one of a row to the next, and until the light starts at the first again
const WEIGHT = [1.9, 0.8, 0.34], LEAST = [0.42, 0.14, 0.05]      // how bright a row is at its height and between two lights: the one that leads on from here, and the ones after it
const CLEARING = -1190, FOOT = -46                           // where those that are home rise, and how high its meadow is there
const SWARM = 28                                            // so many dance round a bell that is rich
const BEAT = 1.4                                             // seconds, when all of them blink as one
const RING = 22                                             // cm round the moon, over the clearing
const PASS = [[-0.42, 30], [0.30, 38], [-0.12, 24], [-0.68, 36], [0.12, 46], [-0.30, 52], [0.50, 27]]      // the near ones at the end: how far to the right of the moon, as a share of how far away, and that in cm
const NONE = [], WAITS = 1e6, EDGE = [0.80, 0, 0.90, 0.74]

const span = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z)      // Math.hypot packs every number it is given into a box of its own: for hundreds of them, in every picture
/** A firefly's light: up in 0.15 s, down in 0.7. */
const swell = (t) => (t <= 0 ? 0 : t < 0.15 ? smooth(0, 0.15, t) : Math.exp(-(t - 0.15) / 0.24) * (1 - smooth(0.6, 1.1, t)))

export class Fireflies {
  static async open(base, places, shared, stage) { return new Fireflies(places, shared, stage) }

  constructor(places, shared, { lens, quality }) {
    const r = this.any = seeded(91), n = this.loose = Math.round(LOOSE * (quality.detail > 0.6 ? 1 : 0.55)); this.shared = shared; this.places = places
    this.sparks = new Sparks(shared, lens, n + MOVERS + HOME + 320); this.beetles = new Beetles(shared, ...(quality.detail > 0.6 ? [30, 12] : [14, 7])); this.clear = new THREE.Scene(); this.clear.add(this.beetles.mesh, this.beetles.smoke)      // the beetles too, though one cannot look through them: so the copy that is taken before has only what stands behind them, and their light falls on that (sparks.js)
    this.all = Array.from({ length: MOVERS }, () => ({ kind: FREE, t: 0, late: 0, long: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, qx: 0, qy: 0, qz: 0, tx: 0, ty: 0, tz: 0, light: 0, way: 0, far: 0, a: r(), b: r(), c: r(), row: 0, k: 0, slot: 0, hx: 0, hy: 0, hz: 0, bell: null, rest: 0, turns: 0, fresh: 0, seen: 0, open: 0, hue: r() }))
    const own = seeded(23); this.dance = Array.from({ length: SWARM }, () => [own(), own(), own(), own()]); this.homes = Array.from({ length: HOME }, () => [own() * TAU, own(), own(), own()]); for (let i = 3; i < HOME; i += 3) { const q = this.homes[i], p = this.homes[i - 1 - (i % 2)]; q[0] = p[0] + 0.5 * (own() - 0.5); q[1] = clamp(p[1] + 0.035 * (own() - 0.5), 0, 1); q[2] = clamp(p[2] + 0.3 * (own() - 0.5)) }      // where each of those that are home flies: by chance, a third of them close to another
    this.one = { x: 0.5, y: 0.5, z: 0.5, d: 0.5, ahead: 0.5, vx: 0.5, vy: 0.5, vz: 0.5, light: 0.5, warm: 0.5, glow: 0.5, sits: 0.5, core: 0.5, size: 0.5, flies: 0.5, room: 0.5, level: 0.5, soft: 0.5, melts: 0.5, X: 0.5, Y: 0.5, Z: 0.5, r: 0.5, bright: 0.5, own: 0.5, wide: 0.5, right: 0.5, over: 0.5 }      // what body(), glint(), put() and mist() are to paint. As arguments all these numbers would be packed into a box each, hundreds of times in every picture
    this.beats = new Float64Array(3); this.apart = new Float64Array(3); this.where = new WeakMap(); this.nth = new WeakMap(); this.pulse = this.many = 0; this.slots = new Uint8Array(64); this.frame = 0; this.alight = 1; this.since = 99; this.waved = 99; this.wave = new THREE.Vector3(); this.count = 0; this.power = 0; this.early = 0; this.due = 0; this.mid = new THREE.Vector3(0, 5, -12); this.eye = new THREE.Vector3(); this.go = new THREE.Vector3(); this.was = null; this.gone = new THREE.Vector3(); this.wind = new THREE.Vector3(); this.looked = new THREE.Vector3()
    this.R = new THREE.Vector3(1, 0, 0); this.U = new THREE.Vector3(0, 1, 0); this.F = new THREE.Vector3(0, 0, -1); this.head = new THREE.Vector3(); this.spine = new THREE.Vector3(); this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.m = new THREE.Vector3(); this.o = new THREE.Vector3(); this.held = new THREE.Quaternion(); this.new = true
  }

  /** Places in free air for the loose ones: most of them low, between the ferns. */
  found({ story: { air } }) {
    const r = seeded(17), all = this.at = new Float32Array(this.loose * 8), p = [0, 0, 0]
    for (let i = 0; i < this.loose; i++) {
      for (let k = 0; k < 40; k++) { const u = r(); p[0] = lerp(-138, 148, r()); p[1] = u < 0.8 ? lerp(-104, -6, (u / 0.8) ** 1.25) : lerp(-6, 74, ((u - 0.8) / 0.2) ** 1.6); p[2] = lerp(66, -1120, r()); if (air.clear(p) > 5) break }
      all.set([...p, r(), lerp(3.6, 7.2, r()), r(), r() * TAU, 0.35 + 1.1 * r() ** 2.2], i * 8)
    }
  }

  // ---- one of them ----

  take(kind) {
    let m = null; for (const q of this.all) if (q.kind === FREE) { m = q; break }
    if (!m) { for (const q of this.all) if (q.kind === LOST && (!m || q.t > m.t)) m = q; m ??= this.all[0]; this.leave(m) }
    m.kind = kind; m.t = m.late = m.light = m.way = m.vx = m.vy = m.vz = m.turns = m.open = 0; m.long = 1; m.bell = null; return m
  }
  leave(m) { if (m.kind === OURS || m.kind === OUT) this.slots[m.slot] = 0; if (m.bell && m.kind === INTO) m.bell.due[m.rest] = 0; m.kind = FREE }
  /** It joins us. */
  join(m) { let s = 0; while (this.slots[s] && s < 63) s++; this.slots[s] = 1; m.slot = s; m.kind = OURS; m.t = 0; m.qx = m.x - this.eye.x; m.qy = m.y - this.eye.y; m.qz = m.z - this.eye.z; m.vx -= this.go.x; m.vy -= this.go.y; m.vz -= this.go.z; m.fresh = 1 }
  /** It lets go of what it did and is carried away. wind: also with it, one more than the other. */
  drop(m, v, dark, wind = null) { if (m.kind === OURS) { m.vx += this.go.x; m.vy += this.go.y; m.vz += this.go.z } this.leave(m); m.kind = LOST; m.t = 0; const a = this.any() * TAU, y = this.any() * 1.6 - 0.5, h = Math.sqrt(Math.max(0, 1 - y * y * 0.4)); m.vx = m.vx * 0.5 + v * h * Math.cos(a); m.vy = m.vy * 0.5 + v * y; m.vz = m.vz * 0.5 + v * h * Math.sin(a); m.long = dark; m.way = m.light; if (wind) { const u = 0.1 + 1.5 * this.any(); m.vx += wind.x * u; m.vy += wind.y * u; m.vz += wind.z * u } }

  /** Into a bell, where the place `rest` is its own. from now on; long: seconds until it has arrived. */
  send(m, bell, rest, late, long) {
    if (m.kind === OURS) { m.vx += this.go.x; m.vy += this.go.y; m.vz += this.go.z } if (m.kind === OURS || m.kind === OUT) this.slots[m.slot] = 0
    m.kind = INTO; m.t = 0; m.late = late; m.long = long; m.bell = bell; m.rest = rest; if (rest < RESTS) bell.due[rest] = 1; m.turns = m.way = m.far = 0
  }

  /** All that circle us go into a bell where `had` sit already, in one spiral. As with the seeds of a sunflower the next one is always a golden angle on, so none hides another or flies through it; only on the last half each turns off to its own seat. */
  file(b, rests, had, plants) {
    const { p } = this, off = (a) => a - TAU * Math.round(a / TAU), late = 0.032, long = 0.71, way = 1.45 * TAU, on = 2.39996 + (1.25 * way * late) / (0.75 * long); this.sway(b, plants)
    const least = (all, cost) => all.splice(all.reduce((i, q, k) => (cost(q) < cost(all[i]) ? k : i), 0), 1)[0], ours = this.all.filter((m) => m.kind === OURS).map((m) => { this.into(b, p.set(m.x, m.y, m.z), p); return [m, Math.atan2(p.z, p.x)] }), n = ours.length
    let best = null; for (let i = 0; i < 24; i++) {              // of 24 ways to turn the whole figure the one that brings them nearest to their seats
      const seats = ours.map((_, k) => { const { at } = rests[(had + k) % RESTS]; return [had + k, Math.atan2(at[2], at[0])] }), got = ours.map((_, k) => { const g = (TAU * i) / 24 + on * k, [r, a] = least(seats, (q) => Math.abs(off(q[1] - g - way))); return [g, r, off(a - g - way)] }), sum = got.reduce((s, q) => s + q[2] ** 2, 0); if (!best || sum < best.sum) best = { sum, got }
    }
    best?.got.forEach(([g, r, far], k) => { const [m] = least(ours, (q) => Math.abs(off(q[1] - g))); this.send(m, b, r, 0.02 + late * k, long); m.way = way; m.far = far }); return n
  }

  /** How far one of the many has come back since the owl looked away. own: 0 to 1, how long it takes to dare. */
  back(own) { return this.since > 4.2 ? 1 : this.since > 0 ? smooth(0, 0.5, this.since - 3.6 * own) : clamp(this.alight * 1.25 - 0.25 * own) }

  // ---- where things are in a bell ----

  /** The turn of a bell in the wind just now, and what we have pushed it; then hang() turns a place in the bell (cm of a bell of scale 1, y down is minus) into the place in the world, and into() the other way round. */
  sway(b, plants) {
    if (b.swayed === this.frame) return; b.swayed = this.frame; const t = this.shared.uWorld.value, f = plants.phase[b.plant], s = plants.sway[b.plant], s1 = Math.sin(2.1 * t + f), s2 = Math.sin(3.7 * t + 1.7 * f), s3 = Math.sin(9.3 * t + 2.9 * f), ex = s * (s1 + 0.18 * s3), ey = s * 0.35 * s2, ez = -s * (s2 + 0.14 * s3)
    b.nx = b.ny = b.nz = 0; for (const v of this.shared.uNudge.value) if (v.w === b.plant) { b.nx += v.x; b.ny += v.y; b.nz += v.z }
    b.ex = ex; b.ey = ey; b.ez = ez
  }
  hang(b, v) { const { x, y, z } = v, n = Math.min(1, (1.4 * span(x, y, z)) / b.size), ex = b.ex + n * b.nx, ey = b.ey + n * b.ny, ez = b.ez + n * b.nz; v.x = (x + ey * z - ez * y) * b.scale; v.y = (y + ez * x - ex * z) * b.scale; v.z = (z + ex * y - ey * x) * b.scale; return v.applyQuaternion(b.turn).add(b.foot) }
  into(b, v, to) { return to.copy(v).sub(b.foot).applyQuaternion(this.held.copy(b.turn).conjugate()).divideScalar(b.scale) }

  // ---- a step ----

  update(dt, story, events, stage) {
    const { shared, eye, go, sparks, beetles } = this, { camera } = stage; dt = this.dt = Math.min(dt, 0.05); this.story = story; if (!this.at) this.found({ story })
    const lanterns = this.lanterns ??= stage.parts.find((p) => p instanceof Lanterns), self = this.self ??= stage.parts.find((p) => p.veil && p.wings), plants = stage.forest.set.plants
    this.t = shared.uWorld.value
    // how we move, and how long the shutter is open
    this.gone.copy(go); if (this.was && dt > 0) { go.copy(camera.position).sub(eye).divideScalar(dt); if (go.lengthSq() > 3e6) { go.set(0, 0, 0); this.new = true } } else { go.set(0, 0, 0); this.new = true } eye.copy(camera.position); this.was = true
    this.looked.copy(this.F); camera.matrixWorld.extractBasis(this.R, this.U, this.F); this.F.negate(); this.frame++
    const shut = stage.lens.passes.smear.uniforms.uShutter.value * stage.undrawn; this.gap = stage.undrawn; this.slip = shut * go.length(); this.before = stage.lens.passes.smear.uniforms.uWas.value; this.shutter = stage.lens.passes.smear.uniforms.uShutter.value; this.ty = Math.tan((camera.fov * Math.PI) / 360); this.tx = this.ty * camera.aspect; this.spin = dt > 0 ? (shut * this.looked.distanceTo(this.F)) / dt : 0; this.glass = stage.lens.glass      // cm that we go, and how far we turn, while the shutter is open
    // the owl looks: all of them are dark at once, and come back one by one
    const looks = (story.hush ?? 0) > 0.5; this.alight = clamp(this.alight + (looks ? -dt / 0.2 : dt / 0.45)); this.since = looks ? 0 : this.since + dt; this.dim = smooth(0, 1, this.alight)
    for (const e of events) this.hear(e, story, lanterns, plants)
    const had = this.waved; if (!looks) this.waved += dt; this.run = this.waved > 0 && this.waved < 3.2 ? 620 * smooth(0, 1, (this.waved / 3.2) ** 0.7) + 1 : -1; if (had <= 0 && this.waved > 0) this.call()
    this.rows(story, dt); this.ring(story, dt); this.fly(dt, lanterns, plants)
    if (lanterns?.bells) { this.live(lanterns, plants); this.pools(lanterns) }
    this.strike((story.won ?? -1) - 4); this.drift(story); this.home(story); this.shine(dt, story, self)
    sparks.show(); beetles.show()
  }

  hear(e, story, lanterns, plants) {
    if (e.name === 'begin' || e.name === 'end') { for (const m of this.all) if (m.kind !== FREE) this.leave(m); this.slots.fill(0); this.waved = 99; this.early = 0; if (lanterns?.bells) for (const b of lanterns.bells) b.due.fill(0) }
    if (e.name === 'pollinated') { this.waved = -1.2; this.wave.set(...e.at) } if (e.name === 'back' && this.waved < 0) this.waved = 0      // the wave of light waits until we can see it, and holds its breath like all others while the owl looks
    if (e.name === 'touch' && e.target.kind === 'bell' && lanterns?.bells && !this.early) {      // as our beak goes in they already fly ahead of it
      const b = lanterns.bell(e.target); if (b) { lanterns.live = b; this.early = this.file(b, lanterns.rests[b.shape], story.lit?.get(e.target.id)?.n ?? 0, plants); this.due = 0 }
    }
    if (e.name === 'back' && this.early) { const b = lanterns.live; for (const m of this.all) if (m.kind === INTO && m.bell === b) { b.due[m.rest] = 0; this.join(m) } this.early = 0 }      // we let go before we had given anything: they turn round
    if (e.name === 'lost') {                                    // blown off like sparks: by the owl's wings away from her, else on along our way while we are held back
      const { wind, eye, go, F } = this, from = e.by === 'owl' && story.owl?.from; if (from) wind.set(eye.x - from[0], 0, eye.z - from[2]); else wind.copy(go); const fast = wind.length(); wind.multiplyScalar(fast > 30 ? 105 / fast : 0).addScaledVector(F, 75); let n = e.n
      for (const kind of this.early ? [INTO, OURS] : [OURS]) for (const m of this.all) if (m.kind === kind && (kind === OURS || m.rest < RESTS) && n > 0) { n--; this.drop(m, lerp(45, 190, this.any() ** 1.5), lerp(0.9, 2.1, this.any()), wind) } this.early = 0
    }
    if (e.name === 'rich') { const b = lanterns?.bells && lanterns.bell(e.target); let n = FULL - this.number(); for (; b && n > 0; n--) { this.sway(b, plants); const m = this.take(OUT), at = lanterns.rests[b.shape][n % RESTS].at; this.hang(b, this.p.set(at[0] * 0.9, at[1], at[2] * 0.9)); m.bell = b; m.rest = n % RESTS; m.x = this.p.x; m.y = this.p.y; m.z = this.p.z; m.late = 0.05 * n; m.long = lerp(0.65, 0.95, this.any()); m.light = 0.6; let s = 0; while (this.slots[s] && s < 63) s++; this.slots[s] = 1; m.slot = s } }
    if (e.name === 'sent') {
      const b = e.target && lanterns?.bells && e.target.mouth ? lanterns.bell(e.target) : null, ours = e.full ? Math.ceil(e.n / 2) : e.n
      if (e.why === 'gold' && b) {
        lanterns.live = b
        let k = this.early, had = Math.max(0, (story.lit.get(e.target.id)?.n ?? e.n) - e.n) + k; this.early = 0
        for (const m of this.all) if (m.kind === OURS && k < ours) { this.send(m, b, had++, 0.03 + 0.055 * k, lerp(0.85, 1.05, this.any())); k++ }
        for (; k < Math.min(e.n, 34); k++) this.send(this.take(INTO), b, had++, WAITS, 1)      // called out of the dark forest: they come with the wave
      } else if (e.why !== 'gold') for (let k = 0; k < Math.min(e.n, 30); k++) {
        const m = this.take(AHEAD), a = this.any() * TAU, s = 5 * Math.sqrt(this.any()); m.hx = m.x = e.at[0] + s * Math.cos(a); m.hy = m.y = e.at[1] + 3 * this.any(); m.hz = m.z = e.at[2] + s * Math.sin(a); m.late = 0.07 * k; m.long = lerp(2.6, 3.4, this.any())
      }
    }
  }
  /** Those that wait for the wave of light come, from all sides at once: two of three out of what we see before us, the others past us. */
  call() {
    const { eye, R, U, F, wave, any } = this; let k = 0
    for (const m of this.all) if (m.kind === INTO && m.late === WAITS) {
      const front = k++ % 4 < 3, a = any() * TAU, side = front ? 1.9 * any() - 0.95 : 1.6 * Math.cos(a), up = front ? 0.9 * any() - 0.62 : 0.7 * Math.sin(a), on = front ? lerp(70, 190, any()) : lerp(-60, 40, any()), far = front ? on : 90
      m.x = eye.x + F.x * on + (R.x * side + U.x * up) * far; m.y = eye.y + F.y * on + (R.y * side + U.y * up) * far; m.z = eye.z + F.z * on + (R.z * side + U.z * up) * far
      const x = wave.x - m.x, z = wave.z - m.z, h = span(x, z) || 1, turn = m.b < 0.5 ? 70 : -70; m.vx = (-z / h) * turn; m.vy = 25; m.vz = (x / h) * turn; m.late = m.t + 0.35 * any(); m.long = lerp(1.35, 1.95, any())
    }
  }
  number() { const { all } = this; let n = 0; for (let i = 0; i < all.length; i++) if (all[i].kind === OURS || all[i].kind === OUT) n++; return n }

  /** Every place of a row has one of them; what is taken flies to us. */
  rows(story, dt) {
    const { all, where, frame, nth } = this, rows = story.rows ?? NONE, on = toward(3, dt); this.pulse += dt
    for (let i = 0; i < rows.length; i++) if (!nth.has(rows[i])) { if (!i) this.pulse = this.many = 0; nth.set(rows[i], this.many++) }      // the wave starts with the first row, runs on through those after it, and draws them as it goes
    for (let i = 0; i < rows.length && i < 3; i++) for (let k = 0; k < rows[i].grains.length; k++) {
      const g = rows[i].grains[k]; let m = where.get(g)
      if (g.taken) { if (m) { where.delete(g); if (m.kind === HANGS) this.join(m) } continue }
      if (!m || m.kind !== HANGS) { m = this.take(HANGS); where.set(g, m); m.hx = m.x = g.at[0]; m.hy = m.y = g.at[1]; m.hz = m.z = g.at[2]; m.late = STEP * (k + 5 * nth.get(rows[i])); m.row = i; m.way = WEIGHT[i]; m.fresh = LEAST[i] }
      m.seen = frame; m.row = i; m.k = k; m.way += (WEIGHT[i] - m.way) * on; m.fresh += (LEAST[i] - m.fresh) * on
    }
    for (let i = 0; i < all.length; i++) if (all[i].kind === HANGS && all[i].seen !== frame) this.drop(all[i], 9, 0.7)
  }

  /** As many as the rules say circle us. */
  ring(story, dt) {
    if (this.early && (this.due += dt) > 1) this.early = 0
    const { all, eye, go, R, U, F, any } = this, want = (story.load ?? 0) - this.early; let n = this.number(), into = 1
    for (let k = 0; n < want && k < 15; k++, n++) { const m = this.take(OURS), a = any() * TAU; m.x = eye.x + 38 * Math.cos(a); m.y = eye.y - 14 + 20 * any(); m.z = eye.z + 38 * Math.sin(a); m.vx = go.x; m.vy = go.y; m.vz = go.z; this.join(m) }
    for (let i = 0; i < all.length && n > want; i++) if (all[i].kind === OURS) { this.drop(all[i], 24, 0.8); n-- }
    // with our head in a bell they stay round its mouth
    const t = story.visit; if (t?.kind === 'bell') { const d = (eye.x - t.mouth[0]) * t.out[0] + (eye.y - t.mouth[1]) * t.out[1] + (eye.z - t.mouth[2]) * t.out[2]; into = smooth(5, 17, d / t.scale) }
    this.near = lerp(this.near ?? into, into, toward(9, dt)); this.count = n; const { tx, ty } = this, full = n >= FULL ? 1 : 0, room = clamp(story.air.clear([eye.x, eye.y, eye.z]) / 13, 0.62, 1), quick = (1 + 0.75 * (this.full = lerp(this.full ?? full, full, toward(2, dt)))) * (story.calm ? 0.55 : 1), in_ = this.near, calm = Math.max(dt, 1e-4)
    const swift = 1 + 0.8 * smooth(60, 260, go.length()), lagX = -0.32 * (go.x - this.gone.x), lagY = -0.32 * (go.y - this.gone.y), lagZ = -0.32 * (go.z - this.gone.z)
    for (let i = 0; i < all.length; i++) {
      const m = all[i]; if (m.kind !== OURS) continue
      const s = m.slot, kind = s % 5, side = (s * 7) % 5 < 3 ? 1 : -1, w = side * (0.95 + 0.5 * m.b) * quick; m.turns += dt * w * (1 + 0.45 * Math.sin(0.83 * m.t + 9 * m.a)); const a = m.turns + s * 2.4, b1 = Math.sin(0.71 * m.t + 7 * m.c), b2 = Math.sin(1.13 * m.t + 5 * m.a); let r, u, f
      if (kind === 4) {                                         // round our head: past our eyes, and behind us
        const far = (13.5 + 4 * m.a + 1.2 * b1) * room, lean = 0.25 + 0.4 * m.b; r = far * Math.cos(a); f = far * Math.sin(a) + 4; u = far * lean * Math.cos(a + 5 * m.c) - 0.8 + 1.1 * b2
      } else {                                                   // round what we see: some before our eyes, most at its edges
        const e = kind === 1 ? 0.40 + 0.16 * b1 : EDGE[kind] + 0.13 * b1, k = kind === 3 ? 1.6 : 1; f = ((kind === 1 ? 17 : 11.5) + 3.4 * m.a + 1.7 * b2) * room * swift; r = e * Math.cos(a) * f * tx; u = (e * Math.sin(k * a + 3 * m.c) + 0.05) * f * ty
      }
      if (in_ < 1) { const g = a * 1.2, h = 10.5 + 3 * m.a; r = lerp(h * Math.cos(g), r, in_); u = lerp(h * Math.sin(g), u, in_); f = lerp(-3.5 + b1, f, in_) }
      const X = R.x * r + U.x * u + F.x * f, Y = R.y * r + U.y * u + F.y * f, Z = R.z * r + U.z * u + F.z * f
      if (this.new) { m.qx = X; m.qy = Y; m.qz = Z; m.vx = m.vy = m.vz = 0; m.tx = X; m.ty = Y; m.tz = Z }
      if (m.fresh) { m.tx = X; m.ty = Y; m.tz = Z; m.fresh = 0 }
      const k = lerp(9, 62, smooth(0, 1.1, m.t)), c = 2 * Math.sqrt(k), h = lerp(0.35, 0.9, smooth(0, 1.1, m.t)) / calm, buzz = 34 * (story.calm ? 0.3 : 1)
      m.vx += (k * (X - m.qx) + c * ((X - m.tx) * h - m.vx) + buzz * Math.sin(5.1 * m.t + 40 * m.a)) * dt + lagX; m.vy += (k * (Y - m.qy) + c * ((Y - m.ty) * h - m.vy) + buzz * Math.sin(4.3 * m.t + 40 * m.b)) * dt + lagY; m.vz += (k * (Z - m.qz) + c * ((Z - m.tz) * h - m.vz) + buzz * Math.sin(4.7 * m.t + 40 * m.c)) * dt + lagZ
      m.tx = X; m.ty = Y; m.tz = Z; m.qx += m.vx * dt; m.qy += m.vy * dt; m.qz += m.vz * dt
      const d = span(m.qx, m.qy, m.qz), least = 6.5; if (d < least && d > 0) { const o = (least - d) * 0.3 / d; m.qx += m.qx * o; m.qy += m.qy * o; m.qz += m.qz * o }
      m.x = eye.x + m.qx; m.y = eye.y + m.qy; m.z = eye.z + m.qz
    }
    this.new = false
  }

  /** All that have something to do move, and shine. */
  fly(dt, lanterns, plants) {
    const { all, p, t } = this
    for (let i = 0; i < all.length; i++) {
      const m = all[i]; if (m.kind === FREE) continue
      m.t += dt; const s = m.t - m.late
      if (m.kind === HANGS) {
        const x = m.hx + 0.55 * Math.sin(1.31 * t + 40 * m.a) + 0.22 * Math.sin(3.7 * t + 30 * m.b), y = m.hy + 0.42 * Math.sin(1.07 * t + 50 * m.b) + 0.25 * Math.sin(2.9 * t + 20 * m.c), z = m.hz + 0.55 * Math.sin(1.19 * t + 60 * m.c) + 0.22 * Math.sin(3.3 * t + 30 * m.a), wave = this.pulse - m.late
        m.x = x; m.y = y; m.z = z; m.light = wave <= 0 ? 0 : smooth(0, 0.15, wave) * (m.fresh + (m.way - m.fresh) * swell(wave % ROUND)); this.show(m)
      } else if (m.kind === OURS) {
        m.light += ((0.78 + 0.22 * Math.sin(2.3 * t + 40 * m.a) * Math.sin(1.1 * t + 20 * m.b)) - m.light) * toward(5, dt); this.show(m)
      } else if (m.kind === INTO) this.enter(m, plants)
      else if (m.kind === OUT) {
        if (s <= 0) continue
        const b = m.bell, at = lanterns.rests[b.shape][m.rest].at, u = Math.min(1, s / m.long), a = Math.atan2(at[2], at[0]) + 4.5 * u, h = lerp(-at[1], 29, u * u), r = lerp(0.85 * span(at[0], at[2]), 6.5, u), x = m.x, y = m.y, z = m.z; this.sway(b, plants); p.x = r * Math.cos(a); p.y = -h; p.z = r * Math.sin(a); this.hang(b, p); m.vx = (p.x - x) / dt; m.vy = (p.y - y) / dt; m.vz = (p.z - z) / dt; m.x = p.x; m.y = p.y; m.z = p.z; m.light = lerp(0.6, 0.9, u)
        this.show(m); if (u >= 1) { this.slots[m.slot] = 0; m.vx = clamp(m.vx, -90, 90); m.vy = clamp(m.vy, -90, 90); m.vz = clamp(m.vz, -90, 90); this.join(m) }
      } else if (m.kind === LOST) {
        const k = Math.exp(-2.6 * dt); m.vx = m.vx * k + 30 * Math.sin(3 * m.t + 30 * m.a) * dt; m.vy = m.vy * k + (24 * Math.sin(2.6 * m.t + 30 * m.b) - 6) * dt; m.vz = m.vz * k + 30 * Math.sin(2.2 * m.t + 30 * m.c) * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt
        m.light = m.way * (1 - smooth(0, m.long, m.t)) ** 1.5 * (1 + 0.9 * Math.exp(-5 * m.t)) * (0.72 + 0.4 * Math.sin((22 + 16 * m.b) * m.t + 30 * m.a)); if (m.t > 3.2) { this.leave(m); continue } this.show(m)
      } else if (m.kind === AHEAD) {
        if (s <= 0) continue
        const u = s / m.long, a = 30 * m.a + 4.6 * s, r = 1.5 + 5.5 * smooth(0, 1.2, s) + 5 * u, off = 230 * Math.max(0, s - 0.55) ** 2 / (1 + 1.1 * Math.max(0, s - 0.55)), x = m.x, y = m.y, z = m.z
        m.x = m.hx * (1 - 0.35 * u) + r * Math.cos(a); m.y = m.hy + 13 * (1 - Math.exp(-1.5 * s)) + 9 * u * Math.sin(2 * s + 9 * m.b); m.z = m.hz + r * Math.sin(a) - off; m.light = smooth(0, 0.3, s) * (1 - smooth(0.72, 1, u)) * (0.75 + 0.25 * Math.sin(5 * s + 20 * m.c)); if (u >= 1) { this.leave(m); continue }
        m.vx = (m.x - x) / dt; m.vy = (m.y - y) / dt; m.vz = (m.z - z) / dt; this.show(m)
      }
    }
  }

  /** On its way into a bell: past our beak to the mouth, then up inside in a spiral to the place where it will sit. */
  enter(m, plants) {
    const { p, eye, dt } = this, b = m.bell, s = m.t - m.late; if (s <= 0) { b.coming++; if (m.late === WAITS) return; const k = Math.exp(-3 * dt); m.vx *= k; m.vy *= k; m.vz *= k; m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; const far = span(m.x - eye.x, m.y - eye.y, m.z - eye.z); m.light = far > 60 ? 0 : 0.8; this.show(m); return }
    this.sway(b, plants); const { at, into } = this.lanterns.rests[b.shape][m.rest % RESTS], end = Math.atan2(at[2], at[0]), wide = span(at[0], at[2])
    if (!m.turns) { this.into(b, p.set(m.x, m.y, m.z), p); m.hx = p.x; m.hy = p.y; m.hz = p.z; this.into(b, p.set(m.x + m.vx, m.y + m.vy, m.z + m.vz), p); m.tx = p.x - m.hx; m.ty = p.y - m.hy; m.tz = p.z - m.hz; m.turns = 1; if (!m.way) { const a = Math.atan2(m.hz, m.hx), side = m.a < 0.72 ? 1 : -1; let go = (end - a) * side; while (go < 0.75 * TAU) go += TAU; m.way = go * side } }      // where it starts in the bell's own room, how fast, and how far it will go round
    const u = Math.min(1, s / m.long), gate = clamp(1 - 0.72 / m.long, 0.25, 0.72), x = m.x, y = m.y, z = m.z, w = Math.max(0, (u - gate) / (1 - gate)), a = end - m.far * (1 - smooth(0.4, 1, w)) - m.way * (1 - w) ** 1.25, e = 1 - (1 - w) ** 1.7, h = lerp(24.5, -at[1], e), r = lerp(lerp(3.4, 0.66 * wide + 0.10 * (h + at[1]), smooth(0, 0.5, w)), wide - 0.25, smooth(0.66, 1, w)), on = smooth(0.80, 1, w)
    p.set(lerp(r * Math.cos(a), at[0] + into[0] * 0.10, on), lerp(-h, at[1] + into[1] * 0.10, on), lerp(r * Math.sin(a), at[2] + into[2] * 0.10, on))
    if (u < gate) {                                             // the way to the mouth, which ends as the spiral begins
      const v = u / gate, T = m.long * gate, v2 = v * v, v3 = v2 * v, g0 = end - m.far - m.way, sp = (1.25 * m.way) / (m.long * (1 - gate)), h1 = 2 * v3 - 3 * v2 + 1, h2 = v3 - 2 * v2 + v, h3 = -2 * v3 + 3 * v2, h4 = v3 - v2, gx = 3.4 * Math.cos(g0), gz = 3.4 * Math.sin(g0), curl = 9 * Math.sin(Math.PI * v) * clamp((T - 0.5) / 1.2)
      p.set(h1 * m.hx + h2 * T * m.tx + h3 * gx + h4 * T * -3.4 * sp * Math.sin(g0) + curl * Math.sin(7 * v + 9 * m.b), h1 * m.hy + h2 * T * m.ty + h3 * -24.5 + h4 * T * ((1.7 * (24.5 + at[1])) / (m.long * (1 - gate))) + curl * Math.sin(5 * v + 9 * m.c), h1 * m.hz + h2 * T * m.tz + h3 * gz + h4 * T * 3.4 * sp * Math.cos(g0) + curl * Math.cos(6 * v + 9 * m.a))
    }
    this.hang(b, p); m.x = p.x; m.y = p.y; m.z = p.z; if (dt > 0) { m.vx = (m.x - x) / dt; m.vy = (m.y - y) / dt; m.vz = (m.z - z) / dt }
    m.open = w; b.coming += 1 - smooth(0, 0.3, w); if (u >= 1) { this.leave(m); return }
    m.light += ((0.85 + 0.2 * Math.sin(9 * m.t + 20 * m.a)) * (m.rest >= RESTS ? 1 - w : 1) - m.light) * toward(6, dt); this.show(m)
  }

  /** One of them in the picture: its light, and its body where it is near. */
  show(m) {
    const { eye, go, F, one } = this, { kind, open } = m, ours = kind === OURS, light = Math.max(0, m.light) * this.dim, x = m.x - eye.x, y = m.y - eye.y, z = m.z - eye.z, d = span(x, y, z), ahead = x * F.x + y * F.y + z * F.z; if (ahead < -8 || d < 0.5) return
    const vx = ours ? m.vx + go.x : m.vx, vy = ours ? m.vy + go.y : m.vy, vz = ours ? m.vz + go.z : m.vz, inside = kind === INTO ? smooth(0, 0.3, open) : 0, far = kind === INTO || kind === AHEAD ? 1 + 1.2 * smooth(40, 130, d) : 1      // what flies for a reason is seen from afar
    one.d = d; one.ahead = ahead; one.vx = vx; one.vy = vy; one.vz = vz; one.light = light; one.warm = WARM[kind]; one.core = one.size = 1; if (d < 62 && ahead > 0.8) this.stand(m, ours)
    one.x = m.x; one.y = m.y; one.z = m.z; one.size *= far; one.light = light * far * (1 + lerp(2.5, 0.2, smooth(0.70, 0.93, open)) * inside); one.glow = ours ? 1 : kind === HANGS ? 2.5 : kind === INTO ? lerp(2, 0.9, inside) : 2; one.sits = 0.4; this.glint(); if (light > 0.05 && (far > 1.05 || ours || kind === LOST)) this.trail(m, light, far)
  }
  /** Its body. It flies nearly upright, its lamp hanging down, and turns to where it goes. */
  stand(m, ours) {
    const { head, spine: back, one } = this, { kind, open } = m, { d, vx, vz } = one, body = kind === LOST ? 1 - smooth(2.4, 3.2, m.t) : ours ? this.dim : 1, lands = kind === INTO ? smooth(0.70, 0.93, open) : 0, much = body * (1 - smooth(32, 46, d)); if (body <= 0) return
    const h = span(vx, vz), n = 24 * m.c + 0.7 * Math.sin(0.5 * m.t + 9 * m.a); let cx = Math.cos(n), cz = Math.sin(n); if (h > 6) { const k = smooth(6, 40, h); cx = lerp(cx, vx / h, k); cz = lerp(cz, vz / h, k) } const l = span(cx, cz) || 1; cx /= l; cz /= l; const up = lerp(0.80, 0.45, smooth(20, 160, h)), side = Math.sqrt(1 - up * up)
    head.set(cx * side, up, cz * side); back.set(-cx * up, side, -cz * up); if (lands > 0) { this.seat(m.bell, m.rest % RESTS, this.m, this.o); head.lerp(this.m, lands); back.lerp(this.o, lands) }
    one.x = m.x + head.x * 0.33 + back.x * 0.06; one.y = m.y + head.y * 0.33 + back.y * 0.06; one.z = m.z + head.z * 0.33 + back.z * 0.06; one.flies = kind === HANGS ? 0.55 : kind === INTO ? 1 - smooth(0.84, 1, open) : 1; one.size = 0.8 * body; one.room = kind === INTO ? smooth(0, 0.35, open) : 0; one.level = m.bell ? m.bell.level * this.dim : 0; this.body(ours)
    one.core = 1 - much * (1 - one.melts); one.size = 1 + 0.7 * one.soft * (1 - smooth(32, 46, d))
  }
  /** Ours draw short streaks behind them in a zip; what is blown off, or flies for a reason, leaves a thread of light in our eye. */
  trail(m, light, far) {
    const { one, go, sparks } = this, { d, vx, vy, vz } = one; one.glow = 0; one.sits = 0.1; one.core = 1; one.own = one.warm
    if (m.kind === OURS) { const k = 0.028 * smooth(90, 300, go.length()); if (k <= 0) return; one.X = m.x - go.x * k; one.Y = m.y - go.y * k; one.Z = m.z - go.z * k; one.r = 0.07; one.bright = 2.4 * light * smooth(5, 14, d); sparks.put(one); return }
    const lost = m.kind === LOST ? smooth(40, 130, span(vx, vy, vz)) : 0; if (far <= 1.05 && lost <= 0) return
    const k = Math.max(0.13 * smooth(1.05, 1.4, far), Math.min(0.05, 0.7 * m.t) * lost); one.X = m.x - vx * k; one.Y = m.y - vy * k; one.Z = m.z - vz * k; one.r = 0.16; one.bright = 5 * light * (lost > 0 ? smooth(8, 40, d) : 1); sparks.put(one)
  }
  /**
   * The body of one that is near, whose head and spine are in this.head and this.spine: a beetle where the lens is focused. Out of focus the lens would leave it its hard outline, in fast flight it would smear away what flies along with us (ours), and one that darts would stand sharp beside the line that its lamp draws: there it is a soft dark shape (sparks.js).
   * this.one says where it is, how far (d) and how far along our look (ahead), how bright its lamp is, how much of its wings is open (flies), how large it is, how deep in a bell (room) and how bright that is (level). It learns how much of its lamp (soft) and of the whole (melts) the soft lights paint: 0 to 1.
   */
  body(ours) {
    const { glass, one } = this; this.slide(); const blur = 0.5 * glass.uFocal.value * glass.uOpening.value * Math.abs(1 / glass.uFocus.value - 1 / one.ahead), soft = smooth(1.6, 3.8, blur), melts = Math.max(smooth(13, 20, blur), smooth(ours ? 0.25 : 0.1, ours ? 0.6 : 0.32, span(one.right, one.over)), ours ? smooth(0.5, 1.3, this.slip + this.spin * one.d) : 0)
    one.soft = soft; one.melts = melts; this.beetles.put(one, this.head, this.spine); if (melts > 0) this.shade(); one.melts = Math.max(soft, melts)
  }
  /** How far it goes across the picture while the shutter is open: to the right and up, in cm. */
  slide() {
    const { one, eye, R, U, F, gap, shutter, tx, ty, before: { elements: e } } = this, X = one.x - one.vx * gap, Y = one.y - one.vy * gap, Z = one.z - one.vz * gap, w = Math.max(0.5, e[3] * X + e[7] * Y + e[11] * Z + e[15]), x = one.x - eye.x, y = one.y - eye.y, z = one.z - eye.z, ahead = x * F.x + y * F.y + z * F.z
    one.right = shutter * (x * R.x + y * R.y + z * R.z - ((e[0] * X + e[4] * Y + e[8] * Z + e[12]) / w) * ahead * tx); one.over = shutter * (x * U.x + y * U.y + z * U.z - ((e[1] * X + e[5] * Y + e[9] * Z + e[13]) / w) * ahead * ty)
  }
  /** Its soft dark shape: the body, and its two wing cases as they stand open in beetle.js. */
  shade() {
    const { sparks, head, spine, one } = this, { x, y, z, size, melts, flies } = one, k = 0.44 * size, b = 0.20 * size, c = b - 0.36 * flies * size, e = 0.46 * flies * size
    one.X = x - head.x * k; one.Y = y - head.y * k; one.Z = z - head.z * k; one.x = x + head.x * k; one.y = y + head.y * k; one.z = z + head.z * k; one.r = 0.21 * size; one.bright = 0.85 * smooth(0, 0.5, melts) * smooth(62, 52, one.d); one.own = Math.max(0.35 * one.light, one.room * one.level); one.glow = -1; one.sits = one.right; one.core = one.over; sparks.put(one); if (flies <= 0.3) return
    one.X = x + head.x * b; one.Y = y + head.y * b; one.Z = z + head.z * b; one.r = 0.10 * size; one.bright *= 0.8
    for (let i = -1; i < 2; i += 2) { const s = 0.54 * i * flies * size; one.x = x + (head.y * spine.z - head.z * spine.y) * s + head.x * c + spine.x * e; one.y = y + (head.z * spine.x - head.x * spine.z) * s + head.y * c + spine.y * e; one.z = z + (head.x * spine.y - head.y * spine.x) * s + head.z * c + spine.z * e; sparks.put(one) }
  }
  /** Its light. this.one says where it is, how far (d) and on what way of its own (v, cm a second), and how bright and warm; glow, sits and core are those of sparks.js; size: as many times as large as others. */
  glint() {
    const { gap, one, sparks } = this, { d, glow } = one; one.own = one.warm * (1 - 0.75 * smooth(25, 220, d)); one.bright = lerp(4.2, 7, smooth(14, 60, d)) * one.light; if (glow >= 1 && d < 170) { one.wide = 0; sparks.wide(one) }
    one.X = one.x - one.vx * gap; one.Y = one.y - one.vy * gap; one.Z = one.z - one.vz * gap; one.r = lerp(0.075, 0.135, smooth(16, 60, d)) * one.size * (1 + d / (glow > 2 ? 90 : 260)); sparks.put(one)
  }

  /** How one sits on the k-th place of a bell: up along the wall, a little to one side, its back to the room. */
  seat(b, k, head, back) {
    const { at, into, lies } = this.lanterns.rests[b.shape][k]; back.set(into[0], into[1], into[2]).applyQuaternion(b.turn); head.set(-at[2], 0, at[0]).normalize().multiplyScalar(Math.sin(lies)); head.y = Math.cos(lies); head.applyQuaternion(b.turn); head.addScaledVector(back, -head.dot(back)).normalize()
  }

  /** Those that live in the bells near us. */
  live({ bells }, plants) {
    const { eye, F } = this
    for (let i = 0; i < bells.length; i++) {
      const b = bells[i], empty = b.n < 0.5 && !b.rich; if (empty && !b.passes) continue
      const x = eye.x - b.mouth[0], y = eye.y - b.mouth[1], z = eye.z - b.mouth[2], far = span(x, y, z), under = x * b.out[0] + y * b.out[1] + z * b.out[2]
      if (far < 1200 && x * F.x + y * F.y + z * F.z < 60) { this.one.d = far; this.mist(b) }
      if (empty || far > (b.rich ? 330 : 110)) continue
      this.sway(b, plants)
      if (far < 110 && under > -8 * b.scale) for (let k = 0; k < RESTS && k < b.n - 0.4; k++) if (!b.due[k]) this.sits(b, k)
      if (b.rich) for (let k = 0; k < SWARM; k++) this.dances(b, k)
    }
  }
  /** The mist round a lantern glows, and from afar that is most of what we see of it. */
  mist(b) { const { one } = this, { d } = one, k = b.lamps[0].at, l = b.lamps[1].at, more = smooth(200, 600, d), level = Math.max(b.level, 0.5 * b.passes); one.x = (k[0] + l[0]) / 2; one.y = (k[1] + l[1]) / 2; one.z = (k[2] + l[2]) / 2; one.bright = (0.36 * level + 2.6 * more * Math.sqrt(level)) * this.dim * (1 - smooth(900, 1200, d)); one.own = 1; one.wide = (7.5 - 2 * more) * b.scale; this.sparks.wide(one) }
  /** One that is at home in a bell sits on the petal, and pulses. */
  sits(b, k) {
    const { eye, F, p, head, spine: back, one } = this, { at, into } = this.lanterns.rests[b.shape][k], glow = this.dim * (0.55 + 0.45 * Math.sin(0.8 * this.t + 2.4 * k + b.at[0]) ** 2); one.vx = one.vy = one.vz = 0; p.x = at[0] + into[0] * 0.10; p.y = at[1] + into[1] * 0.10; p.z = at[2] + into[2] * 0.10; this.hang(b, p)
    const x = p.x - eye.x, y = p.y - eye.y, z = p.z - eye.z, d = one.d = span(x, y, z), ahead = one.ahead = x * F.x + y * F.y + z * F.z
    if (d < 62 && ahead > 0.8) { this.seat(b, k, head, back); one.x = p.x + head.x * 0.33 + back.x * 0.08; one.y = p.y + head.y * 0.33 + back.y * 0.08; one.z = p.z + head.z * 0.33 + back.z * 0.08; one.light = glow; one.flies = 0; one.size = 0.78; one.room = 1; one.level = b.level * this.dim; this.body(false) }
    one.x = p.x; one.y = p.y; one.z = p.z; one.light = 1.2 * glow; one.warm = one.core = one.size = 1; one.glow = 0.9; one.sits = 0.5; this.glint()
  }
  /** One of the swarm of a bell: some are in it, most round it, each on a ring of its own that leans and turns. */
  dances(b, k) {
    const { eye, F, p, m, head, spine: back, one, t } = this, q = this.dance[k], o = q[0] * TAU, own = q[1], in_ = k % 4 === 0, w = (k % 2 ? 1 : -1) * lerp(1.0, 2.2, q[2]), a = w * t + o, R = in_ ? 1.8 + 2.4 * own : lerp(8.5, 20, own) * (1 + 0.20 * Math.sin((0.5 + 0.6 * q[3]) * t + 5 * o)), lean = in_ ? 0 : 0.55 * Math.sin(0.31 * t + 2 * o), h = in_ ? 15 + 8 * Math.sin(0.7 * t + o) : lerp(9, 31, q[3]) + 4 * Math.sin(0.9 * t + 3 * o), c = Math.cos(a), s = Math.sin(a), v = w * R * b.scale, glow = this.dim * b.rich * (0.70 + 0.30 * Math.sin(2.1 * t + 3 * o))
    p.x = R * c; p.y = -h + R * lean * c; p.z = R * s; this.hang(b, p); m.x = -s * v; m.y = -lean * s * v; m.z = c * v; m.applyQuaternion(b.turn)
    const x = p.x - eye.x, y = p.y - eye.y, z = p.z - eye.z, d = one.d = span(x, y, z), ahead = one.ahead = x * F.x + y * F.y + z * F.z, near = smooth(50, 160, d); let melts = 0; one.vx = m.x; one.vy = m.y; one.vz = m.z
    if (d < 62 && ahead > 0.8) { const u = 0.6 / Math.abs(v), e = -0.75 / Math.abs(v); head.x = m.x * u; head.y = 0.75 + m.y * u; head.z = m.z * u; back.x = m.x * e; back.y = 0.6 + m.y * e; back.z = m.z * e; one.x = p.x + head.x * 0.33; one.y = p.y + head.y * 0.33; one.z = p.z + head.z * 0.33; one.light = glow; one.flies = 1; one.size = 0.8; one.room = one.level = 0; this.body(false); melts = one.melts }
    one.x = p.x; one.y = p.y; one.z = p.z; one.light = glow * lerp(1, 1.5, near); one.warm = one.glow = 1; one.sits = 0.12; one.core = lerp(smooth(32, 46, d), 1, melts); one.size = lerp(1, 1.5, near); this.glint()
  }

  /** In the bell that we are at the first eight light the petals from wherever they are just now: pools of light that go up the walls with them. */
  pools(lanterns) {
    const b = lanterns.live, { all, p } = this, rows = this.shared.uRests.value; if (!b) return
    for (let k = 0; k < 8; k++) { const { at } = lanterns.rests[b.shape][k]; lamp(rows, 3, k, at[0], at[1], at[2], b.due[k] || k >= b.n - 0.4 ? 0 : 1) }
    for (let i = 0; i < all.length; i++) { const m = all[i]; if (m.kind !== INTO || m.bell !== b || m.rest >= 8 || m.t <= m.late) continue; this.into(b, p.set(m.x, m.y, m.z), p); lamp(rows, 3, m.rest, p.x, p.y, p.z, m.light * lerp(2.8, 1.2, smooth(0.6, 1, m.open))) }
  }

  /** The loose ones: each glows up as it rises, and sinks in the dark. */
  drift(story) {
    const { at, eye, F, wave, run, one, t } = this, won = story.won ?? -1; one.vx = one.vy = one.vz = 0; one.sits = 0.12; one.core = one.size = 1
    for (let i = 0, k = 0; i < this.loose; i++, k += 8) {
      const x0 = at[k], y0 = at[k + 1], z0 = at[k + 2], own = at[k + 3], z = z0 - eye.z, x = x0 - eye.x, y = y0 - eye.y; if (x * F.x + y * F.y + z * F.z < -6) continue
      const back = this.back(at[k + 5]); if (back <= 0) continue
      const u = (t / at[k + 4] + own) % 1; let l = u < 0.10 ? smooth(0, 0.10, u) : 1 - smooth(0.16, 0.46, u)
      if (won > 4) l = lerp(l, this.beat(own * 2 - 1), smooth(4, 9, won - 3 * own))
      if (run > 0) { const d = span(x0 - wave.x, y0 - wave.y, z0 - wave.z) - run; l = Math.max(l, 3 * Math.exp((-d * d) / (d > 0 ? 900 : 5000)) * (1 - smooth(380, 620, run))) }
      l *= back; if (l < 0.012) continue
      const a = at[k + 6], rise = 9 * (smooth(0, 0.44, u) - smooth(0.5, 1, u)), X = x0 + 6 * Math.sin(0.37 * t + a) + 2.2 * Math.sin(0.91 * t + 3 * a), Y = y0 + rise + 1.6 * Math.sin(0.63 * t + 2 * a), Z = z0 + 6 * Math.sin(0.31 * t + 5 * a) + 2.2 * Math.cos(0.83 * t + a), d = span(X - eye.x, Y - eye.y, Z - eye.z)
      one.x = X; one.y = Y; one.z = Z; one.d = d; one.light = 1.25 * l * at[k + 7] * smooth(5, 16, d); one.warm = 0.15 + 0.6 * own; one.glow = d < 120 ? 2 : 0.8; this.glint()
    }
  }
  /** All in one beat, more exactly from one to the next: how long ago each of three is, and how far the early and the late ones are still apart in it. beat() says how bright one is now; off: -1 to 1, how early or late it is. */
  strike(t) { const j = Math.max(0, Math.floor(t / BEAT)); for (let i = 0; i < 3; i++) { const k = j + i - 1; this.beats[i] = k < 0 ? -1e3 : t - k * BEAT - 0.25; this.apart[i] = 0.34 * 0.56 ** Math.max(k, 0) } }
  beat(off) { const { beats, apart } = this; let l = 0; for (let i = 0; i < 3; i++) l = Math.max(l, swell(beats[i] - off * apart[i])); return l }

  /** Those that are home, over the clearing behind the last leaves: at the end they rise, as many as we have brought. Two fifths come up from all over it as a wide veil, the others dance round the moon, first in a glitter, then all in one beat. */
  home(story) {
    const n = Math.min(Math.round(story.sent ?? 0), HOME), won = story.won ?? -1; if (won < 0) this.last = null; else this.last ??= this.eye.toArray(); if (n <= 0) return
    const { eye, one, t, last } = this, far = last ? (CLEARING - last[2]) / MOON[2] : 0, cx = last ? last[0] + MOON[0] * far : 0, moon = last ? last[1] + MOON[1] * far : 0; if (eye.z - CLEARING > 560) return; one.vx = one.vy = one.vz = 0; one.warm = 0.55; one.glow = 1.4; one.sits = 0.12; one.core = 1
    for (let i = 0; i < n; i++) {
      const q = this.homes[i], a = q[0], own = q[1], two = q[2], up = won < 0 ? 0 : smooth(0, 3.0, won - 1.6 * own); let high = 0.5, X = lerp(-110, 95, two) + 11 * Math.sin(0.31 * t + a), Y = FOOT + 6 + 62 * own ** 1.7 + 6 * Math.sin(0.43 * t + 3 * a), Z = CLEARING + 70 * Math.sin(a)      // before: here and there over the meadow
      if (up > 0 && i % 5 < 3) { const s = TAU * (0.618 * i % 1) + 0.12 * Math.sin(a) + 0.15 * t, r = RING + 10 * two ** 3 + 1.2 * Math.sin(0.7 * t + 3 * a); X = lerp(X, cx + r * Math.cos(s), up); Y = lerp(Y, moon + r * Math.sin(s), up); Z = lerp(Z, CLEARING + 7 * Math.sin(2 * s + a), up) } else if (up > 0) {
        high = (own + 0.021 * won) % 1; const wide = lerp(92, 34, smooth(0, 0.9, high)) * (0.35 + 0.65 * Math.sqrt(two)), spin = a + t * (0.10 + 0.04 * two) + 1.5 * high
        X = lerp(X, cx + 44 * (1 - high) + wide * Math.cos(spin), up); Y = lerp(Y, FOOT + (moon - FOOT) * high + 3 * Math.sin(0.8 * t + 2 * a), up); Z = lerp(Z, CLEARING + 0.7 * wide * Math.sin(spin), up)
      }
      let l = 0.5 + 0.5 * Math.sin((2.2 + 2.6 * two) * t + 5 * a); l = 0.22 + 0.9 * l * l; if (won > 3.2) l = lerp(l, 0.24 + 1.25 * this.beat(own * 2 - 1), smooth(3.2, 4.4, won)); l *= lerp(1, smooth(0, 0.08, high) * smooth(1, 0.93, high), up)
      const near = q[3] < 0.55 ? 0.6 : q[3] < 0.88 ? 1.15 : 2.2; one.x = X; one.y = Y; one.z = Z; one.d = span(X - eye.x, Y - eye.y, Z - eye.z); one.light = 1.3 * l * near * this.back(own); one.size = lerp(1, 1.5, up) * (0.66 + 0.42 * near); this.glint()      // some are nearer than others
    }
    if (last && n > 40) this.passes(won)
  }
  /** And some fly up so close before our eyes that one sees who they are. */
  passes(won) {
    const { eye, F, p, head, spine: back, one, t, last } = this, look = Math.atan2(MOON[0], -MOON[2]) + 0.12, c = Math.cos(look), s = Math.sin(look)
    for (let i = 0; i < PASS.length; i++) {
      const u = (won - 0.2 - 0.62 * i) / 5; if (u < 0) continue
      const k = u % 1, [aside, far] = PASS[i], x = aside * far + 1.3 * Math.sin(1.9 * t + 5 * i), h = lerp(-0.46, 0.78, k) * far + 0.6 * Math.sin(2.7 * t + 3 * i), a = 1.2 * i + 0.5 * Math.sin(0.9 * t + i), hx = Math.cos(a), hz = Math.sin(a); p.set(last[0] + s * far + c * x, last[1] + h, last[2] - c * far + s * x)
      const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z, d = one.d = span(dx, dy, dz), ahead = one.ahead = dx * F.x + dy * F.y + dz * F.z; if (ahead < 0.8) continue
      const own = 0.62 + 0.38 * Math.sin(2.3 * t + 2.1 * i), glow = won > 3.2 ? lerp(own, 0.3 + this.beat(0.6 * Math.sin(3 * i)), smooth(3.2, 4.4, won)) : own; one.vx = one.vz = 0; one.vy = 0.25 * far
      head.set(0.55 * hx, 0.835, 0.55 * hz); back.set(-0.835 * hx, 0.55, -0.835 * hz); one.x = p.x + head.x * 0.33 + back.x * 0.06; one.y = p.y + head.y * 0.33 + back.y * 0.06; one.z = p.z + head.z * 0.33 + back.z * 0.06; one.light = glow; one.flies = 1; one.size = 0.8; one.room = one.level = 0; this.body(false)
      one.core = lerp(smooth(32, 46, d), 1, one.melts); one.size = 1 + 0.7 * one.soft; one.x = p.x; one.y = p.y; one.z = p.z; one.light = glow; one.warm = 0.55; one.glow = 2; one.sits = 0.4; this.glint()
    }
  }

  /** What we carry lights what is round us, and our own beak and wings; and a wave of light runs from a bell that has got a full ring. */
  shine(dt, story, self) {
    const { all, shared, eye, F, mid, dim } = this; let n = 0, x = 0, y = 0, z = 0
    for (let i = 0; i < all.length; i++) { const m = all[i]; if (m.kind !== OURS) continue; const l = m.light * (0.35 + 0.65 * smooth(0, 0.5, m.t)); n += l; x += m.qx * l; y += m.qy * l; z += m.qz * l }
    const k = toward(10, dt); if (n > 0.01) { mid.x += (x / n - mid.x) * k; mid.y += (y / n + 2.5 - mid.y) * k; mid.z += (z / n - mid.z) * k } this.power += (n - this.power) * toward(n > this.power ? 5 : 9, dt)
    const share = clamp(this.power / (0.85 * FULL), 0, 1.15), t = shared.uWorld.value, rest = story.calm ? 0.02 : 0.055; shared.uLamp.value.set(eye.x + mid.x + F.x * 2.5, eye.y + mid.y + F.y * 2.5, eye.z + mid.z + F.z * 2.5, 2600 * share ** 0.8 * lerp(0.09, 1, this.near ?? 1) * dim * (1 + rest * (Math.sin(7.3 * t) * Math.sin(4.1 * t + 1) + 0.6 * Math.sin(11.9 * t + 2)))); shared.uLampSoft.value = lerp(120, 700, Math.min(1, share))      // half as bright at 26 cm: small lamps, and darkness behind them
    shared.uLampRgb.value.set(1.0, 0.76, 0.36)
    if (self) self.dust.visible = false                          // no gold on our beak: what we carry flies
    shared.uWave.value.set(this.wave.x, this.wave.y, this.wave.z, this.run)
  }

  film() {}
}
