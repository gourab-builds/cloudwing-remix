// The conductor. A red-eyed tree frog sleeps through the day as a green cushion on its limb; whoever hangs still before it sees one red eye open, and then the other. It raises a hand, and the four on the stone below sing. While we answer it holds its hand to its ear; at a wrong note it covers its eyes. When both songs are done it leaps away up the creek, and at the hidden pool it conducts them all.
// The rules say what the choir does (Choir in rules.js); the body is made by tools/creatures/treefrog.mjs.
import { creature, faces, loadCreature } from '../creature.js'
import { add, clamp, mix, smooth, sub, toward, turn } from '../maths.js'
import { bend, leans, pair } from '../poses.js'
import { STAGE, stones } from './bed.js'
import { top } from './rocks.js'

const HOW = {
  sits: { lies: { body: [0.10, 0, 0], head: [0.06, 0, 0] } },
  sleeps: { lift: [0, -0.52, 0.05], lies: { body: [-0.30, 0, 0], head: [0.02, 0, 0] }, points: pair({ arm: [0.30, -0.62, -0.72], fore: [-0.62, -0.10, -0.78], thigh: [0.80, 0.02, -0.60], shank: [-0.42, -0.22, 0.88], foot: [0.42, -0.10, -0.90] }) },
  up: { lift: [0, 0.10, 0.22], lies: { body: [0.42, 0, 0], head: [-0.16, 0, 0] }, points: { ...pair({ thigh: [0.76, 0.10, -0.64], shank: [-0.44, -0.62, 0.65], foot: [0.36, -0.12, -0.92] }), 'arm.r': [0.72, 0.52, -0.46], 'fore.r': [0.34, 0.90, -0.28], 'arm.l': [-0.62, -0.48, -0.62], 'fore.l': [0.02, -0.80, -0.60] } },
  down: { lift: [0, 0.02, 0.20], lies: { body: [0.36, 0, 0], head: [-0.22, 0, 0] }, points: { ...pair({ thigh: [0.76, 0.10, -0.64], shank: [-0.44, -0.62, 0.65], foot: [0.36, -0.12, -0.92] }), 'arm.r': [0.82, 0.06, -0.57], 'fore.r': [0.46, 0.18, -0.87], 'arm.l': [-0.62, -0.48, -0.62], 'fore.l': [0.02, -0.80, -0.60] } },
  hears: { lift: [0, 0.06, 0.10], lies: { body: [0.40, 0, 0], head: [-0.24, 0.10, 0.30] }, points: { ...pair({ thigh: [0.76, 0.10, -0.64], shank: [-0.44, -0.62, 0.65], foot: [0.36, -0.12, -0.92] }), 'arm.r': [0.86, 0.42, -0.30], 'fore.r': [-0.30, 0.95, -0.02], 'arm.l': [-0.62, -0.48, -0.62], 'fore.l': [0.02, -0.80, -0.60] } },
  hides: { lift: [0, -0.14, 0.16], lies: { body: [0.34, 0, 0], head: [-0.46, 0, 0] }, points: pair({ thigh: [0.76, 0.02, -0.64], shank: [-0.44, -0.56, 0.70], foot: [0.36, -0.12, -0.92], arm: [0.62, 0.02, -0.78], fore: [-0.42, 0.88, -0.24] }) },
  cheers: { lift: [0, 0.25, 0.20], lies: { body: [0.55, 0, 0], head: [-0.24, 0, 0] }, points: pair({ thigh: [0.76, 0.02, -0.64], shank: [-0.44, -0.72, 0.53], foot: [0.36, -0.12, -0.92], arm: [0.74, 0.62, -0.25], fore: [0.18, 0.96, -0.20] }) },
  leaps: { lift: [0, 0.4, 0], lies: { body: [-0.10, 0, 0], head: [-0.10, 0, 0] }, points: pair({ arm: [0.42, -0.30, 0.86], fore: [0.20, -0.22, 0.95], thigh: [0.32, -0.12, 0.94], shank: [0.08, -0.16, 0.98], foot: [0.05, -0.30, 0.95] }) },
}
const LEAP = 0.85, EYE = STAGE.eye.at      // seconds of its leap; from where one sees it in the end

const HIDE = {
  uniforms: { uShut: { value: [1, 1] }, uWide: { value: 0.4 } },
  sheet: /* glsl */ `
in vec4 vColour; in vec3 vLie; in float vOpen, vThin; uniform float uShut[2], uWide;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec3 p = vHere, k = vColour.rgb * vColour.rgb; float limb = k.r, belly = k.g, side = p.x < 0.0 ? 1.0 : 0.0, a = abs(p.x), dist = distance(vAt, cameraPosition), fine = smoothstep(110.0, 25.0, dist), lumps = grain(p, 1.3), fleck = cells(p, 1.7);
  vec3 green = mix(vec3(0.042, 0.215, 0.012), vec3(0.150, 0.460, 0.030), 0.25 + 0.75 * lumps); green *= 1.0 + 0.20 * fine * (grain(p + 7.0, 6.0) - 0.5); green = mix(green, vec3(0.62, 0.72, 0.42), 0.7 * smoothstep(0.075, 0.045, fleck) * fine);
  vec3 cream = mix(vec3(0.78, 0.74, 0.60), vec3(0.66, 0.66, 0.60), lumps), blue = mix(vec3(0.020, 0.060, 0.290), vec3(0.070, 0.090, 0.420), lumps), orange = mix(vec3(0.76, 0.170, 0.012), vec3(0.84, 0.270, 0.020), lumps);
  // its flank: blue with upright bars of cream between the green of its back and the white of its belly
  float bars = smoothstep(0.30, 0.42, abs(fract(p.z * 1.35 + 0.22 * p.y + 0.18 * (lumps - 0.5)) - 0.5)), low = p.y - (1.42 - 0.30 * p.z) - 0.10 * (lumps - 0.5), flank = smoothstep(0.06, -0.06, low) * step(-0.62, p.z) * smoothstep(0.42, 0.62, a), white = smoothstep(0.35, 0.60, belly + 0.25 * (lumps - 0.5));
  vec3 body = mix(mix(green, mix(blue, vec3(0.80, 0.68, 0.30), 0.9 * bars), flank), cream, white * (1.0 - 0.75 * flank));
  float mouth = p.y - (1.905 + 0.055 * a - 0.10 * smoothstep(0.55, 0.95, a) + 0.02 * p.z); if (p.z < -0.62) { body = mix(cream, green, smoothstep(-0.03, 0.03, mouth)); body *= 1.0 - 0.72 * smoothstep(0.030, 0.010, abs(mouth)) * smoothstep(-0.70, -0.95, p.z); body *= 1.0 - 0.75 * smoothstep(0.050, 0.030, length(vec2(a - 0.17, p.y - 2.16))) * step(p.z, -1.9); }
  vec3 upper = mix(blue, vec3(0.80, 0.58, 0.20), 0.25 * lumps), lower = mix(mix(blue, cream, 0.35), green, smoothstep(-0.25, 0.25, n.y + 0.5 * (lumps - 0.5))), c = limb < 0.02 ? body : mix(mix(body, upper, smoothstep(0.0, 0.10, limb)), mix(lower, orange, smoothstep(0.55, 0.85, limb)), smoothstep(0.14, 0.36, limb));
  vec3 t = c * vec3(1.2, 1.1, 0.8); float rough = 0.42, wet = 0.42, skin_ = 0.0; vec3 glow = vec3(0.0);
  if (k.b > 0.5) {
    vec3 e = (p - vec3(sign(p.x) * ${(0.80).toFixed(2)}, 2.47, -1.22)) / 0.44, f = normalize(vec3(sign(p.x) * 0.74, 0.06, -0.67)), s = normalize(cross(vec3(0.0, 1.0, 0.0), f)), w = cross(f, s); float px = dot(e, s), py = dot(e, w), ahead = dot(e, f), up_ = e.y - 0.16 * ahead, lid = mix(-0.80, 1.06, uShut[int(side)]);
    if (up_ < lid) { c = mix(green * vec3(1.0, 1.0, 0.8), vec3(0.72, 0.58, 0.16), 0.55 * smoothstep(0.16, 0.05, cells(p, 6.5))) * mix(1.0, 0.45, smoothstep(0.10, 0.0, lid - up_)); t = c; rough = 0.40; }      // its lower lid, a golden net
    else {
      float slit = abs(px) - (0.050 + 0.24 * uWide) * sqrt(max(1.0 - pow(py / 0.72, 2.0), 0.0)), r = length(vec2(px, py)), open_ = smoothstep(-0.012, 0.012, ahead > 0.0 ? slit : 1.0), rays = grain(vec3(normalize(vec2(px, py) + 1e-4) * 5.0, 2.0 * r), 1.0);
      c = mix(vec3(0.30, 0.004, 0.003), vec3(0.82, 0.035, 0.010), clamp(0.15 + 1.1 * rays - 0.4 * r, 0.0, 1.0)) * smoothstep(1.05, 0.78, r) * mix(1.0, 0.35, smoothstep(0.24, 0.0, up_ - lid)) * open_ + 0.002; t = c; rough = 0.05; wet = 1.0; glow = c * 0.10;
    }
  } else if (dist < 90.0) { const float E = 0.03; vec3 g = vec3(grain(p + vec3(E, 0.0, 0.0), 4.5), grain(p + vec3(0.0, E, 0.0), 4.5), grain(p + vec3(0.0, 0.0, E), 4.5)) - grain(p, 4.5); n = normalize(n - 0.10 / E * smoothstep(90.0, 25.0, dist) * g); }
  SKY *= mix(0.42, 1.05, vOpen); return Sheet(c, t, k.b > 0.5 ? 0.0 : 0.20, rough, wet, 0.25, glow + c * 0.03 * smoothstep(60.0, 200.0, dist));
}`,
}

export class Keeper {
  static async open(base, places, shared) { return new Keeper(await loadCreature(base + 'noon/', 'treefrog'), places, shared) }
  constructor(data, { sleeper }, shared) {
    const body = this.keeper = creature(shared, data, { looks: { hide: { ...HIDE, keep: [0.36, 0.36, 0.36] } } }), { bones, also } = data.info; this.scene = body.scene; this.shut = body.meshes.hide.material.uniforms.uShut.value; this.wide = body.meshes.hide.material.uniforms.uWide
    this.poses = Object.fromEntries(Object.entries(HOW).map(([k, { lift = [0, 0, 0], ...how }]) => {      // whatever it does, its lower foot stands on the bough
      const all = bend(bones, also.joints, how), sole = (name) => { const b = all.find((q) => q.name === name); return add(b.place, turn(b.turn, also.joints[name]))[1] }; return [k, { turns: Object.fromEntries(all.map((b) => [b.name, b.own])), lift: ['sleeps', 'leaps'].includes(k) ? lift : [lift[0], 0.10 - Math.min(sole('foot.r'), sole('foot.l')), lift[2]] }]
    })); this.lift = [0, 0, 0]; this.seat = [sleeper.at[0], sleeper.at[1] - 1.5, sleeper.at[2]]; this.out = sleeper.out; this.clock = 0; this.beat = 0; this.look = 0
    // where it lands on its way, and where it sits in the end
    const all = stones(), on = (s, x = s.at[0], z = s.at[2]) => [x, top(s, x, z) ?? s.at[1] + s.size[1], z]; this.step = on(all.filter((s) => s.at[2] < -555 && s.at[2] > -590 && Math.abs(s.at[0]) < 45 && s.name !== 'ledge').sort((a, b) => Math.abs(a.at[0]) - Math.abs(b.at[0]))[0]); this.home = on(all.find((s) => s.name === 'stage1'))
    this.takes('sleeps', 1); body.write()
  }
  /** Bends all its bones a share of the way into a pose. */
  takes(name, share) { const { turns, lift } = this.poses[name], { pose } = this.keeper; for (const k in turns) leans(pose[k].turn, turns[k], share); for (let k = 0; k < 3; k++) { this.lift[k] += (lift[k] - this.lift[k]) * share; pose.body.move[k] = this.lift[k] } }
  update(dt, story, events, stage) {
    const { keeper: body, shut } = this, { choir } = story; if (!choir) return
    const own = dt * story.pace, t = (this.clock += own), eye = stage.camera.position, at = body.root.at, gone = story.leapt === null || story.leapt === undefined ? -1 : story.world - story.leapt, last = gone > 0 && eye.z < -760; let { state } = choir, turnTo = null, high = 0, pose = 'sits', rate = 9
    // where it is
    const away = gone - 0.5; let u = 1; if (last) { for (let k = 0; k < 3; k++) at[k] = this.home[k]; state = 'conducts' } else if (away > 0) { u = clamp(away / LEAP); const p = mix(this.seat, this.step, u); p[1] += 4 * 17 * u * (1 - u); for (let k = 0; k < 3; k++) at[k] = p[k]; turnTo = sub(this.step, this.seat); state = 'leaps' } else for (let k = 0; k < 3; k++) at[k] = this.seat[k]
    const near = Math.hypot(at[0] - eye.x, at[1] - eye.y, at[2] - eye.z); this.scene.visible = near < 520 && !(gone > 9 && !last); if (!this.scene.visible) return
    // what it does
    const sang = choir.clock - Math.max(...choir.sang), hit = smooth(0.0, 0.06, sang) * smooth(0.42, 0.16, sang), blink = t % 4.7; let lids = blink < 0.15 ? Math.sin((Math.PI * blink) / 0.15) : 0, lids2 = lids
    if (state === 'sleeps') { pose = 'sleeps'; rate = 2; lids = lids2 = 1 } else if (state === 'wakes') { pose = choir.t < 0.95 ? 'sleeps' : 'sits'; rate = 5; lids = 1 - smooth(0.15, 0.40, choir.t) + smooth(0.52, 0.60, choir.t) * smooth(0.74, 0.66, choir.t); lids2 = 1 - smooth(0.72, 0.92, choir.t) }
    else if (state === 'sings' || state === 'rings') { pose = hit > 0.35 ? 'down' : 'up'; rate = hit > 0.35 ? 34 : 15 } else if (state === 'listens') { pose = hit > 0.3 ? 'down' : 'hears'; rate = 11 } else if (state === 'winces') { pose = 'hides'; rate = 15; lids = lids2 = 0.75 } else if (state === 'cheers' || (state === 'done' && gone < 0.5)) { pose = 'cheers'; rate = 16; high = 0.9 * Math.abs(Math.sin(choir.t * 11)) } else if (state === 'leaps') { pose = u < 1 ? 'leaps' : 'sits'; rate = 16 }
    else if (state === 'conducts') { const s = (story.world * 0.62) % 1; pose = s < 0.24 ? 'down' : 'up'; rate = s < 0.24 ? 24 : 9 }
    this.takes(pose, toward(rate, own)); if (away > -0.18 && away < 0) this.takes('sleeps', toward(20, own))      // it crouches before it leaps
    // it turns to us, and to whoever sings
    const to = turnTo ?? (last ? sub(EYE, at) : state === 'sleeps' ? this.out : [eye.x - at[0], 0, eye.z - at[2]]), yaw = Math.atan2(to[0], -to[2]), voice = (state === 'sings' || state === 'rings') && sang < 0.6 ? choir.voices[choir.latest] : null; if (this.yaw === undefined || last !== this.last) this.yaw = yaw; this.last = last
    let d = yaw - this.yaw; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); this.yaw += d * toward(turnTo ? 14 : 2.2, own); let aside = voice ? Math.atan2(voice.at[0] - at[0], -(voice.at[2] - at[2])) - this.yaw : 0; aside -= 2 * Math.PI * Math.round(aside / (2 * Math.PI)); this.look += (clamp(aside, -0.5, 0.5) - this.look) * toward(9, own)
    faces(body.root.turn, this.yaw, 0, 0); at[1] += high + 0.05 * Math.sin(t * 1.9) * (state === 'sleeps' ? 1 : 0); const { head } = body.pose; const y = Math.sin(-this.look / 2), c = Math.cos(this.look / 2), q = head.turn, [a0, a1, a2, a3] = q; if (Math.abs(this.look) > 0.01) { q[0] = a0 * c - a2 * y; q[1] = a1 * c + a3 * y; q[2] = a2 * c + a0 * y; q[3] = a3 * c - a1 * y }
    body.pose.throat.size = 1 + (state === 'sleeps' ? 0.05 : 0.10) * Math.sin(t * (state === 'sleeps' ? 2.4 : 10)); shut[0] = lids; shut[1] = lids2; this.wide.value += ((state === 'wakes' ? 0.9 : state === 'cheers' ? 0.7 : 0.25) - this.wide.value) * toward(4, own)
    body.write(); body.level(near < 90 ? 0 : near < 220 ? 1 : 2, 1)
  }
}
