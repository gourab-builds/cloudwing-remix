// The shapes of the creek's stones, as numbers: balls of basalt that have broken here and there, and that the water has made round again. The picture draws them, and the recipe knows from them where there is air.
import { TAU, add, clamp, cross, length, scale, seeded, sub, turn, unit } from '../maths.js'

const SHAPES = 6
/** Smooth lumps in space, -1 to 1. */
function lumps(x, y, z) { return 0.5 * Math.sin(1.7 * x + 1.3 * Math.sin(1.1 * z + 0.4)) + 0.3 * Math.sin(2.3 * y + 1.7 * Math.sin(1.4 * x + 1)) + 0.2 * Math.sin(3.1 * z + 1.1 * Math.sin(2.3 * y + 2)) }
/** Where each shape has broken: a direction, and how far from the middle. */
const BREAKS = Array.from({ length: SHAPES }, (_, k) => { const r = seeded(40 + k); return Array.from({ length: 9 }, () => { const y = 2 * r() - 1, a = TAU * r(), q = Math.sqrt(1 - y * y); return [q * Math.cos(a), y, q * Math.sin(a), 0.62 + 0.36 * r()] }) })
/** How far the skin is from the middle in the direction d, for a stone of size 1. */
export function skin(shape, d) {
  let r = 1; for (const [x, y, z, h] of BREAKS[shape]) { const c = d[0] * x + d[1] * y + d[2] * z; if (c <= 0.05) continue; const at = h / c, k = clamp(0.5 + (r - at) / 0.16); r = r * (1 - k) + at * k - 0.08 * k * (1 - k) }      // its edges are worn round
  const o = 7.3 * shape; return r * (1 + 0.075 * lumps(2.1 * d[0] + o, 2.1 * d[1], 2.1 * d[2] - o) + 0.032 * lumps(5.2 * d[0] - o, 5.2 * d[1] + o, 5.2 * d[2]) + 0.012 * lumps(12 * d[0] + o, 12 * d[1], 12 * d[2] + o))
}

/** Points all over a ball, nearly evenly, and the triangles between them: an icosahedron whose sides are divided `fine` times. */
function ball(fine) {
  const t = (1 + Math.sqrt(5)) / 2, at = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit)
  let index = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1]
  for (let k = 0; k < fine; k++) {
    const half = new Map(), next = [], middle = (a, b) => { const key = a < b ? a * 65536 + b : b * 65536 + a; let i = half.get(key); if (i === undefined) { i = at.push(unit(add(at[a], at[b]))) - 1; half.set(key, i) } return i }
    for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i], index[i + 1], index[i + 2]], d = middle(a, b), e = middle(b, c), f = middle(c, a); next.push(a, d, f, b, e, d, c, f, e, d, e, f) }
    index = next
  }
  return { at, index }
}
/** One shape: { at, n, index }. */
export function rock(shape, fine) {
  const { at: ways, index } = ball(fine), at = ways.map((d) => scale(d, skin(shape, d))), n = at.map(() => [0, 0, 0])
  for (let i = 0; i < index.length; i += 3) { const t = [index[i], index[i + 1], index[i + 2]], c = cross(sub(at[t[1]], at[t[0]]), sub(at[t[2]], at[t[0]])); for (const k of t) n[k] = add(n[k], c) }
  return { at, n: n.map(unit), index }
}
export const kinds = SHAPES

/** How a stone lies, as a unit quaternion: turned about the upright, then leant. */
export function lies({ yaw, lean }) { const a = yaw / 2, b = lean / 2; return [Math.sin(b) * Math.cos(a), Math.sin(a) * Math.cos(b), -Math.sin(a) * Math.sin(b), Math.cos(a) * Math.cos(b)] }
/** A point of a stone's skin in the world. */
export const point = (s, p) => add(s.at, turn(lies(s), [p[0] * s.size[0], p[1] * s.size[1], p[2] * s.size[2]]))
/** The highest place of a stone above (x, z), or null beside it; found by going up from its middle. */
export function top(s, x, z) {
  const q = lies(s), back = [-q[0], -q[1], -q[2], q[3]], inside = (y) => { const p = turn(back, sub([x, y, z], s.at)), u = [p[0] / s.size[0], p[1] / s.size[1], p[2] / s.size[2]], l = length(u); return l < 1e-6 || l < skin(s.shape, scale(u, 1 / l)) }
  let low = s.at[1], high = low + 1.5 * Math.max(...s.size); if (!inside(low)) return null
  for (let k = 0; k < 26; k++) { const m = (low + high) / 2; if (inside(m)) low = m; else high = m } return low
}
/** The way out of a stone at a point of its skin. */
export function out(s, p, e = 0.35) { const g = [0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] -= e; b[k] += e; return depth(s, a) - depth(s, b) }); return unit(g) }
function depth(s, p) { const q = lies(s), v = turn([-q[0], -q[1], -q[2], q[3]], sub(p, s.at)), u = [v[0] / s.size[0], v[1] / s.size[1], v[2] / s.size[2]], l = length(u) || 1e-6; return skin(s.shape, scale(u, 1 / l)) - l }
/** Is a place inside a stone? */
export const inside = (s, p) => depth(s, p) > 0
