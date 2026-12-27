// The owl. The rules say what she does (story.owl, rules.js); here is how she does it: a head that comes round like something heavy and then holds perfectly still, a body that breathes and sways with its branch, wings that open against the moon.
import * as THREE from 'three'
import { about, creature, faces, loadCreature, still } from '../creature.js'
import { TAU, clamp, lerp, smooth, toward } from '../maths.js'
import { HALF, NET, NONE, ground, step } from './footing.js'
import { MOON } from './rules.js'

const SIDES = [['.r', 1], ['.l', -1]], CHEST = 18            // how high above her feet the place lies about which she flies
const AWAY = -4.0                                            // how far round her head is when it is away from us: 229 degrees, and it comes back the same long way
const PUSH = 0.12, PASS = 0.55, RISE = 1.1, TOUCH = 1.4, ABOVE = 0.85     // seconds: her feet leave the branch, over us, the end of the swoop, her feet on the next branch, and high over us when she leaves for good
const CROUCH = -0.42, DIP = 2.4, SUNK = 0.3, FLARE = 0.38     // before she leaves she leans so far forward and sinks so many cm; how deep her toes lie in the moss; and how far she leans back when she comes down
// How she stands or flies, as a list of numbers, so that whatever the next state wants grows out of what one has just seen.
const X = 0, Y = 1, Z = 2, YAW = 3, PITCH = 4, ROLL = 5, OPEN = 6, BEAT = 7, LOAD = 8, FAN = 9, TUCK = 10, RUFFLE = 11, BREATH = 12, TILT = 13, HEAD = 14, LIDS = 17, SHINE = 21, MANY = 22      // TILT: how steeply the open wings are set against the body
const EASE = { swoops: 0.1, flies: 0.3, lands: 0.3, turns: 0.12, back: 0.12 }      // seconds that takes; 0.25 else

/** The way of something heavy that is pushed softly at first, then hard, and is well damped: 0 to 1, a touch beyond, and there it stays. (The answer of a damped spring to a push that grows over SOFT seconds.) */
const DAMP = 0.8, FAST = 16.5, SOFT = 0.13, TURN = FAST * Math.sqrt(1 - DAMP * DAMP)
const ramp = (t) => (t <= 0 ? 0 : t - (2 * DAMP) / FAST + Math.exp(-DAMP * FAST * t) * (((2 * DAMP) / FAST) * Math.cos(TURN * t) + ((2 * DAMP * DAMP - 1) / TURN) * Math.sin(TURN * t)))
const heavy = (t) => (ramp(t) - ramp(t - SOFT)) / SOFT
const bump = (a, b, x) => { const u = clamp((x - a) / (b - a)); return Math.sin(u * Math.PI) ** 2 }
/** How long something has run that begins softly between a and b. */
const ran = (a, b, t) => { const u = clamp((t - a) / (b - a)); return (b - a) * (u ** 3 - u ** 4 / 2) + Math.max(t - b, 0) }
const some = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s) }
const look = (n) => (some(n) - 0.5) * 0.75
const wrap = (a) => a - TAU * Math.round(a / TAU)
/** How light the night is: 1 for a dark one, about 5 where the moon stands in the mist. */
const bright = ({ value: { x, y, z } }) => (0.21 * x + 0.72 * y + 0.07 * z) / 0.0312
/** How she stands at a post: how high her body, and for each foot how far it stands from where it rests (up, back), how it is turned and how its toes bend. */
const FLAT = { up: 0, back: 0, roll: 0, nod: 0, front: 0, heel: 0 }, foot = (s, up) => s && { up: s.y - SUNK - up, back: s.z + 1.9, roll: s.roll, nod: s.nod, front: s.front, heel: s.back }
const LEVEL = { up: 0, feet: [FLAT, FLAT] }
function stance(H) { const r = step(H, 2.9, -1.9), l = step(H, -2.9, -1.9), up = r && l ? clamp((r.y + l.y) / 2 - SUNK, -2, 1.2) : 0; return { up, feet: r && l ? [foot(r, up), foot(l, up)] : [FLAT, FLAT] } }
/** The dark between her and what she sits on: the wood itself once more, a net for each post, that takes light away and changes nothing else. */
function shades(posts, nets) {
  const at = [], dark = [], index = [], from = [0]
  posts.forEach(({ at: [X, Y, Z], yaw }, k) => {
    const H = nets[k], first = at.length / 3, c = Math.cos(yaw), s = Math.sin(yaw)
    for (let j = 0; j < NET; j++) for (let i = 0; i < NET; i++) { const x = i - HALF, z = j - HALF, h = H[j * NET + i], rim = smooth(HALF, HALF - 3, Math.max(Math.abs(x), Math.abs(z))); at.push(X + x * c - z * s, Y + h + 0.05, Z + x * s + z * c); dark.push(0.86 * rim * Math.exp(-((x / 7.8) ** 2) - ((z + 1.2) / 6) ** 2 - Math.max(0, -1.5 - h) * 0.14)) }
    for (let j = 0; j + 1 < NET; j++) for (let i = 0; i + 1 < NET; i++) { const a = j * NET + i, b = a + NET, q = [H[a], H[a + 1], H[b], H[b + 1]]; if (Math.min(...q) > NONE && Math.max(...q) - Math.min(...q) < 6) index.push(...[a, b, a + 1, a + 1, b, b + 1].map((n) => n + first)) }
    from.push(index.length)
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setAttribute('dark', new THREE.BufferAttribute(new Float32Array(dark), 1)); g.setIndex(index)
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uDark: { value: 0 } },      // the picture's alpha is how near a thing is: that stays as it was
    // the net is a little coarser than the wood: it counts as half a cm nearer than it is
    vertexShader: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position; in float dark; out float vDark; void main() { vDark = dark; vec4 p = viewMatrix * vec4(position, 1.0), q = projectionMatrix * vec4(p.xyz * (1.0 - 0.5 / length(p.xyz)), 1.0); gl_Position = projectionMatrix * p; gl_Position.z = q.z / q.w * gl_Position.w; }',
    fragmentShader: 'precision highp float; uniform float uDark; in float vDark; out vec4 colour; void main() { colour = vec4(vec3(1.0 - vDark * uDark), 1.0); }' }))
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; return { mesh, from }
}
/** Where her middle is above her feet when she is turned so. */
function above(out, [x, y, z, w]) { out[0] = CHEST * 2 * (x * y - w * z); out[1] = CHEST * (1 - 2 * (x * x + z * z)); out[2] = CHEST * 2 * (y * z + w * x); return out }
/** A lid: down in a, shut for b, up in c. 0 open, 1 shut. */
const lid = (t, a, b, c) => smooth(0, a, t) * (1 - smooth(a + b, a + b + c, t))
/** From p to q in the time T, leaving with speed v and arriving with speed w; into out, and the speed into going. */
function curve(out, going, p, v, q, w, T, t) {
  const u = clamp(t / T), a = u * u, b = a * u
  for (let k = 0; k < 3; k++) { out[k] = (2 * b - 3 * a + 1) * p[k] + (b - 2 * a + u) * T * v[k] + (3 * a - 2 * b) * q[k] + (b - a) * T * w[k]; going[k] = ((6 * a - 6 * u) * (p[k] - q[k])) / T + (3 * a - 4 * u + 1) * v[k] + (3 * a - 2 * u) * w[k] }
}

export class Owl {
  static async open(base, places, shared, stage) {
    const posts = places.owl ?? [], nets = [], data = await loadCreature(base + 'night/', 'owl'); for (const q of posts) { await new Promise((next) => setTimeout(next)); nets.push(ground(stage.forest, q)) }      // one at a time, the page goes on meanwhile
    return new Owl(data, posts, nets, shared, stage)
  }

  constructor(data, posts, nets, shared, stage) {
    this.sky = shared.uSkyUp; const body = this.body = creature(shared, data, { looks: { eyes: { defines: { DOWNY: '' }, uniforms: { uLid: { value: new THREE.Vector3(0.60, 0.43, 0.27) } } } } }); this.scene = body.scene; this.scene.visible = false; this.posts = posts; this.stances = nets.map(stance); this.under = shades(posts, nets); this.scene.add(this.under.mesh); this.small = stage.quality.detail < 0.7
    body.knobs.uLeast.value = lerp(0.62, 0.42, stage.quality.samples / 4)      // the fewer looks a picture takes at each of its points, the thicker the finest hair has to be, or it is a row of dots
    body.pose.head.free = true; body.pose.head.at = [0, 0, 0]
    // want: what the state asks for; p: what one sees; off: how far apart they were when the state began
    Object.assign(this, { state: '', want: new Float64Array(MANY), p: new Float64Array(MANY), off: new Float64Array(MANY), held: [0, 0, 0, 1], landed: 9, yaw: 0, way: 0, going: [0, 0, 0], from: [0, 0, 0], speed: [0, 0, 0], end: [0, 0, 0], leave: [0, 0, 0], rest: [0, 0, 0], last: [0, 0, 0], up: [0, 0, 0], stands: [0, 0, 0, 1], goal: null, near: 1e3, grip: LEVEL, wood: 0, hold: 0, dip: 0 })
  }

  update(dt, story, events, stage) {
    const o = story.owl; this.scene.visible = Boolean(o) && o.state !== 'gone'; if (!this.scene.visible) { this.state = ''; return }
    const { body, p } = this, { pose, root, knobs } = body, eye = stage.camera.position, T = story.world, state = o.state === 'flies' && o.t >= TOUCH && this.goal ? 'lands' : o.state, t = state === 'lands' ? o.t - TOUCH : o.t
    const fresh = state !== this.state, jump = fresh && (!this.state || (state !== 'lands' && this.state !== 'flies' && Math.hypot(p[X] - o.at[0], p[Y] - o.at[1] - CHEST, p[Z] - o.at[2]) > 40 + (state === 'swoops' || state === 'flies' ? 1e3 : 0)))
    if (fresh) { this.landed = state === 'lands' ? 0 : jump ? 9 : this.landed; if (jump) for (let k = 0; k < 3; k++) { p[k] = o.at[k] + (k === 1 ? CHEST : 0); this.going[k] = 0 } this.begin(o, state, eye, jump, dt); this.grows = !jump; for (let k = 0; k < 4; k++) this.held[k] = pose.head.turn[k] }
    if (state === 'swoops') this.swoop(t, o.to, eye); else if (state === 'flies') this.fly(dt, t); else if (state === 'sails') this.sail(t, fresh, eye); else { this.landed += dt; this.sit(state, state === 'lands' ? this.goal : o.at, state === 'lands' ? this.turned : o.yaw, T) }

    const left = 1 - smooth(0, EASE[state] ?? 0.25, t), was = this.state === 'lands'; if (fresh) this.folds = state === 'lands' || (was && !jump)      // the wings go on folding, whatever she does next
    this.settle(X, HEAD, fresh && !(was && !jump), jump, this.folds ? 1 - smooth(0, EASE.lands, this.landed) : left); faces(root.turn, p[YAW], p[PITCH], p[ROLL])
    const up = above(this.up, root.turn); for (let k = 0; k < 3; k++) root.at[k] = p[k] - up[k]
    this.wings(); this.shade(); this.near = Math.hypot(eye.x - p[X], eye.y - p[Y], eye.z - p[Z])
    this.head(o, state, t, T, eye); this.eyes(o, state, t, T); this.settle(HEAD, MANY, fresh, jump, left)
    for (let k = 0; k < 3; k++) pose.head.at[k] = p[HEAD + k]
    if (left > 0 && this.grows) { const a = this.held, b = pose.head.turn, u = 1 - left, s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -left : left; let l = 0; for (let k = 0; k < 4; k++) { b[k] = b[k] * u + a[k] * s; l += b[k] * b[k] } l = Math.sqrt(l); for (let k = 0; k < 4; k++) b[k] /= l }
    for (let k = 0; k < 4; k++) knobs.uLids.value[k] = p[LIDS + k]; this.state = state; body.write()
    const { near, small } = this, mist = smooth(60, 160, near); knobs.uShine.value.set(1, 0.85, lerp(0.42, 0.1, mist)).multiplyScalar(lerp(0.95, 0.42, mist) * p[SHINE]); knobs.uBrow.value = lerp(0.5, 0.95, mist);      // the mist lays its blue over them, so from afar they have none of their own; and they are no brighter than an eye that has the shade of its lid on it, or they would be two rings of paint
    knobs.uWarm.value.set(0.027, 0.0265, 0.013, 0).multiplyScalar(0.2 * lerp(1, 2.2, mist) * bright(this.sky)).setW(0.25); knobs.uDeep.value.set(2.2, lerp(2.3, 3, smooth(30, 130, near)), 1.9).multiplyScalar(lerp(1, 0.75, p[TUCK]));      // the farther away, the more green her chocolate needs: brown in blue mist is purple
    this.scene.visible = near < (state === 'sails' ? 5000 : 1500); body.level(near < (small ? 90 : 170) ? 0 : near < 420 ? 1 : 2, small ? Math.max(smooth(70, 120, near), p[OPEN]) : smooth(260, 380, near))      // farther away the mist has swallowed her; on a phone she flies in the light coat
  }

  /** What one sees grows out of what one saw. */
  settle(from, to, fresh, jump, left) { const { p, want, off } = this; for (let i = from; i < to; i++) { if (fresh) { off[i] = jump ? 0 : p[i] - want[i]; if (i === YAW) off[i] = wrap(off[i]) } p[i] = want[i] + off[i] * left } }

  /** The way she will take. It begins where she would be by now had nothing changed. */
  begin(o, state, eye, jump, dt) {
    const { p, from, speed, going, end, leave, rest, last } = this, gone = jump ? 0 : Math.max(dt - o.t, 0); if (state !== 'swoops' && state !== 'flies') return
    for (let k = 0; k < 3; k++) { p[k] += going[k] * gone; p[HEAD + k] += going[k] * gone; from[k] = p[k]; speed[k] = going[k] } this.yaw = p[YAW]; if (jump) this.yaw = o.yaw
    if (state === 'swoops') {
      this.aim(o.to, eye); const l = Math.hypot(leave[0], leave[2]); this.start = this.yaw; this.way = Math.atan2(leave[0], -leave[2]); const up = above(this.up, faces(this.stands, this.start, CROUCH, 0)); this.grips(o.at); this.branch = o.at; from[0] = o.at[0] + up[0]; from[1] = o.at[1] + up[1] + this.grip.up - DIP; from[2] = o.at[2] + up[2]; speed[0] = (leave[0] / l) * 120; speed[1] = 40; speed[2] = (leave[2] / l) * 120
    } else {
      const next = this.goal = o.next === null ? null : Array.isArray(o.next) ? o.next : o.next?.at ?? this.posts[o.next]?.at ?? o.to ?? null, post = next && this.posts.find((q) => Math.hypot(q.at[0] - next[0], q.at[1] - next[1], q.at[2] - next[2]) < 5)
      this.turned = post?.yaw ?? Math.PI; if (next) { const up = above(this.up, faces(this.stands, this.turned, FLARE, 0)); for (let k = 0; k < 3; k++) end[k] = next[k] + up[k]; end[1] += this.stance(next).up } else { end[0] = from[0] + 30; end[1] = from[1] + 110; end[2] = from[2] - 560 }
      const x = end[0] - from[0], z = end[2] - from[2], l = Math.hypot(x, z) || 1, slow = next ? 60 : 420; leave[0] = (x / l) * slow; leave[1] = next ? 50 : 90; leave[2] = (z / l) * slow; this.way = Math.atan2(x, -z)
      if (Math.hypot(...speed) < 40) { speed[0] = (x / l) * 60; speed[1] = 90; speed[2] = (z / l) * 60 }
      if (this.over = !next && from[2] < eye.z - 30) {      // after the wink she sails over us once more, high and calm, her eyes on us, and away behind us
        end[0] = eye.x - 34; end[1] = eye.y + 56; end[2] = eye.z + 6; const x = end[0] - from[0], z = end[2] - from[2], l = Math.hypot(x, z), a = x / l, b = z / l, fast = (1.25 * l) / ABOVE
        leave[0] = a * fast; leave[1] = 20; leave[2] = b * fast; rest[0] = end[0] + a * 420; rest[1] = end[1] + 150; rest[2] = end[2] + b * 420; last[0] = a * 700; last[1] = 260; last[2] = b * 700; speed[0] = a * 30; speed[1] = 70; speed[2] = b * 30; this.way = Math.atan2(a, -b)
      }
    }
  }

  /** On her branch: the feet stay, the body sways a little and breathes; after landing she sinks, comes up and shakes her feathers into place. */
  sit(state, at, yaw, T) {
    const { want: q, going } = this, l = this.landed, soft = Math.exp(-3.4 * l), asleep = state === 'sleeps', breath = Math.sin((T * TAU) / (asleep ? 4.4 : 3.1)), shake = bump(0.7, 1.45, l)
    q[YAW] = this.yaw = yaw; q[PITCH] = 0.016 * Math.sin(T * 0.83) + (l < 3 ? 0.30 * soft * Math.sin(l * 9) : 0); q[ROLL] = 0.017 * Math.sin(T * 0.61 + 1) + 0.07 * shake * Math.sin(l * 58)
    const up = above(this.up, faces(this.stands, yaw, q[PITCH], q[ROLL])); this.hold = 1; this.dip = l < 3 ? 1.6 * soft * Math.sin(l * 9) : 0; this.grips(at); q[X] = at[0] + up[0]; q[Y] = at[1] + up[1] + this.grip.up - this.dip; q[Z] = at[2] + up[2]      // it is the feet that stay where they are
    q[OPEN] = q[BEAT] = q[LOAD] = q[FAN] = q[TUCK] = q[TILT] = 0; q[BREATH] = breath; q[RUFFLE] = 0.02 + 0.018 * breath + (asleep ? 0.10 : 0) + 0.42 * shake + 0.05 * soft
    for (let k = 0; k < 3; k++) going[k] = 0
  }

  /** The stance for a place, and that she takes it. */
  stance(at) { const { posts } = this; for (let k = 0; k < posts.length; k++) { const q = posts[k].at; if (Math.abs(q[0] - at[0]) + Math.abs(q[1] - at[1]) + Math.abs(q[2] - at[2]) < 5) return this.stances[k] } return LEVEL }
  grips(at) { this.grip = this.stance(at); this.wood = at[1] }

  /** The dark under her goes when she goes. */
  shade() {
    const { p, posts, under: { mesh, from } } = this; let k = -1, d = 14; for (let i = 0; i < posts.length; i++) { const q = posts[i].at, l = Math.hypot(p[X] - q[0], p[Y] - q[1] - CHEST, p[Z] - q[2]); if (l < d) { d = l; k = i } }
    mesh.visible = k >= 0; if (k < 0) return; mesh.material.uniforms.uDark.value = 1 - smooth(4, 14, d); mesh.geometry.setDrawRange(from[k], from[k + 1] - from[k])
  }

  /** Where the swoop goes: close over us, wherever we are by now, and up again behind us. */
  aim(to, eye) {
    const { from, end, leave, rest, last } = this; end[0] = to ? to[0] : eye.x; end[1] = to ? to[1] : eye.y + 15; end[2] = to ? to[2] : eye.z
    const x = end[0] - from[0], z = end[2] - from[2], l = Math.hypot(x, z) || 1, fast = (1.3 * l) / PASS, on = Math.min(190, 0.42 * fast), a = x / l, b = z / l; leave[0] = a * fast; leave[1] = -8; leave[2] = b * fast
    rest[0] = end[0] + a * on - b * 30; rest[1] = end[1] + 75; rest[2] = end[2] + b * on + a * 30; last[0] = a * 190 - b * 150; last[1] = 150; last[2] = b * 190 + a * 150
  }

  /** She lets herself fall, spreads her wings, passes over us without a sound and rises. */
  swoop(t, to, eye) {
    const { want: q, going } = this; if (t < PASS) this.aim(to, eye)
    if (t < PASS) curve(q, going, this.from, this.speed, this.end, this.leave, PASS - PUSH, t - PUSH); else curve(q, going, this.end, this.leave, this.rest, this.last, RISE - PASS, t - PASS)
    const way = Math.atan2(going[0], -going[2]), climb = Math.atan2(going[1], Math.hypot(going[0], going[2])), flying = smooth(PUSH, 0.27, t), lean = CROUCH * smooth(0, PUSH, t); this.way = way; q[YAW] = this.yaw = this.start + wrap(way - this.start) * smooth(PUSH, 0.24, t)
    // first she crouches and leans out over the branch, which her feet still hold; then they push
    this.hold = 1 - smooth(PUSH, PUSH + 0.05, t); this.dip = DIP * smooth(0, 0.8 * PUSH, t); if (t < PUSH) { const at = this.branch, up = above(this.up, faces(this.stands, this.start, lean, 0)); q[X] = at[0] + up[0]; q[Y] = at[1] + up[1] + this.grip.up - this.dip; q[Z] = at[2] + up[2] }
    // she lies in the air, face first; as she nears she sets her wings steeply against it, so that they stand before the moon like two sails
    const sails = smooth(0.18, 0.38, t) * (1 - smooth(0.47, 0.60, t)); q[PITCH] = lerp(lean, -1.36 + 0.10 * sails + climb * lerp(0.6, 0, smooth(0.40, 0.54, t)) + 0.5 * climb * smooth(0.5, 0.62, t), flying); q[TILT] = 0.30 + 0.38 * sails - 0.6 * climb * (1 - smooth(0.40, 0.54, t)) * flying; q[ROLL] = 0.10 * Math.sin(t * 5)
    // one great stroke to break the fall, then she sails
    q[OPEN] = smooth(0.02, 0.27, t); q[BEAT] = lerp(1.05, -0.12, smooth(0.14, 0.36, t)) + 0.30 * smooth(0.38, 0.55, t) + 0.55 * Math.sin((t - 0.62) * 24) * smooth(0.62, 0.76, t); q[LOAD] = smooth(0.12, 0.34, t) * (1.0 + 0.3 * Math.sin(t * 9)); q[FAN] = q[TUCK] = smooth(0.1, 0.35, t)
    q[RUFFLE] = -0.02 + 0.03 * Math.sin(t * 41) * q[OPEN]; q[BREATH] = 0
  }

  /** On to the next post: round, over us and away, up to the branch, about face in the air, and down on it. */
  fly(dt, t) {
    const { want: q, going } = this, taking = smooth(0, 0.2, t), down = this.goal ? smooth(0.98, TOUCH, t) : 0, beat = Math.sin(t * 27 + 1.6), before = this.yaw, { over } = this, sails = over ? smooth(0.38, 0.6, t) * smooth(1.15, 0.95, t) : 0
    if (over && t > ABOVE) curve(q, going, this.end, this.leave, this.rest, this.last, 1.7 - ABOVE, t - ABOVE); else curve(q, going, this.from, this.speed, this.end, this.leave, over ? ABOVE : this.goal ? TOUCH : 1.7, t)
    const way = Math.atan2(going[0], -going[2]); this.way += wrap(way - this.way) * toward(14, dt); this.hold = Math.max(this.hold * (1 - smooth(0, 0.1, t)), this.goal ? smooth(TOUCH - 0.2, TOUCH, t) : 0); this.dip = 0; if (this.goal && t > 0.12) this.grips(this.goal)      // her feet let go of the one branch and reach for the next
    if (this.goal && t > 0.86) { this.round ??= wrap(this.turned - this.yaw); q[YAW] = this.yaw + this.round * smooth(0.86, 1.37, t) } else { this.round = null; q[YAW] = this.yaw += wrap(way - this.yaw) * toward(13, dt) }
    this.lean = lerp(this.lean ?? 0, dt > 0 ? clamp(wrap(this.yaw - before) / dt / 9, -0.75, 0.75) * (1 - down) : 0, toward(12, dt)); q[ROLL] = this.lean
    q[PITCH] = lerp(-1.2 + 0.5 * Math.atan2(going[1], Math.hypot(going[0], going[2]) + 40), FLARE, down); q[OPEN] = taking; q[BEAT] = 0.12 + (0.72 + 0.2 * down) * beat * (0.55 + 0.45 * smooth(0.7, 0.3, Math.abs(t - 0.6))) * (1 - 0.94 * sails); q[LOAD] = taking * (0.45 + 0.7 * Math.max(0, -Math.cos(t * 27 + 1.6)))
    q[TILT] = 0.32 + 0.2 * down; q[FAN] = 1; q[TUCK] = 1 - smooth(0.92, 1.25, t) * (this.goal ? 1 : 0); q[RUFFLE] = -0.02 + 0.03 * Math.sin(t * 41); q[BREATH] = 0
  }

  /** Once more, for whoever she has winked at: over our heads and through the ring of lights; before the moon she sets her wings against the air and looks back at us, then she tips over to the side, and the dark of the hills takes her. */
  sail(t, fresh, eye) {
    const { want: q, going, from } = this, yaw = Math.atan2(MOON[0], -MOON[2]); if (fresh) { from[0] = eye.x; from[1] = eye.y; from[2] = eye.z; this.goal = null; this.over = false; this.hold = this.dip = 0 }
    const where = (t) => { const d = 620 * t - 140 - 480 * ran(0.8, 1.5, t) + 260 * ran(2.6, 3.2, t), aside = -300 * ran(2.6, 3.5, t), high = 78 * (1 - smooth(0, 520, d)) - 260 * ran(2.9, 3.7, t); return [from[0] + MOON[0] * d + Math.cos(yaw) * aside, from[1] + MOON[1] * d + high, from[2] + MOON[2] * d + Math.sin(yaw) * aside] }
    const now = where(t), next = where(t + 0.02), rests = smooth(1.05, 1.5, t) * (1 - smooth(2.5, 3.0, t)), strokes = Math.max(0, 1 - smooth(1.0, 1.3, t), smooth(3.0, 3.3, t)), slow = bump(1.75, 2.75, t); for (let k = 0; k < 3; k++) { q[k] = now[k]; going[k] = (next[k] - now[k]) / 0.02 }
    this.way = q[YAW] = this.yaw = Math.atan2(going[0], -going[2]); this.back = smooth(1.3, 1.7, t) * (1 - smooth(2.4, 2.8, t)); q[PITCH] = lerp(-1.42, -0.42, rests); q[ROLL] = -0.85 * bump(2.4, 4.4, t)
    q[OPEN] = 1; q[BEAT] = 0.10 + 0.62 * Math.sin(21 * t) * strokes + 0.55 * slow * Math.sin(TAU * (t - 1.75)); q[LOAD] = 0.5 + 0.6 * Math.max(0, -Math.cos(21 * t)) * strokes; q[TILT] = 0.28; q[FAN] = q[TUCK] = 1; q[RUFFLE] = -0.02; q[BREATH] = 0
  }

  /** The folded wing on her side is one shape, the open one another: while the first draws in, the second unfolds from the shoulder. Folding, its arm turns in against her flank and its pale lining is drawn in, or both would look out beside her. */
  wings() {
    const { p, body } = this, { pose, knobs } = body, open = p[OPEN], shut = smooth(0, 0.85, 1 - open), b = p[BEAT], lag = p[LOAD], f = p[TUCK]
    for (const [s, side] of SIDES) {
      const arm = pose['arm' + s], fore = pose['fore' + s], hand = pose['hand' + s], tip = pose['tip' + s], fold = pose['fold' + s], foot = pose['foot' + s], leg = pose['leg' + s]
      fold.size = Math.max(1e-3, 1 - smooth(0.05, 0.55, open)); arm.size = open < 0.02 ? 0 : smooth(-0.05, 0.4, open)
      about(about(about(still(arm.turn), 0, p[TILT]), 1, side * (1.25 * shut * shut - b * 0.62 - 0.10)), 2, side * (-1.3 * shut + 0.06)); about(about(still(fore.turn), 1, -side * (b * 0.30 - 0.10)), 2, side * 2.6 * shut)
      about(about(still(hand.turn), 1, -side * (b * 0.16 + 0.10 * lag - 0.06)), 2, side * (-2.8 * shut - 0.03)); about(still(tip.turn), 1, -side * 0.14 * lag)
      about(still(leg.turn), 0, -0.30 * f); leg.size = 1 - 0.42 * f; foot.size = 1 - 0.3 * f; this.stand(foot, pose['toes' + s], pose['heel' + s], this.grip.feet[side > 0 ? 0 : 1], f)
    }
    about(still(pose.tail.turn), 0, 0.22 * p[FAN]); pose.chest.size = 1 + 0.011 * p[BREATH]; knobs.uRuffle.value = p[RUFFLE]; knobs.uFan.value.x = shut; body.grow('lining', open < 0.02 ? 0 : 1 - smooth(0.35, 0.8, shut)); knobs.uFan.value.y = -0.9 * p[FAN]; knobs.uLoad.value = lag; knobs.uBare.value = 0.75 * f; knobs.uLift.value = f * (0.75 + 0.45 * bright(this.sky)); knobs.uSits.value.set(this.wood + 14, 1.2 * this.hold)      // the brighter the mist behind her, the darker she looks; and grass reaches up to her belly
  }

  /** A foot that holds the branch stays where it is, however the body above it leans or sinks. f: how far it is drawn up into the feathers of the belly, its toes closed. */
  stand(foot, toes, heel, { up, back, roll, nod, front, heel: behind }, f) {
    const { hold: h, dip, p } = this, x = foot.rest[0], y0 = foot.rest[1], z0 = foot.rest[2], y = y0 + up, z = z0 + back, c = Math.cos(p[PITCH]), s = Math.sin(p[PITCH]), d = Math.cos(p[ROLL]), e = Math.sin(p[ROLL]), v = (y + dip) * c + z * s, w = z * c - (y + dip) * s, free = 1 - h
    foot.move[0] = h * (x * d - v * e - x); foot.move[1] = h * (x * e + v * d - y0) + free * 2.4 * f; foot.move[2] = h * (w - z0) - free * 0.6 * f      // root = turned by ROLL and PITCH about her feet: this is the way back
    about(about(about(about(still(foot.turn), 2, h * p[ROLL]), 0, -h * p[PITCH] - free * 0.9 * f), 2, h * roll), 0, h * nod); about(still(toes.turn), 0, -h * front - free * 0.9 * f); about(still(heel.turn), 0, h * behind + free * 0.9 * f)
  }

  /** Where her face looks. While she sits it stands still in the air and the body moves under it. */
  head(o, state, t, T, eye) {
    const { want, p, body: { pose: { head }, root } } = this, rest = head.rest, q = root.turn, flies = state === 'swoops' || state === 'flies' || state === 'sails', at = state === 'lands' ? this.goal : o.at, body = state === 'lands' ? this.turned : o.yaw, sink = this.landed < 3 && !flies ? 1.6 * Math.exp(-3.4 * this.landed) * Math.sin(this.landed * 9) : 0
    // where the neck ends when she sits quite still, or where the body has carried it: in flight it is drawn in and far forward
    if (!flies) { want[HEAD] = at[0] - Math.sin(body) * rest[2]; want[HEAD + 1] = at[1] + rest[1] - 0.7 - sink; want[HEAD + 2] = at[2] + Math.cos(body) * rest[2] } else { const f = clamp(-p[PITCH] / 1.1), y = rest[1] - 1.2 * f, z = rest[2] - 3.8 * f, a = 2 * (q[1] * z - q[2] * y), b = -2 * q[0] * z, d = 2 * q[0] * y; want[HEAD] = root.at[0] + q[3] * a + q[1] * d - q[2] * b; want[HEAD + 1] = root.at[1] + y + q[3] * b + q[2] * a - q[0] * d; want[HEAD + 2] = root.at[2] + z + q[3] * d + q[0] * b - q[1] * a }
    const x = eye.x - want[HEAD], y = eye.y - want[HEAD + 1] - 5, z = eye.z - want[HEAD + 2], far = Math.hypot(x, z), us = Math.atan2(x, -z), down = Math.atan2(y, far)
    if (state === 'sails') { faces(head.turn, this.way + wrap(us - this.way) * this.back, lerp(0.05, clamp(down, -0.7, 0.4), this.back), -0.3 * p[ROLL]); return }
    if (flies) { const by = state === 'swoops' ? 1 - smooth(0.36, 0.52, t) : this.over ? 1 - smooth(0.6, 0.95, t) : 0; faces(head.turn, this.way + clamp(wrap(us - this.way), -0.6, 0.6) * by, lerp(0.05, clamp(down, -0.7, 0.4), by), -0.3 * p[ROLL]); return }
    const seen = this.seen = state === 'turns' ? heavy(t) : state === 'back' ? 1 - heavy(t) : state === 'looks' ? heavy(0.5 + t) : state === 'winks' ? 1 : state === 'away' ? 1 - heavy(0.5 + t) : 0
    // away: she looks about in steps, as owls do, never quite our way; the steps die down when the head comes round
    const step = T / 1.7, i = Math.floor(step), idle = state === 'sleeps' ? 0 : lerp(look(i), look(i + 1), heavy((step - i) * 1.7 - 0.1)), turning = 1 - seen, yaw = body + wrap(us - body) * seen + (AWAY + idle) * turning
    const nod = state === 'sleeps' ? -0.06 + 0.02 * Math.sin(T * 1.4) : lerp(some(i + 39) - 0.6, some(i + 40) - 0.6, heavy((step - i) * 1.7 - 0.1)) * 0.25 * turning, pitch = down * clamp(seen) + nod, sweep = Math.sin(clamp(seen) * Math.PI)
    // to judge how far we are she shifts her head to the side and back; the eyes never leave us
    const bob = state === 'looks' ? bump(0.9, 1.5, t % 5.2) - bump(1.45, 2.1, t % 5.2) : 0, c = Math.cos(yaw), s = Math.sin(yaw), neck = clamp(-pitch * 1.4)      // looking down at us she stretches her neck, so that her chin stays free of the breast
    want[HEAD] += c * 1.7 * bob + s * 1.5 * neck; want[HEAD + 1] += -0.5 * Math.abs(bob) - 0.55 * sweep - (state === 'sleeps' ? 1.6 : 0) + 0.3 * clamp(seen) + 0.3 * neck; want[HEAD + 2] += s * 1.7 * bob - c * 1.5 * neck
    faces(head.turn, yaw - (bob * 1.7) / Math.max(60, far), pitch, 0.10 * bob + 0.07 * sweep)
  }

  /** Lids, pupils, and the light in her eyes. */
  eyes(o, state, t, T) {
    const { want: q, body: { knobs: { uPupil } } } = this, looks = state === 'looks', winks = state === 'winks', turns = state === 'turns', back = state === 'back'
    let right = 0, left = 0, top = 0.66, low = -0.95      // at rest the upper lid cuts the ring a little, that makes the look
    if (state === 'sleeps') { top = 0.10; low = 0.16 } else if (state === 'swoops' || state === 'flies' || state === 'sails') top = 0.88; else {
      top = looks ? lerp(1.0, 0.66, smooth(0.3, 1.2, t)) : turns ? lerp(0.66, 1, smooth(0.25, 0.5, t)) : 0.66
      const when = looks ? (t - 0.9) % 4.1 : (T + 1.3) % 5.3, b = when > 0 && !turns && !back ? lid(when, 0.14, 0.06, 0.34) : 0; right = left = winks ? 0 : Math.max(b, turns || back ? lid(t - 0.02, 0.12, 0.1, 0.24) : 0)      // whoever turns the head that fast shuts the eyes meanwhile
      if (winks) left = lid(t - 0.5, 0.62, 0.42, 0.8)
    }
    const shut = -0.58, meets = shut + 0.06; q[LIDS] = lerp(top, shut, right); q[LIDS + 1] = lerp(low, meets, right); q[LIDS + 2] = lerp(top, shut, left); q[LIDS + 3] = lerp(low, meets, left)      // the lower lid slips under the upper one, or a thread of lit eye would be left between them
    const onUs = state === 'swoops' || looks || winks ? 1 : turns ? smooth(0.3, 0.5, t) : state === 'flies' && this.over ? 1 - smooth(0.6, 0.95, t) : 0
    q[SHINE] = (0.05 + 0.13 * smooth(40, 140, this.near) + 0.17 * smooth(110, 260, this.near)) * lerp(0.3, 1, onUs) * bright(this.sky); uPupil.value = 0.66 - 0.05 * smooth(60, 150, this.near) + 0.08 * (looks ? Math.exp(-3 * t) : turns ? smooth(0.2, 0.5, t) : 0) + 0.012 * Math.sin(T * 2.3) + 0.01 * Math.sin(T * 5.1)
  }
}
