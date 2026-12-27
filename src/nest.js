// Our nest: a cup of plant down, shingled with lichen, on a mossy branch beside the flower in which the morning begins. Whatever our friends give us is woven in and stays to be seen: spider silk, a bright feather, white fur, the down of an owl, moss, golden lichen.
// When all of that is in it, two eggs lie there. Its shape is reckoned here, like the snail's; the rules say what is in it (home.js).
import * as THREE from 'three'
import { BEAK, Brood, brood, moves, skins } from './chicks.js'
import { BRANCH, NEST } from './home.js'
import { TAU, add, clamp, cross, lerp, scale, seeded, smooth, sub, toward, unit } from './maths.js'
import { skin } from './skin.js'

const SEEN = 190                                                // cm: from where it can be seen
const FELT = 0, LICHEN = 1, MOSS = 2, FIBRE = 3, SILK = 4, FUR = 5, PLUME = 6, DOWN = 7, EGG = 8
const GIFTS = ['silk', 'plume', 'fur', 'down', 'moss', 'lichen'], LAID = GIFTS.length      // their numbers in aWhen; then come the eggs, and the little ones (chicks.js)
// the wall from the middle of the hollow over the rim to the foot: how far from the axis, how high; the rim is at 0
const WALL = [[0, -1.52], [0.55, -1.47], [1.02, -1.10], [1.24, -0.55], [1.32, -0.12], [1.50, 0.08], [1.74, 0.02], [1.98, -0.45], [2.08, -1.05], [1.98, -1.70], [1.62, -2.35], [1.10, -2.85], [0.55, -3.15]]

function wall(t) {
  const x = clamp(t) * (WALL.length - 1), i = Math.min(Math.floor(x), WALL.length - 2), u = x - i, p = (k) => WALL[clamp(k, 0, WALL.length - 1)], [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
  return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3))
}

/**
 * Gathers points and faces for one shape. aData: what it is, two places on it (across and along), and a number of its own; aRoot: where a hair is rooted, or the middle of the line a thread is drawn around, w: half its width, 0 for whatever is no thread.
 * A thread turns to whoever looks at it: its position is the middle line and its normal runs along it. aWhen: which gift it belongs to (-1: it was always there), and when in the weaving it comes.
 */
class Loom {
  constructor(random) { Object.assign(this, { random, at: [], normal: [], data: [], root: [], when: [], index: [] }) }
  bell = () => this.random() + this.random() + this.random() - 1.5
  put = (p, n, d, r = [0, 0, 0, 0], w = [-1, 0]) => { this.at.push(...p); this.normal.push(...n); this.data.push(...d); this.root.push(...r); this.when.push(...w); return this.at.length / 3 - 1 }
  /** Faces between rows of so many points; round: the last of a row meets the first. from: the first point of all. */
  grid(from, rows, wide, round = false) { for (let i = 0; i < rows - 1; i++) for (let k = 0; k < (round ? wide : wide - 1); k++) { const a = from + i * wide + k, b = from + i * wide + ((k + 1) % wide); this.index.push(a, a + wide, b, b, a + wide, b + wide) } }
  /** A ribbon around a line of points. wide(s): half its width; order(s): when it comes. */
  thread = (points, what, { wide, tone = 0, own = null, gift = -1, order = () => 0 }) => {
    const n = points.length; let last = null
    points.forEach((p, i) => { const s = i / (n - 1), way = unit(sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)])), r = own ?? p, a = this.put(p, way, [what, -1, s, tone], [...r, wide(s)], [gift, order(s)]), b = this.put(p, way, [what, 1, s, tone], [...r, wide(s)], [gift, order(s)]); if (last) this.index.push(last[0], a, last[1], last[1], a, b); last = [a, b] })
  }
  /** A feather. foot: where its quill is stuck in; it bends back, away from its face. */
  feather = (foot, go, face, { long, wide, bend, what, gift }) => {
    const { random, bell } = this, n = 22, m = 5, side = unit(cross(go, face)), first = this.at.length / 3
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1), mid = add(add(foot, scale(go, s * long)), scale(face, -bend * s * s * long)), w = wide * Math.sin(Math.PI * clamp(0.10 + 0.86 * s) ** 0.8) ** 0.75 * smooth(0.02, 0.22, s)
      for (let k = -m; k <= m; k++) { const u = k / m, rag = 1 - 0.05 * random() * Math.abs(u); this.put(add(add(mid, scale(side, u * w * rag)), add(scale(face, -0.22 * u * u * w), scale(go, -0.25 * Math.abs(u) * w))), unit(add(face, scale(side, 0.5 * u))), [what, u, s, 0], [...foot, 0], [gift, 0.45 * s]) }
    }
    this.grid(first, n, 2 * m + 1)
    for (let i = 0; i < 46; i++) { const s = lerp(0.02, 0.20, random()), p = add(foot, scale(go, s * long)), way = unit(add(scale(go, 0.7), add(scale(side, 2.4 * bell()), scale(face, 1.2 * bell())))), l = wide * lerp(0.6, 1.3, random()); this.thread([0, 0.35, 0.7, 1].map((u) => add(p, add(scale(way, u * l), [0, -0.25 * u * u * l, 0]))), FUR, { wide: (u) => lerp(0.010, 0.004, u) * Math.min(1, wide / 0.4), tone: 0.55 + 0.4 * random(), own: p, gift, order: () => 0.35 * random() }) }      // the soft part at its foot
  }
  /** A flake of lichen, crinkled. size: least and most, and times how much. gold: the kind that grows on stones in the sun. */
  flake = (m, n, [least, most, times], { gold = 0, comes }) => {
    const { put, random, index } = this, x = unit(cross(n, [0.1, 1, 0.2])), y = cross(n, x), r = lerp(least, most, random() ** 1.5) * times, lobes = 5 + Math.floor(random() * 4), turn = random() * TAU, own = gold + random(), curl = 0.10 + 0.30 * random(), ring = 15, when = comes(), first = put(add(m, scale(n, 0.13 * most)), n, [LICHEN, 0, 0, own], [...m, 0], when)
    for (const [share, up] of [[0.55, 0.02], [1, curl]]) for (let k = 0; k < ring; k++) { const w = (k / ring) * TAU, wave = Math.sin(lobes * w + turn), q = r * share * (1 + 0.09 * share * wave + 0.10 * Math.sin(2 * w + 3 * turn)), dir = add(scale(x, Math.cos(w)), scale(y, Math.sin(w))); put(add(add(m, scale(dir, q)), scale(n, 0.13 * most + (up + 0.10 * share * Math.cos(lobes * w + turn)) * r)), unit(sub(n, scale(dir, share === 1 ? 2.2 * curl : 0.1))), [LICHEN, share, k / ring, own], [...m, 0], when) }
    for (let k = 0; k < ring; k++) { const b = first + 1 + k, c = first + 1 + ((k + 1) % ring); index.push(first, b, c, b, b + ring, c, c, b + ring, c + ring) }
  }
  /** A bunch of pointed leaves of moss. */
  bunch = (m, n, own, { leaves = 7, size = 1, when = [-1, 0] } = {}) => {
    const { put, bell, random, index } = this, root = [...m, 0]
    for (let k = 0; k < leaves; k++) {
      const go = unit(add(n, [0.9 * bell(), 0.3 + 0.8 * bell(), 0.9 * bell()])), side = unit(cross(go, n)), long = size * lerp(0.14, 0.40, random()), wide = long * 0.17, mid = add(m, scale(go, long * 0.45)), f = unit(cross(side, go))
      const q = [put(m, f, [MOSS, 0, 0, own], root, when), put(add(mid, scale(side, wide)), f, [MOSS, 1, 0.45, own], root, when), put(sub(mid, scale(side, wide)), f, [MOSS, -1, 0.45, own], root, when), put(add(add(m, scale(go, long)), [0, -0.12 * long, 0]), f, [MOSS, 0, 1, own], root, when)]; index.push(q[0], q[1], q[2], q[2], q[1], q[3])
    }
  }
  done(most = this.index.length) {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.at, 3], ['normal', this.normal, 3], ['aData', this.data, 4], ['aRoot', this.root, 4], ['aWhen', this.when, 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n))
    g.setIndex(this.index); return { all: g, solid: new THREE.BufferGeometry().setAttribute('position', g.attributes.position).setIndex(this.index.slice(0, most)) }
  }
}

/** The nest itself, with all that will ever be in it. solid: the part of it that throws a shadow. */
function shape(random) {
  const loom = new Loom(random), { put, thread, feather, bunch, bell, index, at } = loom, lump = [seeded(4), seeded(9)].map((r) => Array.from({ length: 7 }, () => [1 + Math.floor(r() * 5), r() * TAU, r() * 5, r() * TAU]))
  /** The wall at t and at an angle, with the lumps that no two sides have alike. */
  const cup = (t, a) => { const [r, y] = wall(t), bump = lump[0].reduce((s, [n, p, m, q]) => s + Math.sin(n * a + p) * Math.sin(m * t * 6 + q), 0) * 0.022 * smooth(0, 0.3, t), sag = 0.07 * Math.sin(2 * a + 0.7) + 0.05 * Math.sin(3 * a + 2); const R = r * (1 + bump + 0.03 * Math.cos(2 * a + 1.1)); return [R * Math.cos(a), y + sag * smooth(0.1, 0.4, t) * smooth(1, 0.5, t) + bump, R * Math.sin(a)] }
  const out = (t, a) => { const u = sub(cup(t + 0.008, a), cup(t - 0.008, a)), w = sub(cup(t, a + 0.02), cup(t, a - 0.02)), n = unit(cross(w, u)); return t < 0.02 ? [0, 1, 0] : n }

  // the cup
  const rows = 44, round = 72
  for (let i = 0; i < rows; i++) for (let k = 0; k < round; k++) { const t = i / (rows - 1), a = (k / round) * TAU; put(cup(t, a), out(t, a), [FELT, a / TAU, t, 0]) }
  loom.grid(0, rows, round, true)
  const solid = index.length      // this much of it throws a shadow

  // lichen: flakes that lie over each other like shingles, crinkled, and curled up at the edge. It is the silk that holds them, so they come with it
  for (let i = 0; i < 560; i++) { const t = lerp(0.47, 0.97, random() ** 0.85), a = random() * TAU; loom.flake(cup(t, a), unit(add(out(t, a), [0.5 * bell(), 0.35 * bell(), 0.5 * bell()])), [0.10, 0.27, t < 0.54 ? 0.7 : 1], { comes: () => [0, 0.20 + 0.8 * random()] }) }

  // moss between them
  for (let i = 0; i < 150; i++) { const t = lerp(0.52, 1, random()), a = random() * TAU; bunch(cup(t, a), out(t, a), random()) }

  // fibres laid round and round, and a few that would not lie down
  for (let i = 0; i < 420; i++) {
    const loose = i % 6 === 0, inner = i % 3 === 0 && !loose, t0 = inner ? lerp(0.18, 0.44, random()) : loose ? lerp(0.36, 0.52, random()) : lerp(0.40, 0.98, random()), a0 = random() * TAU, turnBy = (0.5 + 1.1 * random()) * (random() < 0.5 ? -1 : 1), climb = 0.10 * bell(), n = 10, lift = 0.012 + 0.05 * random(), q = random() * TAU
    thread(Array.from({ length: n }, (_, k) => { const s = k / (n - 1), t = clamp(t0 + climb * s + 0.01 * Math.sin(s * 9 + q), 0.03, 0.995), a = a0 + turnBy * s; return add(cup(t, a), scale(add(out(t, a), [0, loose ? 0.5 : 0, 0]), lift + (loose ? 0.55 * s * s : 0.02 * Math.sin(s * 7 + q)))) }), FIBRE, { wide: (s) => lerp(0.017, 0.006, s) * (0.6 + 0.9 * (i % 7) / 6), tone: random() })
  }

  // the silk: it winds round the cup in long slanting turns, then down around the branch, and holds all of it together. Whoever weaves sees it run
  for (let i = 0; i < 24; i++) {
    const a0 = random() * TAU, dir = i % 2 ? 1 : -1, n = 64, low = i % 4 === 0, t0 = lerp(0.42, 0.62, random()), t1 = lerp(0.72, 0.98, random()), q = random() * TAU, begins = i / 40
    thread(Array.from({ length: n }, (_, k) => {
      const s = k / (n - 1), a = a0 + dir * s * (3.2 + 2.2 * (i % 3)); if (low && s > 0.6) { const u = (s - 0.6) / 0.4, w = a0 + u * 5.2, r = 1.42; return [Math.cos(w) * r * 0.8 * (1 - 0.1 * u) + 0.3, -3.55 + Math.sin(w) * r, lerp(-0.9, 0.9, u) + 0.4 * Math.sin(q)] }
      const t = lerp(t0, t1, 0.5 - 0.5 * Math.cos(s * TAU * 1.5 + q)); return add(cup(t, a), scale(out(t, a), 0.075 + 0.05 * Math.sin(s * 31 + q) ** 2))
    }), SILK, { wide: () => 0.0024, tone: random(), gift: 0, order: (s) => begins + s * 0.22 })
  }

  feather(cup(0.42, -0.95), unit([0.22, 0.82, -0.50]), unit([-0.90, 0.36, 0.18]), { long: 2.5, wide: 0.44, bend: 0.16, what: PLUME, gift: 1 })      // both show their faces to whoever comes from the flower
  feather(cup(0.42, 0.62), unit([0.34, 0.80, 0.48]), unit([-0.92, 0.36, 0.10]), { long: 3.2, wide: 0.66, bend: 0.20, what: DOWN, gift: 3 })

  // fur: the hollow is lined with it, and it stands over the rim
  for (let i = 0; i < 1700; i++) {
    const t = lerp(0.05, 0.47, random() ** 0.6), a = random() * TAU, p = cup(t, a), n = out(t, a), way = unit(add(scale(n, 0.75), [0.9 * bell(), 0.45 + 0.6 * bell(), 0.9 * bell()])), long = lerp(0.18, 0.52, random()) * smooth(0.0, 0.3, t + 0.1), bow = [0.25 * bell(), -0.2 * random(), 0.25 * bell()]
    thread([0, 0.33, 0.67, 1].map((u) => add(p, add(scale(way, u * long), scale(bow, u * u * long)))), FUR, { wide: (u) => lerp(0.0080, 0.0028, u), tone: random() * 0.3, own: p, gift: 2, order: () => random() })
  }

  // two eggs, side by side in the hollow: as long as a bean
  for (const [m, yaw, tip] of [[[-0.34, -0.80, 0.10], 0.5, 0.10], [[0.40, -0.84, -0.14], 0.15, -0.14]]) {
    const n = 18, k = 22, first = at.length / 3, ax = unit([Math.sin(yaw), tip, Math.cos(yaw)]), x = unit(cross(ax, [0, 1, 0])), y = cross(ax, x)
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const s = (i / (n - 1)) * Math.PI, w = (j / k) * TAU, c = Math.cos(s), r = Math.sin(s) * (1 - 0.10 * c), q = add(scale(ax, 0.66 * c), add(scale(x, 0.43 * r * Math.cos(w)), scale(y, 0.43 * r * Math.sin(w)))); put(add(m, q), unit(add(scale(ax, c / 0.66), add(scale(x, (r * Math.cos(w)) / 0.43), scale(y, (r * Math.sin(w)) / 0.43)))), [EGG, i / (n - 1), j / k, yaw], [...m, 0], [LAID, 0]) }
    loom.grid(first, n, k, true)
  }
  brood(loom, LAID + 1)

  // and what the sloth gives: a thick wreath of fresh moss around the rim, and strands that hang from it on the side from which one looks at it
  for (let i = 0; i < 460; i++) { const t = lerp(0.43, 0.74, random() ** 1.5), a = random() * TAU, n = out(t, a); bunch(add(cup(t, a), scale(n, 0.04)), unit(add(n, [0, 0.5, 0])), 0.35 + 0.7 * random(), { leaves: 9, size: 0.80, when: [4, 0.75 * random()] }) }
  for (let i = 0; i < 13; i++) {
    const t = lerp(0.55, 0.85, random()), a = 2.4 + 2.6 * (random() - 0.5), m = add(cup(t, a), scale(out(t, a), 0.10)), long = lerp(1.4, 3.8, random()), q = random() * TAU, comes = 0.35 + 0.3 * random()
    for (let s = 0; s < 1; s += 0.16 / long) bunch(add(m, [0.10 * Math.sin(5 * s + q), -long * s, 0.10 * Math.cos(4 * s + q)]), unit([0.5 * bell(), -0.9, 0.5 * bell()]), 0.4 + 0.7 * s, { leaves: 3, size: lerp(0.62, 0.36, s), when: [4, comes + 0.35 * s] })
  }
  // golden lichen from the stones of the creek, brought by the tree frog: over all the rest, in patches, where the light falls on it
  for (let i = 0; i < 210; i++) { const patch = [2.5, 3.3, 1.7, 4.4][i % 4], t = clamp(lerp(0.50, 0.86, random()) + 0.04 * bell(), 0.47, 0.92), a = patch + 0.42 * bell(), n = out(t, a); loom.flake(add(cup(t, a), scale(n, 0.13)), unit(add(n, [0.45 * bell(), 0.3 * bell(), 0.45 * bell()])), [0.12, 0.30, 1], { gold: 2, comes: () => [5, 0.8 * random()] }) }
  return loom.done(solid)
}

/** The tip of our beak, in the beak's own axes: x to the right, y up, z backwards. And how the bright feather hangs from the tip of a beak. */
export const TIP = [0, -0.47, -2.93]
const plume = (loom, tip) => loom.feather(add(tip, [0.01, -0.01, 0.05]), unit([0.62, -0.62, 0.34]), unit([-0.35, 0.18, 0.92]), { long: 0.40, wide: 0.066, bend: 0.22, what: PLUME, gift: 1 })
/** That feather alone, for whoever brings it to us (bird.js): the tip of the beak is its own point. */
export function quill(shared) { const loom = new Loom(seeded(5)); plume(loom, [0, 0, 0]); const { mesh, own } = cloth(shared, loom.done().all, { spec: 0 }); own.uWoven.value[1] = 1; mesh.visible = false; return mesh }

/** What we carry home, as it hangs from the tip of our beak. */
function held(random) {
  const loom = new Loom(random), { thread, feather, bunch, bell } = loom, tip = TIP
  for (let i = 0; i < 16; i++) { const a = random() * TAU, long = lerp(0.35, 0.95, random()), go = [0.30 * bell(), -1, 0.35 + 0.4 * bell()], bow = [0.25 * bell(), 0.25, 0.25 * bell()]; thread(Array.from({ length: 12 }, (_, k) => { const u = k / 11; return add(add(tip, [0.012 * Math.cos(a), 0.012 * Math.sin(a), 0.02 * bell()]), add(scale(go, u * long), scale(bow, u * u * long + 0.02 * Math.sin(u * 9 + a)))) }), SILK, { wide: () => 0.0011, tone: random(), own: tip, gift: 0 }) }
  plume(loom, tip)
  feather(add(tip, [-0.01, -0.01, 0.12]), unit([-0.66, -0.58, 0.30]), unit([0.35, 0.18, 0.92]), { long: 0.50, wide: 0.090, bend: 0.22, what: DOWN, gift: 3 })
  for (let i = 0; i < 260; i++) { const p = add(tip, [0.016 * bell(), -0.02 + 0.014 * bell(), 0.03 + 0.04 * bell()]), way = unit([bell(), bell() - 0.35, bell()]), long = lerp(0.07, 0.17, random()); thread([0, 0.33, 0.67, 1].map((u) => add(p, add(scale(way, u * long), [0, -0.35 * u * u * long, 0]))), FUR, { wide: (u) => lerp(0.0021, 0.0008, u), tone: random() * 0.3, own: p, gift: 2 }) }
  for (let i = 0; i < 44; i++) bunch(add(tip, [0.055 * bell(), -0.06 + 0.055 * bell(), 0.03 + 0.06 * bell()]), unit([bell(), bell() - 0.6, bell()]), 0.5 + 0.6 * random(), { leaves: 6, size: 0.40, when: [4, 0] })
  for (let i = 0; i < 13; i++) loom.flake(add(tip, [0.045 * bell(), -0.03 + 0.045 * bell(), 0.03 + 0.05 * bell()]), unit([bell(), 0.5 + bell(), bell() + 0.4]), [0.035, 0.075, 1], { gold: 2, comes: () => [5, 0] })
  return loom.done().all
}

const LOOK = {
  vertexHead: /* glsl */ `uniform vec3 cameraPosition, uBlown; uniform float uPixel, uWoven[${LAID + 1}], uStir; in vec4 aRoot; in vec2 aWhen; out vec3 vWay; out float vThin;
${moves}`,
  vertex: /* glsl */ `
  float k = 1.0, w = aRoot.w; vec3 root = aRoot.xyz, way = normal.xyz; vWay = vec3(0.0); vThin = 1.0;
  if (aWhen.x > ${LAID + 0.5}) { int who = int(aWhen.x - ${LAID + 0.5}); k = uHatched; if (w > 0.0) { vec3 same = way; chick(root, same, who, 0.0); } chick(p, way, who, aData.x > ${BEAK - 0.5} ? aData.w : 0.0); n = way; }
  else if (aWhen.x > -0.5) { k = uWoven[int(aWhen.x + 0.5)]; k = smoothstep(0.0, 1.0, clamp((k * 1.25 - aWhen.y) / 0.25, 0.0, 1.0)); }
  if (w > 0.0) {
    float on = aData.z * aData.z; if (aData.x > 4.5) { p = root + (p - root) * k; p += uStir * on * 0.10 * vec3(sin(41.0 * root.x), 0.4, cos(37.0 * root.z)); }      // the air of our wings stirs what is soft
    p += uBlown * on; at = modelMatrix * vec4(p, 1.0); way = normalize(mat3(modelMatrix) * way); vec3 to = cameraPosition - at.xyz; float far = length(to), wide = max(w, 0.55 * uPixel * far); vThin = w / wide; at.xyz += normalize(cross(way, to)) * aData.y * wide * k; vWay = way;
    n = normalize(vec3(p.x, 0.35 * (p.y + 1.2), p.z));
  } else {
    if (aWhen.x > -0.5 && aWhen.x < ${LAID + 0.5}) { p = root + (p - root) * k; if (aData.x < 7.5) p.y += 1.6 * (1.0 - k) * k; p += uBlown * aData.z * aData.z * step(5.5, aData.x) * step(aData.x, 7.5); }
    at = modelMatrix * vec4(p, 1.0);
  }
  vHere = p;`,
  sheet: /* glsl */ `
in vec3 vWay; in float vThin; uniform float uGrown;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  int what = int(vData.x + 0.5); float g = grain(vHere, 6.0), r = length(vHere.xz), hollow = smoothstep(1.45, 1.25, r) * smoothstep(0.10, -0.25, vHere.y); SKY *= mix(1.0, mix(0.55, 0.30, smoothstep(-0.4, -1.4, vHere.y)), hollow); SPEC = 0.35;
  if (what == ${FELT}) {      // plant down, felted: threads finer than one can see, laid round
    float a = atan(vHere.z, vHere.x), f = grain(vec3(a * 5.0, vHere.y * 9.0, r * 9.0), 3.0), h = grain(vec3(a * 11.0 + 0.8 * vHere.y, vHere.y * 26.0, r * 14.0), 2.0); vec3 c = mix(vec3(0.30, 0.215, 0.125), vec3(0.60, 0.485, 0.335), clamp(0.55 * f + 0.65 * h - 0.05, 0.0, 1.0)); c = mix(c, vec3(0.74, 0.66, 0.54), 0.5 * hollow);
    n = normalize(n + 0.55 * (vec3(h, f, grain(vHere + 3.1, 13.0)) - 0.5)); return Sheet(c * 0.8, c * 0.4, 0.12, 0.95, 0.0, 0.3, vec3(0.0));
  }
  if (what == ${LICHEN}) {
    float edge = vData.y, gold = step(1.5, vData.w), own = vData.w - 2.0 * gold, s = grain(vHere, 17.0), dots = cells(vHere + own * 9.0, 9.0); vec3 c = mix(vec3(0.34, 0.37, 0.22), vec3(0.62, 0.63, 0.46), clamp(0.25 + 0.65 * own + 0.7 * (s - 0.5), 0.0, 1.0)); c = mix(c, vec3(0.80, 0.79, 0.64), smoothstep(0.75, 1.0, edge) * 0.55); c = mix(c, vec3(0.36, 0.26, 0.14), smoothstep(0.10, 0.03, dots) * step(0.55, own) * 0.7); if (gold > 0.5) c = mix(mix(vec3(0.62, 0.27, 0.030), vec3(0.88, 0.56, 0.075), clamp(0.25 + 0.6 * own + 0.7 * (s - 0.5), 0.0, 1.0)), vec3(0.95, 0.76, 0.24), 0.6 * smoothstep(0.7, 1.0, edge)) * mix(1.0, 0.62, smoothstep(0.12, 0.04, dots));
    if (under) c *= vec3(0.42, 0.36, 0.28); c *= mix(0.55, 1.0, edge); n = normalize(n + 0.5 * (vec3(s, grain(vHere + 5.0, 17.0), grain(vHere + 9.0, 17.0)) - 0.5)); return Sheet(c, c * vec3(0.9, 1.0, 0.6), 0.16, 0.85, 0.12, 0.3, vec3(0.0));
  }
  if (what == ${MOSS}) { vec3 c = mix(vec3(0.075, 0.145, 0.018), vec3(0.215, 0.330, 0.048), clamp(vData.z * 0.8 + 0.5 * (vData.w - 0.3), 0.0, 1.0)); return Sheet(c, c * vec3(1.7, 1.9, 0.6), 0.46, 0.6, 0.35, 0.25, vec3(0.0)); }
  if (what == ${EGG}) { float s = grain(vHere, 24.0); vec3 c = vec3(0.86, 0.83, 0.78) * mix(0.96, 1.02, s); return Sheet(c, vec3(0.95, 0.62, 0.42), 0.10, 0.42, 0.10, 0.25, vec3(0.0)); }
  if (what == ${PLUME} || what == ${DOWN}) {
    float u = vData.y, s = vData.z, barb = (s - 0.22 * abs(u)) * 64.0, rows = 0.5 + 0.5 * sin(barb * 6.2831853) * clamp(1.5 - fwidth(barb), 0.0, 1.0), shaft = smoothstep(0.09, 0.03, abs(u)) * smoothstep(1.0, 0.7, s), rough = grain(vec3(barb * 0.6, u * 1.3, 0.3), 1.0); n = normalize(n + 0.10 * (rows - 0.5) * v);
    if (what == ${PLUME}) {      // violet with a green foot, and it burns where the light falls straight on it
      float c = max(dot(n, v), 0.0); vec3 fire = mix(vec3(0.045, 0.42, 0.16), mix(vec3(0.34, 0.055, 0.62), vec3(0.72, 0.06, 0.38), smoothstep(0.75, 1.0, s) * c), smoothstep(0.34, 0.60, s + 0.10 * (rough - 0.5))); vec3 down = vec3(0.30, 0.27, 0.24); float on = smoothstep(0.20, 0.34, s) * smoothstep(1.02, 0.80, abs(u) + 0.2 * (rough - 0.5));
      METAL = fire * on * 0.75; FIRE = fire * on * 0.8 * c * c; PLATES = 0.42; vec3 f = mix(down, fire * 0.35, on) * mix(0.75, 1.05, rows); return Sheet(mix(f, vec3(0.10, 0.08, 0.06), shaft), f * vec3(1.3, 1.0, 0.8), 0.25, 0.6, 0.0, 0.3, vec3(0.0));
    }
    float bars = smoothstep(0.35, 0.60, 0.5 + 0.5 * sin(s * 23.0 + 0.9 * abs(u) + 1.6 * (rough - 0.5))) * smoothstep(0.24, 0.36, s), fleck = grain(vHere, 12.0); vec3 cream = mix(vec3(0.70, 0.60, 0.46), vec3(0.86, 0.80, 0.70), fleck), c = mix(cream, vec3(0.20, 0.115, 0.055), bars * 0.85) * mix(0.86, 1.04, rows); c = mix(c, vec3(0.22, 0.14, 0.08), shaft);
    return Sheet(c, c * vec3(1.35, 1.05, 0.75), 0.40, 0.8, 0.0, 0.3, vec3(0.0));
  }
${skins}
  // threads: lit as what is round and thin
  vec3 d = normalize(vWay), f = v - d * dot(v, d), h = normalize(v + SUN); n = normalize(0.6 * n + 0.9 * f / max(length(f), 1e-3)); float along = vData.z, tone = vData.w, k = dot(d, h);
  if (what == ${FIBRE}) { vec3 c = mix(vec3(0.21, 0.125, 0.060), vec3(0.62, 0.47, 0.27), tone); return Sheet(c, c * vec3(1.3, 1.0, 0.6), 0.25, 0.5, 0.0, 0.25, vec3(0.0)); }
  if (what == ${SILK}) return Sheet(vec3(0.42, 0.42, 0.38) * vThin, vec3(0.5) * vThin, 0.4, 0.4, 0.0, 0.2, SUN_RGB * 1.3 * exp(-70.0 * k * k) * max(sunAt(vAt), 0.12) + around(-v, 0.5) * 0.10);
  vec3 c = mix(vec3(0.93, 0.91, 0.87), vec3(0.62, 0.56, 0.48), tone); SKY *= mix(0.62, 1.15, along); return Sheet(c * mix(0.62, 1.0, along), c * vec3(1.05, 1.0, 0.92), 0.46, 0.6, 0.0, 0.25, vec3(0.0));
}`,
}

/** A plant whose own point `on` (cm in its shape) comes to stand at `at`, growing along `grows`. */
function planted(kit, size, on, at, grows, more = {}) {
  const z = scale(unit(grows), -1), x = unit(cross([0, 1, 0], z)), y = cross(z, x), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z))), foot = new THREE.Vector3(...on).multiplyScalar(-size).applyQuaternion(q)
  return { kit, at: add(at, foot.toArray()), turn: q.toArray(), scale: size, sway: 0, late: true, ...more }
}

const u = (value) => ({ value })
const cloth = (shared, g, more) => { const own = { uWoven: u(Array(LAID + 1).fill(0)), uStir: u(0), uBlown: u(new THREE.Vector3()), uHatched: u(0), uGrown: u(0), uReach: u(new THREE.Vector4()), uLean: u(new THREE.Vector4()) }, mesh = new THREE.Mesh(g, skin(shared, LOOK, { attributes: { aData: true } }, null, { uniforms: own, keep: [0.30, 0.29, 0.26], defines: { PLUMAGE: '' }, ...more })); mesh.frustumCulled = false; return { mesh, own } }
/** How far the first gift in the bag is woven in: while we hold it runs into its place, and who lets go too early sees it come off again. */
const running = ({ mode, visit, deep, pause }) => (mode === 'sip' && visit?.kind === 'nest' && deep ? clamp(pause / NEST.weaves) : 0)

export class Nest {
  static plants = BRANCH.map((p) => planted(...p))
  static async open(base, places, shared) { return new Nest(shared) }

  constructor(shared) {
    this.scene = new THREE.Group(); const { all, solid } = shape(seeded(12)), at = (o) => { o.position.fromArray(NEST.at); o.rotation.set(...NEST.lean); o.updateMatrixWorld(true); return o }
    Object.assign(this, cloth(shared, all)); this.scene.add(at(this.mesh)); this.back = this.mesh.matrixWorld.clone().invert(); this.brood = new Brood(this.own); this.eye = new THREE.Vector3()
    this.shade = solid; this.casts = new THREE.Scene(); this.casts.add(at(new THREE.Mesh(solid)))      // threads and gifts are too fine for the sun's picture
  }
  free() { this.shade.dispose() }

  update(dt, story, events, { camera }) {
    const far = camera.position.distanceTo(this.mesh.position); this.scene.visible = far < SEEN; if (far > SEEN) return
    const { nest: { has, bag, laid, hatched } } = story, near = smooth(26, 9, far), { uWoven, uStir } = this.own, at = running(story)
    GIFTS.forEach((id, k) => { const to = has.includes(id) ? 1 : bag[0] === id ? at : 0, now = uWoven.value[k]; uWoven.value[k] = to > now ? Math.min(to, now + dt * 3) : Math.max(to, now - dt * 1.5) }); uWoven.value[LAID] = laid && !hatched ? 1 : 0
    uStir.value = near * (0.6 + 0.4 * Math.sin(story.t * 23)) * Math.sin(story.t * 61)
    this.brood.update(dt, story, events, this.eye.copy(camera.position).applyMatrix4(this.back), far)
  }
  /** As it is, without waiting for it to be woven. */
  settle({ has = [], laid = false } = {}) { GIFTS.forEach((id, k) => { this.own.uWoven.value[k] = has.includes(id) ? 1 : 0 }); this.own.uWoven.value[LAID] = laid ? 1 : 0 }
}

/** What we carry home hangs from the tip of our beak and trails behind it when we fly; self.js puts it there. */
export class Gift {
  constructor(shared) { Object.assign(this, cloth(shared, held(seeded(5)), { spec: 0 })); this.mesh.visible = false; this.lag = [0, 0, 0]; this.t = 0 }
  /** speed: cm a second; turn: how fast the head turns. */
  update(dt, story, turn) {
    const { nest: { bag }, stranger: { gives } } = story, { uWoven, uBlown } = this.own; this.mesh.visible = bag.length > 0; if (!bag.length) return
    const at = running(story), fast = Math.min(1, story.bird.speed / 160); this.t += dt * story.rate
    GIFTS.forEach((id, k) => { const to = bag.includes(id) && !story.tucked ? (bag[0] === id ? 1 - at : 1) : 0, now = uWoven.value[k]; uWoven.value[k] = to > now ? (gives ? to : Math.min(to, now + 2.5 * dt)) : story.tucked ? Math.max(to, now - 2.5 * dt) : to })
    const to = [clamp(-0.05 * turn, -0.16, 0.16) + 0.012 * Math.sin(this.t * 7.3), 0.10 * fast + 0.010 * Math.sin(this.t * 9.1 + 1), 0.30 * fast + 0.010 * Math.sin(this.t * 5.7)]; this.lag = this.lag.map((v, k) => lerp(v, to[k], toward(9, dt))); uBlown.value.fromArray(this.lag)
  }
}
