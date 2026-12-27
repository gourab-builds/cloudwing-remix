// Small mushrooms on the fallen trunk of the hollow. They glow blue-green from their gills, as softly as real ones do, and are the only cool light among all the warm ones. Where each stands is found on the wood itself; its shape is reckoned in the
// vertex shader from a few numbers: a bell while it is young, almost flat when it is old. They swell a little for whoever comes near, and when somebody zips past, a ripple runs over them.
import * as THREE from 'three'
import { TAU, add, clamp, cross, distance, dot, length, mix, scale, seeded, smooth, sub, turn, unit } from '../maths.js'
import { skin } from '../skin.js'
import { glowOf } from './glow.js'

const SEEN = 340, RUNS = 105, PASSES = 120                    // cm: from so far they are drawn; a second: how fast a ripple runs; and how near one has to zip past to set it off
// Colonies: cm along the trunk from where the way leads under it, degrees round it (0 looks to whoever comes, 90 up), how they stand, how many, and how wide the largest cap is from its middle.
const COLONIES = [
  [-7, -14, 'tuft', 15, 1.5], [15, 12, 'steps', 11, 1.3], [-22, 6, 'crack', 13, 0.72], [-37, -20, 'tuft', 11, 1.25], [31, -26, 'steps', 9, 1.15], [3, 44, 'crack', 12, 0.62], [-15, -50, 'tuft', 9, 1.05], [23, -54, 'tuft', 8, 0.95], [47, 16, 'tuft', 9, 1.2], [-54, 14, 'steps', 9, 1.2],
]

/** From v to a place, without the boxes that Math.hypot packs its numbers in. */
const away = (v, at) => { const x = v.x - at[0], y = v.y - at[1], z = v.z - at[2]; return Math.sqrt(x * x + y * y + z * z) }

/** How the cap of one falls from its middle to its rim: height over the rim, in radii of the cap. open: 0 a bell, 1 flat. The same as cap() in the shader. */
const high = (open) => 1.05 - 0.79 * open

/** The shape of all of them. aData: what it is (0 the cap, 1 its roof beneath, 2 and -2 the two sides of a gill, 3 the stem), how far out or up, how far round (in turns), and for a gill how far down. */
function form({ rings, round, roof, gills, along, steps, sides }) {
  const data = [], index = [], put = (...d) => data.push(...d) / 4 - 1
  const sheet = (n, m, at, flip) => { const first = data.length / 4; for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) put(...at(i / (n - 1), k / (m - 1))); for (let i = 0; i < n - 1; i++) for (let k = 0; k < m - 1; k++) { const a = first + i * m + k, b = a + m; index.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])) } }
  sheet(rings, round + 1, (q, a) => [0, 1 - (1 - q) ** 1.35, a, 0], false)
  sheet(roof, round + 1, (q, a) => [1, 0.08 + 0.92 * q, a, gills ? 0 : 1], true)
  for (let k = 0; k < gills * 2; k++) for (const side of [-1, 1]) {                 // every second one is short
    const from = k % 2 ? 0.52 : 0.10, n = k % 2 ? along - 2 : along, wide = 0.22 / (2 * gills)
    sheet(n, 2, (u, w) => [2 * side, from + (0.992 - from) * u, k / (2 * gills) + side * wide * (1 - w), w], side > 0)
  }
  sheet(steps, sides + 1, (s, a) => [3, s, a, 0], true)
  const g = new THREE.InstancedBufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(data), 4); g.setAttribute('position', at); g.setAttribute('aData', at); g.setAttribute('normal', at); g.setIndex(index); return g
}

const MUSHROOM = {
  vertexHead: /* glsl */ `
in vec4 iKnee, iTop; uniform vec3 cameraPosition; uniform vec4 uRipple; flat out vec4 vOne;
float thick(float q) { return 0.12 * pow(max(1.0 - q, 0.0), 0.85); }
float deep(float q) { return 0.23 * pow(max(sin(3.14159 * pow(q, 0.75)), 0.0), 0.8); }
// height over the rim and slope of a cap, in its radii
vec2 cap(float q, float open) {
  float h = 1.05 - 0.79 * open, k = 2.7 - 0.75 * open, u = 0.07 * exp(-q * q / 0.035), up = 0.09 * smoothstep(0.80, 1.0, open);
  return vec2(h * (1.0 - pow(q, k)) + u + up * pow(q, 7.0), -h * k * pow(q, k - 1.0) - u * q / 0.0175 + up * 7.0 * pow(q, 6.0));
}`,
  vertex: /* glsl */ `
  float kind = abs(aData.x), q = aData.y, a = aData.z * 6.2831853, open = iSize.y, seed = iAt.w, away = distance(cameraPosition, iTop.xyz), since = uRipple.w - distance(iTop.xyz, uRipple.xyz) / RUNS;
  vOne = vec4(iSize.w * (1.0 + 0.8 * exp(-away * away / 3600.0) + 6.0 * (since > 0.0 ? (1.0 - exp(-since / 0.10)) * exp(-since / 0.45) : 0.0)), open, seed, iTop.w);
  if (kind < 2.5) {
    vec3 o = vec3(cos(a), 0.0, sin(a)), t = vec3(-o.z, 0.0, o.x); float w3 = q * q * q, turns = 2.0 * a + seed * 6.0, more = 5.0 * a + seed * 17.0, wave = w3 * (0.050 * sin(turns) + 0.030 * sin(more)), rr = 1.0 + 0.05 * q * sin(3.0 * a + seed * 11.0);
    vec2 c = cap(q, open); float middle = cap(0.0, open).x - thick(0.0), y = c.x + wave, s = c.y + 3.0 * q * q * (0.050 * sin(turns) + 0.030 * sin(more)), round = w3 * (0.10 * cos(turns) + 0.15 * cos(more)) / max(q, 0.05);
    n = normalize(vec3(0.0, 1.0, 0.0) - s * o - round * t);
    if (kind > 0.5) { y -= thick(q) + aData.w * deep(q) * (kind < 1.5 ? 0.7 : 1.0); n = kind < 1.5 ? -n : normalize(sign(aData.x) * t - 0.35 * n); }
    p = (o * q * rr + vec3(0.0, y - middle, 0.0)) * iSize.x; vHere = p + seed * 31.0; at.xyz = iTop.xyz + turnBy(iTurn, p); n = turnBy(iTurn, n);
  } else {
    vec3 F = iAt.xyz, K = iKnee.xyz, T = iTop.xyz, c = mix(mix(F, K, q), mix(K, T, q), q), go = normalize(mix(K - F, T - K, q)), x = normalize(cross(go, vec3(0.31, 0.12, 0.94))), z = cross(x, go); float r = iSize.z * (1.35 - 0.55 * q + 0.05 * sin(q * 23.0 + seed * 40.0));
    n = x * cos(a) + z * sin(a); at.xyz = c + n * r; vHere = vec3(cos(a) * r, q * 3.0, sin(a) * r) + seed * 31.0;
  }`.replace('RUNS', RUNS.toFixed(1)),
  sheet: /* glsl */ `
flat in vec4 vOne; const float GILLS = 28.0;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  LAMPED = 0.35;                                               // they are lamps themselves
  float kind = abs(vData.x), q = vData.y, w = vData.w, turns = vData.z * GILLS, wide = length(vec2(dFdx(vData.z), dFdy(vData.z))) * GILLS * 2.0, clear = smoothstep(0.55, 0.22, wide), a = grain(vHere, 1.6), b = grain(vHere, 11.0), e, t = 0.45, wet = 0.0, rough = 0.6;
  float line = mix(0.5, 0.5 + 0.5 * mix(cos(6.2831853 * turns), cos(12.5663706 * turns), smoothstep(0.42, 0.62, q)), clear), age = vOne.w; vec3 c;      // 1 over every gill
  if (kind < 0.5) {                                          // thin wet flesh, through which the gills are seen as rays
    float ribs = smoothstep(0.18, 0.75, q), h = -0.010 * line * ribs; n = bump(vAt, n, h, h + dFdx(h), h + dFdy(h));
    c = mix(mix(vec3(0.17, 0.10, 0.055), vec3(0.27, 0.19, 0.12), age), vec3(0.42, 0.40, 0.33), smoothstep(0.10, 0.90, q + 0.25 * (a - 0.5))) * (0.70 + 0.6 * b) * (1.0 - 0.30 * line * ribs);
    e = (0.02 + 0.40 * q * q * q + 0.62 * smoothstep(0.80, 1.0, q)) * mix(1.0, 0.35 + 1.3 * line, ribs * 0.9); e *= (0.45 + 1.10 * a) * (0.80 + 0.40 * b); wet = 0.75; rough = 0.34;
  } else if (kind < 1.5) { SKY *= mix(0.30, 0.7, w); c = vec3(0.62, 0.60, 0.52); e = mix(0.34, 0.92 * mix(0.85, 0.50 + 0.75 * line, clear), w) * (0.7 + 0.6 * a); }
  else if (kind < 2.5) { SKY *= mix(0.30, 0.8, w); c = vec3(0.70, 0.69, 0.62); e = mix(0.34, 1.35, w * w) * (0.7 + 0.6 * a) * mix(1.0, 0.75, smoothstep(0.40, 0.10, q)); t = 0.5; }
  else { SKY *= mix(0.05, 1.0, smoothstep(0.08, 0.45, q)); c = mix(vec3(0.10, 0.065, 0.04), vec3(0.50, 0.46, 0.38), smoothstep(0.05, 0.75, q)) * (0.75 + 0.5 * b); e = 0.22 * q * q * q * (0.7 + 0.6 * a); wet = 0.3; }
  return Sheet(c, c * vec3(0.95, 1.0, 0.85), t, rough, wet, 0.18, vOne.x * e * mix(vec3(0.015, 0.54, 0.45), vec3(0.085, 0.70, 0.58), smoothstep(0.30, 1.20, e)));
}`,
}

export class Mushrooms {
  static glows = true
  static async open(base, places, shared, stage) { return new Mushrooms(places, shared, stage) }

  constructor(places, shared, stage) {
    this.shared = shared; this.places = places; this.glow = glowOf(shared); this.all = null; this.ripple = 99; this.near = Infinity; this.turn = 4; this.fine = stage?.quality?.detail > 0.6 ? 26 : 9
    const own = { uRipple: { value: new THREE.Vector4(0, 0, 0, 99) } }; this.own = own; this.scene = new THREE.Group(); this.scene.visible = false
    const material = skin(shared, MUSHROOM, { attributes: { aData: true } }, { extent: 1, size: 1 }, { uniforms: own, keep: [0.06, 0.06, 0.06], spec: 0.7 }), most = COLONIES.reduce((n, c) => n + c[3], 0)
    this.forms = [form({ rings: 9, round: 56, roof: 5, gills: 28, along: 6, steps: 10, sides: 8 }), form({ rings: 5, round: 18, roof: 3, gills: 0, along: 0, steps: 6, sides: 5 })].map((g) => {
      const lists = ['iAt', 'iTurn', 'iSize', 'iKnee', 'iTop'].map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a })
      g.instanceCount = 0; const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; this.scene.add(mesh); return { g, lists, n: 0 }
    })
  }

  async settle(stage) { if (!this.all) this.found(stage) }

  /** Where they stand: on the wood of the trunk that lies across the way. */
  found({ forest }) {
    this.all = []; this.colonies = []; const { hollow, path } = this.places; if (!hollow) return
    const wood = timber(forest, hollow), [from, to] = hollow.log, axis = unit(sub(to, from)); let near = Infinity, under = 0, go = [0, 0, -1]
    for (let i = 0; i + 1 < path.length; i++) for (let u = 0; u < 1; u += 0.1) { const p = add(path[i], scale(sub(path[i + 1], path[i]), u)), s = dot(sub(p, from), axis), d = distance(p, add(from, scale(axis, s))); if (d < near) { near = d; under = s; go = sub(path[i + 1], path[i]) } }
    const front = unit(sub(scale(go, -1), scale(axis, -dot(go, axis)))), flat = unit([front[0], 0, front[2]]), side = unit(sub(flat, scale(axis, dot(flat, axis)))), top = unit(cross(axis, side)), up = top[1] < 0 ? scale(top, -1) : top
    const on = (s, deg) => { const a = (deg * Math.PI) / 180, out = add(scale(side, Math.cos(a)), scale(up, Math.sin(a))), c = add(from, scale(axis, s)); return wood(add(c, scale(out, hollow.radius * 2)), out) ?? { at: add(c, scale(out, hollow.radius)), n: out } }
    COLONIES.forEach(([s, deg, how, many, widest], k) => {
      const any = seeded(71 + k), one = [], turnBack = (cm) => (cm / hollow.radius) * 57.3, slope = any() < 0.5 ? -1 : 1; let run = 0
      for (let i = 0; i < many; i++) {
        const u = many > 1 ? i / (many - 1) - 0.5 : 0, small = how !== 'crack' && any() < 0.22; let ds, da, r
        if (how === 'tuft') { const a = any() * TAU, d = Math.sqrt(any()) * (0.5 + 0.14 * many); ds = Math.cos(a) * d; da = Math.sin(a) * d * 0.8; r = widest * (1 - 0.55 * any() ** 1.5) }
        else if (how === 'steps') { ds = slope * u * many * 0.50 + (any() - 0.5) * 4.2; da = -u * many * 0.80 + (any() - 0.5) * 1.1; r = widest * (1 - 0.9 * Math.abs(u) ** 1.5) * (0.62 + 0.42 * any()) }
        else { if (!i || any() < 0.55) run += 0.5 + 2.6 * any() ** 2; else run += 0.35; ds = run - many * 0.62; da = 1.3 * Math.sin(ds * 0.23 + k) + (any() - 0.5) * 0.7; r = widest * (0.45 + 0.62 * any()) }
        if (small) r = 0.22 + 0.16 * any()
        const { at, n } = on(under + s + ds, deg + turnBack(da)), open = small ? 0.05 + 0.2 * any() : clamp(0.15 + 0.75 * smooth(0.35, 1.35, r) + 0.35 * (any() - 0.5)), h = high(open) * r, hyp = Math.hypot(n[0], n[2]), over = smooth(0.35, 0.85, n[1]), out = hyp > 0.05 ? [n[0] / hyp, 0, n[2] / hyp] : flat
        const long = (how === 'tuft' ? 1.0 + 1.9 * any() : how === 'crack' ? 0.7 + 1.2 * any() : 0.45 + 0.6 * any()) * (small ? 0.7 : 1), below = smooth(0.15, 0.5, -n[1]), wide = r * 0.98 + 0.35 + (how === 'tuft' ? 0.45 * long : 0.1) * any(), axis = unit(add([0, 1, 0], add(scale(out, 0.08 + 0.24 * any()), [(any() - 0.5) * 0.34, 0, (any() - 0.5) * 0.34]))), aside = scale([any() - 0.5, 0, any() - 0.5], 0.5 * long)
        // On top they stand upright, on the flank they come out and turn up; from the underside they hang down, go round their own rim and turn up as well
        const flank = [add(scale(out, wide), [0, 0.1, 0]), add(scale(out, wide), scale(axis, h + long))], stands = [add(scale(n, 0.45 * long + 0.3 * h), aside), add(scale(n, 0.45 * long + 0.3 * h), add(aside, scale(axis, 0.6 * long + 0.7 * h)))], hangs = [add(scale(out, 0.3 * wide), [0, -0.9 - 2.0 * r, 0]), add(scale(out, wide + 0.1), [0, -0.45 - 0.55 * r, 0])]
        const [knee, tip] = [0, 1].map((i) => mix(mix(flank[i], stands[i], over), hangs[i], below))
        one.push({ foot: add(at, scale(n, -0.6)), n, r, open, axis, k: add(at, knee), top: add(at, tip), thick: 0.040 + 0.045 * r, bright: (0.5 + 0.9 * any()) * (small ? 0.7 : 1), age: any(), seed: any() })
      }
      // no cap grows into another, and no stem through one: where they meet they push each other aside
      for (let turns = 0; turns < 40; turns++) for (const p of one) for (const q of one) {
        if (p === q) continue
        for (let t = 0.2; t < 0.95; t += 0.15) { const s = mix(mix(p.foot, p.k, t), mix(p.k, p.top, t), t), d = sub(s, q.top), far = Math.hypot(d[0], d[2]) || 0.01; if (far < q.r + 0.12 && d[1] < 0.15 && d[1] > -high(q.open) * q.r - 0.15) { const w = [(-d[0] / far) * 0.06, 0, (-d[2] / far) * 0.06]; q.top = add(q.top, w); q.k = add(q.k, w) } }
        const d = sub(q.top, p.top), far = Math.hypot(d[0], d[2]) || 0.01, need = 0.88 * (p.r + q.r), gap = 0.34 * Math.min(p.r, q.r) + 0.22; if (far > need || Math.abs(d[1]) > gap) continue
        const by = Math.min(0.12, (need - far) * 0.25), w = [(d[0] / far) * by, Math.sign(d[1] || 1) * 0.02, (d[2] / far) * by]; q.top = add(q.top, w); p.top = sub(p.top, w); q.k = add(q.k, w); p.k = sub(p.k, w)
      }
      for (const m of one) { m.colony = k; this.all.push(m) }
      const middle = scale(one.reduce((a, m) => add(a, m.top), [0, 0, 0]), 1 / many), size = one.reduce((a, m) => a + m.r * m.r, 0)
      this.colonies.push({ at: middle, level: 0, lamp: { at: add(middle, scale(one[0].n, 2.5)), cool: 0.46 * Math.sqrt(size), soft: 4, reach: 25 } })
    })
    for (const m of this.all) m.turn = lies(m.axis, m.seed * TAU)
    this.middle = scale(this.colonies.reduce((a, c) => add(a, c.at), [0, 0, 0]), 1 / this.colonies.length); this.is = new Int8Array(this.all.length).fill(-1); this.far = new Float32Array(this.all.length); this.order = this.all.map((_, i) => i); const z = this.colonies.map((c) => c.lamp.at[2]), v = this.shared.uGlows.value; v.y = 1; v.z = Math.min(...z) - 27; v.w = Math.max(...z) + 27
  }

  update(dt, story, events, stage) {
    if (!this.all) this.found(stage)
    const { all, colonies, own, glow } = this; if (!all.length) return
    const eye = stage.camera.position, far = away(eye, this.middle); this.ripple = Math.min(99, this.ripple + dt)
    this.scene.visible = far < SEEN + 60; if (!this.scene.visible) return
    // whoever zips past: from where he came closest a ripple runs over them
    let on = null, close = Infinity; for (const c of colonies) { const d = away(eye, c.at); if (d < close) { close = d; on = c } }
    if (story.mode === 'zip' && close < PASSES && close > this.near && this.ripple > 0.6) { this.ripple = 0; own.uRipple.value.set(...on.at, 0) }
    this.near = close; own.uRipple.value.w = this.ripple
    for (const c of colonies) {
      const d = away(eye, c.at), since = this.ripple - away(own.uRipple.value, c.at) / RUNS, level = 1 + 0.8 * Math.exp(-(d * d) / 3600) + 6 * (since > 0 ? (1 - Math.exp(-since / 0.1)) * Math.exp(-since / 0.45) : 0)
      if (Math.abs(level - c.level) > 0.05) { c.level = level; glow.shine(c.lamp, level) }
    }
    // only the closest have gills one can count: every fifth picture is soon enough to see who they are
    if (this.turn = (this.turn + 1) % 5) return
    const { far: off, order } = this; let changed = false; for (let i = 0; i < all.length; i++) off[i] = away(eye, all[i].top) / (0.45 + 0.55 * all[i].r) - (this.is[i] === 0 ? 5 : 0)      // who has them keeps them a little longer
    for (let i = 1; i < order.length; i++) { const o = order[i]; let j = i - 1; for (; j >= 0 && off[order[j]] > off[o]; j--) order[j + 1] = order[j]; order[j + 1] = o }
    for (let i = 0; i < order.length; i++) { const k = order[i], is = i < this.fine && off[k] < 42 ? 0 : 1; if (is !== this.is[k]) { this.is[k] = is; changed = true } }
    if (!changed) return
    const [close0, far0] = this.forms; close0.n = far0.n = 0
    for (let i = 0; i < all.length; i++) {
      const m = all[i], f = this.is[i] === 0 ? close0 : far0, a = f.n++ * 4
      f.lists[0].array.set([...m.foot, m.seed], a); f.lists[1].array.set(m.turn, a); f.lists[2].array.set([m.r, m.open, m.thick, 0.070 * m.bright], a); f.lists[3].array.set([...m.k, 0], a); f.lists[4].array.set([...m.top, m.age], a)
    }
    for (const f of this.forms) { f.g.instanceCount = f.n; for (const l of f.lists) { l.clearUpdateRanges(); l.addUpdateRange(0, f.n * 4); l.needsUpdate = true } }
  }

  film() {}
  free() { this.all = null }
}

/** The turn that lays the axis y along `up`, after so much spin round it. */
function lies(up, spin) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...up)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin)); return [q.x, q.y, q.z, q.w] }

/** A function that finds the wood of the fallen trunk from outside: (a place beyond it, the way out of it) gives { at, n }, or null where there is none. */
function timber({ set: { plants, kits }, shapes, wood }, { log: [from, to], radius }) {
  const long = distance(from, to), axis = unit(sub(to, from)), off = (p) => { const s = clamp(dot(sub(p, from), axis), 0, long); return distance(p, add(from, scale(axis, s))) }
  let best = -1, most = 0; for (let i = 0; i < plants.n; i++) {
    const kit = plants.kit[i]; if (kits[kit].species !== 'trunk') continue
    const q = plants.turn.subarray(i * 4, i * 4 + 4), at = plants.at.subarray(i * 3, i * 3 + 3), n = wood[kit].filter((p) => off(add(turn(q, scale(p, plants.scale[i])), at)) < radius * 1.7).length; if (n > most) { most = n; best = i }
  }
  if (best < 0) return () => null
  const q = plants.turn.subarray(best * 4, best * 4 + 4), at = plants.at.subarray(best * 3, best * 3 + 3), s = plants.scale[best], { attributes: { position: { array: p }, normal: { array: n } }, extent, levels } = shapes[plants.kit[best]], index = levels[0].array, sides = []
  const place = (i) => add(turn(q, [0, 1, 2].map((c) => (p[i * 4 + c] / 32767) * extent * s)), at), way = (i) => turn(q, [0, 1, 2].map((c) => n[i * 4 + c] / 127))
  for (let t = 0; t < index.length; t += 3) { const c = [index[t], index[t + 1], index[t + 2]]; if (c.some((i) => n[i * 4 + 3] !== 7)) continue; const a = place(c[0]); if (off(a) > radius * 2.4) continue; const b = place(c[1]), d = place(c[2]); sides.push([a, sub(b, a), sub(d, a), ...c.map(way)]) }
  return (p, out) => {
    const go = scale(out, -1); let far = radius * 2, on = null
    for (const f of sides) {
      const h = cross(go, f[2]), det = dot(f[1], h); if (Math.abs(det) < 1e-9) continue
      const o = sub(p, f[0]), u = dot(o, h) / det; if (u < 0 || u > 1) continue
      const g = cross(o, f[1]), v = dot(go, g) / det; if (v < 0 || u + v > 1) continue
      const t = dot(f[2], g) / det; if (t > 0 && t < far) { far = t; on = [f, u, v] }
    }
    if (!on) return null
    const [f, u, v] = on; let w = unit(add(scale(f[3], 1 - u - v), add(scale(f[4], u), scale(f[5], v)))); if (dot(w, out) < 0) w = scale(w, -1)
    return { at: add(p, scale(go, far)), n: length(w) > 0.5 ? unit(add(w, scale(out, 0.35))) : out }
  }
}
