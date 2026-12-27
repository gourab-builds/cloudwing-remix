// Rounds a shape off for the closest look: where the curved surface leaves an edge by more than `off` cm, the edge is split and the new point goes where the surface runs.
// Inside a sheet the curve follows from the normals at both ends (Vlachos and others, Curved PN Triangles, 2001), along an open rim from the four points of the rim around it.
import { TAU, clamp, smooth } from './maths.js'

/** The place of a key of three whole numbers in a table of so many (a power of two, less one). */
const slot = (a, b, c, mask) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1442695041); h = Math.imul(h ^ (h >>> 15), 1274126177); return (h ^ (h >>> 13)) & mask }
const table = (n) => new Int32Array(2 ** Math.ceil(Math.log2(1.5 * n + 2))).fill(-1), wider = (a, n) => { if (a.length >= n) return a; const b = new a.constructor(n); b.set(a); return b }

/**
 * position (3 numbers of 4 are the place, as a share of extent) and normal as in plants.bin or a model's file, and whatever else its points carry; index: triangles. Returns the same names with more in them.
 * A generator: it stops for breath all the time, so that whoever runs it can go on with something else. It keeps everything in long lists of numbers: it runs while we fly, and thousands of small things thrown away would cost more than the work.
 */
export function* finer({ position, normal, ...rest }, extent, index, off = 0.004, rounds = 4) {
  const more = Object.entries(rest).map(([k, a]) => [k, a, (a.length / position.length) * 4]), many = more.reduce((n, [, , size]) => n + size, 2), first = table(position.length / 4), size = (x, y, z) => Math.sqrt(x * x + y * y + z * z)
  let n = position.length / 4, P = new Float64Array(n * 3), N = new Float64Array(n * 3), R = new Float32Array(n * many), weld = new Int32Array(n), tri = Uint32Array.from(index)      // place, normal, the rest, and which points are one point
  for (let i = 0; i < n; i++) {
    if (i % 500 === 499) yield
    const p = i * 4, x = position[p], y = position[p + 1], z = position[p + 2], l = 1 / (size(normal[p], normal[p + 1], normal[p + 2]) || 1); let r = i * many
    for (let c = 0; c < 3; c++) { P[i * 3 + c] = position[p + c] * extent / 32767; N[i * 3 + c] = normal[p + c] * l }
    for (const [, a, wide] of more) for (let c = 0; c < wide; c++) R[r++] = a[i * wide + c]
    R[r] = position[p + 3]; R[r + 1] = normal[p + 3]
    let at = slot(x, y, z, first.length - 1), q; while ((q = first[at]) >= 0 && (position[q * 4] !== x || position[q * 4 + 1] !== y || position[q * 4 + 2] !== z)) at = (at + 1) & (first.length - 1)
    if (q < 0) first[at] = q = i; weld[i] = q
  }
  const both = (a, b) => (a * b <= 0 ? 0 : Math.min(1, Math.max(0, (Math.min(a / b, b / a) - 0.1) / 0.35)))      // a curve leaves its chord at both ends alike; where only one end tips over, something has been cut off
  for (let round = 0; round < rounds; round++) {
    // every edge once: between which points it runs (A, B), and which one each side of each triangle is (side; -1 where both ends are one point)
    const edges = table(tri.length), mask = edges.length - 1, side = new Int32Array(tri.length), A = new Int32Array(tri.length), B = new Int32Array(tri.length); let many2 = 0
    for (let t = 0; t < tri.length; t++) {
      if (t % 3000 === 2999) yield
      const a = weld[tri[t]], b = weld[tri[t % 3 === 2 ? t - 2 : t + 1]]; if (a === b) { side[t] = -1; continue }
      const low = Math.min(a, b), high = Math.max(a, b); let at = slot(low, high, 0, mask), e; while ((e = edges[at]) >= 0 && (Math.min(A[e], B[e]) !== low || Math.max(A[e], B[e]) !== high)) at = (at + 1) & mask
      if (e < 0) { edges[at] = e = many2++; A[e] = a; B[e] = b } side[t] = e
    }
    // how far its middle has to move, by the normals at its ends
    const sides = new Uint16Array(many2), far = new Float64Array(many2), M = new Float64Array(many2 * 3), split = new Uint8Array(many2)
    for (let t = 0; t < tri.length; t++) {
      if (t % 3000 === 2999) yield
      const e = side[t]; if (e < 0) continue
      const i = tri[t] * 3, j = tri[t % 3 === 2 ? t - 2 : t + 1] * 3, x = P[j] - P[i], y = P[j + 1] - P[i + 1], z = P[j + 2] - P[i + 2]; if (!sides[e]) far[e] = size(x, y, z)
      const from = x * N[i] + y * N[i + 1] + z * N[i + 2], to = -(x * N[j] + y * N[j + 1] + z * N[j + 2]), w = both(from, to) / 8, u = from * w, v = to * w
      sides[e]++; for (let c = 0; c < 3; c++) M[e * 3 + c] -= u * N[i + c] + v * N[j + c]
    }
    // the open rim: how many of its edges end at a point, and where the first two of them lead
    const ends = new Uint8Array(n), next = new Int32Array(n * 2), meets = (a, b) => { if (ends[a] < 2) next[a * 2 + ends[a]] = b; if (ends[a] < 3) ends[a]++ }
    for (let e = 0; e < many2; e++) if (sides[e] === 1) { meets(A[e], B[e]); meets(B[e], A[e]) }
    yield
    // how far the rim's own curve pushes the middle of the edge a to b, seen from its end a
    const pull = (e, a, b) => {
      if (ends[a] !== 2) return
      const h = (next[a * 2] === b ? next[a * 2 + 1] : next[a * 2]) * 3, i = a * 3, j = b * 3, dx = P[i] - P[h], dy = P[i + 1] - P[h + 1], dz = P[i + 2] - P[h + 2], l = far[e] / (size(dx, dy, dz) || 1), fx = P[j] - P[i], fy = P[j + 1] - P[i + 1], fz = P[j + 2] - P[i + 2]
      if ((dx * fx + dy * fy + dz * fz) * l / (far[e] * far[e]) < 0.5) return             // a corner stays a corner
      M[e * 3] += (dx * l - fx) / 16; M[e * 3 + 1] += (dy * l - fy) / 16; M[e * 3 + 2] += (dz * l - fz) / 16
    }
    let points = n, faces = tri.length
    for (let e = 0, m = 0; e < many2; e++, m += 3) {
      if (sides[e] === 1) { M[m] = M[m + 1] = M[m + 2] = 0; pull(e, A[e], B[e]); pull(e, B[e], A[e]) } else for (let c = 0; c < 3; c++) M[m + c] /= sides[e]
      if (size(M[m], M[m + 1], M[m + 2]) > off) { split[e] = 1; points += sides[e]; faces += 3 * sides[e] }
      if (e % 5000 === 4999) yield
    }
    if (points === n) break
    P = wider(P, points * 3); N = wider(N, points * 3); R = wider(R, points * many); weld = wider(weld, points)
    // the point in the middle of an edge, for these two ends of it: where a seam runs along the edge there are two of them in one place
    const made = new Int32Array(many2).fill(-1), low = new Int32Array(many2), high = new Int32Array(many2), seam = new Map(), middle = (i, j, e) => {
      if (e < 0 || !split[e]) return -1
      const a = Math.min(i, j), b = Math.max(i, j), one = made[e]; if (one >= 0 && low[e] === a && high[e] === b) return one
      const key = a * points + b; if (one >= 0) { const had = seam.get(key); if (had !== undefined) return had; seam.set(key, n) } else { made[e] = n; low[e] = a; high[e] = b }
      const p = i * 3, q = j * 3, o = n * 3, x = P[q] - P[p], y = P[q + 1] - P[p + 1], z = P[q + 2] - P[p + 2], sx = N[p] + N[q], sy = N[p + 1] + N[q + 1], sz = N[p + 2] + N[q + 2]
      for (let c = 0; c < 3; c++) P[o + c] = (P[p + c] + P[q + c]) / 2 + M[e * 3 + c]
      const v = 2 * (x * sx + y * sy + z * sz) / (far[e] * far[e]), hx = sx - v * x, hy = sy - v * y, hz = sz - v * z, l = 2 / (size(hx, hy, hz) || 1), nx = hx * l + sx, ny = hy * l + sy, nz = hz * l + sz, m = size(nx, ny, nz)
      if (m > 0.4) { N[o] = nx / m; N[o + 1] = ny / m; N[o + 2] = nz / m } else for (let c = 0; c < 3; c++) N[o + c] = N[p + c]
      for (let c = 0; c < many; c++) R[n * many + c] = (R[i * many + c] + R[j * many + c]) / 2
      weld[n] = one >= 0 ? one : n; return n++
    }
    const out = new Uint32Array(faces), far2 = (i, j) => (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2; let f = 0; const face = (a, b, c) => { out[f++] = a; out[f++] = b; out[f++] = c }
    for (let t = 0; t < tri.length; t += 3) {
      if (t % 1500 === 0) yield
      let a = tri[t], b = tri[t + 1], c = tri[t + 2], ab = middle(a, b, side[t]), bc = middle(b, c, side[t + 1]), ca = middle(c, a, side[t + 2]); const k = (ab >= 0) + (bc >= 0) + (ca >= 0)
      if (k === 0) face(a, b, c)
      else if (k === 3) { face(a, ab, ca); face(ab, b, bc); face(ca, bc, c); face(ab, bc, ca) }
      else {
        while (k === 1 ? ab < 0 : ca >= 0) { const d = a, m = ab; a = b; b = c; c = d; ab = bc; bc = ca; ca = m }      // turn it until the split edge comes first, or the whole one last
        if (k === 1) { face(a, ab, c); face(ab, b, c) }
        else { face(ab, b, bc); if (far2(a, bc) < far2(ab, c)) { face(a, ab, bc); face(a, bc, c) } else { face(a, ab, c); face(ab, bc, c) } }
      }
    }
    tri = out
  }
  const out = { position: new Int16Array(n * 4), normal: new normal.constructor(n * 4) }, whole = (x, s) => Math.max(-s, Math.min(s, Math.round(x))), one = normal.BYTES_PER_ELEMENT > 1 ? 32767 : 127
  for (const [k, a, wide] of more) out[k] = new a.constructor(n * wide)
  const lists = more.map(([k, , wide]) => [out[k], wide])
  for (let i = 0; i < n; i++) {
    if (i % 1500 === 0) yield
    for (let c = 0; c < 3; c++) { out.position[i * 4 + c] = whole(P[i * 3 + c] * 32767 / extent, 32767); out.normal[i * 4 + c] = whole(N[i * 3 + c] * one, one) }
    let at = i * many; for (const [list, wide] of lists) for (let c = 0; c < wide; c++) list[i * wide + c] = Math.round(R[at++])
    out.position[i * 4 + 3] = Math.round(R[at]); out.normal[i * 4 + 3] = Math.round(R[at + 1])
  }
  yield
  return { ...out, index: new (n > 65535 ? Uint32Array : Uint16Array)(tri) }
}

/** What hangs together: for every body the places of its triangles in the index. */
function* bodies(index, n) {
  const root = new Uint32Array(n).map((_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }, parts = new Map()
  for (let t = 0; t < index.length; t += 3) { if (t % 9000 === 0) yield; root[find(index[t])] = find(index[t + 1]); root[find(index[t + 1])] = find(index[t + 2]) }
  for (let t = 0; t < index.length; t += 3) { if (t % 9000 === 0) yield; const r = find(index[t]); if (!parts.has(r)) parts.set(r, []); parts.get(r).push(t) }
  return parts
}

const ROWS = [[0, 0.96], [0.36, 1], [0.68, 0.914], [0.88, 0.646], [0.97, 0.343], [1, 0]], BLADE = [[0, 0.5], [0.34, 0.86], [0.72, 0.56], [1, 0]]      // along a leaflet, and how wide it is there: the film's outline (frond() in ../../src/assets/foliage.py), a little rounder. BLADE: the same for a leaf of moss
/**
 * Small leaves as the film has them near the lens. The leaflet of a fern is a little house in the file: a left, a middle and a right point at its foot (uv.y = 0) and at 0.62, and a tip;
 * from these it gets its curve, its fold and a round end. A leaf of moss is one triangle, its foot the shortest side: it gets a belly, a fold and a bend, and coordinates, which it has not in the file.
 * Whatever is neither stays as it is. Takes, gives and stops for breath as finer() does.
 */
export function* leaflets({ position, normal, uv, aFront, aThrough }, index, layer = 3) {
  const from = { position, normal, uv, aFront, aThrough }, sizes = { position: 4, normal: 4, uv: 2, aFront: 4, aThrough: 4 }, parts = yield* bodies(index, position.length / 4), out = Object.fromEntries(Object.keys(from).map((k) => [k, []])), tri = []; let made = 0
  yield
  const put = (get) => { for (const k in sizes) for (let c = 0; c < sizes[k]; c++) out[k].push(Math.round(get(k, c))); return made++ }
  /** The faces between the points of the last leaf: rows of three and a tip. */
  const sheet = (rows, flip) => {
    const end = (rows.length - 2) * 3, start = made - end - 4, face = (i, j, k) => tri.push(start + i, start + (flip ? k : j), start + (flip ? j : k))
    for (let i = 0; i < end; i += 3) for (const c of [i, i + 1]) { face(c, c + 1, c + 4); face(c, c + 4, c + 3) }
    face(end, end + 1, end + 3); face(end + 1, end + 2, end + 3)
  }
  const blade = (...c) => {
    const P = (i, k) => position[i * 4 + k], far = (i, j) => Math.hypot(P(i, 0) - P(j, 0), P(i, 1) - P(j, 1), P(i, 2) - P(j, 2)), [l, r, tip] = [0, 1, 2].map((k) => [c[k], c[(k + 1) % 3], c[(k + 2) % 3]]).sort((a, b) => far(a[0], a[1]) - far(b[0], b[1]))[0]
    const xyz = [0, 1, 2], foot = xyz.map((k) => (P(l, k) + P(r, k)) / 2), w = xyz.map((k) => (P(r, k) - P(l, k)) / 2), to = xyz.map((k) => P(tip, k) - foot[k]), up = xyz.map((k) => normal[l * 4 + k] / 127), wide = Math.hypot(...w) || 1, long = Math.hypot(...to) || 1, bend = (((l * 7919) % 17) / 17 - 0.4) * 0.34
    for (const [v, h] of BLADE) for (const s of h ? [-1, 0, 1] : [0]) {
      const n = xyz.map((k) => up[k] + (0.4 * s * w[k]) / wide - ((2 * bend * (1 - 2 * v)) * to[k]) / long), size = Math.hypot(...n) || 1, own = (v < 0.5 ? (s < 0 ? l : r) : tip) * 4
      put((name, k) => {
        if (name === 'uv') return 65535 * (k ? Math.max(v, 0.02) : 0.5 + 0.5 * s)
        if (k > 2 || name.startsWith('a')) return from[name][own + k]
        return name === 'normal' ? (n[k] / size) * 127 : Math.max(-32767, Math.min(32767, foot[k] + to[k] * v + w[k] * h * s + up[k] * (2 * bend * long * v * (1 - v) - (s ? 0 : 0.35 * h * wide))))
      })
    }
  }
  let count = 0
  for (const list of parts.values()) {
    if (++count % 40 === 0) yield
    const corner = new Map(); for (const t of list) for (const i of index.subarray(t, t + 3)) corner.set(`${Math.round(uv[i * 2] / 32767.5)} ${Math.round((uv[i * 2 + 1] / 65535) * 50)}`, i)
    const only = index[list[0]], P = (i) => position.subarray(i * 4, i * 4 + 3)
    if (list.length === 1 && normal[only * 4 + 3] === 7 && aFront[only * 4 + 3] > 100) { blade(...index.subarray(list[0], list[0] + 3)); sheet(BLADE, false); continue }
    const [bl, br, ml, mr, tip] = ['0 0', '2 0', '0 31', '2 31', '1 50'].map((k) => corner.get(k)), first = index[list[0]]
    if (list.length > 6 || normal[first * 4 + 3] !== layer || [bl, br, ml, mr, tip].includes(undefined)) { const at = new Map(); for (const t of list) for (const i of index.subarray(t, t + 3)) { if (!at.has(i)) at.set(i, put((k, c) => from[k][i * sizes[k] + c])); tri.push(at.get(i)) } continue }
    const bm = corner.get('1 0'), mm = corner.get('1 31'), half = (a, b) => [0, 1, 2].map((c) => (P(b)[c] - P(a)[c]) / 1.9), mid = (a, b, m) => [0, 1, 2].map((c) => (m === undefined ? (P(a)[c] + P(b)[c]) / 2 : P(m)[c]))
    const foot = mid(bl, br, bm), waist = mid(ml, mr, mm), w0 = half(bl, br), w1 = half(ml, mr), fold = foot.map((v, c) => v - (P(bl)[c] + P(br)[c]) / 2), long = Math.hypot(...foot.map((v, c) => P(tip)[c] - v)), slim = Math.min(1, (1.15 * long) / (Math.hypot(...w0) || 1))      // at the end of a branch they are short: there none is much wider than long
    const [a, b, d] = index.subarray(list[0], list[0] + 3), flip = (uv[b * 2] - uv[a * 2]) * (uv[d * 2 + 1] - uv[a * 2 + 1]) - (uv[d * 2] - uv[a * 2]) * (uv[b * 2 + 1] - uv[a * 2 + 1]) < 0
    for (const [v, h] of ROWS) for (const s of h ? [-1, 0, 1] : [0]) {
      const e = [((v - 0.62) * (v - 1)) / 0.62, (v * (v - 1)) / (0.62 * -0.38), (v * (v - 0.62)) / 0.38], side = s < 0 ? [bl, ml] : s > 0 ? [br, mr] : [bm ?? bl, mm ?? ml], k = Math.min(1, v / 0.62), to = Math.max(0, (v - 0.62) / 0.38), own = v < 0.31 ? side[0] : v < 0.85 ? side[1] : tip
      put((name, c) => {
        if (name === 'uv') return c ? v * 65535 : (0.5 + 0.5 * s * (h > 0.9 ? 1 : 0.9)) * 65535
        if (c > 2 || name.startsWith('a')) return from[name][own * 4 + c]
        if (name === 'normal') { const mean = (i, j) => (s || (bm !== undefined && mm !== undefined) ? normal[i * 4 + c] : (normal[bl * 4 + c] + normal[br * 4 + c]) / 2) * (1 - k) + (s || mm !== undefined ? normal[j * 4 + c] : (normal[ml * 4 + c] + normal[mr * 4 + c]) / 2) * k; return mean(side[0], side[1]) * (1 - to) + normal[tip * 4 + c] * to }
        return Math.max(-32767, Math.min(32767, foot[c] * e[0] + waist[c] * e[1] + P(tip)[c] * e[2] + (s ? s * h * slim * (w0[c] * (1 - v / 0.62) + w1[c] * (v / 0.62)) - fold[c] * h * slim : 0)))
      })
    }
    sheet(ROWS, flip)
  }
  return { ...Object.fromEntries(Object.entries(out).map(([k, v]) => [k, from[k].constructor.from(v)])), index: made > 65535 ? Uint32Array.from(tri) : Uint16Array.from(tri) }
}

const KNOB = [-1.75, -1.4, -1.15, -0.95, -0.72, -0.42, -0.08, 0.26, 0.56, 0.80, 0.96, 1.07, 1.12]      // rows along a thread's head, from its middle, as shares of its radius: it is a little longer than wide
/**
 * The threads of a flower's crown for the closest look. In the file a thread is a tube of five sides, and its head a bead of six that is put on the end. Here a line runs softly through the middles of its rings,
 * with a round skin about it that widens into the head. position and aData as in a model's file; aData.y runs along a thread from 0 to 1, a head has 1 all over, and aData.z is 1 for the short ones within. off: by how many cm a bend may leave its curve.
 * sides and off are for those: the long ones around them are further from the eye, and make do with less.
 * In the file a head is as dark as if it lay shut in, and so it stays here, in aData.w. How open it really lies is in normal.w, for the light of the closest look (uClose in petals.js): otherwise all heads would light up at once when they become round.
 * Gives and stops for breath as finer() does.
 */
export function* threads({ position, aData }, extent, index, sides = 14, off = 0.0012) {
  const unit = extent / 32767, lines = [], heads = [], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sum = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sized = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, over = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], place = (i) => [position[i * 4] * unit, position[i * 4 + 1] * unit, position[i * 4 + 2] * unit]
  const parts = yield* bodies(index, position.length / 4); yield
  for (const list of parts.values()) {
    const rings = new Map(); for (const t of list) for (let c = 0; c < 3; c++) { const i = index[t + c], l = aData[i * 4 + 1]; if (!rings.has(l)) rings.set(l, new Set()); rings.get(l).add(i) }
    const body = [...rings].sort((a, b) => a[0] - b[0]).map(([l, own]) => { const all = [...own], c = all.reduce((s, i) => sum(s, place(i), 1 / all.length), [0, 0, 0]); return { l, c, r: Math.min(...all.map((i) => Math.hypot(...sum(place(i), c, -1)))), all } })
    ;(body.length > 1 ? lines : heads).push(body); if ((lines.length + heads.length) % 12 === 0) yield
  }
  // every row of points: where, which way the thread runs, how thick it is and how fast that changes, how far along, and how open it lies: on the whole, and more to one side
  let n = 0, faces = 0; const all = []
  for (const line of lines) {
    const inner = aData[line[0].all[0] * 4 + 2], round = inner ? sides : Math.round(sides * 0.65), end = line.at(-1), [head] = heads.reduce((a, b) => (Math.hypot(...sum(a[0].c, end.c, -1)) < Math.hypot(...sum(b[0].c, end.c, -1)) ? a : b)), R = head.r, last = line.length - 2, rows = []
    const step = line.slice(1).map((q, i) => sum(q.c, line[i].c, -1)), far = step.map((d) => Math.hypot(...d)), way = line.map((_, i) => (i > last ? sized(sum(head.c, end.c, -1)) : i ? sized(sum(step[i].map((v) => (v * far[i - 1]) / far[i]), step[i - 1], far[i] / far[i - 1])) : null)); way[0] = sized(sum(step[0].map((v) => (2 * v) / far[0]), way[1], -1))
    // the frame that goes along the thread without turning about it, and from the five points of a ring how open each side of it lies; the last ring is stuck in the head and knows nothing of it
    let u = sized(sum(place(line[0].all[0]), line[0].c, -1)); const open = line.map(({ all: ring, c }, i) => { u = sized(sum(u, way[i], -dot(u, way[i]))); const v = over(way[i], u), q = [0, 0, 0]; for (const p of ring) { const d = sum(place(p), c, -1), w = aData[p * 4 + 3], a = Math.atan2(dot(d, v), dot(d, u)); q[0] += w / ring.length; q[1] += (2 * w * Math.cos(a)) / ring.length; q[2] += (2 * w * Math.sin(a)) / ring.length } return q }); open[last + 1] = open[last]
    const on = (i, t) => { const s = 1 - t, a = line[i], b = line[i + 1], h = far[i], f = [s * s * (1 + 2 * t), t * t * (3 - 2 * t), s * s * t * h, -s * t * t * h], g = [(-6 * s * t) / h, (6 * s * t) / h, s * (1 - 3 * t), t * (3 * t - 2)], mix = (q) => [0, 1, 2].map((k) => a.c[k] * q[0] + b.c[k] * q[1] + way[i][k] * q[2] + way[i + 1][k] * q[3]); return { c: mix(f), T: sized(mix(g)), r: a.r * s + b.r * t, l: a.l * s + b.l * t, open: open[i].map((w, k) => w * s + open[i + 1][k] * t) } }
    for (let i = 0; i <= last; i++) {
      const chord = step[i].map((v) => v / far[i]), turn = Math.acos(Math.min(1, dot(way[i], chord))) + Math.acos(Math.min(1, dot(chord, way[i + 1]))), many = Math.max(1, Math.ceil(Math.sqrt((far[i] * turn) / ((inner ? 8 : 12) * off)))), stop = i < last ? 1 : 1 - (1.3 * R) / far[i]
      for (let k = 0; k < many && k / many < stop; k++) rows.push(on(i, k / many))
    }
    const thick = (s) => { const q = R * Math.sqrt(Math.max(0, 1 - (s / 1.12) ** 2)), k = 0.3 * R * Math.max(0, 1 - Math.abs(s + 0.95) / 0.95); return s > 0 ? q : (end.r + q + Math.sqrt((end.r - q) ** 2 + k * k)) / 2 }      // the head and the thread in one, with a little hollow where they meet
    const back = Math.hypot(...sum(head.c, end.c, -1)) / R
    for (const s of inner ? KNOB : KNOB.filter((_, i) => i % 2 === 0)) { const q = s < -back ? on(last, 1 + ((s + back) * R) / far[last]) : { c: sum(head.c, way[last + 1], s * R), T: way[last + 1], l: 255, open: open[last] }, top = s >= 1.12; rows.push({ ...q, r: top ? 0 : thick(s), slope: top ? -1e6 : (thick(Math.min(1.119, s + 0.01)) - thick(s - 0.01)) / (0.01 + Math.min(1.119 - s, 0.01)) / R }) }
    all.push({ rows, inner, round, u: sized(sum(place(line[0].all[0]), line[0].c, -1)) }); n += rows.length * round; faces += (2 * rows.length - 3) * round; if (all.length % 4 === 0) yield
  }
  const out = { position: new Int16Array(n * 4), normal: new Int16Array(n * 4), aData: new Uint8Array(n * 4), index: new (n > 65535 ? Uint32Array : Uint16Array)(faces * 3) }, whole = (x, s) => Math.max(-s, Math.min(s, Math.round(x))); let i = 0, t = 0
  for (const { rows, inner, round, u: from } of all) {
    let u = from
    rows.forEach(({ c, T, r, l, slope = 0, open }, row) => {
      u = sized(sum(u, T, -dot(u, T))); const v = over(T, u)
      for (let k = 0; k < round; k++, i++) {
        const a = (k * 2 * Math.PI) / round, x = Math.cos(a), y = Math.sin(a), d = [0, 1, 2].map((q) => u[q] * x + v[q] * y), p = sum(c, d, r), m = sized(sum(d, T, -slope)), w = open[0] + open[1] * x + open[2] * y
        for (let q = 0; q < 3; q++) { out.position[i * 4 + q] = whole(p[q] / unit, 32767); out.normal[i * 4 + q] = whole(m[q] * 32767, 32767) }
        const lies = Math.max(0, Math.min(255, w)), top = l === 255; if (top) out.normal[i * 4 + 3] = Math.round((lies / 255) * 32767)
        out.aData.set([Math.min(255, (Math.hypot(p[0], p[2]) / 3.875) * 255), l, inner, top ? 0 : lies].map(Math.round), i * 4)
        if (row === rows.length - 1) continue
        const b = i - k + ((k + 1) % round); out.index.set([i, b, b + round], t); t += 3; if (row < rows.length - 2) { out.index.set([i, b + round, i + round], t); t += 3 }
      }
    })
    yield
  }
  return out
}

/** A spring left at x with the speed v, dt seconds later. It is worked out and not added up, so a long picture cannot make it jump. */
export function swing(x, v, stiff, fade, dt) {
  const g = fade / 2, w = Math.sqrt(stiff - g * g), c = Math.cos(w * dt), s = Math.sin(w * dt) / w, e = Math.exp(-g * dt)
  return [e * (x * (c + g * s) + v * s), e * (v * (c - g * s) - x * stiff * s)]
}

const EACH = TAU / 34, HOME = 8, FAR = 0.26      // from one of the crown's short threads to the next, as an angle about the axis; the gap through which we drink, because the beak always comes from below (targets.js): number g lies at (g + 0.25) EACH; and how far a thread leans at most

/**
 * The beak goes in between two of the 34 short threads round the nectar. They cannot be where it is: they go aside at once, and quiver when it lets go of them.
 * Whoever turns the head while drinking draws the beak along the ring. A thread that would have to lean too far lets it past, and the next gap is the beak's from then on.
 * lane: how far those on its one side and on its other lean, and in which gap it is; push: how fast they move. tip and on: the end of the beak and a point 0.4 cm behind it, in the flower's own space. In plain numbers, so the tests can hold the head in any way there is.
 */
export function giveWay({ lane, push }, tip, on, dt) {
  const x = on[0] - tip[0], z = on[2] - tip[2], a = x * x + z * z, b = tip[0] * x + tip[2] * z, q = tip[0] ** 2 + tip[2] ** 2 - 0.4096, t = q < 0 ? Math.min(9, -q / (b + Math.sqrt(b * b - a * q))) : 0      // it crosses their ring, 0.64 cm from the axis, t times as far behind the tip as on is
  const cx = tip[0] + t * x, cy = tip[1] + t * (on[1] - tip[1]), cz = tip[2] + t * z, r = Math.hypot(cx, cz), deep = smooth(0.90, 0.72, cy) * smooth(0.90, 0.74, r), low = clamp(clamp((cy - 0.10) / 0.48) ** 1.5, 0.5, 1)      // they bend less near the foot: the lower it comes, the further they lean
  const room = 0.110 * (2 - Math.abs(x * cx + z * cz) / (Math.sqrt(a) * r || 1)) - EACH / 2, way = Math.atan2(cz, cx) - (lane[2] + 0.25) * EACH; let by = way - TAU * Math.round(way / TAU)      // lying askew it needs more room
  if (deep && room + Math.abs(by) > FAR * low) {
    const past = Math.round(by / EACH - 0.15 * Math.sign(by)), i = past > 0 ? 0 : 1      // a little late, so that it does not go to and fro when the beak trembles
    lane[2] = (lane[2] + past + 34) % 34; by -= past * EACH; lane[i] = Math.max(0, lane[i] - 0.042 * Math.abs(past))
  } else if (!deep && Math.hypot(...lane.slice(0, 2)) < 1e-3) lane[2] = HOME
  for (const [i, side] of [[0, 1], [1, -1]]) {
    const goal = deep * clamp((room + side * by) / low, 0, FAR); let [off, v] = deep && lane[i] < goal ? [0, 0] : swing(lane[i] - goal, push[i], 900, 22, dt); if (deep && off < 0) off = v = 0      // the beak pushes them, and they do not swing through it
    lane[i] = goal + off; push[i] = v
  }
  return lane
}
