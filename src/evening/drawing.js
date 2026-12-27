// The picture that the swallows draw into the evening sky: a hummingbird from the side. Lines by hand, and on them as many places as there can be swallows, in such an order that however few come stand evenly spread over all of it.
import { clamp, lerp } from '../maths.js'

/** Lines through points, x to the right and y up; a body with its tail is about one long. part: 0 the body, 1 the near wing, 2 the far one. says: how much it matters that a line is seen. */
const LINES = [
  { part: 0, says: 1.25, at: [[-1.12, 0.20], [-0.86, 0.245], [-0.60, 0.30], [-0.53, 0.32]] },                                                          // the beak
  { part: 0, says: 1.1, at: [[-0.53, 0.32], [-0.49, 0.42], [-0.39, 0.485], [-0.27, 0.46], [-0.18, 0.37], [-0.06, 0.22]] },                             // the forehead and the nape
  { part: 0, says: 1.0, at: [[0.06, 0.03], [0.16, -0.18], [0.24, -0.38], [0.31, -0.56]] },                                                             // the back
  { part: 0, says: 1.05, at: [[-0.53, 0.32], [-0.50, 0.22], [-0.46, 0.08], [-0.38, -0.10], [-0.24, -0.29], [-0.06, -0.45], [0.12, -0.57]] },           // the throat and the belly
  { part: 0, says: 0.9, at: [[0.12, -0.57], [0.14, -0.80], [0.17, -1.03]] }, { part: 0, says: 0.9, at: [[0.31, -0.56], [0.46, -0.74], [0.60, -0.90]] },      // the tail, open
  { part: 0, says: 0.75, at: [[0.17, -1.03], [0.33, -1.05], [0.48, -1.00], [0.60, -0.90]] }, { part: 0, says: 0.5, at: [[0.21, -0.60], [0.30, -0.82], [0.37, -1.02]] },
  { part: 1, says: 1.1, at: [[-0.10, 0.17], [0.04, 0.46], [0.27, 0.78], [0.60, 1.06], [0.98, 1.24], [1.20, 1.27]] },                                   // the near wing, its front edge
  { part: 1, says: 1.0, at: [[1.20, 1.27], [1.06, 1.05], [0.86, 0.84], [0.66, 0.63], [0.46, 0.42], [0.28, 0.21], [0.12, 0.02], [0.02, -0.02]] },       // and its tips
  { part: 1, says: 0.55, at: [[0.20, 0.52], [0.45, 0.62], [0.66, 0.63]] }, { part: 1, says: 0.55, at: [[0.40, 0.80], [0.68, 0.90], [0.86, 0.84]] }, { part: 1, says: 0.55, at: [[0.06, 0.30], [0.27, 0.36], [0.46, 0.42]] }, { part: 1, says: 0.5, at: [[0.66, 1.02], [0.88, 1.09], [1.06, 1.05]] },
  { part: 2, says: 0.9, at: [[-0.26, 0.46], [-0.31, 0.74], [-0.27, 1.05], [-0.14, 1.32], [0.02, 1.48]] },                                              // the far one behind it
  { part: 2, says: 0.8, at: [[0.02, 1.48], [0.06, 1.24], [0.05, 0.98], [0.00, 0.72], [-0.06, 0.48]] },
]
/** What is no line: the eye. */
const EYE = [-0.385, 0.335]
export const ROOTS = [[0, 0], [-0.03, 0.10], [-0.16, 0.42]]      // where each part turns

const along = (points, u) => {      // a smooth line through points, Catmull and Rom's
  const x = clamp(u) * (points.length - 1), i = Math.min(Math.floor(x), points.length - 2), t = x - i, [a, b, c, d] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]]
  return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))
}

/** n places: { at: [x, y], part, way }, the most telling first. way: which way the line runs there. */
export function drawing(n = 250) {
  const all = [{ at: EYE, part: 0, says: 1.6, way: [-1, 0] }]
  for (const { part, says, at } of LINES) { const m = 14 * (at.length - 1); for (let i = 0; i <= m; i++) { const p = along(at, i / m), q = along(at, Math.min(1, (i + 1) / m)), r = along(at, Math.max(0, (i - 1) / m)), way = [q[0] - r[0], q[1] - r[1]], l = Math.hypot(...way) || 1; all.push({ at: p, part, says, way: way.map((v) => v / l) }) } }
  // the next one is always the place that is farthest from all that are taken, so that every number of them gives a whole bird
  const near = all.map(() => Infinity), order = []; let next = all.findIndex((p) => p.at[0] < -1.11)
  while (order.length < n && next >= 0) { const p = all[next]; order.push(p); near[next] = -1; let best = 0; next = -1; for (let i = 0; i < all.length; i++) { if (near[i] < 0) continue; near[i] = Math.min(near[i], Math.hypot(all[i].at[0] - p.at[0], all[i].at[1] - p.at[1])); const v = near[i] * all[i].says; if (v > best) { best = v; next = i } } }
  return order
}

/** Where a place of the picture is when the wings are at beat, 0 to 1: they swing from high up to before the breast and back. */
export function posed({ at: [x, y], part }, beat, into = [0, 0]) {
  if (!part) { into[0] = x; into[1] = y + 0.025 * Math.sin(2 * Math.PI * beat + 2.2); return into }
  const [a, b] = ROOTS[part], down = 0.5 - 0.5 * Math.cos(2 * Math.PI * beat), turn = (part === 1 ? -1.25 : 1.05) * down, short = 1 - 0.34 * Math.sin(Math.PI * down) - 0.10 * down, dx = (x - a) * lerp(1, short, 0.8), dy = (y - b) * short, c = Math.cos(turn), s = Math.sin(turn)
  into[0] = a + dx * c - dy * s; into[1] = b + dx * s + dy * c + 0.025 * Math.sin(2 * Math.PI * beat + 2.2); return into
}
