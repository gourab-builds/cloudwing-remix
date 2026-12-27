// The two that grew up in our nest, as rules: once they can fly they come along, into every world. They zip after us, each a little late in its own way, hang where we can see them, look at us, at each other or into the flower before us, and hide behind us when it gets dark.
// They change nothing for us. Without a picture, like all rules; pair.js draws them.
import { add, cross, distance, dot, lerp, scale, seeded, sub, toward, unit } from './maths.js'

export const YOUNG = {
  long: 8.4,                              // cm: not quite as long as we are
  far: [23, 36], stays: [1.7, 4.4],       // how far before us they hang, and for how many seconds in one place
  late: [0.20, 0.46],                     // seconds until each of them has noticed that we are gone
  room: 6, quick: 9, most: 460,           // cm of free air where they hang; how hard they zip, and how fast at most
  aside: 0.21,                            // so far from the middle of the picture they stay, as an angle
  beside: [34, 23, 8],                    // where they fly while we fly without a stop: ahead, aside, above
}
const UP = [0, 1, 0]

export class Young {
  constructor() { this.r = seeded(5); this.each = [-1, 1].map((side, k) => ({ k, side, at: null, v: [0, 0, 0], goal: null, left: 0, gone: 0, eyes: 'us' })) }
  any([a, b]) { return lerp(a, b, this.r()) }

  /** s: the flight. Gives what is to be told: 'comes' when one of them joins us, 'zips' when it is off to somewhere else. */
  step(dt, s) {
    const { bird: b } = s, on = unit([b.ahead[0], 0, b.ahead[2]]), aside = cross(on, UP), runs = s.mode === 'flies', dark = s.hush > 0.35, told = []
    for (const y of this.each) {
      const from = y.goal && sub(y.goal, b.at), fits = from && !dark && dot(unit([from[0], 0, from[2]]), on) > Math.cos(1.15 * s.half + 0.12) && Math.abs(unit(from)[1] - b.ahead[1]) < 0.55 && dot(unit(from), b.ahead) < Math.cos(YOUNG.aside - 0.03) && Math.hypot(...from) > 13 && Math.hypot(...from) < 62
      y.left -= dt; y.gone = fits || !y.at ? 0 : y.gone + dt
      if (runs) y.goal = add(b.at, add(scale(b.ahead, YOUNG.beside[0] + 9 * y.k), add(scale(aside, y.side * YOUNG.beside[1]), [0, YOUNG.beside[2] + 4 * y.k, 0])))
      else if (!y.at || y.gone > YOUNG.late[y.k] || (fits && y.left < 0)) {
        const was = y.goal; y.goal = this.place(s, y, on, aside, dark); y.gone = 0; y.left = this.any(YOUNG.stays); const dice = this.r(); y.eyes = dice < 0.6 || dark ? 'us' : dice < 0.85 && s.visit?.kind !== 'start' ? 'flower' : 'other'
        if (y.at && distance(was, y.goal) > 9) told.push(['zips', y])
      }
      if (!y.at) { y.at = add(y.goal, add(scale(aside, 58 * y.side), [0, 16, 0])); told.push(['comes', y]) }      // they come flying in from both sides
      const w = runs ? 0.6 * YOUNG.quick : YOUNG.quick, along = runs ? b.v : [0, 0, 0]; y.v = y.v.map((v, i) => v + ((y.goal[i] - y.at[i]) * w * w - 2 * w * (v - along[i])) * Math.min(dt, 0.05)); const v = Math.hypot(...y.v); if (v > YOUNG.most) y.v = scale(y.v, YOUNG.most / v); y.at = add(y.at, scale(y.v, dt))
      const to = sub(y.at, b.at), front = dot(to, b.ahead), off = sub(to, scale(b.ahead, front)), wide = Math.hypot(...off), least = front * Math.tan(YOUNG.aside); if (front > 6 && wide < least) y.at = add(y.at, scale(wide > 0.5 ? scale(off, 1 / wide) : scale(aside, y.side), (least - wide) * toward(12, dt)))      // out of the way of our eyes
    }
    return told
  }

  /** Somewhere before us, on its own side, in free air, not before what we look at. Where there is no such place it goes behind us. */
  place(s, y, on, aside, dark) {
    const { bird: { at, ahead }, air, half } = s, high = half < 0.4 ? [0.18, 0.40] : [-0.06, 0.22]      // on a narrow picture there is no room beside what we look at, but above it
    if (!dark) for (let k = 0; k < 14; k++) {
      const far = this.any(YOUNG.far), wide = Math.tan(Math.min(half, 0.62) * this.any([0.52, 0.86])) * far * (k % 5 === 4 ? -1 : 1) * y.side, p = add(at, add(scale(on, far), add(scale(aside, wide), [0, far * (Math.max(-0.5, Math.min(0.5, ahead[1])) + this.any(high)), 0])))
      if (air.clear(p) > YOUNG.room && dot(unit(sub(p, at)), ahead) < Math.cos(YOUNG.aside) && s.sees(p) && this.each.every((q) => q === y || !q.goal || distance(q.goal, p) > 11)) return p
    }
    return add(at, add(scale(on, -21), scale(aside, 9 * y.side)))
  }
}
