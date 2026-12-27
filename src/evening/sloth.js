// The sloth that gives the start. It hangs under its limb and lifts one arm with a flower in it, and that takes longer than the whole race. It follows us with its head, always a little late, blinks as others sleep, and yawns.
// The rules say how far its arm is and when it yawns (story.arm, story.yawn); the animal itself is made by tools/creatures/sloth.mjs.
import * as THREE from 'three'
import { about, creature, faces, loadCreature, still, times } from '../creature.js'
import { TAU, clamp, distance, lerp, smooth, toward, turn } from '../maths.js'
import { SLOTH } from './rules.js'

const TURNS = 0.55, FAR = 2.1          // how fast it turns its head at most, radians a second, and how far to either side
const u = (value) => ({ value }), wrap = (a) => a - TAU * Math.round(a / TAU), bump = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x))
const EYES = () => ({ uniforms: { uIris: u([new THREE.Vector4(0.030, 0.014, 0.007, 0), new THREE.Vector4(0.10, 0.045, 0.018, 0)]), uLid: u(new THREE.Vector3(0.16, 0.11, 0.07)), uRim: u(new THREE.Vector3(0.020, 0.014, 0.010)) } })

export class Sloth {
  static async open(base, places, shared) { return new Sloth(await loadCreature(base + 'evening/', 'sloth'), places, shared) }
  constructor(data, { sloth = SLOTH }, shared) {
    const body = this.body = creature(shared, data, { looks: { eyes: EYES() } }), { root, knobs } = body, { face } = data.info.also; this.scene = body.scene; knobs.uPupil.value = 0.55; knobs.uThick.value = 0.017
    root.at = [...sloth.at]; this.at = sloth.at; this.yaw = Math.atan2(SLOTH.along[0], -SLOTH.along[2]); faces(root.turn, this.yaw, 0, 0); this.back = [-root.turn[0], -root.turn[1], -root.turn[2], root.turn[3]]
    // its face at rest, and what undoes that
    Object.assign(this, { face, rest: [-face.turn[0], -face.turn[1], -face.turn[2], face.turn[3]], yawns: 0, taken: 0, look: [...face.looks], neck: [0, 0, 0, 1], to: [0, 0, 0, 1], half: [0, 0, 0, 1] })
  }
  update(dt, story, events, stage) {
    const { body, face, look, neck, to, half, rest } = this, { pose, knobs, root } = body, eye = stage.camera.position.toArray(), near = distance(eye, this.at), T = story.world, own = dt * story.rate, { arm, yawn } = story
    for (const e of events) if (e.name === 'moss') this.taken = 1; else if (e.name === 'begin') this.taken = 0
    this.scene.visible = near < 900; if (!this.scene.visible) return
    // it hangs there and sways, hardly at all
    faces(root.turn, this.yaw, 0.012 * Math.sin(T * 0.55), 0.020 * Math.sin(T * 0.8)); pose.chest.size = 1 + 0.010 * Math.sin(T * 1.15); pose.moss.size = lerp(pose.moss.size, this.taken ? 0.62 : 1, toward(3, own))
    // the arm goes up by way of its side; nothing about it is sudden
    const mid = Math.sin(Math.PI * arm); about(about(about(still(pose['arm.r'].turn), 2, -0.27 * arm), 1, 0.45 * mid), 0, -2.95 * arm + 0.012 * Math.sin(T * 0.9)); about(still(pose['fore.r'].turn), 0, -0.55 * mid + 0.02 * Math.sin(T * 0.7 + 1))
    about(about(still(pose['hand.r'].turn), 0, 0.2 * arm + 0.05 * Math.sin(T * 0.6)), 1, 0.10 * Math.sin(T * 0.5)); about(about(still(pose.flower.turn), 0, 0.10 * Math.sin(T * 1.7) + 0.35 * smooth(0.97, 1, arm) * Math.sin(T * 5)), 2, 0.06 * Math.sin(T * 1.3 + 2))
    // where we are, seen from its face; it takes its time
    const d = turn(this.back, [eye[0] - root.at[0], eye[1] - root.at[1], eye[2] - root.at[2]]), x = d[0] - face.at[0], y = d[1] - face.at[1], z = d[2] - face.at[2], yaw = face.looks[0] + clamp(wrap(Math.atan2(x, -z) - face.looks[0]), -FAR, FAR), pitch = clamp(Math.atan2(y, Math.hypot(x, z)), -0.7, 0.6)
    look[0] += clamp((yaw - look[0]) * 1.1, -TURNS, TURNS) * own; look[1] += clamp((pitch - look[1]) * 1.1, -0.3, 0.3) * own
    this.yawns = lerp(this.yawns, yawn > 0 ? bump(0.02, 0.34, 0.62, 0.95, yawn) : 0, toward(9, own)); const wide = this.yawns
    about(still(neck), 1, -0.42 * (look[0] - face.looks[0])); for (let k = 0; k < 4; k++) pose.neck.turn[k] = neck[k]
    faces(to, look[0], look[1] + 0.34 * wide + 0.02 * Math.sin(T * 0.7), 0.10 + 0.05 * Math.sin(T * 0.37)); times(half, to, rest); for (let k = 0; k < 3; k++) neck[k] = -neck[k]; times(pose.head.turn, neck, half)
    pose.mouth.size = Math.max(1e-3, smooth(0.12, 0.9, wide))
    // a blink takes it a second and a half
    const t = T % 7.3, shut = Math.max(bump(0, 0.6, 0.8, 1.6, t), 0.96 * smooth(0.15, 0.6, wide)), up = lerp(0.28, -0.58, shut), low = lerp(-0.72, -0.52, shut); for (const k of [0, 2]) { knobs.uLids.value[k] = up; knobs.uLids.value[k + 1] = low }
    knobs.uRuffle.value = 0.03 * Math.sin(T * 1.9) + 0.02 * Math.sin(T * 3.1); body.write(); body.level(near < 90 ? 0 : near < 260 ? 1 : 2, smooth(170, 420, near))
  }
}
