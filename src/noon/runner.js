// The lizard that runs over the water. It suns itself on a stone; when the wind brings us it gets up on its hind legs and runs before us over the long pool, its arms flying, so fast that each step finds the water still firm. Then it runs out of breath, falls in, and climbs onto a stone, very wet.
// Where it is and what it does say the rules (Runner in rules.js); the body is made by tools/creatures/basilisk.mjs.
import { creature, faces, loadCreature } from '../creature.js'
import { TAU, clamp, smooth, sub, toward } from '../maths.js'
import { bend, leans, pair, poseOf } from '../poses.js'

const STRIDE = 17      // cm for one step of each foot
const HOW = {
  sits: { lies: { neck: [0.30, 0, 0], head: [-0.16, 0, 0], tail0: [-0.12, 0.10, 0], tail1: [-0.10, 0.16, 0], tail2: [-0.12, 0.22, 0], tail3: [-0.05, 0.22, 0] } },
  swims: { lies: { hips: [0.05, 0, 0], neck: [0.52, 0, 0], head: [-0.42, 0, 0] }, points: pair({ arm: [0.62, -0.30, 0.72], fore: [0.25, -0.35, 0.90], thigh: [0.62, -0.20, 0.76], shank: [0.20, -0.20, 0.96], foot: [0.10, -0.15, 0.98] }) },
}
const UP = { hips: [0.88, 0, 0], neck: [-0.40, 0, 0], head: [-0.42, 0, 0], tail0: [-0.98, 0, 0], tail1: [-0.14, 0, 0], tail2: [-0.05, 0, 0], tail3: [0.12, 0, 0], tail4: [0.24, 0, 0] }

const HIDE = {
  sheet: /* glsl */ `
in vec4 vColour; in vec3 vLie; in float vOpen, vThin;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec3 p = vHere, k = vColour.rgb * vColour.rgb; float limb = k.r, belly = k.g, dist = distance(vAt, cameraPosition), fine = smoothstep(140.0, 30.0, dist), lumps = grain(p, 0.55), scales = cells(p, 2.6); bool sail = k.b > 0.1 && k.b < 0.75;
  vec3 green = mix(vec3(0.020, 0.150, 0.022), vec3(0.085, 0.390, 0.050), 0.2 + 0.8 * lumps), pale = vec3(0.34, 0.52, 0.16), c = mix(green, pale, smoothstep(0.35, 0.70, belly + 0.2 * (lumps - 0.5)));
  c = mix(c, vec3(0.30, 0.62, 0.60), 0.75 * smoothstep(0.13, 0.08, cells(p * vec3(1.0, 1.0, 0.8) + 4.0, 0.50)) * (1.0 - belly) * (1.0 - limb)); c *= mix(1.0, 0.62, smoothstep(0.52, 0.66, 0.5 + 0.5 * sin(p.z * 2.1 + 2.0 * (lumps - 0.5))) * (limb > 0.5 ? 0.6 : p.z > 2.0 ? 0.9 : 0.25)); c *= mix(1.0, 0.72 + 0.7 * smoothstep(0.10, 0.40, scales), fine);
  vec3 t = c * vec3(1.1, 1.0, 0.7), glow = vec3(0.0); float rough = 0.46, wet = 0.32, thin = 0.10;
  if (sail) { float spine = smoothstep(0.16, 0.04, abs(fract(p.z * 1.62) - 0.5) * 0.62) * mix(1.0, 0.5, limb); c = mix(mix(vec3(0.040, 0.230, 0.060), vec3(0.110, 0.400, 0.230), limb), vec3(0.016, 0.090, 0.026), 0.6 * spine); t = mix(vec3(0.30, 0.66, 0.16), vec3(0.05, 0.16, 0.04), 0.65 * spine); thin = 0.62; rough = 0.6; wet = 0.1; }
  if (k.b >= 0.75) { vec3 e = (p - vec3(sign(p.x) * 0.40, 3.28, -5.55)) / 0.215, f = normalize(vec3(sign(p.x) * 0.88, 0.10, -0.42)); float ahead = dot(e, f), r = sqrt(max(1.0 - ahead * ahead, 0.0)), ring = grain(e * 2.0, 1.6); c = ahead < 0.52 ? green * 0.8 : mix(vec3(0.004), mix(vec3(0.80, 0.42, 0.03), vec3(0.72, 0.20, 0.02), ring), smoothstep(0.36, 0.42, r)) * smoothstep(0.86, 0.76, r); t = c; rough = 0.08; wet = 1.0; thin = 0.0; }
  else if (!sail && dist < 90.0) { const float E = 0.05; vec3 g = vec3(cells(p + vec3(E, 0.0, 0.0), 2.6), cells(p + vec3(0.0, E, 0.0), 2.6), cells(p + vec3(0.0, 0.0, E), 2.6)) - scales; n = normalize(n - 0.045 / E * smoothstep(90.0, 25.0, dist) * g); }
  float line = p.y - 2.745 + 0.05 * (p.z + 5.4); if (p.z < -4.9 && belly < 1.01) c *= 1.0 - 0.7 * smoothstep(0.035, 0.012, abs(line)) * step(limb, 0.5);
  SKY *= mix(0.45, 1.05, vOpen); return Sheet(c, t, thin, rough, wet, 0.25, glow + c * 0.03 * smoothstep(60.0, 220.0, dist));
}`,
}

export class Lizard {
  static async open(base, places, shared) { return new Lizard(await loadCreature(base + 'noon/', 'basilisk'), shared) }
  constructor(data, shared) {
    const body = this.lizard = creature(shared, data, { looks: { hide: { ...HIDE, keep: [0.36, 0.36, 0.36] } } }); this.scene = body.scene; this.scene.visible = false; Object.assign(this, { bones: data.info.bones, joints: data.info.also.joints, phase: 0, was: 0, clock: 0, up: 0, tilt: 0, look: 0 }); this.poses = Object.fromEntries(Object.entries(HOW).map(([k, how]) => [k, poseOf(this.bones, this.joints, how)]))
    for (const k in this.poses.sits) leans(body.pose[k].turn, this.poses.sits[k], 1); body.write()
  }
  /** Its hind legs at a moment of a step, seen by the whole animal; a from 0 to a whole turn: first back over the water, then up and forwards again. */
  stride(a) { const c = Math.cos(a), s = Math.sin(a), lifted = Math.max(0, -s); return { thigh: [0.80, -0.48 + 0.62 * lifted, -0.95 * c], shank: [0.16, -0.90 + 0.55 * lifted, 0.10 - 0.42 * c * (1 - lifted) + 0.75 * lifted], foot: [0.22, -0.30 - 0.62 * smooth(0.6, Math.PI, a) - 0.2 * lifted, -0.92 + 1.15 * smooth(1.2, Math.PI + 0.6, a) - 1.1 * smooth(4.6, TAU, a)] } }
  update(dt, story, events, stage) {
    const { lizard: body, scene } = this, { runner } = story, eye = stage.camera.position; if (!runner || eye.z > -330 || eye.z < -1000) { scene.visible = false; return } scene.visible = true
    const own = dt * story.pace, t = (this.clock += own), { state } = runner, { root, pose } = body, at = runner.at, way = runner.way; this.splash ??= stage.parts.find((p) => p.splashes)
    const runs = state === 'runs', wet = state === 'slips' || state === 'swims'; this.up += ((runs ? 1 : 0) - this.up) * toward(runs ? 9 : 7, own); this.phase = (this.phase + (runner.v * own * TAU) / STRIDE) % TAU
    if (runs) {
      const a = this.stride(this.phase), b = this.stride((this.phase + Math.PI) % TAU), mirror = ([x, y, z]) => [-x, y, z], flap = Math.sin(this.phase), lies = {}, sway = 0.20 * Math.sin(this.phase); for (const k in UP) lies[k] = [UP[k][0] * this.up, k === 'hips' ? 0.10 * Math.cos(this.phase) : k.startsWith('tail') ? 0.9 * sway : -0.5 * sway * 0.4, k === 'hips' ? 0.10 * flap : 0]
      const points = { 'thigh.r': a.thigh, 'shank.r': a.shank, 'foot.r': a.foot, 'thigh.l': mirror(b.thigh), 'shank.l': mirror(b.shank), 'foot.l': mirror(b.foot), 'arm.r': [0.88, 0.10 + 0.42 * flap, -0.30], 'fore.r': [0.62, 0.30 + 0.5 * Math.sin(this.phase + 0.7), -0.72], 'arm.l': [-0.88, 0.10 - 0.42 * flap, -0.30], 'fore.l': [-0.62, 0.30 - 0.5 * Math.sin(this.phase + 0.7), -0.72] }
      for (const b2 of bend(this.bones, this.joints, { lies, points })) leans(pose[b2.name].turn, b2.own, toward(38, own))
      // each foot slaps the water when it comes down
      const step = Math.floor((this.phase / Math.PI + 1.86) % 2); if (step !== this.step) { this.step = step; const side = step ? 1 : -1, right = [-way[2], 0, way[0]]; this.splash?.at([at[0] + side * 1.9 * right[0] + 1.5 * way[0], at[1], at[2] + side * 1.9 * right[2] + 1.5 * way[2]], 0.22, [-28 * way[0], -28 * way[2]]) }
    } else for (const k in this.poses.sits) leans(pose[k].turn, this.poses[wet ? 'swims' : 'sits'][k], toward(wet ? 10 : 5, own))
    if (state === 'slips' && this.was !== 'slips') this.splash?.at([at[0] + 3 * way[0], at[1], at[2] + 3 * way[2]], 1, [60 * way[0], 60 * way[2]]); this.was = state
    if (state === 'swims') for (let k = 0; k < 5; k++) { const q = pose[`tail${k}`].turn, a = 0.22 * Math.sin(t * 9 - 1.1 * k), y = Math.sin(a / 2), c = Math.cos(a / 2), [q0, q1, q2, q3] = q; q[0] = q0 * c - q2 * y; q[1] = q1 * c + q3 * y; q[2] = q2 * c + q0 * y; q[3] = q3 * c - q1 * y }
    // its head follows us while it sits
    const sits = state === 'sits' || state === 'rests', yaw = Math.atan2(way[0], -way[2]), d = sub([eye.x, eye.y, eye.z], at); let to = sits ? Math.atan2(d[0], -d[2]) - yaw : 0; to -= TAU * Math.round(to / TAU); this.look += (clamp(to, -1.1, 1.1) - this.look) * toward(4, own); const h = pose.head.turn, a = -this.look * 0.5, y = Math.sin(a / 2), c = Math.cos(a / 2), [q0, q1, q2, q3] = h; if (Math.abs(this.look) > 0.02) { h[0] = q0 * c - q2 * y; h[1] = q1 * c + q3 * y; h[2] = q2 * c + q0 * y; h[3] = q3 * c - q1 * y }
    const sink = state === 'slips' ? -3.4 * smooth(0.05, 0.5, runner.t) + 0.9 * this.up : state === 'swims' ? -2.6 + 0.10 * Math.sin(t * 6) : runs ? 0.95 * this.up + 0.20 * Math.abs(Math.sin(this.phase)) : 0; this.tilt += ((state === 'slips' ? -0.55 : 0) - this.tilt) * toward(9, own)
    faces(root.turn, yaw, this.tilt, 0); for (let k = 0; k < 3; k++) root.at[k] = at[k] + (k === 1 ? sink : 0)
    const near = Math.hypot(...d); body.write(); body.level(near < 110 ? 0 : near < 260 ? 1 : 2, 1)
  }
}
