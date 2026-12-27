// The tree in which the race is flown: leaders that come up out of the clouds, the limbs that fork from them, branches with pads of leaves at their ends, and its neighbours. Numbers only: the picture (treetops.js) and the recipe that plants the gardens on it (tools/compose/evening.mjs) both read it.
// It grows from a seeded hand, so it is the same tree every time and nothing of it has to be sent. What takes long is told in steps (function*), so that a page can go on in between.
import { hash } from '../ground.js'
import { TAU, add, clamp, cross, distance, dot, lerp, mix, scale, seeded, smooth, sub, unit } from '../maths.js'
import { BRIDGE, Course } from './course.js'
import { SLOTH } from './rules.js'

const UP = [0, 1, 0]
/** Smooth lumps in space, -1 to 1. */
export const lumps = ([x, y, z]) => lump(x, y, z)
function lump(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z); let sum = 0
  for (let c = 0; c < 8; c++) sum += hash(X + (c & 1), Y + ((c >> 1) & 1), Z + (c >> 2)) * (c & 1 ? u : 1 - u) * (c & 2 ? v : 1 - v) * (c & 4 ? w : 1 - w)
  return 2 * sum - 1
}

// Every limb: points [x, y, z, radius] from its foot to its tip. bears: from which share of its length on it has branches with leaves; moss: how much grows on it, 0 to 1; fork: a limb of another one, whose foot is inside of that.
const OWN = [
  // the two that the race goes round (course.js, TRUNKS), and what they carry
  { name: 'first', line: [[-16, -420, -316, 46], [-3, -230, -302, 36.5], [0, -100, -300, 33], [0, 20, -300, 32], [1, 84, -300, 31.5], [2, 132, -302, 29], [-16, 186, -322, 23], [-62, 232, -356, 16], [-132, 262, -404, 9.5], [-214, 280, -458, 4]], bears: 0.86, moss: 0.52 },
  { name: 'first right', fork: true, line: [[2, 92, -299, 19], [34, 152, -282, 18.5], [86, 206, -238, 15], [138, 238, -166, 11], [170, 250, -76, 7], [176, 246, 6, 3.4]], bears: 0.40, moss: 0.62 },
  { name: 'first left', fork: true, line: [[0, 104, -299, 16], [-28, 160, -278, 15.5], [-82, 206, -232, 12.5], [-132, 234, -156, 9], [-160, 244, -66, 5.4], [-164, 238, 14, 2.6]], bears: 0.42, moss: 0.62 },
  { name: 'first far', fork: true, line: [[3, 112, -301, 15], [46, 172, -324, 13.5], [106, 218, -372, 10], [176, 244, -436, 6.4], [240, 252, -500, 3]], bears: 0.40, moss: 0.6 },
  { name: 'second', line: [[20, -420, -660, 50], [4, -230, -642, 40], [0, -110, -640, 36.8], [0, 10, -640, 36], [-1, 82, -640, 35], [-3, 136, -638, 32], [22, 194, -616, 25], [76, 242, -578, 17], [148, 268, -536, 10], [226, 282, -500, 4.4]], bears: 0.86, moss: 0.56 },
  { name: 'second left', fork: true, line: [[-3, 104, -639, 20], [-44, 166, -626, 18.5], [-106, 214, -596, 14], [-176, 246, -552, 9.6], [-246, 262, -500, 5], [-300, 262, -456, 2.6]], bears: 0.42, moss: 0.62 },
  { name: 'second far', fork: true, line: [[0, 100, -641, 19], [44, 168, -676, 18], [84, 216, -738, 14.5], [92, 232, -812, 11.5], [56, 218, -872, 9.4], [-16, 200, -902, 7.4], [-96, 188, -904, 5.4], [-176, 170, -884, 2.8]], bears: 0.52, moss: 0.66 },
  { name: 'last flower', fork: true, line: [[88, 227, -836, 7], [118, 206, -900, 5.6], [122, 166, -968, 4], [92, 116, -1016, 2.6], [44, 74, -1038, 1.4], [10, 53, -1039, 0.6]], bears: 0.30, moss: 0.7 },
  { name: 'second back', fork: true, line: [[-6, 116, -640, 15], [-46, 178, -684, 13.5], [-104, 214, -744, 10], [-168, 232, -806, 6.4], [-226, 230, -860, 3]], bears: 0.42, moss: 0.6 },
  // a third on the left carries the great branch (course.js, BRIDGE)
  { name: 'third', line: [[-352, -420, -456, 38], [-338, -130, -443, 30], [-334, 30, -440, 27], [-338, 160, -446, 23], [-368, 250, -470, 16], [-430, 306, -510, 7]], bears: 0.86, moss: 0.5 },
  { name: 'bridge', fork: true, line: [[-334, -22, -440, 18], [-276, -10, -442, 17], [-212, -1, -447, 15.4], [-150, 4, -452, 14.1], [-50, 7.5, -464, 14], [50, 10.8, -476, 14], [150, 14, -488, 13.7], [228, 24, -506, 11.6], [312, 50, -540, 8], [392, 90, -590, 3.6]], bears: 0.80, moss: 0.95 },
  { name: 'third right', fork: true, line: [[-336, 120, -444, 14], [-296, 176, -424, 12.5], [-236, 214, -386, 9], [-172, 232, -330, 5.6], [-124, 236, -268, 2.8]], bears: 0.40, moss: 0.6 },
  // on the right, behind where we start: from here comes the limb of the sloth
  { name: 'fourth', line: [[318, -420, 82, 36], [304, -80, 64, 27.5], [300, 60, 60, 24], [294, 170, 50, 19], [262, 250, 24, 12.5], [206, 296, -14, 6]], bears: 0.87, moss: 0.5 },
  { name: 'sloth', fork: true, line: [[300, 34, 60, 9.6], [234, 54, 40, 8], [156, 64, 14, 6.4], [84, 64, -10, 5.4], [27, 60.6, -51, 5.3], [-30, 57, -92, 5.0], [-76, 55, -122, 3.6], [-122, 62, -146, 1.8]], bears: 0.88, moss: 0.8 },
  { name: 'fourth back', fork: true, line: [[302, 110, 56, 13], [276, 160, 110, 11.5], [214, 196, 170, 8.6], [136, 208, 214, 5.6], [62, 200, 240, 2.8]], bears: 0.30, moss: 0.6 },
  // and one on the left, whose limb bears the flower we come out of
  { name: 'fifth', line: [[-296, -420, 196, 34], [-284, -80, 184, 26], [-280, 60, 180, 23], [-270, 170, 164, 18], [-232, 246, 132, 12], [-172, 288, 92, 5.6]], bears: 0.87, moss: 0.5 },
  { name: 'flower', fork: true, line: [[-280, 22, 180, 9], [-216, 50, 150, 7.4], [-146, 66, 110, 5.4], [-84, 68, 72, 3.6], [-40, 60, 40, 2.2], [-14, 46, 12, 1.2], [-4.5, 33, 1, 0.55]], bears: 0.30, moss: 0.75 },
  { name: 'fifth right', fork: true, line: [[-276, 110, 174, 13], [-228, 162, 206, 11], [-152, 192, 240, 7.6], [-66, 200, 262, 4.6], [20, 190, 274, 2.4]], bears: 0.28, moss: 0.6 },
]

/** A neighbour: a stem that comes up out of the clouds and opens like an umbrella. at: the middle of its crown; wide: how far that reaches. */
function neighbour([x, y, z], wide, many, own) {
  const r = seeded(own), any = (a, b) => lerp(a, b, r()), top = y - 0.42 * wide, lean = any(-40, 40), from = r() * TAU, thick = 0.088 * wide
  const all = [{ name: `neighbour ${own}`, line: [[x + lean, -420, z, 1.45 * thick], [x + 0.3 * lean, lerp(-420, top, 0.5), z, 1.15 * thick], [x + 0.1 * lean, top - 50, z, 1.04 * thick], [x, top, z, thick], [x + any(-8, 8), top + 0.3 * wide, z + any(-8, 8), 0.4 * thick]], bears: 0.99, moss: 0.5, far: true }]
  for (let k = 0; k < many; k++) { const a = from + (k / many) * TAU + any(-0.3, 0.3), out = wide * any(0.55, 0.92), h = y + any(-0.10, 0.12) * wide, on = (t, up, r0) => [x + out * t * Math.cos(a + 0.25 * t), lerp(top - 14, h, up), z + out * t * Math.sin(a + 0.25 * t), r0 * thick]; all.push({ name: `neighbour ${own} ${k}`, fork: true, line: [on(0.02, 0, 0.62), on(0.22, 0.42, 0.5), on(0.55, 0.80, 0.32), on(1, 1, 0.10)], bears: 0.36, moss: 0.5, far: true }) }
  return all
}
/** The way out: ropes that come down from the limb above it and are woven round the hole through which the race leaves the tree. The gardens on them close it, all but the leaves that swing aside (doors in places.json). */
export const GATE = [
  { name: 'gate right', line: [[58, 214, -872, 2.6], [47, 150, -902, 2.4], [36, 92, -917, 2.2], [28, 52, -922, 2.0], [24.5, 24, -922, 1.9], [25, -8, -920, 1.7], [31, -60, -914, 1.4], [28, -110, -908, 1.0], [33, -150, -905, 0.6]], moss: 0.7 },
  { name: 'gate left', line: [[-34, 196, -902, 2.4], [-41, 138, -914, 2.2], [-31, 86, -921, 2.0], [-20, 50, -924, 1.9], [-16.5, 23, -924, 1.8], [-19, -8, -921, 1.6], [-19, -52, -914, 1.3], [-25, -100, -907, 1.0], [-21, -140, -904, 0.6]], moss: 0.7 },
  { name: 'gate over', line: [[-34, 92, -920, 1.4], [-21, 60, -924, 1.5], [-6, 45, -925, 1.5], [8, 42.5, -925, 1.4], [22, 51, -923, 1.4], [35, 88, -918, 1.2]], moss: 0.7 },
  { name: 'gate under', line: [[-17.5, 14, -924, 1.2], [-10, 5, -923, 1.3], [3, 1, -922, 1.3], [16, 4.5, -922, 1.3], [25.5, 14, -921, 1.1]], moss: 0.7 },
  { name: 'veil 1', line: [[-96, 184, -904, 1.8], [-90, 120, -908, 1.6], [-97, 56, -910, 1.5], [-88, -10, -906, 1.2], [-93, -70, -900, 0.8], [-90, -120, -898, 0.5]], moss: 0.6 },
  { name: 'veil 2', line: [[84, 226, -846, 2.0], [92, 160, -876, 1.8], [84, 90, -892, 1.6], [90, 24, -896, 1.4], [82, -40, -892, 1.1], [88, -110, -886, 0.6]], moss: 0.6 },
  { name: 'veil 3', line: [[-140, 176, -894, 1.4], [-148, 112, -896, 1.3], [-139, 48, -894, 1.1], [-146, -20, -890, 0.9], [-141, -84, -886, 0.5]], moss: 0.6 },
  { name: 'veil 4', line: [[-20, 60, -924, 1.0], [-44, 40, -918, 1.1], [-68, 44, -912, 1.0], [-96, 60, -910, 0.9]], moss: 0.6 },
  { name: 'veil 5', line: [[33, 62, -921, 1.0], [54, 36, -912, 1.1], [74, 40, -902, 1.0], [88, 60, -895, 0.9]], moss: 0.6 },
]
export const WOOD = [...OWN, ...[[[-590, 30, -240], 190, 7], [[-560, -30, -800], 210, 7], [[500, -10, -330], 200, 7], [[560, -70, -800], 230, 8], [[330, 60, 470], 210, 7], [[-250, 20, 560], 220, 7], [[-700, -90, -1240], 230, 7], [[680, -120, -1260], 220, 7]].flatMap(([at, wide, many], k) => neighbour(at, wide, many, 60 + k))]

/** A line through points [x, y, z, r], bent softly: [x, y, z, r, cm from the foot] about every so many cm. step may be a function of the place. */
export function bend(points, step = 5) {
  const out = [], last = points.length - 1, of = step.call ? step : () => step, p = [0, 0, 0, 0], was = [0, 0, 0]; let s = 0, left = 0
  for (let i = 0; i < last; i++) {
    const b = points[i], c = points[i + 1], a = points[i - 1] ?? b.map((v, k) => 2 * v - c[k]), d = points[i + 2] ?? c.map((v, k) => 2 * v - b[k]), [ta, tb, tc] = [[a, b], [b, c], [c, d]].map(([from, to]) => Math.sqrt(distance(from, to))), n = Math.ceil(tb * tb)
    const m = b.map((_, k) => tb * ((b[k] - a[k]) / ta - (c[k] - a[k]) / (ta + tb)) + (c[k] - b[k])), w = b.map((_, k) => tb * ((d[k] - c[k]) / tc - (d[k] - b[k]) / (tb + tc)) + (c[k] - b[k]))
    for (let j = 0; j < n; j++) {
      const u = j / n, u2 = u * u, u3 = u2 * u; for (let k = 0; k < 4; k++) p[k] = (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m[k] + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * w[k]
      if (i || j) { const d = distance(was, p); s += d; left -= d } for (let k = 0; k < 3; k++) was[k] = p[k]; if (left <= 0) { out.push([...p, s]); left = of(p) }
    }
  }
  return [...out, [...points[last], s + distance(was, points[last])]]
}

/** How far the skin of a limb stands out from its radius: long flutes on what is thick, and lumps. */
const relief = (x, y, z, a, r, own) => {
  const thick = smooth(9, 26, r), turn = 2.4 * lump(y / 130, x / 90, own) + own, flute = Math.sin(3 * a + turn) + 0.6 * Math.sin(5 * a - 1.4 * turn)
  return thick * r * (0.066 * flute - 0.085 * Math.max(0, -flute - 0.7)) + 0.05 * r * lump(x / 19 + own, y / 19 + own, z / 19 + own) + Math.min(0.55, 0.09 * r) * lump(x / 6.5 - own, y / 6.5 - own, z / 6.5 - own)
}

/**
 * A limb as a skin of triangles: rows of so many corners round its line. lie: the way it runs there; more: how thick it is there, and where the corner would be if the limb were straight, for the bark: bends would crumple it otherwise.
 * All in long lists of numbers, three to a corner and four in more: there are so many corners that small lists for each would fill the memory of a phone.
 */
export function sweep({ line }, own = 0, { step = 5, sides = 32 } = {}) {
  const rows = bend(line, step), many = rows.length * sides, at = new Float64Array(many * 3), n = new Float64Array(many * 3), lie = new Float64Array(many * 3), more = new Float64Array(many * 4), index = new Uint32Array((rows.length - 1) * sides * 6); let x = null, i = 0, j = 0, t = 0
  rows.forEach((row, q) => {
    const way = unit(sub(rows[Math.min(q + 1, rows.length - 1)], rows[Math.max(q - 1, 0)])), r = row[3]; x = x ? unit(sub(x, scale(way, dot(x, way)))) : unit(cross(Math.abs(way[1]) > 0.9 ? [0, 0, 1] : UP, way)); const y = cross(way, x)
    for (let k = 0; k < sides; k++, i += 3) {
      const a = (k / sides) * TAU, c = Math.cos(a), s = Math.sin(a), X = x[0] * c + y[0] * s, Y = x[1] * c + y[1] * s, Z = x[2] * c + y[2] * s, px = row[0] + X * r, py = row[1] + Y * r, pz = row[2] + Z * r, up = relief(px, py, pz, a, r, own)
      at[i] = px + X * up; at[i + 1] = py + Y * up; at[i + 2] = pz + Z * up; lie[i] = way[0]; lie[i + 1] = way[1]; lie[i + 2] = way[2]; more[j++] = r; more[j++] = r * c; more[j++] = r * s; more[j++] = row[4]
    }
  })
  const face = (a, b, c) => {
    index[t++] = a; index[t++] = b; index[t++] = c; a *= 3; b *= 3; c *= 3; const ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx
    n[a] += X; n[a + 1] += Y; n[a + 2] += Z; n[b] += X; n[b + 1] += Y; n[b + 2] += Z; n[c] += X; n[c + 1] += Y; n[c + 2] += Z
  }
  for (let q = 0; q + 1 < rows.length; q++) for (let k = 0; k < sides; k++) { const a = q * sides + k, b = q * sides + ((k + 1) % sides); face(a, b, a + sides); face(b, b + sides, a + sides) }
  for (let k = 0; k < n.length; k += 3) { const l = Math.sqrt(n[k] * n[k] + n[k + 1] * n[k + 1] + n[k + 2] * n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l }
  return { rows, at, n, lie, more, index, sides }
}

/** The turn that lays -z along way and y as near as it can to face. */
export function lay(way, face) {
  const f = unit(way), x = unit(cross(f, Math.abs(dot(f, face)) > 0.98 ? [f[1], f[2], f[0]] : face)), y = cross(x, f), m = [[x[0], y[0], -f[0]], [x[1], y[1], -f[1]], [x[2], y[2], -f[2]]], t = m[0][0] + m[1][1] + m[2][2]
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4] }
  const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2, q = [0, 0, 0, (m[k][j] - m[j][k]) / s]
  q[i] = s / 4; q[j] = (m[j][i] + m[i][j]) / s; q[k] = (m[k][i] + m[i][k]) / s; return q
}

/** What has to stay free: lines from a to b, r cm wide at a and `to` at b. The way of the race with all that flies beside it (beside the great branch nobody has more than the way itself), the sloth, the first look and the last picture. */
export function spaces(course = new Course()) {
  const d = sub(BRIDGE.to, BRIDGE.from), wide = (p) => (distance(p, mix(BRIDGE.from, BRIDGE.to, clamp(dot(sub(p, BRIDGE.from), d) / dot(d, d)))) < 78 ? 25 : 41), all = [], out = unit(SLOTH.out)
  for (let s = 0; s < course.end + 24; s += 16) { if (s > course.start + course.round + 16 && s < course.start + 3 * course.round - 40) continue; const a = course.at(s), b = course.at(s + 16); all.push({ name: 'way', a, b, r: Math.min(wide(a), lerp(15.5, 41, clamp((a[2] + 898) / 44))), to: Math.min(wide(b), lerp(15.5, 41, clamp((b[2] + 898) / 44))) }) }      // the second and the third round are the first one
  all.push({ name: 'start', a: [0, -4, 18], b: [10.5, -1.5, 55], r: 13, to: 26 }, { name: 'first flower', a: [10.5, -1.5, 55], b: [-2, 20, 8], r: 26, to: 24 }, { name: 'first look', a: [10.5, -1.5, 55], b: [26, 34, -150], r: 24, to: 58 })
  for (let k = 0; k <= 60; k += 15) all.push({ name: 'sloth', a: [60 - k, 34 - 0.1 * k, -22 - 0.9 * k], b: [60 - k, 30 - 0.1 * k, -22 - 0.9 * k], r: 27 })
  all.push({ name: 'before the sloth', a: add(SLOTH.at, scale(out, 34)), b: SLOTH.at, r: 16 }, { name: 'last picture', a: [3, 28, -954], b: [2, 30, -1075], r: 27, to: 92 }, { name: 'beyond', a: [2, 30, -1075], b: [-20, 60, -1700], r: 92, to: 620 }, { name: 'last flower', a: [8, 28, -1012], b: [9.6, 44, -1034], r: 12 })
  return all
}
/** Is a place with so many cm round it outside of all these? */
export function outside(list) {
  const all = list.map((s) => { const to = s.to ?? s.r, d = sub(s.b, s.a); return { ...s, to, d, l: dot(d, d) || 1e-9, mid: mix(s.a, s.b, 0.5), half: distance(s.a, s.b) / 2 + Math.max(s.r, to) } })
  return ([x, y, z], r) => {
    for (const s of all) { const X = x - s.mid[0], Y = y - s.mid[1], Z = z - s.mid[2], q = s.half + r; if (X * X + Y * Y + Z * Z > q * q) continue; const a = x - s.a[0], b = y - s.a[1], c = z - s.a[2], u = clamp((a * s.d[0] + b * s.d[1] + c * s.d[2]) / s.l), w = s.r + (s.to - s.r) * u + r; if ((a - s.d[0] * u) ** 2 + (b - s.d[1] * u) ** 2 + (c - s.d[2] * u) ** 2 < w * w) return false }
    return true
  }
}

/** All branches and all leaves. A branch grows from a limb, branchlets grow from the branch, and at every end sprays stand in a whorl: that is how a crown gets its pads of leaves with sky between them. In the end { twigs: [line, …], sprays: [{ at, turn, size, own }, …], groups: [{ from, to, mid, r }, …] }: the sprays of one branch stand one after the other. own: a number of its own, and 1 more for the young ones, which come out red. */
export function* foliage(free = () => true, seed = 7) {
  const r = seeded(seed), any = (a, b) => lerp(a, b, r()), twigs = [], sprays = [], groups = []
  const spray = (at, way, face, size, young) => { const w = unit(way); if (free(add(at, scale(w, 12 * size)), 13 * size)) sprays.push({ at, turn: lay(w, face), size, own: r() + (young ? 1 : 0) }) }
  /** Leaves round an end. */
  const whorl = (at, w, many, size, young) => { const x = unit(cross(w, UP)), y = cross(x, w); let a = r() * TAU; for (let k = 0; k < many; k++) { a += 2.39996 + any(-0.35, 0.35); const open = lerp(0.25, 1.30, k / Math.max(1, many - 1)) * any(0.85, 1.12), o = add(scale(x, Math.cos(a)), scale(y, 0.62 * Math.sin(a))); spray(at, add(add(scale(w, Math.cos(open)), scale(o, Math.sin(open))), [0, any(-0.34, 0.04), 0]), add(UP, scale(o, 0.4)), size * any(0.74, 1.14), young) } }
  for (const [k, { line, bears, far, leaf = far ? 1.22 : 0.74, every = far ? 24 : 12, long: most = far ? 100 : 118 }] of WOOD.entries()) {
    const rows = bend(line, 4), all = rows.at(-1)[4], from = bears * all; let next = from, side = r() * TAU
    for (const [i, row] of rows.entries()) {
      const last = i === rows.length - 1; if (row[4] < next && !last) continue; next = row[4] + every * any(0.6, 1.5); side += 2.39996 + any(-0.4, 0.4)
      const c = row.slice(0, 3), way = unit(sub(rows[Math.min(i + 1, rows.length - 1)].slice(0, 3), rows[Math.max(0, i - 1)].slice(0, 3))), u = clamp((row[4] - from) / (all - from)), x = unit(cross(way, UP)), y = cross(x, way), out = add(scale(x, Math.cos(side)), scale(y, 0.55 * Math.sin(side) + 0.25)), thick = Math.min(1.7, 0.42 * row[3] + 0.3)
      let d = unit(add(scale(way, last ? 1 : lerp(0.25, 0.8, u)), scale(out, last ? 0.1 : 1))), p = c; const long = most * lerp(1, 0.5, u) * any(0.55, 1.1) * Math.min(1, 0.45 + line[0][3] / 14), n = 7, branch = [[...c, thick]], young = lumps(c.map((v) => v / 95 + 3)) > 0.30
      for (let j = 1; j <= n; j++) { d = unit(add(d, [any(-0.2, 0.2), any(-0.10, 0.10) + 0.10 * (0.25 - d[1]), any(-0.2, 0.2)])); p = add(p, scale(d, long / n)); if (!free(p, 7)) break; branch.push([...p, lerp(thick, 0.3, (j / n) ** 0.7)]) }
      if (branch.length < 4) continue; const first = sprays.length, m = branch.length - 1, at = (t) => { const q = clamp(t) * m, a = Math.min(m - 1, Math.floor(q)); return mix(branch[a].slice(0, 3), branch[a + 1].slice(0, 3), q - a) }, to = (t) => unit(sub(at(Math.min(1, t + 0.12)), at(Math.max(0, t - 0.12))))
      if (!far) twigs.push(branch); else twigs.push(branch.filter((_, j) => j % 2 === 0 || j === m)); let hand = r() < 0.5 ? 1 : -1
      for (let t = any(0.28, 0.42); t < 0.97; t += (far ? any(13, 23) : any(8, 15)) / long, hand = -hand) {
        const b = at(t), w = to(t), flat = unit(cross(w, UP)), go = unit(add(add(scale(w, any(0.45, 0.9)), scale(flat, hand * any(0.6, 1.0))), [0, any(-0.12, 0.42), 0])), much = long * lerp(0.36, 0.16, t) * any(0.7, 1.25), tip = add(add(b, scale(go, much)), [0, 0.07 * much, 0]); if (!free(tip, 5)) continue
        if (!far) twigs.push([[...b, 0.5], [...add(b, scale(go, 0.5 * much)), 0.4], [...tip, 0.24]]); const lush = any(3.2, 6.4); whorl(tip, unit(sub(tip, b)), Math.round(lush), leaf, young); if (much > 14) whorl(add(b, scale(go, 0.55 * much)), go, 2, leaf * 0.9, young)
      }
      whorl(at(1), to(1), 6, leaf, young); if (sprays.length === first) continue
      const mine = sprays.slice(first), mid = scale(mine.reduce((q, z) => add(q, z.at), [0, 0, 0]), 1 / mine.length); groups.push({ from: first, to: sprays.length, mid, r: Math.max(...mine.map((z) => distance(z.at, mid) + 24 * z.size)) })
    }
    if (k % 2) yield
  }
  return { twigs, sprays, groups }
}
/** The same in one go. */
export const all = (steps) => { for (;;) { const { value, done } = steps.next(); if (done) return value } }

/** Roots of a fig that has taken a hold on the two leaders: they run down the bark, wander, and grow into each other. */
export function roots(seed = 5) {
  const r = seeded(seed), out = []
  for (const [k, name] of [[0, 'first'], [1, 'second'], [2, 'third']]) {
    const rows = bend(OWN.find((w) => w.name === name).line, 6), many = [11, 12, 6][k]
    for (let j = 0; j < many; j++) {
      const from = r() * TAU, thick = lerp(1.3, 3.6, r() ** 1.6), high = lerp(70, 176, r()), low = lerp(-520, -190, r()), line = []
      for (const [x, y, z, R] of rows) { if (y > high || y < low) continue; const a = from + 1.25 * lumps([y / 105, 9 * j, k + 0.5]) + 0.42 * lumps([y / 36, 9 * j + 4, k + 0.5]), t = smooth(high, high - 70, y); line.unshift([x + (R + 0.42 * thick) * Math.cos(a), y, z + (R + 0.42 * thick) * Math.sin(a), thick * lerp(0.3, 1, t) * (1 + 0.16 * lumps([y / 13, j, 3]))]) }
      if (line.length > 4) out.push({ name: `root ${k} ${j}`, line: line.filter((_, i) => i % 2 === 0 || i === line.length - 1), moss: 0.55 })
    }
  }
  return out
}

/** Lianas: ropes that hang in bows from limb to limb, and bundles of roots that hang down towards the clouds, twisted round each other. */
export function lianas(free = () => true, seed = 19) {
  const r = seeded(seed), any = (a, b) => lerp(a, b, r()), out = [], limbs = OWN.filter((w) => w.fork && !['sloth', 'flower', 'last flower'].includes(w.name)).map((w) => bend(w.line, 6)), some = () => { const rows = limbs[Math.floor(r() * limbs.length)]; return rows[Math.floor(rows.length * any(0.12, 0.9))] }, open = (line) => line.slice(1).every((q, i) => free(q.slice(0, 3), 5) && free(mix(q.slice(0, 3), line[i].slice(0, 3), 0.5), 5))
  for (let tries = 0, bundles = 0; tries < 300 && bundles < 13; tries++) {
    const a = some(), deep = any(110, 420), own = any(0, 99), many = Math.floor(any(1, 4.4)), ropes = []
    for (let k = 0; k < many; k++) {
      const long = deep * any(0.55, 1), thick = any(0.45, 1.25) * (k ? 0.7 : 1), phase = (k / many) * TAU, line = []
      for (let y = 0; y <= long; y += 11) { const away = (1.2 + 0.9 * thick) * (1 - 0.6 * smooth(0.6 * long, long, y)) + (k ? 0.05 * Math.max(0, y - 0.7 * long) : 0), t = phase + y / 17; line.push([a[0] + 17 * lumps([y / 120, own, 1]) + 3 * lumps([y / 30, own, 4]) + away * Math.cos(t), a[1] - 0.8 * a[3] - y, a[2] + 17 * lumps([y / 120, own, 9]) + 3 * lumps([y / 30, own, 6]) + away * Math.sin(t), thick * lerp(1, 0.45, y / long)]) }
      ropes.push(line)
    }
    if (ropes.every(open)) { bundles++; for (const line of ropes) out.push({ name: `root ${out.length}`, line, moss: 0.3 }) }
  }
  for (let tries = 0, bows = 0; tries < 300 && bows < 16; tries++) {
    const a = some(), b = some(), far = distance(a.slice(0, 3), b.slice(0, 3)); if (far < 70 || far > 330) continue
    const sag = any(0.14, 0.5) * far, own = any(0, 99), thick = any(0.5, 1.4), line = []; for (let j = 0; j <= 20; j++) { const t = j / 20, p = mix(a.slice(0, 3), b.slice(0, 3), t), w = 1 - (2 * t - 1) ** 4; line.push([p[0] + 14 * w * lumps([4 * t, own, 1]), p[1] - 4 * sag * t * (1 - t) + 6 * w * lumps([7 * t, own, 3]), p[2] + 14 * w * lumps([4 * t, own, 5]), thick * (1 + 0.2 * lumps([12 * t, own, 7]))]) }
    if (open(line)) { bows++; out.push({ name: `bow ${bows}`, line, moss: 0.5 }) }
  }
  return out
}

/** One spray, 24 cm long along -z, its upper side up: a thin stem with leaves on both sides in turn. Corners { at, n, data: [across, along, age, wood] }. fine: 2 for the closest look, 1, or 0: every leaf only two triangles. */
export function spray(own, fine = 2) {
  const r = seeded(31 + own), any = (a, b) => lerp(a, b, r()), at = [], n = [], data = [], index = [], many = 14, long = 24, stem = (t) => [0.5 * Math.sin(5 * t + own), 0.9 * Math.sin(2.6 * t) - 2.6 * t * t, -long * t], put = (p, m, d) => { at.push(p); n.push(m); data.push(d); return at.length - 1 }
  const rows = [2, 3, 5][fine], sides = 3; for (let i = 0; i < rows; i++) { const t = i / (rows - 1), c = stem(t); for (let k = 0; k < sides; k++) { const a = (k / sides) * TAU, o = [Math.cos(a), Math.sin(a), 0]; put(add(c, scale(o, lerp(0.19, 0.06, t))), o, [0, t, 0.2, 1]) } } for (let i = 0; i + 1 < rows; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + ((k + 1) % sides); index.push(a, b, a + sides, b, b + sides, a + sides) }
  for (let j = 0; j <= many; j++) {
    const tip = j === many, t = tip ? 1 : 0.10 + (0.88 * j) / many, side = tip ? 0 : j % 2 ? 1 : -1, big = (tip ? 5.6 : 7.4 * (0.62 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.8 * t)))) * any(0.80, 1.15), wide = big * any(0.36, 0.46), a = tip ? 0 : any(0.72, 1.18), way = unit([side * Math.sin(a), any(-0.30, 0.14), -Math.cos(a)]), roll = any(-0.5, 0.5), face = unit([-side * 0.16 + roll * way[2], 1, -roll * way[0]]), x = unit(cross(way, face)), y = cross(x, way), foot = add(stem(t), scale(way, 0.5)), age = tip ? 1 : clamp((t - 0.62) / 0.4) * any(0.6, 1), fold = any(0.10, 0.30), hang = any(0.10, 0.36), first = at.length
    if (!fine) { const c = (s) => add(foot, add(scale(way, big * s), scale(y, -hang * big * s * s))); put(c(0), y, [0, 0, age, 0]); for (const u of [-1, 1]) put(add(c(0.42), add(scale(x, 0.5 * wide * u), scale(y, 0.5 * wide * fold))), unit(add(y, scale(x, -u * fold))), [u, 0.42, age, 0]); put(c(1), unit(add(y, scale(way, 2 * hang))), [0, 1, age, 0]); index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2); continue }
    const L = fine > 1 ? 6 : 3; for (let i = 0; i < L; i++) { const s = i / (L - 1), w = 0.5 * wide * Math.sin(Math.PI * Math.min(1, 0.03 + 0.97 * s ** 0.78)) ** 0.8 + (i === L - 1 ? 0 : 0.05), c = add(foot, add(scale(way, big * s), scale(y, -hang * big * s * s))), tilt = 2 * hang * s; for (const u of [-1, 0, 1]) put(add(c, add(scale(x, u * w), scale(y, Math.abs(u) * w * fold))), unit(add(add(y, scale(x, -u * fold)), scale(way, tilt))), [u, s, age, 0]) }
    for (let i = 0; i + 1 < L; i++) for (let k = 0; k < 2; k++) { const q = first + i * 3 + k; index.push(q, q + 1, q + 3, q + 1, q + 4, q + 3) }
  }
  return { at, n, data, index }
}

/** Moss that hangs from the underside of a limb, and beards of lichen: { at, long, wide, kind: 0 moss, 1 beard, own, out }. free as above. */
export function* hangings(free = () => true, seed = 11) {
  const r = seeded(seed), any = (a, b) => lerp(a, b, r()), found = []
  for (const [k, limb] of OWN.entries()) {
    const { line, moss } = limb, { at, rows: skin, sides } = sweep(limb, k, { step: (p) => (p[1] < -150 ? 40 : 3), sides: 24 }); if (skin.length < 4) continue
    skin.forEach((row, i) => {
      if (row[1] < -130 || row[1] > 300) return; const way = unit(sub(skin[Math.min(i + 1, skin.length - 1)].slice(0, 3), skin[Math.max(0, i - 1)].slice(0, 3))), flat = Math.sqrt(1 - way[1] ** 2), rich = clamp(moss * (0.75 + 0.9 * lumps(row.slice(0, 3).map((v) => v / 26 + k)))) * smooth(0.25, 0.75, flat), n = Math.floor(rich * (2.6 + 0.10 * row[3]) + r())
      for (let j = 0; j < n; j++) { let best = null; for (let q = 0; q < 5; q++) { const from = 3 * (i * sides + Math.floor(r() * sides)), p = [at[from], at[from + 1], at[from + 2]], o = unit(sub(p, row)); if (o[1] < 0.15 && (!best || (r() < 0.5 && o[1] < best.o[1]))) best = { p, o } } if (!best) continue; const long = any(2.5, 6) + 13 * r() ** 4 * rich; if (free(add(best.p, [0, -long, 0]), 2)) found.push({ at: sub(best.p, scale(best.o, 0.3)), out: best.o, long, wide: any(0.22, 0.42), kind: 0, own: r() }) }
      if (line.at(-1)[3] < 3 && r() < 0.05 * moss * flat) { const p = row.slice(0, 3), many = Math.round(any(10, 22)), size = any(12, 34); for (let j = 0; j < many; j++) { const a = r() * TAU, o = [Math.cos(a), -any(0.3, 1), Math.sin(a)], q = add(p, scale(unit(sub(o, scale(way, dot(o, way)))), 0.93 * row[3])), root = mix(q, add(p, [0, -0.95 * row[3], 0]), 0.75); if (free(add(root, [0, -size, 0]), 3)) found.push({ at: root, out: unit(o), long: size * any(0.45, 1), wide: any(0.07, 0.13), kind: 1, own: r() }) } }
    })
    yield
  }
  return found
}
