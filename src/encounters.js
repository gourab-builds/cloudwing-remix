// The encounters of the morning that act on the bird, as plain rules: the web, the falls, the mantis, the other hummingbird and the hanging rain; and the butterfly that leads us, which every world has.
// Each step() returns the names of what just happened. Places in cm, times in seconds of the bird's own clock.
import { anglesTo, forward, wrap } from './flight.js'
import { TAU, add, clamp, distance, dot, length, lerp, mix, scale, seeded, smooth, sub, toward, turn, unit } from './maths.js'

/** Where the way a to b goes through a round opening or wheel: the distance from its middle, or null when it does not cross its plane. */
export function crossing(a, b, middle, axis) {
  const u = dot(sub(a, middle), axis), v = dot(sub(b, middle), axis)
  if (u === v || (u > 0) === (v > 0)) return null
  const at = mix(a, b, u / (u - v))
  return { at, off: distance(at, middle), from: Math.sign(u) }
}

/** The shortest distance from a point to the way a to b, and where on the way (0 to 1). */
export function pass(a, b, p) {
  const d = sub(b, a), l = dot(d, d), u = l ? clamp(dot(sub(p, a), d) / l) : 0
  return { off: distance(add(a, scale(d, u)), p), u }
}

export class Web {
  constructor({ at, turn: q }) { this.at = at; this.axis = unit(turn(q, [0, 0, 1])); this.wheel = 12.5; this.holds = 1.2; this.caught = 0; this.torn = false; this.shake = 0 }
  step(dt, from, to) {
    this.shake *= Math.exp(-dt * 1.6)
    const near = distance(to, this.at)
    if (this.caught > 0) { this.caught -= dt; if (this.caught <= 0) { this.caught = 0; this.torn = true; return ['free'] } return [] }
    const c = this.torn ? null : crossing(from, to, this.at, this.axis)
    if (c && c.off < this.wheel) { this.caught = this.holds; this.stuck = c.at; this.shake = 1; return ['caught'] }
    if (c && c.off < 45) { this.shake = Math.max(this.shake, 0.5); return ['missed'] }
    return near < 40 ? ['seen'] : []
  }
}

/** Two sheets of water that run off leaves, with an opening between them. at: middle of the opening; axis: the way through. */
export class Falls {
  constructor({ at, axis, gap, wide }) { this.at = at; this.axis = unit(axis); this.side = unit([this.axis[2], 0, -this.axis[0]]); this.gap = gap; this.wide = wide }
  step(from, to) {
    const c = crossing(from, to, this.at, this.axis)
    if (!c) return []
    const x = Math.abs(dot(sub(c.at, this.at), this.side))
    return x < this.gap / 2 ? (Math.abs(c.at[1] - this.at[1]) < 30 ? ['through'] : []) : x < this.gap / 2 + this.wide ? ['soaked'] : []
  }
}

/** A flower that is none. It turns its head when we hang in front of it, and strikes if we stay. */
export class Mantis {
  constructor(at) { this.at = at; this.state = 'flower'; this.t = 0; this.head = 0 }
  step(dt, eye) {
    this.t += dt
    const near = distance(eye, this.at), next = (state) => { this.state = state; this.t = 0 }
    if (this.state === 'flower' && near < 15) { this.quiet = (this.quiet ?? 0) + dt; if (this.quiet > 0.25) { next('turns'); return ['turns'] } }
    if (this.state === 'turns') { this.head = smooth(0, 0.34, this.t); if (this.t > 1.15) { next('strikes'); return near < 15 ? ['hit'] : ['miss'] } if (near > 22) { next('watches'); return ['escaped'] } }
    if (this.state === 'strikes' && this.t > 1) next('watches')
    if (this.state === 'watches' && near > 70) this.head = Math.max(0, this.head - dt)
    return []
  }
}

/**
 * The other hummingbird: it stops in front of our face, darts aside three times and waits for us to follow with our eyes. Then it races off into the rain.
 * Whom it has to wait for too long it comes back to, looks in the eye and darts again; the third time it loses patience and jabs.
 * The chase: it takes the gold ahead of us and waits in the very place we fly to next. When we are upon it, it drops what it has and darts on to the one after that. Whom it waits for in vain twice in a row it leaves behind.
 */
const EYES = [0, 1.9, 0]      // cm from its place to where bird.js draws its eyes
export const CHASE = { waits: [5, 3.4, 2.6], near: 24, times: 3 }      // seconds of the player's that it waits before each catch; cm: so close we have caught it; so often
/** It has lost three times and makes peace. Seconds of its own: away: so long it is gone at least; then, from when it sets out, until it hangs before us, when it leans in, when the feather is ours, when it lets go, and when it is off. aside: how far (radians) beside the middle of the picture it hangs, where the gold leads. air: so many cm the map of the free air has to show there; with less a leaf may still lie across its head, since the map knows only every tenth centimetre. */
export const PEACE = { away: 0.6, comes: 0.42, leans: 0.56, hands: 0.92, parts: 1.04, goes: 1.85, aside: 0.15, air: 3.8 }
export class Stranger {
  constructor({ from = -385, to = -575 } = {}) { this.zone = [from, to]; this.state = 'away'; this.t = 0; this.still = 0; this.asked = 0; this.answered = 0; this.lost = 0; this.held = 0; this.at = [0, 0, 0]; this.yaw = 0; this.tilt = 0; this.gone = 0; this.caught = 0; this.vain = 0; this.post = null; this.loot = 0; this.owes = false }
  get here() { return this.state !== 'away' && this.state !== 'gone' }
  /** It is before our eyes. */
  get faces() { return this.wants || this.gives }
  /** And it wants them: it darts aside, and we are to follow. */
  get wants() { return this.state === 'comes' || this.state === 'asks' }
  /** Or it has come back with a feather. */
  get gives() { return this.state === 'gives' }
  /** How far it has leaned in, from 0 to 1: then its beak touches ours. */
  get lean() { return this.gives ? smooth(PEACE.leans, PEACE.hands, this.t) * (1 - smooth(PEACE.parts, PEACE.parts + 0.32, this.t)) : 0 }
  /** half: half of the picture's width as an angle, so that on a narrow screen it does not dart out of it; real: the player's own seconds, none while we dash, so whoever dashes at it catches it; ahead(stay): the next place where it can wait for us, or null; stay: the one where it is will do, as long as our gold leads there; open(p): there is air enough for it at p. */
  step(dt, { eye, yaw, pitch, still, half = 0.65, real = dt, ahead = () => null, open = () => true }, path, random = Math.random) {
    this.t += dt; this.half = half
    const next = (state) => { this.state = state; this.t = 0 }, spot = (a, b, cm) => add(eye, scale(forward(a, b), cm))
    switch (this.state) {
      case 'away':
        this.still = still && eye[2] < this.zone[0] && eye[2] > this.zone[1] ? this.still + real : 0
        if (this.still < 0.2) return []
        this.look = [yaw, clamp(pitch, -0.15, 0.15)]; this.start = add(spot(yaw - 0.9, 0.35, 150), [0, 20, 0]); next('comes')
        return ['comes']
      case 'comes': {
        const u = smooth(0, 1, clamp(this.t / 0.42) ** 0.62)
        this.at = mix(this.start, spot(...this.look, 9.4), u); this.tilt = 0.5 * (1 - u)
        if (this.t > 1.25) { next('asks'); this.side = random() < 0.5 ? -1 : 1; this.dart() }
        return []
      }
      case 'asks': {
        const u = smooth(0, 1, clamp(this.t / 0.24) ** 0.62), a = this.was, b = this.look
        this.at = spot(lerp(a[0], b[0], u), lerp(a[1], b[1], u), 9.4); this.tilt = this.side * -0.42 * Math.sin(Math.PI * clamp(this.t / 0.5)) + this.side * -0.16
        const [y, p] = anglesTo(eye, add(this.at, EYES)), off = Math.hypot(wrap(y - yaw) * Math.cos(pitch), p - pitch)
        this.held = this.t > 0.2 && off < 0.27 ? this.held + dt : 0
        if (this.held > 0.3) { this.answered++; if (this.answered === 3) { this.off(ahead()); return ['answered', 'races'] } this.dart(); return ['answered'] }
        if (this.t > 2.6) {
          if (++this.lost > 2) { this.off(ahead()); return ['jab', 'races'] }
          this.was = this.look; this.look = [yaw, clamp(pitch, -0.15, 0.15)]; this.t = 0; this.held = 0; return ['back']
        }
        return []
      }
      case 'races': {
        if (this.post) {
          const far = distance(this.leave, this.post.at), u = clamp(this.t / (0.22 + far / 420)), s = smooth(0, 1, u ** 0.62), wild = Math.sin(Math.PI * u)
          this.at = add(mix(this.leave, this.post.at, s), [Math.sin(this.t * 13) * 5 * wild, Math.sin(this.t * 9) * 4 * wild, 0]); this.go = unit(sub(this.post.at, this.leave)); this.tilt = Math.sin(this.t * 13) * 0.5 * wild
          if (u >= 1) { next('waits'); this.wait() }
          return []
        }
        this.ran += dt * lerp(120, 430, smooth(0, 0.7, this.t))
        let left = this.ran, i = this.first ??= path.findIndex((p) => p[2] < eye[2] - 14), a = this.leave ??= [...this.at]
        while (i > 0 && i < path.length && left > distance(a, path[i])) { left -= distance(a, path[i]); a = path[i]; i++ }
        if (i < 0 || i >= path.length || this.t > 3) { next('gone'); return ['gone'] }
        const go = unit(sub(path[i], a)); this.at = add(add(a, scale(go, left)), [Math.sin(this.t * 5) * 5, Math.sin(this.t * 7.3) * 3, 0]); this.go = go; this.tilt = Math.sin(this.t * 5) * 0.5
        return []
      }
      case 'gives': {
        const u = smooth(0, 1, clamp(this.t / PEACE.comes) ** 0.62), hands = this.t >= PEACE.hands && this.t - dt < PEACE.hands
        if (this.t > PEACE.comes) for (const [k, off, slack] of [[0, wrap(yaw - this.look[0]), 0.32], [1, pitch - this.look[1], 0.2]]) if (Math.abs(off) > slack) { const to = [...this.look]; to[k] += (off - Math.sign(off) * slack) * toward(8, dt); if (open(spot(...to, 9.4))) this.look = to }      // when we look about it stays before our eyes
        this.at = mix(this.start, spot(...this.look, 9.4), u); this.tilt = this.side * 0.5 * (1 - u)
        if (this.t > PEACE.goes) { this.off(null); return ['parts'] }
        return hands ? ['hands'] : []
      }
      case 'waits': {
        this.at = add(this.post.at, [Math.sin(this.t * 2.1) * 0.8, Math.sin(this.t * 3.3) * 0.6, 0]); this.tilt = 0.22 * Math.sin(this.t * 2.7)
        this.patience -= real; if (this.patience > 0) return []
        const post = ++this.vain < 2 ? ahead(true) : null; if (post && post === this.post) { this.wait(); return ['stays'] }      // it gives us another chance
        this.off(post)
        return ['on']
      }
    }
    return []
  }
  wait() { this.patience = CHASE.waits[Math.min(this.caught, CHASE.waits.length - 1)] }
  /** It races off: to the next place where it waits for us, or for good. */
  off(post) { this.state = 'races'; this.t = 0; this.ran = 0; this.leave = [...this.at]; this.first = undefined; this.post = post }
  /** We are upon it. */
  flush(post) { this.caught++; this.vain = 0; this.off(this.caught < CHASE.times ? post : null) }
  /** We come out of a flower, and it comes back. yaw, pitch: where our eyes will rest; side: the side from which it comes, and on which it stays. */
  returns(eye, yaw, pitch, side) { this.state = 'gives'; this.t = 0; this.held = 0; this.side = side; this.look = [yaw + side * PEACE.aside, pitch]; this.start = add(add(eye, scale(forward(yaw + side * 0.9, 0.35), 150)), [0, 20, 0]); this.at = [...this.start] }
  /** We dash at it, or away: it flees along the way, and that is the start of the chase. */
  flee(post = null) { if (!this.wants) return false; this.off(post); return true }
  dart() { this.was = [...this.look]; this.side = -this.side; this.look = [this.look[0] + this.side * Math.min(0.5 + 0.13 * this.asked, 0.85 * this.half), clamp(this.look[1] + (this.asked === 1 ? 0.2 : -0.08), -0.25, 0.3)]; this.asked++; this.t = 0; this.held = 0 }
}

/**
 * The other bird is seen once before it is met, so that it does not come from nowhere: it drinks at the flower we fly to, gives way to us, hangs behind it and looks, and when we fly on it is off past the web, whose threads swing in its wind.
 * Only something to see: no rule, no hint and no number knows of it. Its states are those of the Stranger, so the picture moves both alike.
 */
export const GUEST = { flower: 'f25', drinks: [-19.6, 17.2, -110.6], hangs: [-24.4, 12.4, -127.6], by: [10, 15, -127], off: [52, 26, -190] }
export class Guest {
  constructor(spot = GUEST) { Object.assign(this, { spot, state: 'away', t: 0, at: [...spot.drinks], eyes: null, side: 1, tilt: 0, held: 0, caught: 0, vain: 0, post: null }) }
  get here() { return this.state !== 'away' && this.state !== 'gone' }
  /** goal: where we are flying to, if we are; ahead: where the gold leads, as long as we have drunk from one flower at most. Returns true when it has seen us. */
  step(dt, eye, goal, ahead, web) {
    const { flower, drinks, hangs, by, off } = this.spot, next = (state) => { this.state = state; this.t = 0 }, elsewhere = goal && goal.id !== flower; this.t += dt
    if (this.state === 'away') { if (ahead?.id === flower) { this.eyes = ahead.mouth; next('sips') } return false }      // it has eyes for its flower only
    if (this.state === 'sips' && distance(eye, drinks) < 45) { this.eyes = null; next('comes'); return true }
    if (this.state === 'comes') this.at = mix(drinks, hangs, smooth(0, 1, clamp(this.t / 0.34) ** 0.62))
    if (this.state === 'races') {
      this.ran += dt * lerp(120, 430, smooth(0, 0.7, this.t)); const first = distance(this.leave, by), [a, b, far] = this.ran < first ? [this.leave, by, this.ran] : [by, off, this.ran - first]; if (a === by) web.shake = Math.max(web.shake, 0.8 - this.t)
      this.go = unit(sub(b, a)); this.at = add(a, scale(this.go, far)); this.tilt = Math.sin(this.t * 5) * 0.5; if (far > distance(by, off)) next('gone')
    } else if (this.here && (elsewhere || (this.state === 'comes' && this.t > 1.5))) { this.eyes = null; this.ran = 0; this.leave = [...this.at]; next('races') }
    return false
  }
}

/** The rain that stops in the air. Time slows between two places on the way; big drops hang in curtains with openings, and a zip that meets one ends there. */
export class Rain {
  constructor(path, { from = -468, to = -906, seed = 11, hung = [], many = 900, curtains = [-548, -632, -716, -842] } = {}) {
    this.from = from; this.to = to
    const r = seeded(seed), middle = (z) => { const i = Math.max(1, path.findIndex((p) => p[2] < z)), a = path[i - 1], b = path[i]; return mix(a, b, clamp((z - a[2]) / (b[2] - a[2]))) }
    this.drops = [...hung]                                    // x, y, z, radius; first the ones the film composed
    for (let k = 0; k < many; k++) {
      const z = lerp(from + 24, to - 8, r()), m = middle(z), a = r() * TAU, d = 7 + 78 * Math.sqrt(r()), q = r()
      this.drops.push([m[0] + Math.cos(a) * d, m[1] + Math.sin(a) * d * 0.72, z, q < 0.8 ? 0.07 + 0.12 * r() : 0.2 + 0.12 * r()])
    }
    this.curtains = curtains.map((z, k) => {
      const m = middle(z), hole = [m[0] + [22, -24, 16, -18][k], m[1] + [9, -7, -10, 10][k]], big = 11.5
      for (let i = -8; i <= 8; i++) for (let j = -5; j <= 5; j++) {
        const x = m[0] + i * 7.6 + (j & 1 ? 3.8 : 0) + (r() - 0.5) * 3.4, y = m[1] + j * 7.2 + (r() - 0.5) * 3.4
        if (Math.hypot(x - hole[0], y - hole[1]) > big + 1) this.drops.push([x, y, z + (r() - 0.5) * 7, 0.36 + 0.34 * r() ** 2])
      }
      return { z, hole: [...hole, z] }
    })
    this.burst = new Set()
  }
  inside(z) { return z < this.from && z > this.to }
  /** The first big drop on the way a to b, for a body this many cm thick. beside: those right beside us count too; we are at start. */
  hit(a, b, { beside = true, body = 3.2, start = a } = {}) {
    let first = null
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i]
      if (d[3] < 0.35 || this.burst.has(i) || (d[2] > a[2] + 4 && d[2] > b[2] + 4) || (d[2] < a[2] - 4 && d[2] < b[2] - 4) || (!beside && distance(d, start) < 7)) continue
      const p = pass(a, b, d)
      if (p.off < d[3] + body && (!first || p.u < first.u)) first = { i, u: p.u }
    }
    return first
  }
  /** The opening of the next curtain ahead of us, as far as one zip goes, or null. */
  gate(eye, reach = 125) { const c = this.curtains.find((q) => q.z < eye[2] - 5); return c && distance(eye, c.hole) < reach ? c.hole : null }
  /** The drops one can see that are so near to p. */
  around(p, cm) { return this.drops.flatMap((d, i) => (d[3] >= 0.2 && !this.burst.has(i) && distance(d, p) < cm + d[3] ? [i] : [])) }
  /** The drops right in front of the beak on the way a to b: they burst before we are fast, so they do not stop us. */
  beside(a, b) { return this.drops.flatMap((d, i) => (d[3] >= 0.35 && !this.burst.has(i) && distance(d, a) < 7 && pass(a, b, d).off < d[3] + 3.2 ? [i] : [])) }
}

/**
 * The blue morpho flies ahead along the film's way and waits when we fall behind. Where something is worth a stop it dances beside it until we have been there.
 * When we hang still and do not see it, it comes to fetch us: it looks in on the side where it wants us to go, beckons, and leaves on that side again.
 * Over the valley it comes in from the left, opens its wings before our eyes (butterflies.js brings it there), and then waits at home with its wings spread, where it hides nothing of the last flower.
 */
const SHY = 12, WINGS = 8      // cm
const CALLS = [1.2, 3.5, 5, 7]      // seconds without a sight of it before it comes to fetch us, the first time and after
export class Guide {
  constructor(path, home) { this.path = path; this.home = home; this.s = 3; this.at = this.free = [...path[3]]; this.t = 0; this.open = 0; this.way = [0, 0, -1]; this.shy = 1; this.unseen = 0; this.calls = 0 }
  spot(s) { const i = clamp(Math.floor(s), 0, this.path.length - 2); return mix(this.path[i], this.path[i + 1], clamp(s - i)) }
  /** We dive into the flower it dances before: it darts off to the left and is not in our way. */
  leave(dir) { this.off = unit([dir[2], 0.4, -dir[0]]); this.gone = 0 }
  /** Nothing but its blue wings is before us. */
  get blue() { return this.open > 0 && this.show > 0.9 && this.show < 2.5 }
  /** at: how far along the way we are; stop: a place to wait at, or null; half: half the picture's width as an angle; hang: we hang still and may be fetched; hide: somebody else is before our eyes; sees(p): no leaf is before it; real: the seconds that pass for the player, whose patience knows no slow time; over: the flower to which it leads, as long as we look for it from afar. */
  step(dt, at, eye, dir, stop = null, { half = 0.65, hang = false, hide = false, sees = () => true, real = dt, over = null } = {}) {
    this.t += dt
    if (this.off) { this.gone += dt; this.at = add(this.at, scale(this.off, 110 * smooth(-0.05, 0.25, this.gone) * dt)); this.way = unit(mix(this.way, this.off, toward(12, dt))); this.open *= 1 - toward(8, dt); return [] }
    let calls = []
    const end = this.path.length - 1, want = at + lerp(3.6, 5.4, 0.5 + 0.5 * Math.sin(this.t * 0.23)), last = at > end - 1.6
    const late = stop ? 0 : clamp((at + 3 - this.s) / 2)                       // overtaken, it hurries
    this.s = clamp(this.s + clamp(want - this.s, -0.4, 9) * toward(lerp(1.6, 7, late), dt), 0, end)
    const w = this.t, bob = [Math.sin(w * 1.7) * 9 + Math.sin(w * 4.1) * 3, Math.sin(w * 2.3) * 7 + Math.abs(Math.sin(w * 5.2)) * 4 + 5, Math.sin(w * 1.3) * 7]
    let goal = stop ? add(stop, scale(bob, 0.28)) : add(this.spot(this.s), bob)
    const right = unit([-dir[2], 0, dir[0]]), beside = (p) => { const v = sub(p, eye); return Math.atan2(dot(v, right), dot(v, dir)) }, inView = (p) => { const v = sub(p, eye); return Math.abs(beside(p)) < 0.94 * half && Math.abs(Math.asin(clamp(v[1] / (length(v) || 1), -1, 1)) - Math.asin(clamp(dir[1], -1, 1))) < 0.38 && length(v) < 130 && sees(p) }
    if (stop !== this.stop) { if (this.stop) this.unseen = Math.max(this.unseen, 0.8); this.stop = stop }                  // off to the next place, it calls us sooner
    if (hide) goal = add(eye, add(scale(right, beside(this.free) < 0 ? -42 : 42), scale(dir, -24)))
    if (!hang || (last && !(this.show > 3))) { this.unseen = 0; this.sweep = null; if (!hang) this.calls = 0 }
    else if (!this.sweep) {
      this.unseen = inView(this.free) ? 0 : this.unseen + real
      if (this.unseen > CALLS[Math.min(this.calls, CALLS.length - 1)]) {
        const to = beside(goal), side = to < 0 ? -1 : 1, out = Math.abs(to) > 0.8 * half
        this.calls++; this.unseen = 0; this.sweep = { t: 0, side, dir, right, edge: out ? side * 1.4 * half : to, to: out ? side * 0.55 * half : to, far: out ? 32 : clamp(0.8 * distance(goal, eye), 30, 70) }; calls = ['calls']
      }
    }
    if (last) { this.show = (this.show ?? 0) + dt; const seat = this.show < 3 && Math.abs(beside(this.home)) > half ? add(eye, scale(unit(add(dir, add(scale(right, -0.36), [0, -0.3, 0]))), 23)) : this.home; goal = add(mix(seat, eye, -0.6 * (1 - smooth(0, 1.2, this.show))), scale(bob, 0.14)) }      // whoever looks elsewhere has it on the left all the same
    const was = this.at
    if (this.sweep) {
      const q = this.sweep, u = (q.t += dt) / 1.8, near = smooth(0, 0.34, u) * (1 - smooth(0.62, 1, u)), a = lerp(q.edge, q.to, near) + 0.03 * Math.sin(w * 6.1), far = lerp(q.far, 27, near), p = add(eye, scale(unit(add(add(scale(q.dir, Math.cos(a)), scale(q.right, Math.sin(a))), [0, 0.08 + 0.05 * Math.sin(w * 5.2), 0])), far))
      if (q.t <= dt) this.at = this.free = p      // out of sight it may take any way round
      this.free = p; if (u >= 1) this.sweep = null
    } else this.free = mix(this.free, goal, toward(last ? 3.4 : hide ? 7 : lerp(2.6, 6, late), dt))
    // on its way past us it keeps out of our line of sight: its wing would hide what we look at
    const off = sub(this.free, eye), side = sub(off, scale(dir, dot(off, dir))), wide = length(side), room = last || this.sweep || (stop && distance(this.free, stop) < 15) ? 0 : 12 * smooth(32, 18, length(off))
    if (wide < room) this.free = add(this.free, scale(wide > 0.1 ? side : [-dir[2], 0, dir[0]], ((room - wide) / Math.max(wide, 0.1)) * toward(12, dt)))
    // nor does it stay between our eyes and the flower to which it leads
    if (over && !this.sweep) { const m = sub(over, eye), far = length(m), look = scale(m, 1 / far), d = sub(this.free, eye), along = dot(d, look), gap = sub(d, scale(look, along)), w = length(gap); if (along > 0 && along < far + 2 && w < WINGS) this.free = add(this.free, scale(w > 0.1 ? gap : right, ((WINGS - w) / Math.max(w, 0.1)) * toward(12, dt))) }
    // and nowhere, but for its great moment, does it come so near that a wing would be the whole picture
    const from = sub(this.free, eye), gap = Math.max(length(from), 0.01); this.shy = clamp(this.shy + (last ? -dt : dt) / 0.8)
    this.at = gap < 2 * SHY ? add(eye, scale(from, 1 + this.shy * ((SHY + (gap * gap) / (4 * SHY)) / gap - 1))) : this.free
    const go = sub(this.at, was); if (length(go) > 0.02) this.way = unit(mix(this.way, unit(go), toward(4, dt)))
    const open = !last || this.sweep ? 0 : smooth(0.8, 1.35, this.show) * lerp(1, 0.72, smooth(3, 4.2, this.show)); this.open = last && this.show > 3 ? lerp(this.open, open, toward(6, dt)) : open      // to fetch us it folds them again
    return last && this.show > 1.3 && this.show - dt <= 1.3 ? ['opens'] : calls
  }
}

const NOWHERE = [0, 1e6, 1e6]
/** For a world in which none of them lives: all of them, where nobody ever comes. So the rules need not ask who is there. */
export const nobody = (path) => ({ web: Object.assign(new Web({ at: NOWHERE, turn: [0, 0, 0, 1] }), { torn: true }), falls: new Falls({ at: NOWHERE, axis: [0, 0, 1], gap: 0, wide: 0 }), mantis: new Mantis(NOWHERE), stranger: new Stranger({ from: 0, to: 0 }), rain: new Rain(path, { from: 0, to: 0, many: 0, curtains: [] }) })
