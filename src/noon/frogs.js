// The little frogs. They sleep deep in the cups until water comes; then they climb out onto the leaves, look at us and sing, and most of them leap away to the hidden pool, where all that we have woken sit in the end. Four of them are the choir. They are one body in three poses (tools/creatures/frog.mjs), drawn as often as there are frogs, in the colours of three kinds that live by such creeks: the strawberry frog
// with its blue trousers, the green and black one, and the black one with golden stripes.
import * as THREE from 'three'
import { turnBy } from '../glsl.js'
import { grab, grabJSON } from '../load.js'
import { TAU, add, clamp, cross, distance, dot, lerp, mix, scale, seeded, smooth, sub, unit } from '../maths.js'
import { skin } from '../skin.js'
import { HALL, STAGE, bank, ground, level, stones } from './bed.js'
import { frame } from './cups.js'
import { out as outOf, top } from './rocks.js'

const MOST = [36, 260, 120], NEAR = [46, 240]      // so many in each level of detail, and up to how far away, in cm
const POPS = { first: 0.22, each: 0.15, leap: 0.42, stay: 3, leaves: 2.3, hop: 0.55 }      // seconds until the first one comes out of its cup, from one to the next, and how long its leap takes; so many stay; seconds until the others go, and how long one of their leaps takes
const POOL = 250, EYE = STAGE.eye.at

const LOOK = {
  // iPose: how far it leaps, how full its throat is, how far its lids are shut, how much it is pressed down; iKind: which kind, a number of its own, how wet
  vertexHead: /* glsl */ `${turnBy}
in vec4 aLeap, aLeapN, aSing, aSingN, iAt, iTurn, iPose, iKind; out vec3 vRest; flat out vec4 vKind; flat out float vLids, vFull;`,
  vertex: /* glsl */ `
  vec3 rest = p; p = mix(p, aLeap.xyz, iPose.x) + (aSing.xyz - rest) * iPose.y; n = normalize(mix(n, aLeapN.xyz, iPose.x) + (aSingN.xyz - n) * iPose.y); vRest = rest * uExtent; vec3 b = p * uExtent * iAt.w * vec3(1.0 + 0.10 * iPose.w, 1.0 - 0.24 * iPose.w, 1.0 + 0.06 * iPose.w);
  vHere = b; at.xyz = iAt.xyz + turnBy(iTurn, b); n = turnBy(iTurn, n); vKind = iKind; vLids = iPose.z; vFull = iPose.y;`,
  sheet: /* glsl */ `in vec3 vRest; flat in vec4 vKind; flat in float vLids, vFull;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec3 p = vRest + vKind.y * 13.0; float leg = vData.x, belly = vData.y, eye = vData.z, far = distance(vAt, cameraPosition), fine = smoothstep(90.0, 30.0, far); int kind = int(vKind.x + 0.5); vec3 c, t;
  float spots = grain(p, 3.2), fleck = cells(p, 4.6), blotch = 0.6 * grain(p, 1.5) + 0.4 * grain(p + 4.0, 3.3);
  if (kind == 0) {      // strawberry red, with small dark flecks, and its legs in blue trousers
    vec3 red = mix(vec3(0.54, 0.014, 0.005), vec3(0.70, 0.058, 0.007), clamp(0.55 * belly + 0.7 * (grain(p, 0.9) - 0.35) + 0.35 * vKind.z, 0.0, 1.0)), blue = mix(vec3(0.012, 0.030, 0.105), vec3(0.055, 0.130, 0.340), smoothstep(0.42, 0.62, spots));
    red *= 1.0 - 0.80 * smoothstep(0.17, 0.11, fleck) * (1.0 - belly) * fine; c = mix(red, blue, smoothstep(0.35, 0.65, leg + 0.35 * (spots - 0.5)));
  } else if (kind == 1) c = mix(vec3(0.010, 0.012, 0.011), mix(vec3(0.020, 0.360, 0.200), vec3(0.120, 0.520, 0.180), grain(p, 0.8)), smoothstep(0.485, 0.53, blotch + 0.05 * belly));      // green and black
  else { float a = abs(vRest.x) - 0.27 - 0.05 * vRest.z, stripe = smoothstep(0.075, 0.045, abs(a) + 0.03 * (spots - 0.5)) * step(0.55, vRest.y) * (1.0 - leg); c = mix(vec3(0.011, 0.010, 0.010), mix(vec3(0.90, 0.38, 0.010), vec3(0.88, 0.16, 0.006), vKind.z), stripe); c = mix(c, vec3(0.030, 0.300, 0.270), leg * smoothstep(0.47, 0.56, blotch)); c = mix(c, vec3(0.05, 0.30, 0.30), 0.7 * belly * smoothstep(0.5, 0.6, blotch)); }
  c = mix(c, 0.35 * c + vec3(0.46, 0.40, 0.33), 0.75 * belly * (1.0 - leg) * smoothstep(0.25, 0.9, vFull) * smoothstep(-0.26, -0.48, vRest.z));      // the skin of a throat that is blown up is stretched, and pale
  t = c * vec3(1.25, 1.0, 0.9); float rough = 0.36, wet = mix(0.35, 0.95, vKind.w);
  if (eye > 0.5) {      // a black ball with a little bronze in it; its lid comes from below
    vec3 e = (vRest - vec3(sign(vRest.x) * ${(0.315).toFixed(3)}, 1.245, -0.585)) / 0.185; float up = e.y + 0.18 * e.z; bool shut = up < mix(-0.62, 1.05, vLids); float open_ = dot(normalize(vec3(abs(e.x), e.y, e.z)), normalize(vec3(0.86, 0.10, -0.46)));
    if (shut) { c *= mix(0.62, 0.9, smoothstep(-1.0, 1.0, up)); } else { c = mix(vec3(0.003), vec3(0.036, 0.018, 0.008), smoothstep(0.84, 0.76, open_) * smoothstep(0.42, 0.66, open_) * (0.6 + 0.8 * grain(p, 9.0))); t = c; rough = 0.06; wet = 1.0; }
  }
  if (eye < 0.5 && far < 70.0) { const float E = 0.012; vec3 g = vec3(grain(p + vec3(E, 0.0, 0.0), 11.0), grain(p + vec3(0.0, E, 0.0), 11.0), grain(p + vec3(0.0, 0.0, E), 11.0)) - grain(p, 11.0); n = normalize(n - 0.055 / E * smoothstep(70.0, 20.0, far) * g * mix(1.0, 0.5, leg)); } SKY *= mix(0.45, 1.05, vData.w); return Sheet(c, t, eye > 0.5 ? 0.0 : 0.22, rough, wet, 0.25, c * 0.035 * smoothstep(60.0, 200.0, far));
}`,
}

const attribute = (a, n, normalized) => new THREE.BufferAttribute(a, n, normalized), turned = (way, up) => { const y = unit(up), z = unit(sub(scale(way, -1), scale(y, -dot(way, y)))), x = cross(y, z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z))).toArray() }      // it looks along way, and stands on what faces up
const kindOf = (r) => (r < 0.66 ? 0 : r < 0.84 ? 1 : 2), between = (a, b, u) => { const s = a.reduce((n, v, i) => n + v * b[i], 0) < 0 ? -1 : 1, q = a.map((v, i) => v + (s * b[i] - v) * u), l = Math.hypot(...q); return q.map((v) => v / l) }

export class Frogs {
  static async open(base, places, shared, stage) { const [info, bytes] = await Promise.all([grabJSON(base + 'noon/frog.json'), grab(base + 'noon/frog.bin')]); return new Frogs(info, bytes, places, shared, stage) }

  constructor(info, bytes, places, shared) {
    const { n, poses, levels } = info, short = (at) => new Int16Array(bytes, at, 4 * n), byte = (at) => new Int8Array(bytes, at, 4 * n), all = { position: attribute(short(poses.sit.at), 4, true), normal: attribute(byte(poses.sit.normal), 4, true), aLeap: attribute(short(poses.leap.at), 4, true), aLeapN: attribute(byte(poses.leap.normal), 4, true), aSing: attribute(short(poses.sing.at), 4, true), aSingN: attribute(byte(poses.sing.normal), 4, true), aData: attribute(new Uint8Array(bytes, info.colour, 4 * n), 4, true) }
    const index = attribute(new Uint16Array(bytes, info.index, levels.at(-1)[0] + levels.at(-1)[1]), 1), material = skin(shared, LOOK, { attributes: { aData: true }, extent: info.extent }, null, { side: THREE.FrontSide, keep: [0.36, 0.36, 0.36] }); this.scene = new THREE.Group()
    this.meshes = levels.map(([from, many], k) => { const g = new THREE.InstancedBufferGeometry(); for (const [name, a] of Object.entries(all)) g.setAttribute(name, a); g.setIndex(index); g.setDrawRange(from, many); for (const name of ['iAt', 'iTurn', 'iPose', 'iKind']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(4 * MOST[k]), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.visible = false; this.scene.add(m); return m })
    const r = this.any = seeded(83); this.places = places; this.clock = 0; this.count = [0, 0, 0]; this.away = []; this.homes = new Map()
    this.choir = (places.choir ?? []).map(({ at, out, up }, k) => ({ at: sub(at, scale(up, 1.45)), turn: turned(out, unit(add(up, [0, 0.5, 0]))), size: 1.75, kind: [0, 1, 0, 2][k], own: r(), wet: 0.6, blinks: 3 + 4 * r() }))
    this.pool = this.stands(r)
    // in every dry cup one sleeps, at the bottom of the well, so that one sees whom the water is for. It lies across the way we come, or the beak would be in its eye
    this.beds = (places.wells ?? []).map(([[p, q, h]], i) => { const [up, a, b] = frame(places.flowers[i]), big = places.flowers[i][8], own = (0.618 * i) % 1, lean = unit([up[0], 0, up[2] + 0.1]), s = (own < 0.5 ? -1 : 1) * (1.0 + 0.7 * own); return { id: `f${i}`, at: add(places.pools[i].slice(0, 3), add(add(scale(a, p), scale(b, q)), scale(up, h + 0.2 * big))), turn: turned([lean[0] * Math.cos(s) + lean[2] * Math.sin(s), 0, lean[2] * Math.cos(s) - lean[0] * Math.sin(s)], up), size: 0.86 * Math.sqrt(big), kind: kindOf((i * 0.37) % 1), own, wet: 0.1, blinks: 4 } })
  }

  /** Where they sit round the last flower: on the stones and on the banks of the hidden pool, those first that one sees best from there. */
  stands(r) {
    const list = [], rocks = stones().filter((s) => s.at[2] < -960 && s.at[1] < 60), put = (at, up, well) => { if (up[1] < 0.55 || at[1] < level(at[2]) + 0.8 || list.some((q) => distance(q.at, at) < 3.3)) return; const to = unit(sub(EYE, at)); list.push({ at, turn: turned(add(to, [0.9 * (r() - 0.5), 0, 0.5 * (r() - 0.5)]), up), well, size: lerp(0.9, 1.35, r()), kind: kindOf(r()), own: r(), wet: 0.5 + 0.5 * r(), blinks: 2 + 5 * r() }) }
    for (const s of rocks) for (let k = 0; k < (s.name ? 90 : 26); k++) { const x = s.at[0] + (2 * r() - 1) * 0.85 * s.size[0], z = s.at[2] + (2 * r() - 1) * 0.85 * s.size[2], y = top(s, x, z); if (y === null) continue; const p = [x, y, z], q = sub(p, EYE), ahead = -q[2], well = distance(p, EYE) / 60 + 2.2 * Math.max(0, Math.abs(q[0]) / Math.max(ahead, 1) - 0.62) + 2.2 * Math.max(0, -q[1] / Math.max(ahead, 1) - 0.54) + (ahead < 20 ? 9 : 0) + 0.8 * r(); put(p, outOf(s, p), well) }
    for (let k = 0; k < 900; k++) { const a = TAU * r(), q = 1 + 0.16 * r(), x = HALL.at[0] + HALL.wide[0] * q * Math.sin(a), z = HALL.at[1] - HALL.wide[1] * q * Math.cos(a); if (bank(x, z) > 22) continue; put([x, ground(x, z), z], [0, 1, 0], 3 + 2 * r()) }
    return list.sort((a, b) => a.well - b.well).slice(0, POOL)
  }

  /** Draws one: at, its turn, size, and what it does. */
  draw(eye, q, at, { leap = 0, sing = 0, lids = 0, low = 0, turn = q.turn, size = q.size } = {}) {
    if (size < 0.02) return; const far = Math.hypot(at[0] - eye.x, at[1] - eye.y, at[2] - eye.z); let l = far < NEAR[0] ? 0 : far < NEAR[1] ? 1 : 2; if (l === 0 && this.count[0] >= MOST[0]) l = 1; if (this.count[l] >= MOST[l]) return
    const { iAt, iTurn, iPose, iKind } = this.meshes[l].geometry.attributes, i = this.count[l]++; iAt.setXYZW(i, at[0], at[1], at[2], size); iTurn.setXYZW(i, ...turn); iPose.setXYZW(i, leap, sing, lids, low); iKind.setXYZW(i, q.kind, q.own * 7, q.own, q.wet)
  }
  /** Its lids, now and then for a moment. */
  lids(q, t) { const s = (t + 9 * q.own) % q.blinks; return s < 0.16 ? Math.sin((Math.PI * s) / 0.16) : 0 }
  /** How its throat goes while it only sits there. */
  breath(t, own) { return 0.06 + 0.05 * Math.sin(t * 9 + own) }
  /** A leap from one place to another: u from 0 to 1. */
  leaps(from, to, u, high) { const p = mix(from, to, u); p[1] += 4 * high * u * (1 - u); return p }

  update(dt, story, events, stage) {
    const step = dt * story.pace, t = (this.clock += step), eye = stage.camera.position, { choir } = story, r = this.any; this.count.fill(0); this.splash ??= stage.parts.find((p) => p.splashes)
    for (const e of events) if (e.name === 'begin') { this.away = []; this.homes.clear() }
    // the choir. It sleeps until its conductor wakes, sings what it is told to, and hops when it was right. One has to see who sings, also without a sound: that one sits up, its throat full, and is a little larger; the others keep still meanwhile, with heavy lids
    const calls = choir ? this.choir.map((_, k) => { const sang = choir.clock - choir.sang[k]; return Math.max(smooth(0, 0.09, sang) * smooth(0.54, 0.30, sang), choir.hint === k ? 0.5 + 0.5 * Math.sin(t * 6) : 0) }) : [], hush = Math.max(...calls)
    if (choir) this.choir.forEach((q, k) => {
      const s = calls[k], asleep = choir.state === 'sleeps' ? 1 : choir.state === 'wakes' ? smooth(0.9 + 0.2 * k, 0.5 + 0.2 * k, choir.t) : 0, glad = choir.state === 'cheers' ? Math.max(0, Math.sin(choir.t * 11 - 0.9 * k)) * smooth(1.3, 0.9, choir.t) : 0, sorry = choir.state === 'winces' ? smooth(0, 0.2, choir.t) * smooth(1, 0.7, choir.t) : 0
      this.draw(eye, q, [q.at[0], q.at[1] + 1.1 * glad, q.at[2]], { sing: Math.max(s, this.breath(t, 2 * k) * (1 - asleep) * (1 - hush)), size: q.size * (1 + 0.12 * s), lids: Math.max(asleep, 0.75 * sorry, Math.max(0.4 * hush, this.lids(q, t)) * (1 - s)), low: 0.55 * asleep + 0.7 * sorry, leap: 0.30 * glad })
    })
    // those in the cups. Who sleeps there opens its eyes when the water is at its feet, and is the first to come out
    const near = (p) => Math.hypot(p[0] - eye.x, p[1] - eye.y, p[2] - eye.z) < 190; for (const q of this.beds) if (!story.woken?.has(q.id) && near(q.at)) this.draw(eye, q, q.at, { lids: 1, low: 0.8, sing: 0.06 + 0.05 * Math.sin(2.1 * t + 9 * q.own) })
    for (const [id, w] of story.woken ?? []) {
      const c = story.targets.find((q) => q.id === id), i = Number(id.slice(1)), seats = this.places.seats?.[i] ?? [], bed = this.beds[i]; if (!c || !seats.length) continue
      let h = this.homes.get(id); if (!h) this.homes.set(id, (h = { all: [], n: 0, t: 0 })); h.t += step
      while (h.n < w.n) { const k = h.n++; h.all.push({ seat: null, born: h.t + POPS.first + POPS.each * (h.all.length % 9), k, kind: kindOf((i * 0.37) % 1), own: k || !bed ? r() : bed.own, size: lerp(0.95, 1.2, r()), wet: 1, blinks: 2.5 + 4 * r(), gone: false }) }
      if (!near(c.mouth)) continue
      for (const q of h.all) {
        if (q.gone) continue; const age = h.t - q.born, slept = q.k === 0 && bed; if (age < 0) { if (slept) this.draw(eye, q, bed.at, { turn: bed.turn, size: bed.size, lids: smooth(0.14, 0.0, h.t), low: 0.8 * smooth(0.22, 0.08, h.t) }); continue }
        if (q.seat === null) { const free = seats.findIndex((_, j) => !h.all.some((o) => !o.gone && o.seat === j)); if (free < 0) { q.gone = true; continue } q.seat = free }
        const s = seats[q.seat], at = s.slice(0, 3), up = s.slice(3), from = slept ? bed.at : add(c.mouth, scale(c.out, -1.2)), u = clamp(age / POPS.leap), to = unit(sub(story.bird.at, at)), turn = turned(add(to, scale(unit(cross(up, to)), 0.7 * (q.own - 0.5))), up), landed = age - POPS.leap, sings = smooth(0, 0.08, landed - 0.35 - 0.5 * q.own) * smooth(0.55, 0.3, landed - 0.35 - 0.5 * q.own)
        const goes = q.k >= POPS.stay && landed > POPS.leaves + 0.2 * (q.k - POPS.stay); if (goes) { q.gone = true; this.go(q, at, turn); continue }
        this.draw(eye, q, this.leaps(from, at, u, 2.6), { turn: slept && u < 0.6 ? between(bed.turn, turn, smooth(0, 0.6, u)) : turn, size: slept ? lerp(bed.size, q.size, smooth(0, 0.5, u)) : q.size * smooth(0, 0.35, u), leap: Math.sin(Math.PI * clamp(u)) * 0.9, sing: Math.max(sings, this.breath(t, 9 * q.own)), lids: this.lids(q, t), low: 0.9 * smooth(0, 0.03, landed) * smooth(0.22, 0.06, landed) + (q.k >= POPS.stay ? 0.7 * smooth(-0.3, 0, landed - POPS.leaves - 0.2 * (q.k - POPS.stay)) : 0) })
      }
    }
    // those on their way: leap by leap to the water, and into it
    this.away = this.away.filter((q) => {
      q.t += step; const u = q.t / POPS.hop; if (u >= 1) { q.at = q.to; if (q.wetted) { this.splash?.at(q.at, 0.35); return false } this.aims(q); q.t = -0.12; return true }
      this.draw(eye, q, u < 0 ? q.at : this.leaps(q.at, q.to, u, q.high), { turn: q.turn, leap: u < 0 ? 0 : smooth(0, 0.12, u) * smooth(1, 0.86, u), low: u < 0 ? 0.8 : 0 }); return true
    })
    // and all that are home
    if (eye.z < -780) { const many = Math.min(this.pool.length, story.sent ?? 0), wave = 0.06; for (let k = 0; k < many; k++) { const q = this.pool[k], s = (t * 0.62 + wave * q.at[0] * 0.25 + 0.35 * q.own) % 1.9, hop = (t * 0.21 + q.own * 13) % 6; this.draw(eye, q, [q.at[0], q.at[1] + (hop < 0.35 ? 1.3 * Math.sin((Math.PI * hop) / 0.35) : 0), q.at[2]], { sing: s < 0.5 ? Math.sin((Math.PI * s) / 0.5) : 0, lids: this.lids(q, t), leap: hop < 0.35 ? 0.3 : 0 }) } }
    this.meshes.forEach((m, l) => { const n = this.count[l]; m.visible = n > 0; m.geometry.instanceCount = n; if (n) for (const name of ['iAt', 'iTurn', 'iPose', 'iKind']) { const a = m.geometry.attributes[name]; a.clearUpdateRanges(); a.addUpdateRange(0, 4 * n); a.needsUpdate = true } })
  }

  /** One sets off for the pool. */
  go(q, at, turn) { const f = { ...q, at, turn, t: -0.1, hops: 0 }; this.aims(f); this.away.push(f) }
  /** Where its next leap goes: over the leaves, and then into the water. */
  aims(q) {
    const r = this.any; let best = null; for (let k = 0; k < 12; k++) { const a = TAU * r(), far = lerp(9, 24, r()), x = q.at[0] + far * Math.sin(a), z = q.at[2] + far * Math.cos(a) - 5, wet = bank(x, z) < -4, y = Math.max(ground(x, z), level(z)), w = (wet ? 3 : 0) - Math.max(0, y - q.at[1]) * 0.4 + r(); if (!best || w > best.w) best = { w, wet, to: [x, y, z] } }
    q.to = best.to; q.wetted = best.wet || ++q.hops > 3; q.high = lerp(5, 9, r()); q.turn = turned(unit([q.to[0] - q.at[0], 0.4, q.to[2] - q.at[2]]), [0, 1, 0])
  }
}
