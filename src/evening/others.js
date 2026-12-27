// The three others of the race as one sees them. What they do stands in rivals.js; here they get their feathers, and their manners: they lean into the turns, look over at whoever flies beside them, and at the end watch the sky with us. Behind each of them hang two threads of
// dust in the light, wound round each other: that is its wake, and whoever flies in it is pulled along.
import * as THREE from 'three'
import { Colibri, Poise } from '../colibri.js'
import { grains } from '../dust.js'
import { add, clamp, cross, distance, dot, scale, seeded, smooth, sub, unit } from '../maths.js'
import { RIVAL, RIVALS } from './rivals.js'

const NEAR = 650                                              // cm: farther away nobody would find one of them among the leaves
const MOTES = 190, STAYS = 1.1                                // specks of dust in the wake of each, and for how many seconds they hang there
const SHUT = 1 / 260                                          // half the time the shutter is open for them
const HUES = [[0.90, 0.76, 0.96], [1.08, 0.74, 0.68], [0.86, 0.94, 0.58]]      // of the dust behind each of them: warm like all light here, with a breath of violet, of rose, of green, so that one sees whose wake it is

/** The wake: dust that its wings have set turning, in two arms that wind round each other and grow wider. It stays where it is, so whoever flies along behind flies through it. */
const wake = (shared, lens, uniforms) => grains(shared, lens, Array.from({ length: RIVALS.length * MOTES }, () => [0, 0, 0, 0, 0, 0, 0, 0, -99, 0, 0, 0]), { uniforms, head: `uniform float uNow, uInk; uniform vec3 uOurs; const vec3 HUES[3] = vec3[3](${HUES.map((c) => `vec3(${c})`)});`, move: /* glsl */ `
  float t = uNow - iC.x; if (t < 0.0 || t > ${STAYS.toFixed(2)}) return;
  vec3 p = iA.xyz + iB.xyz * (1.0 - exp(-2.4 * t)) / 2.4; from = p + uOurs; to = p - uOurs; float far = distance(p, cameraPosition); r = min(r, 0.0011 * far) * smoothstep(6.0, 24.0, far) * smoothstep(0.0, 0.08, t) * smoothstep(${STAYS.toFixed(2)}, ${(0.35 * STAYS).toFixed(2)}, t);      // specks, never flakes: they grow finer towards our eyes and are gone before they reach them
  tint = HUES[int(iC.z + 0.5)] * (0.7 + 1.6 * pow(0.5 + 0.5 * sin(t * (5.0 + 9.0 * iC.y) + iC.y * 40.0), 6.0)) * mix(1.6, 2.2, uInk);` })

export class Others {
  static async open(base, places, shared, { lens }) { return new this(shared, lens) }
  constructor(shared, lens) {
    this.own = { uNow: { value: 0 }, uInk: { value: 0 }, uOurs: { value: new THREE.Vector3() } }; this.scene = new THREE.Group(); this.clear = new THREE.Group(); this.wake = wake(shared, lens, this.own); (lens.fine ??= new THREE.Scene()).add(this.wake); this.next = 0; this.eye = null; const r = seeded(9)
    this.birds = RIVALS.map(({ id, long }) => { const look = new Colibri(shared, id, long); this.scene.add(look.solid); this.clear.add(look.clear); return { look, poise: new Poise(r(), 2 + 3 * r(), 0.35), last: null, wound: 0 } }); this.r = r
  }

  update(dt, story, events, { camera }) {
    const step = dt * story.pace, eye = camera.position.toArray(), away = camera.getWorldDirection(new THREE.Vector3()).toArray(), own = this.own; if (!story.rivals) return
    for (const e of events) if (e.name === 'begin') for (const b of this.birds) b.poise.at = b.last = null
    own.uNow.value += step; own.uInk.value = story.wake ?? 0; if (step) { own.uOurs.value.fromArray(this.eye ? scale(sub(eye, this.eye), SHUT / step) : [0, 0, 0]); this.eye = eye }
    story.rivals.forEach((r, i) => {
      const b = this.birds[i], far = distance(r.at, eye), seen = far < NEAR && (far < 40 || dot(sub(r.at, eye), away) > 0); b.look.solid.visible = b.look.clear.visible = seen; if (!step && b.poise.at) return
      this.flies(b.poise, r, story, eye, away, far, step); if (seen) b.poise.shows(b.look)
      if (far < NEAR) this.stirs(b, r, i)
    })
  }

  /** How it lies in the air, and where it looks. */
  flies(p, r, story, eye, away, far, dt) {
    p.moves(r.at, dt); const f = r.course.frame(r.s), loops = r.state === 'loops', a = loops ? clamp(r.t / RIVAL.loops) * 2 * Math.PI : 0, us = unit(sub(eye, r.at)); let to = p.fast > 30 ? unit(p.v) : f.way, up = p.upright
    if (loops) { to = add(scale(f.way, Math.cos(a)), scale(f.up, Math.sin(a))); up = add(scale(f.up, Math.cos(a)), scale(f.way, -Math.sin(a))) }
    else if (r.state === 'sips') { to = f.side; up = [0, 1, 0] }
    else if (r.state === 'home' && p.fast < 40) { const x = unit(cross(away, [0, 1, 0])), a = 0.55 * p.own - 0.15 + 0.12 * Math.sin(p.age * 0.5 + 9 * p.own); to = add(scale(x, dot(us, x) > 0 ? Math.cos(a) : -Math.cos(a)), scale([x[2], 0, -x[0]], Math.sin(a))); up = [0, 1, 0] }      // from the side, so that beak and eye and throat stand against the clouds, and into the picture
    else if (r.state === 'waits') { const t = (p.own > 0.5 ? 0.75 : -0.75) * smooth(0.2, 1.6, p.age), c = Math.cos(t), s = Math.sin(t); to = unit([us[0] * c - us[2] * s, 0, us[0] * s + us[2] * c]); up = [0, 1, 0] }      // they look at whoever comes there out of the flower
    p.lies(to, up, dt, loops ? 30 : r.state === 'sips' ? 9 : 7, !loops)
    // it looks at us: the violet one for as long as it is after us, the others now and then
    p.looks(eye, ([, , front]) => (r.state === 'threatens' || r.state === 'shoves' || (r.state === 'waits' && p.age < 2.2) ? 1 : far < 95 && front > -0.75 ? smooth(-0.1, 0.35, Math.sin(p.age * (0.9 + 0.5 * p.own) + 7 * p.own)) : 0), dt, () => 1.6 + 3.5 * this.r(), r.state === 'home' && story.done ? 1 : 0)
  }

  /** What it stirs up: a speck for every cm or so of its way, by turns in one arm and in the other. */
  stirs(b, r, who) {
    const { iA, iB, iC } = this.wake.geometry.attributes, from = b.last ?? r.at, way = distance(from, r.at), f = r.course.frame(r.s), n = r.v > 60 && r.state !== 'home' && way < 60 ? Math.floor(way * 0.85 + this.r()) : 0; b.last = r.at
    for (let k = 0; k < n; k++) {
      const i = this.next, t = (k + this.r()) / n, a = (b.wound += (way / n) / 7) + (i % 2) * Math.PI + 0.5 * (this.r() - 0.5), out = add(scale(f.side, Math.cos(a)), scale(f.up, Math.sin(a))), round = add(scale(f.side, -Math.sin(a)), scale(f.up, Math.cos(a))), wide = r.long * (0.22 + 0.10 * this.r()), at = add(add(from, scale(sub(r.at, from), t)), scale(out, wide)), go = add(scale(out, r.long * 0.8), scale(round, r.long * (1.2 + 0.6 * this.r())))
      iA.setXYZW(i, ...at, 0.022 + 0.045 * this.r() ** 2); iB.setXYZW(i, ...go, 0); iC.setXYZW(i, this.own.uNow.value, this.r(), who, 0); this.next = (i + 1) % (RIVALS.length * MOTES)
    }
    if (n) for (const x of [iA, iB, iC]) x.needsUpdate = true
  }
}
