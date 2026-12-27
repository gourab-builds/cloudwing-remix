// A smooth line through points, along which something flies: how far one is on it is a single number, s, in cm. The race of the evening and the winds of the creek are such lines.
import { add, clamp, cross, distance, mix, scale, sub, unit } from './maths.js'

const SPACE = 4      // cm between two points of the finished line

/** A smooth line through points: Catmull and Rom's, with the knots set by the root of the distance, so that it never loops at a short piece. */
function smoothly(points) {
  const out = [], n = points.length
  for (let i = 0; i < n - 1; i++) {
    const b = points[i], c = points[i + 1], a = points[i - 1] ?? sub(scale(b, 2), c), d = points[i + 2] ?? sub(scale(c, 2), b), [ta, tb, tc] = [Math.sqrt(distance(a, b)), Math.sqrt(distance(b, c)), Math.sqrt(distance(c, d))]
    const m = [0, 1, 2].map((k) => tb * ((b[k] - a[k]) / ta - (c[k] - a[k]) / (ta + tb)) + (c[k] - b[k])), w = [0, 1, 2].map((k) => tb * ((d[k] - c[k]) / tc - (d[k] - b[k]) / (tb + tc)) + (c[k] - b[k]))
    for (let j = 0; j < 24; j++) { const u = j / 24, u2 = u * u, u3 = u2 * u; out.push([0, 1, 2].map((k) => (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m[k] + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * w[k])) }
  }
  return [...out, points[n - 1]]
}

export class Line {
  constructor(through) {
    const line = smoothly(through), points = [line[0]]; let left = SPACE
    for (let i = 1; i < line.length; i++) { let from = line[i - 1]; for (let far = distance(from, line[i]); far >= left; far = distance(from, line[i])) { from = mix(from, line[i], left / far); points.push(from); left = SPACE } left -= distance(from, line[i]) }
    this.points = points; this.length = (points.length - 1) * SPACE
  }
  at(s) { const x = clamp(s / SPACE, 0, this.points.length - 1.001), i = Math.floor(x); return mix(this.points[i], this.points[i + 1], x - i) }
  /** The line at s with its three directions: along it, to the right of it, and up. */
  frame(s) { const way = unit(sub(this.at(s + 6), this.at(s - 6))), side = unit(cross(way, [0, 1, 0])); return { at: this.at(s), way, side, up: cross(side, way) } }
  /** A place beside the line: [right, up] in cm. */
  beside(s, [x, y]) { const f = this.frame(s); return add(f.at, add(scale(f.side, x), scale(f.up, y))) }
  /** The s next to a place, not farther than span from where one was. */
  near(p, s, span = 90) {
    let best = clamp(s, 0, this.length), least = Infinity
    for (let i = Math.max(0, Math.floor((s - span) / SPACE)); i <= Math.min(this.points.length - 1, Math.ceil((s + span) / SPACE)); i++) { const d = distance(p, this.points[i]); if (d < least) { least = d; best = i * SPACE } }
    return best
  }
}
