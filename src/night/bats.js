// The white bats. A child has lost its family: it hangs alone under a leaf, climbs on our beak and rides there like on a horse, hides its face when the owl looks, falls off when she strikes, and goes back into the row under the leaf that the old ones have bitten into a tent.
// The rules say where it is (story.pup); here is how it looks there. Both animals come from tools/creatures (bat.mjs, family.mjs), the leaf is reckoned here.
import * as THREE from 'three'
import { about, creature, faces, loadCreature, still, times } from '../creature.js'
import { TAU, add, clamp, cross, distance, lerp, scale, slerp, smooth, sub, toward, turn, unit } from '../maths.js'
import { skin } from '../skin.js'

const SEAT = [0, -0.560, -1.86], HOLD = [0, -0.70, -1.36], HIDES = 0.42, SMALL = 0.225          // where it sits on our beak, in the beak's own axes, where it holds on while we drink, and how far it slips down behind the beak when the owl looks at us; how much smaller it is there, so that it hides nothing we want to see
const HOPS = 0.55, SETTLES = 0.9, FALLS = 1.9                                  // seconds: from the leaf to our beak, from there into the row, and off our beak to the leaf where it hides next
const ROW = 1.9                                                                // the feet of the family hold on this much above the middle of the row
const u = (value) => ({ value }), wrap = (a) => a - TAU * Math.round(a / TAU), bump = (a, b, x) => { const s = clamp((x - a) / (b - a)); return Math.sin(s * Math.PI) ** 2 }
const some = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s) }
/** A short sign of life now and then: 0 but for a moment in every so many seconds, each time at another one. */
const now = (T, every, id, long = 0.22) => { const n = Math.floor(T / every), at = some(n * 7.7 + id) * (every - long); return bump(at, at + long, T - n * every) }
const lids = (out, i, shut) => { out[i] = lerp(0.95, -0.58, shut); out[i + 1] = lerp(-0.95, -0.52, shut) }

/** Eyes like drops of tar, and ears that keep some of their yellow in the moonlight. */
const looks = () => { const uDusk = u(0.30), more = { uniforms: { uDusk } }; return { hide: more, wool: more, eyes: { uniforms: { uDusk, uIris: u([new THREE.Vector4(0.020, 0.010, 0.006, 0), new THREE.Vector4(0.050, 0.026, 0.014, 0)]), uLid: u(new THREE.Vector3(0.45, 0.33, 0.24)), uRim: u(new THREE.Vector3(0.05, 0.035, 0.030)) } } } }

/** Which way a head has to turn to look there: to its right and up, seen from a body that is turned by q. */
function towards(out, q, from, to) { const d = turn([-q[0], -q[1], -q[2], q[3]], sub(to, from)); out[0] = Math.atan2(d[0], -d[2]); out[1] = Math.atan2(d[1], Math.hypot(d[0], d[2])); return out }

class Child {
  constructor(shared, data) {
    const body = this.body = creature(shared, data, { looks: looks() }); this.scene = body.scene; body.knobs.uPupil.value = 0.7; body.knobs.uLeast.value = 0.55; Object.assign(this, data.info.also)
    this.to = { at: [0, 0, 0], turn: [0, 0, 0, 1], size: 1 }; this.from = { at: [0, 0, 0], turn: [0, 0, 0, 1], size: 1 }; this.is = { at: [0, 0, 0], turn: [0, 0, 0, 1], size: 1 }
    this.state = ''; this.look = [0, 0]; this.want = [0, 0]; this.held = 0; this.fear = 0; this.low = 0; this.wind = 0; this.own = [0, 0, 0, 1]
  }

  /** By its feet under a leaf, its face to us. */
  hangs({ at, out }, T, sway) {
    const { to } = this; faces(to.turn, Math.atan2(out[0], -out[2]) + 0.10 * Math.sin(T * 0.7), -Math.PI / 4 + 0.05 * Math.sin(T * 1.1 + 1), Math.PI + sway); const feet = turn(to.turn, this.feet); for (let k = 0; k < 3; k++) to.at[k] = at[k] - feet[k]; to.size = 1
  }
  /** On our beak. It lies along it and lifts its chest; in a zip it ducks, and under her eyes it lets itself slip down, so that there is nothing between her and us. */
  rides(beak, T, fast) {
    const { to, held, fear, own } = this, { position: p, quaternion: q, scale: { y: far } } = beak, duck = Math.max(fear, 0.8 * fast), size = SMALL * far
    faces(own, 0.05 * Math.sin(T * 1.3) + 0.5 * this.back, -Math.PI / 4 + lerp(0.62, 0.20, duck) + 0.03 * Math.sin(T * 2.1), 0.10 * Math.sin(T * 0.9) + (fear > 0.3 ? 0.02 * Math.sin(T * 47) : 0)); times(to.turn, [q.x, q.y, q.z, q.w], own)
    const belly = turn(to.turn, this.belly), seat = turn([q.x, q.y, q.z, q.w], [0, 1, 2].map((k) => lerp(SEAT[k], HOLD[k], held) - (k === 1 ? HIDES * this.low : 0))); to.at[0] = p.x + seat[0] * far - belly[0] * size; to.at[1] = p.y + seat[1] * far - belly[1] * size; to.at[2] = p.z + seat[2] * far - belly[2] * size; to.size = size
  }

  update(dt, story, stage, beak, gap) {
    const { pup, world: T, mode } = story, { body, to, from, is, look, want } = this, { pose, knobs, root } = body, eye = stage.camera.position.toArray(), { state, t } = pup, falls = state === 'lost' && pup.fell && t < FALLS, what = falls ? 'falls' : state, fresh = what !== this.state
    const near = distance(eye, state === 'aboard' ? eye : is.at)
    if (fresh) { for (const k of ['at', 'turn']) for (let i = 0; i < is[k].length; i++) from[k][i] = is[k][i]; from.size = is.size; this.was = this.state; this.state = what }
    // how it feels: the owl's stare makes it hide, a zip presses its ears flat, and now and then it looks round at us
    const fast = clamp((story.bird.speed - 30) / 120); this.wind = lerp(this.wind, fast, toward(12, dt)); this.fear = lerp(this.fear, clamp((story.hush - 0.25) / 0.5), toward(9, dt)); this.low = lerp(this.low, this.fear > 0.6 && !story.fresh ? 1 : 0, toward(6, dt)); this.held = lerp(this.held, ['sip', 'inside', 'dives', 'leaves'].includes(mode) ? 1 : 0, toward(10, dt))
    const glad = state === 'aboard' ? bump(0.4, 2.2, t) : 0, turns = now(T, 6.5, 3, 2.1), calm = (1 - this.fear) * (1 - this.wind) * (1 - this.held); this.back = lerp(this.back ?? 0, Math.max(turns, glad) ** 0.5 * calm, toward(7, dt))
    let k = 1, arc = 0
    if (state === 'aboard') { this.rides(beak, T, this.wind); k = smooth(0, HOPS, t); arc = 0.9 } else if (falls) {      // it is thrown up before our eyes, turning over and over, and then as far as the next leaf, so that one sees where it went
      this.hangs(pup, T, 0); const f = story.bird.ahead, up = smooth(0, 0.35, t), away = smooth(0.45, FALLS - 0.1, t), far = distance(eye, to.at), high = 1.6 * Math.sin(Math.PI * Math.min(t / 0.9, 1)); faces(this.own, 6 * t, 9 * t, 4 * t); times(this.own, from.turn, this.own.slice()); slerp(this.own, to.turn, smooth(FALLS - 0.5, FALLS - 0.1, t)).forEach((v, i) => { to.turn[i] = v })
      for (let i = 0; i < 3; i++) to.at[i] = lerp(lerp(from.at[i], eye[i] + f[i] * 8.5 + (i === 1 ? high : 0), up), to.at[i], away) + (i === 1 ? 0.16 * far * Math.sin(Math.PI * away) : 0); to.size = lerp(from.size, 1, smooth(0, 0.35, t))
    } else if (state === 'home') { this.hangs(gap, T, 0.03 * Math.sin(T * 2)); k = smooth(0, SETTLES, t); arc = 1.4 } else this.hangs(pup, T, (near < 60 ? 0.10 : 0.03) * Math.sin(T * (near < 60 ? 5 : 1.4)))      // it wriggles when somebody comes
    if (!this.was) k = 1
    for (let i = 0; i < 3; i++) is.at[i] = lerp(from.at[i], to.at[i], k) + (i === 1 ? arc * Math.sin(Math.PI * k) : 0); slerp(from.turn, to.turn, k).forEach((v, i) => { is.turn[i] = v }); is.size = lerp(from.size, to.size, k)
    if (falls) { for (let i = 0; i < 3; i++) is.at[i] = to.at[i]; for (let i = 0; i < 4; i++) is.turn[i] = to.turn[i]; is.size = to.size }
    this.scene.visible = near < 420; if (!this.scene.visible) return
    for (let i = 0; i < 3; i++) root.at[i] = is.at[i]; for (let i = 0; i < 4; i++) root.turn[i] = is.turn[i]; root.size = is.size
    // where it looks
    if (state === 'aboard') { want[0] = 0.35 * Math.sin(T * 0.8) * calm + 2.35 * this.back; want[1] = lerp(0.20, -0.55, this.fear) + 0.10 * this.back } else { towards(want, is.turn, is.at, near < 90 ? eye : add(is.at, add(scale(pup.out ?? [0, 0, 1], 5), [3 * Math.sin(T * 0.5), 1.5 * Math.sin(T * 0.37), 3 * Math.cos(T * 0.43)]))); want[0] = clamp(wrap(want[0]), -1.1, 1.1); want[1] = clamp(want[1], -1.2, 0.9) }
    for (let i = 0; i < 2; i++) look[i] += (want[i] - look[i]) * (this.was ? toward(state === 'aboard' ? 8 : 5, dt) : 1); faces(pose.head.turn, look[0], look[1], 0.16 * Math.sin(T * 0.6) * (1 - this.fear))
    for (const [s, side, id] of [['.r', 1, 11], ['.l', -1, 23]]) { const ear = still(pose['ear' + s].turn); about(ear, 0, 0.95 * this.wind + 0.80 * this.fear + 0.30 * now(T, 2.7, id)); about(ear, 2, side * (-0.45 * this.fear - 0.30 * this.wind + 0.35 * now(T, 3.9, id + 5))); about(still(pose['arm' + s].turn), 2, side * (0.10 * Math.sin(T * 5) * (near < 60 && state === 'lost' ? 1 : 0))) }
    const shut = Math.max(this.fear, now(T, 3.4, 41, 0.18), state === 'home' ? 0.75 * smooth(4, 5.5, t) : 0); lids(knobs.uLids.value, 0, shut); lids(knobs.uLids.value, 2, shut)
    pose.body.size = 1 + 0.014 * Math.sin((T * TAU) / 1.1) + (this.fear > 0.3 ? 0.010 * Math.sin(T * 53) : 0); knobs.uRuffle.value = 0.03 * Math.sin(T * 1.7) - 0.10 * this.wind * (1 + 0.4 * Math.sin(T * 39)); knobs.uThick.value = 0.0030 * is.size; body.write(); body.level(near < 45 ? 0 : near < 120 ? 1 : 2, smooth(90, 200, near))
  }
}

class Family {
  constructor(shared, data, { at, out }) {
    const body = this.body = creature(shared, data, { looks: looks() }), { root } = body; this.scene = body.scene; body.knobs.uPupil.value = 0.7; body.knobs.uThick.value = 0.0050; body.knobs.uLeast.value = 0.55
    this.many = data.info.also.eyes.length / 2; this.heads = Array.from({ length: this.many }, (_, i) => data.info.bones.find((b) => b[0] === 'head' + i).slice(2)); this.awake = this.heads.map(() => 0); this.look = this.heads.map(() => [0, 0]); this.want = [0, 0]
    root.at = add(at, [0, ROW, 0]); this.yaw = Math.atan2(out[0], -out[2]); faces(root.turn, this.yaw, 0, 0); this.at = at; const gap = data.info.also.gap; this.gap = { at: add(root.at, turn(root.turn, gap)), out }; this.back = [-root.turn[0], -root.turn[1], -root.turn[2], root.turn[3]]
  }
  update(dt, story, stage) {
    const { pup, world: T } = story, { body, many, heads, awake, look, want } = this, { pose, knobs, root } = body, eye = stage.camera.position.toArray(), near = distance(eye, this.at), home = pup.state === 'home', since = home ? pup.t : 1e3, hope = story.rides && near < 160
    this.scene.visible = near < 480; if (!this.scene.visible) return
    const us = turn(this.back, sub(eye, root.at)), child = this.child ??= turn(this.back, sub(this.gap.at, root.at))
    for (let i = 0; i < many; i++) {
      const wakes = near < 130 - 14 * ((i * 2) % 5) || hope || since < 7; awake[i] = lerp(awake[i], wakes ? 1 : 0, toward(wakes ? 5 : 1.2, dt)); const a = awake[i], [x, y, z] = heads[i], cuddles = home && since > 0.5 && since < 3.4 + 0.3 * i
      const to = cuddles ? [child[0], child[1] - 2.4, child[2]] : us; want[0] = clamp(Math.atan2(to[0] - x, -(to[2] - z)), -0.75, 0.75) * a + 0.10 * Math.sin(T * 0.5 + i * 2.1); want[1] = clamp(Math.atan2(to[1] - y, Math.hypot(to[0] - x, to[2] - z)), -0.6, 0.5) * a - 0.55 * (1 - a) + 0.05 * Math.sin(T * 0.7 + i)
      for (let k = 0; k < 2; k++) look[i][k] += (want[k] - look[i][k]) * toward(cuddles ? 7 : 3.5 + 0.7 * i, dt)
      const joy = hope || cuddles ? 1 : 0; about(about(still(pose['head' + i].turn), 1, -look[i][0]), 0, look[i][1]); about(pose['head' + i].turn, 2, 0.10 * Math.sin(T * 0.45 + i * 1.7) + 0.09 * joy * Math.sin(T * 6.5 + i * 2.3))
      const b = pose['body' + i]; b.size = 1 + 0.012 * Math.sin((T * TAU) / 1.7 + i * 1.9); about(still(b.turn), 2, 0.025 * Math.sin(T * 0.8 + i * 1.3) + 0.035 * joy * Math.sin(T * 7.5 + i * 1.9)); b.move[0] = (home ? 0.16 * smooth(0.4, 1.6, since) : 0) * Math.sign(child[0] - b.rest[0])
      for (const [s, side, id] of [['.r', 1, 3], ['.l', -1, 9]]) { const ear = still(pose['ear' + s + i].turn); about(ear, 2, side * (0.40 * now(T, joy ? 1.1 : 3.7, id + 13 * i) + 0.22 * (1 - a))); about(ear, 0, 0.25 * now(T, joy ? 1.3 : 4.3, id + 17 * i)) }
      const shut = Math.max(1 - smooth(0.25, 0.7, a), now(T, 4.1, 31 + 7 * i, 0.2), cuddles ? 0.55 : 0); lids(knobs.uLids.value, 4 * i, shut); lids(knobs.uLids.value, 4 * i + 2, shut)
    }
    body.write(); body.level(near < 70 ? 0 : near < 180 ? 1 : 2, smooth(140, 300, near))
  }
}

// ---------------------------------------------------------------- the leaf
const LONG = 37, STANDS = 24, WIDE = 10.8          // cm: how long the leaf is, how far behind the bats it begins, and half its width
const outline = (s) => WIDE * (s < 0.4 ? Math.sqrt(1 - ((0.4 - s) / 0.42) ** 2) : Math.max(0, 1 - ((s - 0.4) / 0.6) ** 2.1) ** 0.85), fold = (s) => 4.1 * Math.min(1, outline(s) / WIDE + 0.08)
const ridge = (s) => 0.34 - 4.2 * Math.max(0, 0.36 - s) ** 1.6 * 3 - 9 * Math.max(0, s - 0.70) ** 2

/** Its own axes are those of the family: the ribs of the leaf run along z, the tip towards us; at y 0 the bats hold on. aData: across (cm, with a sign), along (cm), how far beyond the line they have bitten (cm), and half the width there; the stalk has 99 in the third. */
function tent() {
  const rows = 64, across = 45, grid = [], at = [], normal = [], data = [], index = []
  for (let i = 0; i < rows; i++) for (let j = 0; j < across; j++) {
    const s = i / (rows - 1), w = Math.max(0.02, outline(s)), f = fold(s), e = (j / (across - 1)) * 2 - 1, d = Math.abs(e) * w, side = Math.sign(e) || 1; let x = 0, y = 0
    for (let k = 0; k < 26; k++) { const q = ((k + 0.5) / 26) * d, a = 0.06 + 1.24 * smooth(f - 0.7, f + 1.5, q) - 0.34 * smooth(f + 2.2, w + 0.5, q); x += (Math.cos(a) * d) / 26; y -= (Math.sin(a) * d) / 26 }
    const out = smooth(f, w, d), wave = out * (0.32 * Math.sin(s * 31 + side * 1.3) + 0.20 * Math.sin(s * 57 + side * 2.9)); grid.push({ p: [side * (x + 0.8 * wave), ridge(s) + y + 0.3 * wave, STANDS - LONG * s], d: [e * w, LONG * s, d - f, w] })
  }
  const g = (i, j) => grid[clamp(i, 0, rows - 1) * across + clamp(j, 0, across - 1)].p
  for (let i = 0; i < rows; i++) for (let j = 0; j < across; j++) { const { p, d } = grid[i * across + j]; at.push(...p); normal.push(...unit(cross(sub(g(i + 1, j), g(i - 1, j)), sub(g(i, j + 1), g(i, j - 1)))).map((v) => -v)); data.push(...d) }
  for (let i = 0; i + 1 < rows; i++) for (let j = 0; j + 1 < across; j++) { const a = i * across + j, b = a + across; index.push(a, a + 1, b, a + 1, b + 1, b) }
  // the rib below, and the stalk that carries it all
  const stalk = [...Array.from({ length: 14 }, (_, k) => { const s = 0.94 * (1 - k / 13); return [[0, ridge(s) - 0.05, STANDS - LONG * s], lerp(0.30, 0.05, s)] }), [[0.3, ridge(0) - 1.6, STANDS + 4], 0.33], [[0.9, ridge(0) - 6, STANDS + 7.5], 0.37], [[1.6, ridge(0) - 14, STANDS + 9.5], 0.42], [[2.5, ridge(0) - 34, STANDS + 11], 0.5], [[3, ridge(0) - 78, STANDS + 12], 0.6]], round = 9, first = at.length / 3
  stalk.forEach(([p, r], i) => { const go = unit(sub(stalk[Math.min(i + 1, stalk.length - 1)][0], stalk[Math.max(i - 1, 0)][0])), x = unit(cross(go, [0.02, 0.1, 1])[0] || cross(go, [0.02, 0.1, 1])[1] ? cross([1, 0, 0], go) : [0, 1, 0]), y = cross(go, x); for (let j = 0; j < round; j++) { const a = (j / round) * TAU, n = add(scale(x, Math.cos(a)), scale(y, Math.sin(a))); at.push(...add(p, scale(n, r))); normal.push(...n); data.push(0, i, 99, r) } })
  for (let i = 0; i + 1 < stalk.length; i++) for (let j = 0; j < round; j++) { const a = first + i * round + j, b = first + i * round + ((j + 1) % round); index.push(a, a + round, b, b, a + round, b + round) }
  const geo = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', at, 3], ['normal', normal, 3], ['aData', data, 4]]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); geo.setIndex(index); return geo
}

const LEAF = {
  vertexHead: 'uniform float uWorld;',
  // the halves that hang down breathe with the night; where the feet hold on it keeps still
  vertex: 'if (aData.z < 90.0) { float far = max(aData.z, 0.0); at.y += 0.012 * far * sin(uWorld * 0.9 + 0.12 * aData.y); at.xz += normalize(vec2(modelMatrix[0].x, modelMatrix[0].z)) * sign(aData.x) * 0.020 * far * sin(uWorld * 0.7 + 0.10 * aData.y + aData.x * 0.1); }',
  sheet: /* glsl */ `
float line(float q, float every, float wide, float px) { float d = abs(fract(q / every) - 0.5) * every; return (1.0 - smoothstep(wide, wide + px + 0.01, d)) * min(1.0, 2.5 * wide / (px + 1e-4)); }
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float g = grain(vHere, 5.0), g2 = grain(vHere, 1.1);
  if (vData.z > 90.0) { vec3 c = mix(vec3(0.17, 0.27, 0.075), vec3(0.24, 0.20, 0.09), g2 * 0.6) * (0.75 + 0.5 * g); return Sheet(c, c, 0.0, 0.5, 0.1, 0.2, vec3(0.0)); }
  float d = abs(vData.x), q = vData.y + 0.24 * d + 0.011 * d * d + 0.12 * (g2 - 0.5), px = fwidth(q), rib = line(q, 1.15, 0.030, px), fine = line(q, 0.1643, 0.010, px) * smoothstep(0.10, 0.03, px), mid = smoothstep(0.24, 0.12, d);
  // the line they have bitten: a little hole wherever it crosses a rib, and brown round it
  vec2 bite = vec2(vData.z, (fract(q / 1.15) - 0.5) * 1.15); float r = length(bite * vec2(1.0, 0.8)) - 0.10 * (g - 0.5); if (r < 0.19 && vData.w > 5.0) discard;
  float scar = max(smoothstep(0.55, 0.20, r) * step(5.0, vData.w), 0.45 * smoothstep(0.34, 0.05, abs(vData.z)) * step(5.0, vData.w)), edge = smoothstep(0.35, 0.0, vData.w - d), spot = smoothstep(0.66, 0.74, grain(vHere + 7.0, 1.9)) * 0.5;
  float h = 0.030 * rib + 0.006 * fine + 0.05 * mid; n = bump(vAt, n, h, h + dFdx(h), h + dFdy(h)) ; if (under) n = -bump(vAt, -n, h, h + dFdx(h), h + dFdy(h));
  vec3 front = under ? vec3(0.150, 0.245, 0.105) : vec3(0.075, 0.175, 0.045), trans = vec3(0.30, 0.52, 0.085);
  front *= 0.80 + 0.4 * g2; trans *= (0.80 + 0.4 * g2) * (1.0 - 0.38 * fine); front = mix(front, vec3(0.26, 0.33, 0.13), max(mid, 0.55 * rib)); trans = mix(trans, vec3(0.30, 0.42, 0.10) * 0.55, max(mid, 0.8 * rib));
  float brown = clamp(max(scar, 0.7 * edge) + spot, 0.0, 1.0); front = mix(front, vec3(0.13, 0.075, 0.030), brown); trans = mix(trans, vec3(0.30, 0.13, 0.035), brown);
  return Sheet(front, trans, 0.46, under ? 0.62 : 0.42, under ? 0.05 : 0.25, 0.16, vec3(0.0));
}`,
}

export class Bats {
  static async open(base, places, shared) { return new Bats(await Promise.all(['bat', 'family'].map((name) => loadCreature(base + 'night/', name))), places, shared) }
  constructor([bat, family], { tent: place }, shared) {
    this.scene = new THREE.Scene(); this.child = new Child(shared, bat); this.family = new Family(shared, family, place)
    const leaf = this.leaf = new THREE.Mesh(tent(), skin(shared, LEAF, { attributes: { aData: true } })), { root } = this.family.body; leaf.position.fromArray(root.at); leaf.quaternion.fromArray(root.turn); leaf.updateMatrixWorld(); leaf.geometry.computeBoundingSphere()
    this.scene.add(leaf, this.family.scene, this.child.scene); const shade = new THREE.Mesh(leaf.geometry, leaf.material); shade.position.copy(leaf.position); shade.quaternion.copy(leaf.quaternion); (this.casts = new THREE.Scene()).add(shade)
  }
  update(dt, story, events, stage) {
    const own = dt * story.rate; this.beak ??= stage.parts.find((p) => p.gift).scene; this.family.update(own, story, stage); this.child.update(own, story, stage, this.beak, this.family.gap); this.leaf.visible = distance(stage.camera.position.toArray(), this.family.at) < 900
  }
}
